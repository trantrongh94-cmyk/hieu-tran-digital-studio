import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle2,
  CircleUserRound,
  FileVideo2,
  ListChecks,
  Send,
  ShieldCheck,
  Upload,
} from 'lucide-react'

import { Footer } from '@/components/ContactSection'
import { Header } from '@/components/Header'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Hieu Tran Media Automation | Hiếu Trần',
  description:
    'Automation and content publishing tools for creators, including TikTok account connection, video preparation and publishing workflows.',
}

const tiktokCapabilities = [
  'Connect and authorize your own TikTok account',
  'Load creator account information',
  'Select and preview a video',
  'Enter caption and hashtags',
  'Select privacy options provided by TikTok',
  'Configure Comment, Duet and Stitch when available',
  'Review commercial content disclosure settings',
  'Confirm publishing settings',
  'Upload content through the TikTok integration',
  'Track publishing status',
]

const workflowSteps = [
  {
    number: '01',
    title: 'Connect',
    description: 'Connect and authorize your TikTok account.',
    icon: CircleUserRound,
  },
  {
    number: '02',
    title: 'Prepare',
    description: 'Select your video and prepare publishing information.',
    icon: FileVideo2,
  },
  {
    number: '03',
    title: 'Review',
    description: 'Review creator information, privacy and interaction settings.',
    icon: ListChecks,
  },
  {
    number: '04',
    title: 'Publish',
    description: 'Submit the content through the TikTok publishing integration.',
    icon: Upload,
  },
]

export default function AutomationPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Header />

      <section className="relative overflow-hidden border-b border-border px-4 pb-20 pt-32 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(rgba(96,165,250,.3) 1px,transparent 1px),linear-gradient(90deg,rgba(96,165,250,.3) 1px,transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
        <div className="pointer-events-none absolute -right-28 top-16 h-96 w-96 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 left-1/4 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative mx-auto max-w-5xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">
            <Send className="h-4 w-4" />
            Hieu Tran Media Automation
          </div>
          <h1 className="mx-auto mt-6 max-w-4xl text-balance text-4xl font-bold leading-tight text-foreground md:text-6xl">
            Automation &amp; Content Publishing Tools for Creators
          </h1>
          <p className="mx-auto mt-6 max-w-3xl text-lg leading-8 text-muted-foreground">
            Nền tảng hỗ trợ nhà sáng tạo quản lý quy trình nội dung, kết nối các
            tài khoản do chính họ sở hữu hoặc ủy quyền và sử dụng các công cụ
            xuất bản nội dung.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="font-semibold">
              <Link href="/tiktok-post">
                Mở công cụ đăng TikTok
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-accent/50 bg-background/55 font-semibold hover:bg-accent/15">
              <Link href="/#contact">Liên hệ hỗ trợ</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="lg:sticky lg:top-28">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">About</p>
            <h2 className="mt-4 text-3xl font-bold leading-tight text-foreground md:text-4xl">
              Hieu Tran Media Automation là gì?
            </h2>
          </div>
          <div className="rounded-3xl border border-border bg-card/70 p-6 shadow-[0_20px_70px_rgba(0,0,0,0.14)] sm:p-8">
            <p className="text-lg leading-8 text-muted-foreground">
              Hieu Tran Media Automation là một sản phẩm thuộc website Hiếu
              Trần, dành cho nhà sáng tạo muốn chuẩn bị và xuất bản nội dung từ
              một quy trình rõ ràng hơn. Công cụ được thiết kế để người dùng
              làm việc với các tài khoản mạng xã hội do chính họ sở hữu hoặc đã
              được ủy quyền hợp lệ.
            </p>
            <p className="mt-5 leading-8 text-muted-foreground">
              Sản phẩm tập trung vào việc hỗ trợ creator kiểm tra thông tin,
              chuẩn bị nội dung và xác nhận cài đặt trước khi gửi nội dung qua
              các tích hợp nền tảng có sẵn.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-secondary/25 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">TikTok integration</p>
            <h2 className="mt-4 text-3xl font-bold leading-tight text-foreground md:text-4xl">
              TikTok Content Publishing
            </h2>
            <p className="mt-5 text-lg leading-8 text-muted-foreground">
              Chuẩn bị nội dung và sử dụng các thiết lập do TikTok cung cấp
              trước khi gửi video qua tích hợp xuất bản TikTok.
            </p>
          </div>

          <div className="mt-10 grid gap-3 sm:grid-cols-2">
            {tiktokCapabilities.map((capability) => (
              <div
                key={capability}
                className="flex items-start gap-3 rounded-2xl border border-border bg-card/70 p-4 transition-colors hover:border-primary/45"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                <p className="text-sm leading-6 text-foreground/90">{capability}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">How it works</p>
            <h2 className="mt-4 text-3xl font-bold leading-tight text-foreground md:text-4xl">
              A clear publishing workflow
            </h2>
          </div>

          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {workflowSteps.map((step) => {
              const Icon = step.icon
              return (
                <li key={step.number} className="relative rounded-2xl border border-border bg-card/65 p-6">
                  <span className="text-xs font-bold tracking-[0.2em] text-primary">{step.number}</span>
                  <div className="mt-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 text-xl font-bold text-foreground">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.description}</p>
                </li>
              )
            })}
          </ol>

          <div className="mt-10 text-center">
            <Button asChild size="lg" className="font-semibold">
              <Link href="/tiktok-post">
                Open TikTok Publishing Tool
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="border-y border-primary/20 bg-primary/7 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/35 bg-primary/12 text-primary">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">Creator ownership &amp; authorization</p>
            <h2 className="mt-4 text-3xl font-bold leading-tight text-foreground md:text-4xl">
              Your account, your authorization
            </h2>
            <div className="mt-5 space-y-3 text-lg leading-8 text-muted-foreground">
              <p>Users connect and authorize their own TikTok accounts.</p>
              <p>Hieu Tran Media Automation does not require users to share their TikTok passwords with the website.</p>
              <p>TikTok authorization is handled through the official account authorization flow.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-2">
          <article className="rounded-3xl border border-border bg-card/70 p-7 sm:p-8">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">Support</p>
            <h2 className="mt-4 text-2xl font-bold text-foreground">Cần hỗ trợ?</h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              Liên hệ Hiếu Trần để được hỗ trợ về nhu cầu triển khai và sử dụng
              sản phẩm.
            </p>
            <a
              href="mailto:trantrongh94@gmail.com"
              className="mt-5 inline-block font-semibold text-accent transition hover:text-primary"
            >
              trantrongh94@gmail.com
            </a>
            <div className="mt-6">
              <Button asChild variant="outline" className="border-accent/50 bg-background/45 hover:bg-accent/15">
                <Link href="/#contact">Liên hệ</Link>
              </Button>
            </div>
          </article>

          <article className="rounded-3xl border border-border bg-card/70 p-7 sm:p-8">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">Legal</p>
            <h2 className="mt-4 text-2xl font-bold text-foreground">Privacy &amp; terms</h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              By using Hieu Tran Media Automation, users can review our Privacy
              Policy and Terms of Service.
            </p>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
              <Link href="/privacy-policy" className="text-accent transition hover:text-primary">
                Privacy Policy <ArrowRight className="ml-1 inline h-4 w-4" />
              </Link>
              <Link href="/terms-of-service" className="text-accent transition hover:text-primary">
                Terms of Service <ArrowRight className="ml-1 inline h-4 w-4" />
              </Link>
            </div>
          </article>
        </div>
      </section>

      <Footer />
    </main>
  )
}
