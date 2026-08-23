import { NextResponse } from 'next/server'
import { getValidTikTokAccessToken, TikTokNotConnectedError } from '@/lib/tiktok/get-valid-access-token'
import { TikTokTokenStoreUnavailableError } from '@/lib/tiktok/redis'

const TIKTOK_CREATOR_INFO_URL =
  'https://open.tiktokapis.com/v2/post/publish/creator_info/query/'
const TIKTOK_POST_INIT_URL =
  'https://open.tiktokapis.com/v2/post/publish/video/init/'
const MAX_VIDEO_SIZE_BYTES = 64 * 1024 * 1024
const SUPPORTED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
])

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
}

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const runtime = 'nodejs'

type TikTokApiError = {
  code?: string
  message?: string
}

type TikTokApiPayload = {
  data?: unknown
  error?: TikTokApiError
}

type PostInitRequest = {
  title?: unknown
  privacy_level?: unknown
  disable_comment?: unknown
  disable_duet?: unknown
  disable_stitch?: unknown
  video_size?: unknown
  content_type?: unknown
  commercial_content_disclosure?: unknown
  is_aigc?: unknown
}

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: NO_STORE_HEADERS },
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function statusForTikTokError(code: string) {
  if (code === 'access_token_invalid') return 401
  if (code === 'scope_not_authorized') return 403
  if (code === 'rate_limit_exceeded') return 429
  return 502
}

function sanitizeTikTokMessage(message: string | undefined, accessToken: string) {
  if (!message) return undefined
  return message.split(accessToken).join('[redacted]')
}

function getCommercialDisclosure(value: unknown) {
  if (value === undefined) {
    return { brandContentToggle: false, brandOrganicToggle: false }
  }

  if (!isRecord(value)) return null

  const brandContentToggle = value.brand_content_toggle
  const brandOrganicToggle = value.brand_organic_toggle

  if (
    typeof brandContentToggle !== 'boolean' ||
    typeof brandOrganicToggle !== 'boolean'
  ) {
    return null
  }

  return { brandContentToggle, brandOrganicToggle }
}

async function getAllowedPrivacyLevels(accessToken: string) {
  const response = await fetch(TIKTOK_CREATOR_INFO_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    cache: 'no-store',
  })

  let rawPayload: unknown
  try {
    rawPayload = await response.json()
  } catch {
    throw new Error('TikTok returned a Creator Info response that could not be read.')
  }

  if (!isRecord(rawPayload)) {
    throw new Error('TikTok returned an unexpected Creator Info response.')
  }

  const payload = rawPayload as TikTokApiPayload
  if (!response.ok || (payload.error?.code && payload.error.code !== 'ok')) {
    const code = payload.error?.code || 'tiktok_creator_info_error'
    const message =
      sanitizeTikTokMessage(payload.error?.message, accessToken) ||
      'TikTok rejected the Creator Info request.'
    const error = new Error(message) as Error & { code?: string; status?: number }
    error.code = code
    error.status = response.ok ? statusForTikTokError(code) : response.status
    throw error
  }

  if (!isRecord(payload.data) || !Array.isArray(payload.data.privacy_level_options)) {
    throw new Error('TikTok did not return valid privacy options.')
  }

  const privacyLevels = payload.data.privacy_level_options
  if (!privacyLevels.every((level) => typeof level === 'string')) {
    throw new Error('TikTok did not return valid privacy options.')
  }

  return privacyLevels
}

