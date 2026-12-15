import React, { useRef } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'
import { StaffLoginFormCard } from '../components/auth/StaffLoginFormCard'
import { MYSUKA_SSO_START_URL } from '../config/portal'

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
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <rect x="28" y="24" width="184" height="132" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
        {/* QR corner frame */}
        <path d="M52 54V42H64M104 42H116V54M52 94V106H64M104 106H116V94" fill="none" stroke="#155E38" strokeWidth="2.5" />
        <rect x="68" y="58" width="12" height="12" fill="#14261B" />
        <rect x="88" y="58" width="12" height="12" fill="#155E38" />
        <rect x="68" y="78" width="12" height="12" fill="#155E38" />
        <rect x="88" y="78" width="12" height="12" fill="#E4F1E8" stroke="#155E38" strokeWidth="1.5" />
        {/* Quick form lines */}
        <rect x="134" y="46" width="56" height="8" fill="#E4F1E8" />
        <rect x="134" y="64" width="44" height="6" fill="#E2E8F0" />
        <rect x="134" y="78" width="56" height="6" fill="#E2E8F0" />
        <rect x="134" y="96" width="56" height="16" fill="#155E38" />
        <path d="M52 132H190" stroke="#E2E8F0" strokeWidth="1.5" />
        <circle cx="60" cy="144" r="3" fill="#155E38" />
        <rect x="70" y="141" width="68" height="6" fill="#CBD5E1" />
      </svg>
    )
  }
  if (index === '02') {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        {/* Left: Hilang */}
        <rect x="24" y="36" width="68" height="108" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
        <rect x="34" y="48" width="48" height="38" fill="#E4F1E8" />
        <circle cx="58" cy="67" r="10" fill="none" stroke="#155E38" strokeWidth="1.75" />
        <rect x="34" y="96" width="48" height="6" fill="#CBD5E1" />
        <rect x="34" y="108" width="34" height="6" fill="#E2E8F0" />
        {/* Right: Temuan */}
        <rect x="148" y="36" width="68" height="108" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
        <rect x="158" y="48" width="48" height="38" fill="#E4F1E8" />
        <circle cx="182" cy="67" r="10" fill="#155E38" />
        <rect x="158" y="96" width="48" height="6" fill="#CBD5E1" />
        <rect x="158" y="108" width="38" height="6" fill="#E2E8F0" />
        {/* Match connector */}
        <line x1="92" y1="90" x2="148" y2="90" stroke="#155E38" strokeWidth="1.5" strokeDasharray="3 3" />
        <rect x="108" y="78" width="24" height="24" fill="#155E38" />
        <path d="M115 90L119 94L126 86" fill="none" stroke="#FFFFFF" strokeWidth="2" />
      </svg>
    )
  }
  if (index === '03') {
    return (
      <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
        <rect x="28" y="28" width="184" height="124" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
        {/* Challenge rows */}
        <rect x="44" y="48" width="16" height="16" fill="#E4F1E8" stroke="#155E38" strokeWidth="1.5" />
        <path d="M48 56L51 59L57 53" fill="none" stroke="#155E38" strokeWidth="1.75" />
        <rect x="68" y="52" width="60" height="8" fill="#14261B" />
        <rect x="44" y="78" width="16" height="16" fill="#E4F1E8" stroke="#155E38" strokeWidth="1.5" />
        <path d="M48 86L51 89L57 83" fill="none" stroke="#155E38" strokeWidth="1.75" />
        <rect x="68" y="82" width="52" height="8" fill="#CBD5E1" />
        <rect x="44" y="112" width="84" height="20" fill="#155E38" />
        {/* Divider & QR Ticket */}
        <line x1="142" y1="36" x2="142" y2="144" stroke="#E2E8F0" strokeWidth="1.5" strokeDasharray="3 3" />
        <rect x="156" y="48" width="40" height="40" fill="#F8FAFC" stroke="#14261B" strokeWidth="1.5" />
        <rect x="162" y="54" width="10" height="10" fill="#14261B" />
        <rect x="180" y="54" width="10" height="10" fill="#155E38" />
        <rect x="162" y="72" width="10" height="10" fill="#155E38" />
        <rect x="180" y="72" width="10" height="10" fill="#14261B" />
        <rect x="156" y="102" width="40" height="10" fill="#E4F1E8" />
        <rect x="156" y="120" width="28" height="6" fill="#CBD5E1" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 240 180" className="h-full w-full" aria-hidden="true">
      {/* ID / Sensitive card */}
      <rect x="36" y="34" width="168" height="112" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="52" y="52" width="44" height="54" fill="#E4F1E8" />
      {/* Blurred/redacted blocks */}
      <rect x="58" y="62" width="32" height="34" fill="#155E38" fillOpacity="0.22" />
      <rect x="108" y="54" width="76" height="10" fill="#CBD5E1" />
      <rect x="108" y="72" width="60" height="10" fill="#E2E8F0" />
      <rect x="108" y="90" width="70" height="10" fill="#E2E8F0" />
      {/* Shield / Lock badge */}
      <rect x="152" y="104" width="40" height="34" fill="#14261B" />
      <path d="M166 118V114C166 110.7 168.7 108 172 108C175.3 108 178 110.7 178 114V118" fill="none" stroke="#FFFFFF" strokeWidth="1.75" />
      <rect x="163" y="118" width="18" height="13" fill="#155E38" stroke="#FFFFFF" strokeWidth="1.5" />
    </svg>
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
  const emailInputRef = useRef<HTMLInputElement | null>(null)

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
    <div className="min-h-screen bg-[#F8FAFC] text-[#14261B] font-sans antialiased selection:bg-[#E4F1E8] selection:text-[#0F4A2C]">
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
            <p className="mb-3 text-xs font-semibold text-[#E4F1E8]">
              UIN Sunan Kalijaga Yogyakarta
            </p>
            <h1 className="text-3xl font-medium leading-[1.15] tracking-[-0.03em] text-white sm:text-5xl">
              SukaKetemu membantu civitas dan petugas Pos Satpam mencatat, mencocokkan, dan
              mengembalikan barang hilang secara terstruktur.
            </h1>

            <div className="my-7 h-px w-full bg-white/25" />

            <div className="flex flex-wrap items-center gap-5">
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
            <div className="lg:col-span-4">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true" className="inline-block h-2.5 w-2.5 bg-[#C59B27]" />
                <span className="text-xs font-semibold text-white/75">Tentang Sistem</span>
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-10">
              <p className="text-2xl font-normal leading-[1.35] tracking-[-0.02em] text-white sm:text-4xl">
                Sistem pelaporan barang hilang berbasis lokasi nyata untuk civitas dan petugas di
                lingkungan UIN Sunan Kalijaga Yogyakarta.
              </p>

              <div className="grid grid-cols-1 gap-6 border border-white/15 bg-white/[0.03] p-6 sm:grid-cols-3 sm:p-8 rounded-none">
                <div>
                  <p className="text-xs font-semibold text-[#E4F1E8]/80">Cakupan Area</p>
                  <p className="mt-2 text-sm font-medium text-white">
                    Gedung Kuliah, Area Kampus &amp; Pos Satpam
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                  <p className="text-xs font-semibold text-[#E4F1E8]/80">Peran Operasional</p>
                  <p className="mt-2 text-sm font-medium text-white">
                    Petugas Pos Satpam &amp; Admin Kampus
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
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
            <div className="lg:col-span-6">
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

            <div className="lg:col-span-6">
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
            <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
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
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-none border border-[#E2E8F0] bg-[#F8FAFC]">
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
            <div className="relative z-10 max-w-3xl">
              <p className="mb-3 text-xs font-semibold text-[#E4F1E8]">Prinsip Operasional</p>
              <h2 className="text-3xl font-medium tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl">
                Amanah di setiap temuan.
              </h2>
            </div>
          </div>

          <div className="mx-auto max-w-7xl px-6 py-20 sm:px-10 sm:py-24">
            <div className="mb-10">
              <p className="text-xs font-semibold text-[#155E38]">Alur Tugas Petugas</p>
              <h3 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-[#14261B] sm:text-4xl">
                Tiga Tahap Penanganan di Pos
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-[#E2E8F0] divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
              {OPERATIONAL_STEPS.map((item) => (
                <div key={item.step} className="py-8 md:px-8 md:first:pl-0 md:last:pr-0">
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
      <footer className="bg-[#14261B] text-white pt-16 pb-10 sm:pt-24 sm:pb-12">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="border-b border-white/15 pb-10 sm:pb-14">
            <div className="flex items-center gap-3">
              <SukaKetemuLogo className="h-8 w-10" decorative />
              <span className="text-xs font-medium text-white/75">
                UIN Sunan Kalijaga Yogyakarta
              </span>
            </div>
            <p className="mt-8 text-[14vw] sm:text-[13vw] lg:text-[148px] font-medium leading-[0.88] tracking-[-0.04em] text-white select-none">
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
