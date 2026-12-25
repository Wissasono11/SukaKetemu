import React, { useRef } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowUpRight } from 'lucide-react'
import { SukaKetemuLogo } from '../components/common/SukaKetemuLogo'
import { MYSUKA_SSO_START_URL } from '../config/portal'
import pillarLaporImg from '../assets/pillars/pillar-lapor.webp'
import pillarCocokAiImg from '../assets/pillars/pillar-cocok-ai.webp'
import pillarPosSatpamImg from '../assets/pillars/pillar-pos-satpam.webp'
import pillarPrivasiImg from '../assets/pillars/pillar-privasi.webp'
import stepTerimaCatatImg from '../assets/steps/step-terima-catat.webp'
import stepVerifikasiImg from '../assets/steps/step-verifikasi.webp'
import stepSerahTerimaImg from '../assets/steps/step-serah-terima.webp'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1920&q=80'
const BREAK_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1920&q=80'

const PILLARS = [
  {
    id: 'lapor-cepat',
    title: 'Lapor Cepat',
    mechanism: 'Pelaporan di bawah 60 detik berbasis gedung, ruangan, dan titik QR lokasi',
    description:
      'Catat barang hilang maupun temuan berdasarkan gedung, ruangan, dan titik QR lokasi kampus tanpa formulir berbelit.',
    image: pillarLaporImg,
    alt: 'Ilustrasi arsitektural pemindaian plakat titik lokasi di koridor gedung kampus untuk pelaporan cepat',
  },
  {
    id: 'cocok-ai',
    title: 'Cocok-AI Multimodal',
    mechanism: 'Pembandingan visual dan deskripsi teks otomatis',
    description:
      'Mesin pencocokan membandingkan karakteristik visual dan deskripsi laporan kehilangan dengan inventaris temuan pos satpam secara otomatis.',
    image: pillarCocokAiImg,
    alt: 'Ilustrasi meja gambar yang menghubungkan barang temuan dengan siluet laporan kehilangan menggunakan garis kalibrasi',
  },
  {
    id: 'pos-satpam',
    title: 'Pos Satpam & Serah Terima QR',
    mechanism: 'Validasi ciri khusus sebelum tiket QR atau OTP terbit',
    description:
      'Setiap klaim kepemilikan diverifikasi melalui pertanyaan ciri khusus oleh petugas jaga sebelum tiket QR atau OTP serah terima diterbitkan.',
    image: pillarPosSatpamImg,
    alt: 'Ilustrasi paviliun pos satpam kampus tempat serah terima barang terverifikasi antara petugas dan pemilik',
  },
  {
    id: 'privasi-uu-pdp',
    title: 'Privasi UU PDP',
    mechanism: 'Auto-blur katalog publik, foto asli khusus petugas',
    description:
      'Foto barang sensitif seperti kartu identitas atau perangkat pribadi disamarkan otomatis pada katalog publik dengan kontrol akses khusus petugas.',
    image: pillarPrivasiImg,
    alt: 'Ilustrasi kaca beralur buram dalam bingkai baja hijau yang menyamarkan kartu identitas sensitif',
  },
] as const

const OPERATIONAL_STEPS = [
  {
    step: '01',
    title: 'Terima & Catat',
    description:
      'Petugas Pos Satpam menerima barang temuan dari civitas, mendokumentasikan foto, serta mencatat lokasi gedung dan waktu penyerahan.',
    image: stepTerimaCatatImg,
    alt: 'Ilustrasi buku pencatatan arsip, pena, dan label barang kuningan di meja pos',
  },
  {
    step: '02',
    title: 'Verifikasi Klaim',
    description:
      'Saat pemilik mengajukan klaim, petugas memvalidasi kecocokan identitas serta jawaban ciri khusus barang melalui panel operasional.',
    image: stepVerifikasiImg,
    alt: 'Ilustrasi kaca pembesar berbingkai kuningan yang memeriksa kecocokan kartu arsip klaim',
  },
  {
    step: '03',
    title: 'Serah Terima QR / OTP',
    description:
      'Petugas memindai tiket QR atau memasukkan kode OTP milik pemilik untuk menutup status barang dan mencatat riwayat serah terima.',
    image: stepSerahTerimaImg,
    alt: 'Ilustrasi map serah terima hijau tersegel token geometris kuningan di atas nampan batu',
  },
] as const

