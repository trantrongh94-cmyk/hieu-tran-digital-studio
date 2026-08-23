import { NextResponse } from 'next/server'
import { getValidTikTokAccessToken, TikTokNotConnectedError } from '@/lib/tiktok/get-valid-access-token'
import { TikTokTokenStoreUnavailableError } from '@/lib/tiktok/redis'

const TIKTOK_POST_STATUS_URL =
  'https://open.tiktokapis.com/v2/post/publish/status/fetch/'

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

export async function POST(request: Request) {
  let accessToken: string
  try { accessToken = await getValidTikTokAccessToken() } catch (error) {
    if (error instanceof TikTokNotConnectedError) return errorResponse('tiktok_not_connected', 'TikTok account is not connected.', 401)
    if (error instanceof TikTokTokenStoreUnavailableError) return errorResponse('token_store_unavailable', 'TikTok connection storage is temporarily unavailable.', 503)
    return errorResponse('tiktok_oauth_error', 'TikTok connection could not be refreshed.', 401)
  }

  let rawRequestBody: unknown
  try {
    rawRequestBody = await request.json()
  } catch {
    return errorResponse('invalid_json', 'Request body must be valid JSON.', 400)
  }

  if (!isRecord(rawRequestBody)) {
    return errorResponse('invalid_publish_id', 'publish_id is required.', 400)
  }

  const publishId = rawRequestBody.publish_id
  if (
    typeof publishId !== 'string' ||
    !publishId.trim() ||
    publishId.length > 64
  ) {
    return errorResponse('invalid_publish_id', 'publish_id is invalid.', 400)
  }

  try {
    const tiktokResponse = await fetch(TIKTOK_POST_STATUS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({ publish_id: publishId }),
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
          `TikTok status request failed with HTTP ${tiktokResponse.status}.`,
        tiktokResponse.ok ? statusForTikTokError(code) : tiktokResponse.status,
      )
    }

    if (!isRecord(payload.data) || typeof payload.data.status !== 'string') {
      return errorResponse(
        'invalid_tiktok_response',
        'TikTok did not return a publishing status.',
        502,
      )
    }

    const failReason = payload.data.fail_reason
    return NextResponse.json(
      {
        status: payload.data.status,
        ...(typeof failReason === 'string' ? { fail_reason: failReason } : {}),
      },
      { headers: NO_STORE_HEADERS },
    )
  } catch {
    return errorResponse(
      'tiktok_network_error',
      'The server could not reach TikTok to check this post.',
      502,
    )
  }
}
