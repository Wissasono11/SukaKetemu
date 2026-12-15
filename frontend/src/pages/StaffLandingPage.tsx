import React, { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowUpRight, Check, Lock, MapPin, QrCode, ScanSearch, ShieldCheck } from 'lucide-react'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'
import { StaffLoginFormCard } from '../components/auth/StaffLoginFormCard'
import { MYSUKA_SSO_START_URL } from '../config/portal'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1920&q=80'
const BREAK_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1920&q=80'

const PILLARS = [
  {
    index: '01',
    title: 'Lapor Cepat',
    subtitle: 'Pelaporan < 60 Detik',
    description:
      'Catat barang hilang maupun temuan berdasarkan gedung, ruangan, dan titik QR lokasi kampus tanpa formulir berbelit.',
  },
  {
    index: '02',
    title: 'Cocok-AI Multimodal',
    subtitle: 'Pencocokan Foto & Deskripsi',
    description:
      'Mesin pencocokan membandingkan karakteristik visual dan deskripsi laporan kehilangan dengan inventaris temuan pos satpam secara otomatis.',
  },
  {
    index: '03',
    title: 'Pos Satpam & Serah Terima QR',
    subtitle: 'Verifikasi Challenge-Response',
    description:
      'Setiap klaim kepemilikan diverifikasi melalui pertanyaan ciri khusus oleh petugas jaga sebelum tiket QR atau OTP serah terima diterbitkan.',
  },
  {
    index: '04',
    title: 'Privasi UU PDP',
    subtitle: 'Perlindungan Data & Auto-Blur',
    description:
      'Foto barang sensitif seperti kartu identitas atau perangkat pribadi disamarkan otomatis pada katalog publik dengan kontrol akses khusus petugas.',
  },
] as const

