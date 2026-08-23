import { NextResponse } from 'next/server'
import { getCurrentTikTokSessionId } from '@/lib/tiktok/session'
import { tiktokTokenStore } from '@/lib/tiktok/token-store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET() {
  const sessionId = await getCurrentTikTokSessionId()
  const token = sessionId ? await tiktokTokenStore.getBySession(sessionId).catch(() => null) : null
  return NextResponse.json(token ? { connected: true, scope: token.scope } : { connected: false }, { headers: { 'Cache-Control': 'no-store, max-age=0' } })
}
