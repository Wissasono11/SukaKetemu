import React, { useRef } from 'react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'
import { StaffLoginFormCard } from '../components/auth/StaffLoginFormCard'
import { MYSUKA_DASHBOARD_URL, MYSUKA_SSO_START_URL } from '../config/portal'

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1920&q=80'
const BREAK_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1920&q=80'

const PILLARS = [
  {
    index: '01',
    title: 'Lapor Cepat',
    subtitle: 'Pelaporan < 60 Detik',
    description:
      'Catat barang hilang maupun temuan secara presisi berdasarkan gedung, ruangan, dan titik QR lokasi di lingkungan FST tanpa formulir yang berbelit.',
    image:
      'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=900&q=80',
    alt: 'Ilustrasi pelaporan cepat barang hilang melalui perangkat seluler di kampus',
  },
  {
    index: '02',
    title: 'Cocok-AI Multimodal',
    subtitle: 'Pencocokan Foto & Deskripsi',
    description:
      'Mesin pencocokan membandingkan karakteristik visual dan deskripsi laporan kehilangan dengan inventaris temuan pos satpam secara otomatis.',
    image:
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
    alt: 'Tampilan analisis pencocokan data multimodal barang hilang dan temuan',
  },
  {
    index: '03',
    title: 'Pos Satpam & Serah Terima QR',
    subtitle: 'Verifikasi Challenge-Response',
    description:
      'Setiap klaim kepemilikan diverifikasi melalui pertanyaan ciri khusus oleh petugas jaga sebelum tiket QR atau OTP serah terima diterbitkan.',
    image:
      'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80',
    alt: 'Ruang layanan pos operasional dan serah terima barang di gedung fakultas',
  },
  {
    index: '04',
    title: 'Privasi UU PDP',
    subtitle: 'Perlindungan Data & Auto-Blur',
    description:
      'Foto barang sensitif seperti kartu identitas atau perangkat pribadi disamarkan otomatis pada katalog publik dengan kontrol akses khusus petugas.',
    image:
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80',
    alt: 'Arsitektur gedung modern yang melambangkan keamanan dan tata kelola privasi data',
  },
] as const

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
          alt="Gedung arsitektur kampus Fakultas Sains dan Teknologi UIN Sunan Kalijaga"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#14261B]/90 via-[#14261B]/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#14261B]/65 to-transparent"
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
            className="inline-flex min-h-[42px] items-center justify-center rounded-none bg-[#155E38] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#0F4A2C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Masuk Petugas
          </button>
        </nav>

        {/* Bottom-left Editorial Intro */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-12 pt-24 sm:px-10 sm:pb-16">
          <div className="max-w-2xl">
            <p className="mb-4 font-mono text-xs uppercase tracking-[0.16em] text-[#C59B27]">
              FST • UIN Sunan Kalijaga Yogyakarta
            </p>
            <h1 className="text-3xl font-medium leading-[1.15] tracking-[-0.03em] text-white sm:text-5xl">
              SukaKetemu membantu civitas dan petugas Pos Satpam mencatat, mencocokkan, dan
              mengembalikan barang hilang secara terstruktur.
            </h1>

            <div className="my-7 h-px w-full bg-white/30" />

            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={scrollToLogin}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-none bg-white px-6 py-3 text-xs font-bold uppercase tracking-[0.08em] text-[#14261B] transition-colors hover:bg-[#E4F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Masuk Operasional</span>
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <a
                href={MYSUKA_SSO_START_URL}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-white/85 underline underline-offset-4 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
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
            <div className="lg:col-span-4 flex flex-col justify-between gap-8">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 bg-[#C59B27]"
                />
                <span className="font-mono text-xs uppercase tracking-[0.16em] text-white/70">
                  00 / Tentang Sistem
                </span>
              </div>
              <div
                aria-hidden="true"
                className="hidden lg:grid grid-cols-2 gap-px w-20 h-20 border border-white/20 p-2"
              >
                <div className="bg-[#155E38]" />
                <div className="border border-white/20" />
                <div className="border border-white/20" />
                <div className="bg-white/10" />
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-10">
              <p className="text-2xl font-normal leading-[1.35] tracking-[-0.02em] text-white sm:text-4xl">
                Sistem pelaporan barang hilang yang tenang, akuntabel, dan berbasis lokasi nyata
                di lingkungan Fakultas Sains &amp; Teknologi UIN Sunan Kalijaga.
              </p>

              <div className="grid grid-cols-1 gap-6 border border-white/15 bg-white/[0.03] p-6 sm:grid-cols-3 sm:p-8 rounded-none">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C59B27]">
                    Cakupan Area
                  </p>
                  <p className="mt-2 text-sm font-medium text-white">
                    Gedung Kuliah, Lab Terpadu &amp; Pos Satpam FST
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C59B27]">
                    Peran Operasional
                  </p>
                  <p className="mt-2 text-sm font-medium text-white">
                    Petugas Pos Satpam &amp; Admin Fakultas
                  </p>
                </div>
                <div className="border-t border-white/15 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C59B27]">
                    Standar Serah Terima
                  </p>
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
              <p className="mb-4 font-mono text-xs uppercase tracking-[0.16em] text-[#155E38]">
                Akses Petugas Terotorisasi
              </p>
              <h2 className="text-5xl font-medium leading-none tracking-[-0.03em] text-[#14261B] lg:text-7xl">
                Portal Operasional
              </h2>
              <p className="mt-6 max-w-md text-base leading-relaxed text-[#44574B]">
                Masuk menggunakan akun operasional kampus untuk mengelola inventaris barang temuan,
                memverifikasi klaim kepemilikan, dan mencatat serah terima di Pos Satpam FST.
              </p>
              <div className="mt-8 border-l-2 border-[#C59B27] pl-4 text-xs leading-relaxed text-[#44574B]">
                Mahasiswa dan dosen yang ingin melaporkan kehilangan atau melacak barang dapat masuk
                melalui portal My-SUKA.
              </div>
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
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#155E38]">
                  Arsitektur Layanan
                </p>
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
                      className="font-mono text-7xl font-light leading-none tracking-tighter text-[#E2E8F0] sm:text-8xl lg:text-[120px]"
                    >
                      {pillar.index}
                    </span>
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#155E38]">
                        {pillar.subtitle}
                      </p>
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
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-none border border-[#E2E8F0] bg-[#E4F1E8]">
                      <img
                        src={pillar.image}
                        alt={pillar.alt}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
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
              alt="Lingkungan akademik kampus UIN Sunan Kalijaga"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-45"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#14261B]/65"
            />
            <div className="relative z-10 max-w-3xl">
              <p className="mb-3 font-mono text-xs uppercase tracking-[0.18em] text-[#C59B27]">
                Prinsip Operasional
              </p>
              <h2 className="text-3xl font-medium tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl">
                Amanah di setiap temuan.
              </h2>
            </div>
          </div>

          <div className="mx-auto max-w-7xl px-6 py-20 sm:px-10 sm:py-24">
            <div className="mb-10">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#155E38]">
                Alur Tugas Petugas
              </p>
              <h3 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-[#14261B] sm:text-4xl">
                Tiga Tahap Penanganan di Pos
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-[#E2E8F0] divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
              {OPERATIONAL_STEPS.map((item) => (
                <div key={item.step} className="py-8 md:px-8 md:first:pl-0 md:last:pr-0">
                  <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#155E38]">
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
      <footer className="bg-[#14261B] text-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-6 sm:px-10">
          <div className="flex flex-col justify-between gap-10 border-b border-white/15 pb-12 lg:flex-row lg:items-end">
            <div>
              <div className="flex items-center gap-3">
                <SukaKetemuLogo className="h-8 w-10" decorative />
                <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#C59B27]">
                  FST • UIN SUNAN KALIJAGA YOGYAKARTA
                </span>
              </div>
              <p className="mt-5 text-4xl font-medium tracking-[-0.03em] text-white sm:text-6xl">
                SukaKetemu
              </p>
            </div>

            <div className="max-w-md space-y-3 text-sm text-white/80">
              <p>Lupa kata sandi petugas? Hubungi Admin FST untuk reset akun.</p>
              <a
                href={MYSUKA_DASHBOARD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.08em] text-[#E4F1E8] underline underline-offset-4 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Portal Civitas My-SUKA</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-4 text-xs text-white/60 sm:flex-row">
            <span>Sistem Manajemen Barang Hilang &amp; Temuan Kampus</span>
            <span className="font-mono">PORTAL OPERASIONAL POS SATPAM &amp; ADMIN</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default StaffLandingPage
