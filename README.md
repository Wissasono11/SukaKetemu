# SukaKetemu

> Platform pelaporan dan penelusuran barang hilang di lingkungan kampus UIN Sunan Kalijaga Yogyakarta.

SukaKetemu adalah platform terpusat untuk pelaporan, pencarian, pencocokan multimodal (gambar dan teks), serta serah terima barang hilang dan temuan di lingkungan kampus UIN Sunan Kalijaga Yogyakarta.

---

## Masalah yang Diselesaikan

Penyebaran informasi barang hilang di kampus sebelumnya banyak bergantung pada grup WhatsApp dan media sosial, yang menimbulkan beberapa kendala:

- Lokasi keberadaan barang tidak tercatat jelas (apakah sudah dititipkan di pos satpam tertentu atau masih dibawa penemu).
- Laporan cepat tenggelam tanpa pencocokan otomatis antara laporan kehilangan dan barang temuan.
- Foto dokumen atau kartu identitas (seperti KTM) rawan tersebar bebas dan memicu klaim palsu.

SukaKetemu mengatasi hal tersebut melalui pencatatan lokasi terstruktur, penyamaran foto publik, verifikasi ciri rahasia, dan serah terima berbasis QR serta OTP.

---

## Alur Kerja & Fitur Utama

1. **Pelaporan Barang:** Pengguna mengunggah foto barang (dikompresi di sisi klien), memilih titik lokasi melalui pemindaian QR lokasi atau peta kampus, serta mencatat status penguasaan barang (dititipkan di pos satpam atau dibawa penemu).
2. **Pencocokan AI:** Memanfaatkan layanan inferensi embedding multimodal untuk menghitung kemiripan laporan kehilangan dan temuan.
3. **Verifikasi Identitas:** Pemilik barang menjawab pertanyaan verifikasi terkait ciri rahasia terenkripsi sebelum detail pengambilan dibuka.
4. **Serah Terima QR & OTP:** Sistem menerbitkan tiket klaim QR dan kode OTP 6-digit dinamis via Redis yang diverifikasi oleh petugas satpam atau penemu saat penyerahan barang.
5. **Dashboard Admin & Satpam:** Pengelolaan master data lokasi kampus, pemetaan titik rawan (*hotspots*), dan pemindaian serah terima barang.

---

## Tech Stack

| Komponen | Teknologi |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Radix UI, Leaflet, `html5-qrcode`, Dexie.js, Workbox (`vite-plugin-pwa`) |
| **Backend** | Express.js 5 (TypeScript), Prisma ORM, Zod, Sharp, `jose`, Helmet, Vitest |
| **Database & Cache** | PostgreSQL (`pgvector`), Supabase, Upstash Redis |
| **SSO & Auth** | Integrasi SSO My-SUKA (`/sukaketemu/sso-callback`) & sesi staf operasional |
| **AI Inference** | Layanan embedding eksternal (lihat branch `ai`) |

---

## Struktur Direktori (`main`)

```text
SukaKetemu/
├── backend/     # REST API Express.js, schema & seed Prisma, dan unit/route tests
└── frontend/    # Aplikasi web PWA React + Vite (base path: /sukaketemu/)
```

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js 20+** dan **Git**.

### 1. Kloning Repositori

```bash
git clone https://github.com/Wissasono11/SukaKetemu.git
cd SukaKetemu
```

### 2. Menjalankan Backend

```bash
cd backend
npm install
# Siapkan file .env (database, Redis, SSO, AI service, dll.)
npm run dev
```

Secara default server backend berjalan di `http://localhost:3001` dengan endpoint utama di `/api` dan `/sukaketemu/api` (health check di `/api/health`, dan dokumentasi OpenAPI non-production di `/docs`).

Untuk menjalankan test backend:

```bash
npm test
```

### 3. Menjalankan Frontend

```bash
cd ../frontend
npm install
npm run dev
```

Aplikasi frontend dikonfigurasi dengan base path `/sukaketemu/` (start URL `/sukaketemu/dashboard`).

---

## Tim Pengembang

Proyek ini dikembangkan oleh mahasiswa Program Studi Informatika, Fakultas Sains dan Teknologi, UIN Sunan Kalijaga Yogyakarta:

| Nama Anggota | NIM | Divisi | Peran |
| :--- | :---: | :---: | :--- |
| Bayu Wicaksono | 23106050002 | RPL | Lead Frontend & PWA Engineer |
| Rozin Gunagraha | 23106050084 | RPL | Lead Backend & Cloud Integration Engineer |
| Ahmad Musthofa Aslam | 23106050044 | RPL | Fullstack Location-Discovery & QA Engineer |
| Achmad Al Ghazali | 23106050029 | AI | AI & Multimodal Retrieval Engineer |
| Cleonando Aprilian | 23106050055 | SI | System Analyst, Database Designer & UX Evaluator |
| Muhammad Azzam Rabbani | 23106050026 | PJK | Location System, QR Infrastructure & Offline-Sync Engineer |
| Radinka Rafie Achmad Pradipta | 23106050059 | PJK | DevOps, CI/CD & Cloud Security Engineer |