export async function POST(request: Request) {
  let accessToken: string
  try { accessToken = await getValidTikTokAccessToken() } catch (error) {
    if (error instanceof TikTokNotConnectedError) return errorResponse('tiktok_not_connected', 'TikTok account is not connected.', 401)
    if (error instanceof TikTokTokenStoreUnavailableError) return errorResponse('token_store_unavailable', 'TikTok connection storage is temporarily unavailable.', 503)
    return errorResponse('tiktok_oauth_error', 'TikTok connection could not be refreshed.', 401)
  }

  let body: PostInitRequest
  try {
    body = (await request.json()) as PostInitRequest
  } catch {
    return errorResponse('invalid_json', 'Request body must be valid JSON.', 400)
  }

  const title = body.title
  const privacyLevel = body.privacy_level
  const videoSize = body.video_size
  const contentType = body.content_type
  const commercialDisclosure = getCommercialDisclosure(
    body.commercial_content_disclosure,
  )

  if (typeof title !== 'string' || title.length > 2200) {
    return errorResponse(
      'invalid_title',
      'Title must be a string of at most 2,200 UTF-16 units.',
      400,
    )
  }

  if (typeof privacyLevel !== 'string' || !privacyLevel) {
    return errorResponse('invalid_privacy_level', 'Select a valid privacy level.', 400)
  }

  if (
    typeof body.disable_comment !== 'boolean' ||
    typeof body.disable_duet !== 'boolean' ||
    typeof body.disable_stitch !== 'boolean'
  ) {
    return errorResponse(
      'invalid_interaction_settings',
      'Interaction settings must be true or false.',
      400,
    )
  }

  if (
    typeof videoSize !== 'number' ||
    !Number.isSafeInteger(videoSize) ||
    videoSize <= 0 ||
    videoSize > MAX_VIDEO_SIZE_BYTES
  ) {
    return errorResponse(
      'invalid_video_size',
      'Video size must be greater than 0 bytes and no more than 64 MiB.',
      400,
    )
  }

  if (typeof contentType !== 'string' || !SUPPORTED_VIDEO_TYPES.has(contentType)) {
    return errorResponse(
      'unsupported_video_type',
      'Only MP4, MOV, and WebM video files are supported.',
      400,
    )
  }

  if (!commercialDisclosure) {
    return errorResponse(
      'invalid_commercial_disclosure',
      'Commercial disclosure settings must contain boolean TikTok toggles.',
      400,
    )
  }

  if (body.is_aigc !== undefined && typeof body.is_aigc !== 'boolean') {
    return errorResponse('invalid_is_aigc', 'is_aigc must be true or false.', 400)
  }

  try {
    const allowedPrivacyLevels = await getAllowedPrivacyLevels(accessToken)
    if (!allowedPrivacyLevels.includes(privacyLevel)) {
      return errorResponse(
        'invalid_privacy_level',
        'The selected privacy level is not available for this TikTok account.',
        400,
      )
    }

    if (commercialDisclosure.brandContentToggle && privacyLevel === 'SELF_ONLY') {
      return errorResponse(
        'invalid_branded_content_privacy',
        'Branded content cannot use the Only me privacy setting.',
        400,
      )
    }

    const tiktokResponse = await fetch(TIKTOK_POST_INIT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({
        post_info: {
          title,
          privacy_level: privacyLevel,
          disable_duet: body.disable_duet,
          disable_comment: body.disable_comment,
          disable_stitch: body.disable_stitch,
          brand_content_toggle: commercialDisclosure.brandContentToggle,
          brand_organic_toggle: commercialDisclosure.brandOrganicToggle,
          is_aigc: body.is_aigc ?? false,
        },
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: videoSize,
          chunk_size: videoSize,
          total_chunk_count: 1,
        },
      }),
      cache: 'no-store',
    })

    let rawPayload: unknown
    try {
      rawPayload = await tiktokResponse.json()
    } catch {
      return errorResponse(
        'invalid_tiktok_response',
        'TikTok returned a response that could not be read.',
        502,
      )
    }

    if (!isRecord(rawPayload)) {
      return errorResponse(
        'invalid_tiktok_response',
        'TikTok returned an unexpected response.',
        502,
      )
    }

    const payload = rawPayload as TikTokApiPayload
    const tiktokError = payload.error
    if (!tiktokResponse.ok || (tiktokError?.code && tiktokError.code !== 'ok')) {
      const code = tiktokError?.code || 'tiktok_http_error'
      return errorResponse(
        code,
        sanitizeTikTokMessage(tiktokError?.message, accessToken) ||
          `TikTok post initialization failed with HTTP ${tiktokResponse.status}.`,
        tiktokResponse.ok ? statusForTikTokError(code) : tiktokResponse.status,
      )
    }

    if (!isRecord(payload.data)) {
      return errorResponse(
        'invalid_tiktok_response',
        'TikTok did not return post initialization data.',
        502,
      )
    }

    const publishId = payload.data.publish_id
    const uploadUrl = payload.data.upload_url
    if (typeof publishId !== 'string' || typeof uploadUrl !== 'string') {
      return errorResponse(
        'invalid_tiktok_response',
        'TikTok did not return a publish ID and upload URL.',
        502,
      )
    }

    return NextResponse.json(
      { publish_id: publishId, upload_url: uploadUrl },
      { headers: NO_STORE_HEADERS },
    )
  } catch (error) {
    const knownError = error as Error & { code?: string; status?: number }
    if (knownError.code && knownError.status) {
      return errorResponse(knownError.code, knownError.message, knownError.status)
    }

    return errorResponse(
      'tiktok_network_error',
      'The server could not reach TikTok to initialize this post.',
      502,
    )
  }
}