function PillarIllustration({ index }: { index: (typeof PILLARS)[number]['index'] }) {
  if (index === '01') {
    return (
      <div className="flex h-full flex-col justify-between bg-white p-4 text-left">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
          <span className="text-[11px] font-bold text-[#14261B]">Form Lapor Cepat</span>
          <span className="inline-flex items-center gap-1 bg-[#E4F1E8] px-2 py-0.5 text-[10px] font-semibold text-[#155E38]">
            <QrCode className="h-3 w-3" aria-hidden="true" />
            Scan Lokasi
          </span>
        </div>
        <div className="my-2 space-y-2">
          <div className="flex items-center gap-2 border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#155E38]" aria-hidden="true" />
            <span className="text-[11px] font-medium text-[#14261B]">
              Gedung Kuliah • Ruang 204
            </span>
          </div>
          <div className="flex items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-[#44574B]">
            <span>Barang &amp; Foto</span>
            <span className="font-semibold text-[#155E38]">Siap Kirim</span>
          </div>
        </div>
        <div className="bg-[#155E38] px-3 py-1.5 text-center text-[11px] font-bold text-white">
          Kirim Laporan (&lt; 60 Detik)
        </div>
      </div>
    )
  }

  if (index === '02') {
    return (
      <div className="flex h-full flex-col justify-between bg-white p-4 text-left">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
          <span className="text-[11px] font-bold text-[#14261B]">Cocok-AI Multimodal</span>
          <ScanSearch className="h-3.5 w-3.5 text-[#155E38]" aria-hidden="true" />
        </div>
        <div className="my-2 grid grid-cols-2 gap-2">
          <div className="border border-[#E2E8F0] bg-[#F8FAFC] p-2">
            <p className="text-[10px] font-semibold text-[#44574B]">Laporan Hilang</p>
            <p className="mt-1 text-[11px] font-bold text-[#14261B]">Dompet Hitam</p>
            <p className="mt-0.5 text-[10px] text-[#44574B]">Area Perpustakaan</p>
          </div>
          <div className="border border-[#155E38]/40 bg-[#E4F1E8]/50 p-2">
            <p className="text-[10px] font-semibold text-[#155E38]">Temuan Pos</p>
            <p className="mt-1 text-[11px] font-bold text-[#14261B]">Dompet Kulit</p>
            <p className="mt-0.5 text-[10px] text-[#44574B]">Disimpan Satpam</p>
          </div>
        </div>
        <div className="flex items-center justify-between border border-[#155E38] bg-[#E4F1E8] px-2.5 py-1.5 text-[11px]">
          <span className="font-semibold text-[#0F4A2C]">Kecocokan Visual &amp; Teks</span>
          <span className="font-bold text-[#155E38]">Kandidat Cocok</span>
        </div>
      </div>
    )
  }

  if (index === '03') {
    return (
      <div className="flex h-full flex-col justify-between bg-white p-4 text-left">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
          <span className="text-[11px] font-bold text-[#14261B]">Verifikasi Pos Satpam</span>
          <ShieldCheck className="h-3.5 w-3.5 text-[#155E38]" aria-hidden="true" />
        </div>
        <div className="my-2 space-y-1.5">
          <div className="flex items-center gap-2 text-[11px] text-[#14261B]">
            <span className="inline-flex h-4 w-4 items-center justify-center bg-[#155E38] text-white">
              <Check className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            <span>Jawaban ciri khusus sesuai</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#14261B]">
            <span className="inline-flex h-4 w-4 items-center justify-center bg-[#155E38] text-white">
              <Check className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
            <span>Identitas pemilik tervalidasi</span>
          </div>
        </div>
        <div className="flex items-center justify-between border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2">
          <div>
            <p className="text-[10px] text-[#44574B]">Tiket Serah Terima</p>
            <p className="text-[11px] font-bold text-[#14261B]">Scan QR / Kode OTP</p>
          </div>
          <QrCode className="h-6 w-6 text-[#14261B]" aria-hidden="true" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col justify-between bg-white p-4 text-left">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
        <span className="text-[11px] font-bold text-[#14261B]">Kepatuhan Privasi UU PDP</span>
        <Lock className="h-3.5 w-3.5 text-[#155E38]" aria-hidden="true" />
      </div>
      <div className="my-2 flex items-center gap-3 border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
        <div className="flex h-12 w-14 shrink-0 items-center justify-center bg-[#14261B]/10 text-[10px] font-bold text-[#44574B] backdrop-blur-sm">
          BLUR
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#14261B]">Foto Publik Disamarkan</p>
          <p className="mt-0.5 text-[10px] leading-snug text-[#44574B]">
            Area kartu identitas &amp; data sensitif diburamkan otomatis.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between bg-[#14261B] px-2.5 py-1.5 text-[10px] font-medium text-white">
        <span>Foto Asli (Bucket Privat)</span>
        <span className="text-[#E4F1E8]">Khusus Petugas</span>
      </div>
    </div>
  )
}

const OPERATIONAL_STEPS = [
  {
    step: '01',
    title: 'Terima & Catat',
    description:
      'Petugas Pos Satpam menerima barang temuan dari civitas, mendokumentasikan foto, serta mencatat lokasi gedung dan waktu penyerahan.',
  },
  {
    step: '02',
    title: 'Verifikasi Klaim',
    description:
      'Saat pemilik mengajukan klaim, petugas memvalidasi kecocokan identitas serta jawaban ciri khusus barang melalui panel operasional.',
  },
  {
    step: '03',
    title: 'Serah Terima QR / OTP',
    description:
      'Petugas memindai tiket QR atau memasukkan kode OTP milik pemilik untuk menutup status barang dan mencatat riwayat serah terima.',
  },
] as const

export const StaffLandingPage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const emailInputRef = useRef<HTMLInputElement | null>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-hero-nav]', {
          y: -10,
          opacity: 0,
          duration: 0.45,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        })
        gsap.from('[data-hero-stagger]', {
          y: 16,
          opacity: 0,
          duration: 0.6,
          stagger: 0.08,
          delay: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        })

        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
          gsap.from(el, {
            y: 20,
            opacity: 0,
            duration: 0.6,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          })
        })

        gsap.utils.toArray<HTMLElement>('[data-reveal-group]').forEach((group) => {
          const items = group.querySelectorAll('[data-reveal-item]')
          if (!items.length) return
          gsap.from(items, {
            y: 20,
            opacity: 0,
            duration: 0.55,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: group,
              start: 'top 84%',
              once: true,
            },
          })
        })
      })
    },
    { scope: containerRef }
  )

  const scrollToLogin = () => {
    const target = document.getElementById('portal-login')
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    window.setTimeout(() => {
      emailInputRef.current?.focus({ preventScroll: true })
    }, 350)
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-[#F8FAFC] text-[#14261B] font-sans antialiased selection:bg-[#E4F1E8] selection:text-[#0F4A2C]"
    >
      {/* Section 1: Full-Bleed Editorial Hero + Transparent Overlay Nav */}
      <header className="relative min-h-[88vh] flex flex-col justify-between overflow-hidden bg-[#14261B]">
        <img
          src={HERO_IMAGE}
          alt="Gedung kampus UIN Sunan Kalijaga Yogyakarta"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#14261B]/85 via-[#14261B]/30 to-[#14261B]/15"
        />

        {/* Transparent Overlay Nav */}
        <nav
          data-hero-nav
          aria-label="Navigasi utama"
          className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6 sm:px-10"
        >
          <a
            href="#top"
            className="inline-flex items-center gap-3 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <SukaKetemuLogo className="h-8 w-10" decorative />
            <span className="text-base font-semibold tracking-[-0.02em]">SukaKetemu</span>
          </a>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-white/90">
            <a
              href="#tentang"
              className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Tentang
            </a>
            <a
              href="#pilar"
              className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Pilar
            </a>
            <a
              href="#alur"
              className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Alur Tugas
            </a>
          </div>

          <button
            type="button"
            onClick={scrollToLogin}
            className="inline-flex min-h-[42px] items-center justify-center rounded-none bg-[#155E38] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F4A2C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Masuk Petugas
          </button>
        </nav>

        {/* Bottom-left Editorial Intro */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-12 pt-24 sm:px-10 sm:pb-16">
          <div className="max-w-2xl">
            <p data-hero-stagger className="mb-3 text-xs font-semibold text-[#E4F1E8]">
              UIN Sunan Kalijaga Yogyakarta
            </p>
            <h1
              data-hero-stagger
              className="text-3xl font-medium leading-[1.15] tracking-[-0.03em] text-white sm:text-5xl"
            >
              SukaKetemu membantu civitas dan petugas Pos Satpam mencatat, mencocokkan, dan
              mengembalikan barang hilang secara terstruktur.
            </h1>

            <div data-hero-stagger className="my-7 h-px w-full bg-white/25" />

            <div data-hero-stagger className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={scrollToLogin}
                className="inline-flex min-h-[46px] items-center rounded-none bg-white px-6 py-3 text-xs font-bold text-[#14261B] transition-colors hover:bg-[#E4F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Masuk Operasional
              </button>

              <a
                href={MYSUKA_SSO_START_URL}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-white/90 underline underline-offset-4 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Civitas? Masuk My-SUKA</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* Section 2: Dark Statement Band */}
        <section id="tentang" className="bg-[#14261B] text-white py-20 sm:py-28">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 sm:px-10 lg:grid-cols-12 lg:gap-10">
            <div data-reveal className="lg:col-span-4">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true" className="inline-block h-2.5 w-2.5 bg-[#C59B27]" />
                <span className="text-xs font-semibold text-white/75">Tentang Sistem</span>
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-10">
              <p
                data-reveal
                className="text-2xl font-normal leading-[1.35] tracking-[-0.02em] text-white sm:text-4xl"
              >
                Sistem pelaporan barang hilang berbasis lokasi nyata untuk civitas dan petugas di
                lingkungan UIN Sunan Kalijaga Yogyakarta.
              </p>

              <div
                data-reveal-group
                className="grid grid-cols-1 gap-6 border border-white/15 bg-white/[0.03] p-6 sm:grid-cols-3 sm:p-8 rounded-none"
              >
                <div data-reveal-item>
                  <p className="text-xs font-semibold text-[#E4F1E8]/80">Cakupan Area</p>
                  <p className="mt-2 text-sm font-medium text-white">
                    Gedung Kuliah, Area Kampus &amp; Pos Satpam
                  </p>
                </div>
                <div
                  data-reveal-item
                  className="border-t border-white/15 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6"
                >
                  <p className="text-xs font-semibold text-[#E4F1E8]/80">Peran Operasional</p>
                  <p className="mt-2 text-sm font-medium text-white">
                    Petugas Pos Satpam &amp; Admin Kampus
                  </p>
                </div>
                <div
                  data-reveal-item
                  className="border-t border-white/15 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6"
                >
                  <p className="text-xs font-semibold text-[#E4F1E8]/80">Standar Serah Terima</p>
                  <p className="mt-2 text-sm font-medium text-white">
                    Verifikasi Ciri Khusus, QR &amp; Kode OTP
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Editorial Split + Portal Operasional Login */}
        <section id="portal-login" className="bg-white py-20 sm:py-28 border-b border-[#E2E8F0]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-12 px-6 sm:px-10 lg:grid-cols-12 lg:gap-16">
            <div data-reveal className="lg:col-span-6">
              <p className="mb-3 text-xs font-semibold text-[#155E38]">
                Akses Petugas Terotorisasi
              </p>
              <h2 className="text-5xl font-medium leading-none tracking-[-0.03em] text-[#14261B] lg:text-7xl">
                Portal Operasional
              </h2>
              <p className="mt-6 max-w-md text-base leading-relaxed text-[#44574B]">
                Masuk menggunakan akun operasional kampus untuk mengelola inventaris barang temuan,
                memverifikasi klaim kepemilikan, dan mencatat serah terima di Pos Satpam kampus.
              </p>
              <p className="mt-8 max-w-md border-t border-[#E2E8F0] pt-4 text-xs leading-relaxed text-[#44574B]">
                Mahasiswa dan dosen yang ingin melaporkan kehilangan atau melacak barang dapat masuk
                melalui portal My-SUKA.
              </p>
            </div>

            <div data-reveal className="lg:col-span-6">
              <StaffLoginFormCard
                variant="editorial"
                showMySukaLink
                emailInputRef={emailInputRef}
              />
            </div>
          </div>
        </section>

        {/* Section 4: 4 Pillars */}
        <section id="pilar" className="bg-[#F8FAFC] py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-6 sm:px-10">
            <div
              data-reveal
              className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
            >
              <div>
                <p className="text-xs font-semibold text-[#155E38]">Arsitektur Layanan</p>
                <h2 className="mt-2 text-3xl font-medium tracking-[-0.03em] text-[#14261B] sm:text-5xl">
                  Empat Pilar SukaKetemu
                </h2>
              </div>
              <p className="max-w-sm text-sm text-[#44574B]">
                Dirancang untuk mempercepat temu kembali barang sekaligus menjaga ketertiban arsip
                dan privasi pemilik.
              </p>
            </div>

            <div>
              {PILLARS.map((pillar) => (
                <article
                  key={pillar.index}
                  data-reveal
                  className="grid grid-cols-1 gap-8 border-t border-[#E2E8F0] py-12 lg:grid-cols-12 lg:items-center lg:gap-10"
                >
                  <div className="lg:col-span-5 flex items-baseline gap-6">
                    <span
                      aria-hidden="true"
                      className="tabular-nums text-7xl font-light leading-none tracking-tighter text-[#E2E8F0] sm:text-8xl lg:text-[120px]"
                    >
                      {pillar.index}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-[#155E38]">{pillar.subtitle}</p>
                      <h3 className="mt-1.5 text-2xl font-medium tracking-[-0.02em] text-[#14261B] sm:text-3xl">
                        {pillar.title}
                      </h3>
                    </div>
                  </div>

                  <div className="lg:col-span-4">
                    <p className="text-sm leading-relaxed text-[#44574B] sm:text-base">
                      {pillar.description}
                    </p>
                  </div>

                  <div className="lg:col-span-3">
                    <div className="min-h-[190px] w-full overflow-hidden rounded-none border border-[#E2E8F0] bg-white">
                      <PillarIllustration index={pillar.index} />
                    </div>
                  </div>
                </article>
              ))}
              <div className="border-t border-[#E2E8F0]" />
            </div>
          </div>
        </section>

        {/* Section 5: Full-Bleed Break Banner + 3 Operational Steps */}
        <section id="alur" className="bg-white">
          <div className="relative flex min-h-[44vh] items-center justify-center overflow-hidden bg-[#14261B] px-6 py-20 text-center">
            <img
              src={BREAK_BANNER_IMAGE}
              alt="Ruang kerja operasional dan koordinasi kampus"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-[#14261B]/65" />
            <div data-reveal className="relative z-10 max-w-3xl">
              <p className="mb-3 text-xs font-semibold text-[#E4F1E8]">Prinsip Operasional</p>
              <h2 className="text-3xl font-medium tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl">
                Amanah di setiap temuan.
              </h2>
            </div>
          </div>

          <div className="mx-auto max-w-7xl px-6 py-20 sm:px-10 sm:py-24">
            <div data-reveal className="mb-10">
              <p className="text-xs font-semibold text-[#155E38]">Alur Tugas Petugas</p>
              <h3 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-[#14261B] sm:text-4xl">
                Tiga Tahap Penanganan di Pos
              </h3>
            </div>

            <div
              data-reveal-group
              className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-[#E2E8F0] divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]"
            >
              {OPERATIONAL_STEPS.map((item) => (
                <div
                  key={item.step}
                  data-reveal-item
                  className="py-8 md:px-8 md:first:pl-0 md:last:pr-0"
                >
                  <span className="tabular-nums text-xs font-bold text-[#155E38]">
                    {item.step}
                  </span>
                  <h4 className="mt-3 text-xl font-medium tracking-[-0.02em] text-[#14261B]">
                    {item.title}
                  </h4>
                  <p className="mt-3 text-sm leading-relaxed text-[#44574B]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Section 6: Dark Editorial Footer */}
      <footer className="bg-[#14261B] text-white pt-16 pb-10 sm:pt-24 sm:pb-12 overflow-hidden">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="border-b border-white/15 pb-10 sm:pb-14">
            <div className="flex items-center gap-3">
              <SukaKetemuLogo className="h-8 w-10" decorative />
              <span className="text-xs font-medium text-white/75">
                UIN Sunan Kalijaga Yogyakarta
              </span>
            </div>
            <p
              data-reveal
              className="mt-8 text-center text-[15.5vw] sm:text-[15vw] lg:text-[196px] font-medium leading-[0.86] tracking-[-0.04em] text-white/20 select-none"
            >
              SukaKetemu
            </p>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-4 text-xs text-white/60 sm:flex-row">
            <span>Sistem Manajemen Barang Hilang &amp; Temuan Kampus</span>
            <span>Portal Operasional Pos Satpam &amp; Admin</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default StaffLandingPage