export const StaffLandingPage: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-hero-nav]', {
          y: -10,
          opacity: 0,
          duration: 0.5,
          ease: 'expo.out',
          clearProps: 'transform,opacity',
        })
        gsap.from('[data-hero-stagger]', {
          y: 14,
          duration: 0.6,
          stagger: 0.07,
          ease: 'expo.out',
          clearProps: 'transform',
        })

        gsap.utils.toArray<HTMLElement>('[data-section-fade]').forEach((el) => {
          gsap.from(el, {
            y: 18,
            opacity: 0,
            duration: 0.7,
            ease: 'expo.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          })
        })

        gsap.utils.toArray<HTMLElement>('[data-pillar-row]').forEach((row) => {
          const copy = row.querySelectorAll('[data-pillar-copy]')
          const media = row.querySelector('[data-pillar-media]')
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: row,
              start: 'top 85%',
              once: true,
            },
          })
          if (copy.length) {
            tl.from(copy, {
              y: 16,
              opacity: 0,
              duration: 0.65,
              stagger: 0.06,
              ease: 'expo.out',
              clearProps: 'transform,opacity',
            })
          }
          if (media) {
            tl.from(
              media,
              {
                clipPath: 'inset(10% 0% 0% 0%)',
                opacity: 0,
                duration: 0.75,
                ease: 'expo.out',
                clearProps: 'clipPath,opacity',
              },
              0.08
            )
          }
        })

        gsap.utils.toArray<HTMLElement>('[data-reveal-group]').forEach((group) => {
          const items = group.querySelectorAll('[data-reveal-item]')
          if (!items.length) return
          gsap.from(items, {
            y: 18,
            opacity: 0,
            duration: 0.6,
            stagger: 0.09,
            ease: 'expo.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: group,
              start: 'top 85%',
              once: true,
            },
          })
        })
      })
    },
    { scope: containerRef }
  )

  return (
    <div
      id="top"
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
          className="absolute inset-0 bg-gradient-to-t from-[#14261B] via-[#14261B]/45 to-[#14261B]/20"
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

          <Link
            to="/staff-login"
            className="inline-flex min-h-[42px] items-center justify-center rounded-none bg-[#155E38] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F4A2C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Masuk Petugas
          </Link>
        </nav>

        {/* Bottom-left Editorial Intro */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-12 pt-24 sm:px-10 sm:pb-16">
          <div className="max-w-2xl">
            <h1
              data-hero-stagger
              className="text-3xl font-medium leading-[1.1] tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl text-balance"
            >
              Barang hilang di kampus, kembali ke pemiliknya.
            </h1>
            <p
              data-hero-stagger
              className="mt-4 max-w-xl text-sm leading-relaxed text-[#E4F1E8]/90 sm:text-base"
            >
              Portal pencatatan, pencocokan, dan serah terima barang temuan untuk petugas Pos
              Satpam dan Admin UIN Sunan Kalijaga Yogyakarta.
            </p>

            <div data-hero-stagger className="my-7 h-px w-full bg-white/25" />

            <div data-hero-stagger className="flex flex-wrap items-center gap-5">
              <Link
                to="/staff-login"
                className="inline-flex min-h-[46px] items-center rounded-none bg-white px-6 py-3 text-xs font-bold text-[#14261B] transition-colors hover:bg-[#E4F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Masuk Operasional
              </Link>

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
            <div data-section-fade className="lg:col-span-4">
              <div className="flex items-center gap-2.5">
                <span aria-hidden="true" className="inline-block h-2.5 w-2.5 bg-[#C59B27]" />
                <span className="text-xs font-semibold text-white/75">Tentang Sistem</span>
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-10">
              <p
                data-section-fade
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

        {/* Section 4: 4 Pillars */}
        <section id="pilar" className="bg-[#F8FAFC] py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-6 sm:px-10">
            <div
              data-section-fade
              className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
            >
              <h2 className="text-3xl font-medium tracking-[-0.03em] text-[#14261B] sm:text-5xl">
                Empat Pilar SukaKetemu
              </h2>
              <p className="max-w-sm text-sm text-[#44574B]">
                Dirancang untuk mempercepat temu kembali barang sekaligus menjaga ketertiban arsip
                dan privasi pemilik.
              </p>
            </div>

            <div>
              {PILLARS.map((pillar) => (
                <article
                  key={pillar.id}
                  data-pillar-row
                  className="group grid grid-cols-1 gap-8 border-t border-[#E2E8F0] py-12 lg:grid-cols-12 lg:items-center lg:gap-10"
                >
                  <div data-pillar-copy className="lg:col-span-4">
                    <h3 className="text-2xl font-medium tracking-[-0.02em] text-[#14261B] sm:text-3xl">
                      {pillar.title}
                    </h3>
                    <p className="mt-2.5 text-xs font-semibold leading-relaxed text-[#155E38]">
                      {pillar.mechanism}
                    </p>
                  </div>

                  <div data-pillar-copy className="lg:col-span-4">
                    <p className="text-sm leading-relaxed text-[#44574B] sm:text-base">
                      {pillar.description}
                    </p>
                  </div>

                  <div className="lg:col-span-4">
                    <figure
                      data-pillar-media
                      className="aspect-[4/3] w-full overflow-hidden rounded-none border border-[#E2E8F0] bg-[#F8FAFC]"
                    >
                      <img
                        src={pillar.image}
                        alt={pillar.alt}
                        width={880}
                        height={660}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                      />
                    </figure>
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
            <div data-section-fade className="relative z-10 max-w-3xl">
              <h2 className="text-3xl font-medium tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl">
                Amanah di setiap temuan.
              </h2>
            </div>
          </div>

          <div className="mx-auto max-w-7xl px-6 py-20 sm:px-10 sm:py-24">
            <div data-section-fade className="mb-10">
              <h3 className="text-2xl font-medium tracking-[-0.02em] text-[#14261B] sm:text-4xl">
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
                  <figure className="mb-6 aspect-[16/9] w-full overflow-hidden rounded-none border border-[#E2E8F0] bg-[#F8FAFC]">
                    <img
                      src={item.image}
                      alt={item.alt}
                      width={640}
                      height={360}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </figure>
                  <span className="tabular-nums text-xs font-bold text-[#155E38]">
                    {item.step}
                  </span>
                  <h4 className="mt-2.5 text-xl font-medium tracking-[-0.02em] text-[#14261B]">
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
          <div
            data-reveal-group
            className="grid grid-cols-1 gap-12 border-b border-white/15 pb-14 lg:grid-cols-12 lg:gap-10"
          >
            <div data-reveal-item className="lg:col-span-5 flex flex-col justify-between gap-8">
              <div>
                <div className="flex items-center gap-3">
                  <SukaKetemuLogo className="h-8 w-10" decorative />
                  <span className="text-xs font-medium text-white/80">
                    UIN Sunan Kalijaga Yogyakarta
                  </span>
                </div>
                <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#E4F1E8]/75">
                  Portal manajemen barang hilang dan temuan terpadu untuk mendukung ketertiban
                  operasional Pos Satpam dan pelayanan civitas kampus.
                </p>
              </div>
              <div>
                <Link
                  to="/staff-login"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-none bg-[#155E38] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F4A2C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Masuk Petugas
                </Link>
              </div>
            </div>

            <div data-reveal-item className="lg:col-span-3">
              <p className="text-xs font-semibold text-[#E4F1E8]/60">Navigasi</p>
              <ul className="mt-4 space-y-3 text-sm text-white/85">
                <li>
                  <a
                    href="#tentang"
                    className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Tentang Sistem
                  </a>
                </li>
                <li>
                  <a
                    href="#pilar"
                    className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Empat Pilar SukaKetemu
                  </a>
                </li>
                <li>
                  <a
                    href="#alur"
                    className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Alur Penanganan Pos
                  </a>
                </li>
                <li>
                  <Link
                    to="/staff-login"
                    className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Login Operasional
                  </Link>
                </li>
              </ul>
            </div>

            <div data-reveal-item className="lg:col-span-4">
              <p className="text-xs font-semibold text-[#E4F1E8]/60">Informasi Operasional</p>
              <dl className="mt-4 divide-y divide-white/10 text-sm">
                <div className="pb-3.5">
                  <dt className="text-xs text-[#E4F1E8]/65">Layanan Civitas</dt>
                  <dd className="mt-1">
                    <a
                      href={MYSUKA_SSO_START_URL}
                      className="inline-flex items-center gap-1.5 font-medium text-white underline underline-offset-4 transition-colors hover:text-[#E4F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <span>Masuk melalui Portal My-SUKA</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
                <div className="py-3.5">
                  <dt className="text-xs text-[#E4F1E8]/65">Standar Serah Terima</dt>
                  <dd className="mt-1 text-white/85">Verifikasi ciri khusus, tiket QR &amp; OTP</dd>
                </div>
                <div className="pt-3.5">
                  <dt className="text-xs text-[#E4F1E8]/65">Akun Satpam</dt>
                  <dd className="mt-1 text-white/85">
                    Pembuatan dan reset akun dikelola Admin melalui Dashboard Admin.
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="border-b border-white/15 py-10 sm:py-12">
            <p
              data-section-fade
              className="text-center text-[clamp(2.75rem,11vw,6rem)] font-medium leading-[0.88] tracking-[-0.04em] text-white/20 select-none"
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
