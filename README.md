<p align="center">
  <img src="./frontend/public/sukaketemu.svg" width="88" alt="Logo SukaKetemu" />
</p>

<h1 align="center">SukaKetemu</h1>

<p align="center">
  Platform pelaporan, pencocokan AI multimodal, dan serah terima QR barang hilang kampus<br />
  <strong>UIN Sunan Kalijaga Yogyakarta</strong>
</p>

---

## Cara Kerja

1. **Pelaporan & Lokasi QR** — Unggah foto barang (kompresi sisi klien), pilih lokasi lewat pemindaian QR atau peta kampus, dan catat status penguasaan (pos satpam atau dibawa penemu).
2. **Pencocokan AI** — Layanan embedding multimodal membandingkan kemiripan visual dan teks antara laporan kehilangan dan temuan.
3. **Verifikasi Ciri Rahasia** — Pemilik menjawab pertanyaan verifikasi terenkripsi sebelum detail pengambilan dibuka.
4. **Serah Terima QR & OTP** — Tiket QR dan kode OTP 6-digit dinamis via Redis diverifikasi oleh petugas satpam atau penemu.

---

## Tech Stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=react,ts,vite,tailwind,express,prisma,postgres,supabase,redis,vercel,vitest" alt="Tech Stack SukaKetemu: React, TypeScript, Vite, Tailwind CSS, Express, Prisma, PostgreSQL, Supabase, Redis, Vercel, Vitest" />
</p>

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Radix UI, Leaflet, `html5-qrcode`, Dexie.js, Workbox (`vite-plugin-pwa`)
- **Backend:** Express.js 5, Prisma ORM, Zod, Sharp, `jose` (SSO My-SUKA), Helmet, Vitest
- **Data & Infra:** PostgreSQL (`pgvector`), Supabase, Upstash Redis, Vercel, serta layanan inferensi AI pada branch `ai`

---

## Menjalankan Lokal

Prasyarat: **Node.js 20+** dan **Git**.

```bash
git clone https://github.com/Wissasono11/SukaKetemu.git
cd SukaKetemu
```

**Backend** (`http://localhost:3001`, endpoint `/api` dan `/sukaketemu/api`):

```bash
cd backend
npm install
# Siapkan .env (database, Redis, SSO, AI service)
npm run dev
```

**Frontend** (base path `/sukaketemu/`, start URL `/sukaketemu/dashboard`):

```bash
cd ../frontend
npm install
npm run dev
```

Untuk menjalankan test backend: `cd backend && npm test`.

---

## Struktur Direktori

```text
SukaKetemu/
├── backend/     # REST API Express.js, Prisma schema & seed, tests
└── frontend/    # Aplikasi web PWA React + Vite
```

---

## Tim Pengembang

Mahasiswa Program Studi Informatika, Fakultas Sains dan Teknologi, UIN Sunan Kalijaga Yogyakarta:

| Nama Anggota | NIM | Divisi | Peran |
| :--- | :---: | :---: | :--- |
| Bayu Wicaksono | 23106050002 | RPL | Lead Frontend & PWA Engineer |
| Rozin Gunagraha | 23106050084 | RPL | Lead Backend & Cloud Integration Engineer |
| Ahmad Musthofa Aslam | 23106050044 | RPL | Fullstack Location-Discovery & QA Engineer |
| Achmad Al Ghazali | 23106050029 | AI | AI & Multimodal Retrieval Engineer |
| Cleonando Aprilian | 23106050055 | SI | System Analyst, Database Designer & UX Evaluator |
| Muhammad Azzam Rabbani | 23106050026 | PJK | Location System, QR Infrastructure & Offline-Sync Engineer |
| Radinka Rafie Achmad Pradipta | 23106050059 | PJK | DevOps, CI/CD & Cloud Security Engineer |
