import { NextResponse } from 'next/server'
import { getValidTikTokAccessToken, TikTokNotConnectedError } from '@/lib/tiktok/get-valid-access-token'
import { TikTokTokenStoreUnavailableError } from '@/lib/tiktok/redis'

const TIKTOK_CREATOR_INFO_URL =
  'https://open.tiktokapis.com/v2/post/publish/creator_info/query/'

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

type TikTokCreatorInfoPayload = {
  data?: unknown
  error?: TikTokApiError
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

export async function GET() {
  let accessToken: string
  try { accessToken = await getValidTikTokAccessToken() } catch (error) {
    if (error instanceof TikTokNotConnectedError) return errorResponse('tiktok_not_connected', 'TikTok account is not connected.', 401)
    if (error instanceof TikTokTokenStoreUnavailableError) return errorResponse('token_store_unavailable', 'TikTok connection storage is temporarily unavailable.', 503)
    return errorResponse('tiktok_oauth_error', 'TikTok connection could not be refreshed.', 401)
  }

  try {
    const tiktokResponse = await fetch(TIKTOK_CREATOR_INFO_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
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

    const payload = rawPayload as TikTokCreatorInfoPayload

    const tiktokError = payload.error

    if (!tiktokResponse.ok) {
      return errorResponse(
        tiktokError?.code || 'tiktok_http_error',
        sanitizeTikTokMessage(tiktokError?.message, accessToken) ||
          `TikTok Creator Info request failed with HTTP ${tiktokResponse.status}.`,
        tiktokResponse.status,
      )
    }

    if (tiktokError?.code && tiktokError.code !== 'ok') {
      return errorResponse(
        tiktokError.code,
        sanitizeTikTokMessage(tiktokError.message, accessToken) ||
          'TikTok rejected the Creator Info request.',
        statusForTikTokError(tiktokError.code),
      )
    }

    if (!isRecord(payload.data)) {
      return errorResponse(
        'invalid_creator_info',
        'TikTok did not return Creator Info data.',
        502,
      )
    }

    const data = payload.data
    const privacyLevelOptions = data.privacy_level_options

    if (
      typeof data.creator_avatar_url !== 'string' ||
      typeof data.creator_username !== 'string' ||
      typeof data.creator_nickname !== 'string' ||
      !Array.isArray(privacyLevelOptions) ||
      !privacyLevelOptions.every((option) => typeof option === 'string') ||
      typeof data.comment_disabled !== 'boolean' ||
      typeof data.duet_disabled !== 'boolean' ||
      typeof data.stitch_disabled !== 'boolean' ||
      typeof data.max_video_post_duration_sec !== 'number' ||
      !Number.isFinite(data.max_video_post_duration_sec) ||
      data.max_video_post_duration_sec <= 0
    ) {
      return errorResponse(
        'invalid_creator_info',
        'TikTok returned incomplete Creator Info data.',
        502,
      )
    }

    return NextResponse.json(
      {
        creator_avatar_url: data.creator_avatar_url,
        creator_username: data.creator_username,
        creator_nickname: data.creator_nickname,
        privacy_level_options: privacyLevelOptions,
        comment_disabled: data.comment_disabled,
        duet_disabled: data.duet_disabled,
        stitch_disabled: data.stitch_disabled,
        max_video_post_duration_sec: data.max_video_post_duration_sec,
      },
      { headers: NO_STORE_HEADERS },
    )
  } catch {
    return errorResponse(
      'tiktok_network_error',
      'The server could not reach TikTok Creator Info.',
      502,
    )
  }
}
