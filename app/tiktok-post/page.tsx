import type { Metadata } from 'next'

import { Footer } from '@/components/ContactSection'
import { Header } from '@/components/Header'
import { TikTokPostForm } from '@/components/TikTokPostForm'
import { legalConfig } from '@/lib/legal-config'

export const metadata: Metadata = {
  title: 'Post to TikTok | Hieu Tran Media Automation',
  description:
    'Prepare a TikTok Direct Post with video, caption, privacy and interaction settings.',
  alternates: {
    canonical: `${legalConfig.websiteUrl}/tiktok-post`,
  },
}

export default function TikTokPostPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Header />
      <TikTokPostForm />
      <Footer />
    </main>
  )
}
