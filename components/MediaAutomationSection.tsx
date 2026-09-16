import Link from 'next/link'
import { ArrowRight, CheckCircle2, Cpu, Send, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'

const tiktokFeatures = [
  'Connect your own TikTok account',
  'Upload and preview your own video',
  'Configure caption and privacy',
  'Configure comments, Duet and Stitch',
  'Review publishing settings before posting',
]

export function MediaAutomationSection() {
  return (
    <section
      id="automation"
      className="relative overflow-hidden border-y border-border bg-secondary/20 px-4 py-20 sm:px-6 lg:px-8"
    >
      <div className="pointer-events-none absolute inset-0 opacity-70">
        <div className="absolute -left-24 top-16 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-primary">
            <Cpu className="h-4 w-4" />
            Hieu Tran Media Automation
          </div>

          <h2 className="mt-5 max-w-2xl text-pretty text-3xl font-bold leading-tight text-foreground md:text-5xl">
            Tự động hóa &amp; xuất bản nội dung cho nhà sáng tạo
          </h2>

          <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
            Hieu Tran Media Automation là nền tảng hỗ trợ nhà sáng tạo kết nối
            tài khoản mạng xã hội của chính họ, chuẩn bị nội dung và quản lý quy
            trình xuất bản từ một giao diện tập trung.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="font-semibold">
              <Link href="/automation">
                Tìm hiểu Hieu Tran Media Automation
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-accent/50 bg-background/50 font-semibold hover:bg-accent/15">
              <Link href="/tiktok-post">
                Đăng video lên TikTok
                <Send className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <article className="overflow-hidden rounded-3xl border border-primary/30 bg-card/85 shadow-[0_24px_80px_rgba(0,0,0,0.22)]">
          <div className="border-b border-border bg-gradient-to-r from-primary/15 via-card to-accent/10 px-6 py-6 sm:px-8">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-accent/30 bg-accent/15">
                <Send className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">TikTok integration</p>
                <h3 className="mt-1 text-2xl font-bold text-foreground">TikTok Content Publishing</h3>
              </div>
            </div>
            <p className="mt-5 leading-7 text-muted-foreground">
              Kết nối tài khoản TikTok của bạn, chọn video, kiểm tra thông tin
              creator, thiết lập caption, quyền riêng tư và các tùy chọn tương
              tác trước khi gửi nội dung.
            </p>
          </div>

          <div className="px-6 py-6 sm:px-8">
            <ul className="space-y-3">
              {tiktokFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-3 text-sm leading-6 text-foreground/90">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <div className="mt-7 flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/8 p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="text-sm leading-6 text-muted-foreground">
                Bạn kết nối và ủy quyền tài khoản TikTok của chính mình qua quy
                trình xác thực chính thức của nền tảng.
              </p>
            </div>
          </div>
        </article>
      </div>
    </section>
  )
}
