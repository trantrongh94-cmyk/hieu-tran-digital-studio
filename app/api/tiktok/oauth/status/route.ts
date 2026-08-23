import { NextResponse } from 'next/server'
import { getCurrentTikTokSessionId } from '@/lib/tiktok/session'
import { tiktokTokenStore } from '@/lib/tiktok/token-store'
import { TikTokTokenStoreUnavailableError } from '@/lib/tiktok/redis'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET() {
  const sessionId = await getCurrentTikTokSessionId()
  if (!sessionId) {
    return NextResponse.json({ connected: false }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
  }

  try {
    const token = await tiktokTokenStore.getBySession(sessionId)
    return NextResponse.json(token ? { connected: true, scope: token.scope } : { connected: false }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
  } catch (error) {
    if (error instanceof TikTokTokenStoreUnavailableError) {
      return NextResponse.json({ error: { code: 'token_store_unavailable', message: 'TikTok connection storage is temporarily unavailable.' } }, { status: 503, headers: { 'Cache-Control': 'no-store, max-age=0' } })
    }
    return NextResponse.json({ error: { code: 'tiktok_oauth_error', message: 'TikTok connection could not be checked.' } }, { status: 500, headers: { 'Cache-Control': 'no-store, max-age=0' } })
  }
}
