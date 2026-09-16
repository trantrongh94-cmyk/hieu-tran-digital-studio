import { Header } from '@/components/Header'
import { HeroSection } from '@/components/HeroSection'
import { MediaAutomationSection } from '@/components/MediaAutomationSection'
import { ServicesSection } from '@/components/ServicesSection'
import { ContactSection, Footer } from '@/components/ContactSection'

export default function Home() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Header />
      <HeroSection />
      <ServicesSection />
      <MediaAutomationSection />
      <ContactSection />
      <Footer />
    </main>
  )
}
