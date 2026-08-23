import { cookies } from 'next/headers'

export const TIKTOK_SESSION_COOKIE = 'ht_tiktok_session'
export const TIKTOK_OAUTH_STATE_COOKIE = 'ht_tiktok_oauth_state'

export const secureCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

export async function getCurrentTikTokSessionId() {
  return (await cookies()).get(TIKTOK_SESSION_COOKIE)?.value
}
