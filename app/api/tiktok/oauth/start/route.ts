import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import { TIKTOK_OAUTH_STATE_COOKIE, secureCookieOptions } from '@/lib/tiktok/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim()
  const redirectUri = process.env.TIKTOK_REDIRECT_URI?.trim()
  if (!clientKey || !redirectUri) {
    return NextResponse.json({ error: { code: 'oauth_not_configured', message: 'TikTok OAuth is not configured.' } }, { status: 500 })
  }
  const state = randomBytes(32).toString('base64url')
  const authorizeUrl = new URL('https://www.tiktok.com/v2/auth/authorize/')
  authorizeUrl.search = new URLSearchParams({
    client_key: clientKey,
    response_type: 'code',
    scope: 'user.info.basic,video.publish',
    redirect_uri: redirectUri,
    state,
    disable_auto_auth: '1',
  }).toString()
  const response = NextResponse.redirect(authorizeUrl)
  response.cookies.set(TIKTOK_OAUTH_STATE_COOKIE, state, { ...secureCookieOptions, maxAge: 600 })
  return response
}
