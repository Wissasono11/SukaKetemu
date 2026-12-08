Layanan embedding (AI) bisa dijalankan lokal tanpa server.
1. Ambil kode dari repo: folder ai-embed/
2. Unduh model dari <link Drive>, ekstrak jadi folder ai-embed/model_onnx/
   (isi: gambar_fp32.onnx, teks_fp32.onnx, tokenizer.json)
3. Butuh Python 3.11. Di folder ai-embed:
   conda create -n embed python=3.11 -y
   conda activate embed
   pip install -r requirements.txt
4. Jalankan: uvicorn app:app --host 127.0.0.1 --port 8000
5. Cek di browser: http://127.0.0.1:8000/docs

Endpoint: POST http://127.0.0.1:8000/embed (multipart: field "text" dan/atau "image")
Respons: JSON dengan text_embedding dan image_embedding, masing-masing 512 angka
(sudah dinormalisasi, cocok langsung untuk pgvector, operator <=>).
Kunci API tidak perlu untuk lokal. Nanti saat deploy, alamat dan kunci diganti
tanpa mengubah kode backend.


link model (sekitar 800 mb) : https://drive.google.com/file/d/16wQRS5jugDaAZ3HWgQhs3ellUyocNB38/view?usp=drive_link

























# SukaKetemu 🔍

> Platform pelaporan dan penelusuran barang hilang di lingkungan kampus UIN Sunan Kalijaga Yogyakarta.

[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?style=flat-square&logo=vercel)](https://vercel.com)
[![React](https://img.shields.io/badge/Frontend-React_18_PWA-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Express](https://img.shields.io/badge/Backend-Express.js_TypeScript-000000?style=flat-square&logo=express)](https://expressjs.com)
[![Hugging Face](https://img.shields.io/badge/AI_Inference-Docker_HFS-FFD21E?style=flat-square&logo=huggingface&logoColor=black)](https://huggingface.co)
[![PostgreSQL](https://img.shields.io/badge/Vector_DB-pgvector_Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=black)](https://supabase.com)
[![UU PDP](https://img.shields.io/badge/Compliance-UU_PDP_No._27/2022-blue?style=flat-square&logo=shield)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

SukaKetemu adalah platform pelaporan dan penelusuran barang hilang di lingkungan kampus UIN Sunan Kalijaga Yogyakarta. Sistem ini menggunakan pencocokan visual dan teks serta pelacakan titik lokasi untuk mempercepat penemuan barang kembali dan mencegah klaim palsu.

---

## 📌 Masalah yang Diselesaikan

Penyebaran informasi barang hilang di kampus selama ini bergantung pada grup WhatsApp dan akun media sosial. Cara ini menimbulkan kendala:

* Lokasi barang tidak tercatat jelas, apakah sudah diserahkan ke pos satpam tertentu atau masih dibawa penemu di area gedung.
* Laporan cepat tenggelam tanpa pencocokan otomatis antara deskripsi barang hilang dan temuan.
* Foto identitas (seperti KTM atau kartu penting) rawan tersebar bebas dan memudahkan klaim palsu.

SukaKetemu menyediakan alur pencatatan terpusat, menyamarkan data sensitif pada foto publik secara otomatis, dan memvalidasi serah terima barang melalui kode verifikasi.

---

## 🔄 Alur Kerja Sistem

1. **Pelaporan:** Penemu mengunggah foto barang (dikompresi otomatis di sisi klien hingga maksimal 1,5 MB), menentukan lokasi via pemindaian QR checkpoint atau menu gedung, lalu memilih status penguasaan barang (dititipkan di pos satpam atau masih dibawa penemu).
2. **Pencocokan AI:** Model Vision-Language mengekstrak vektor representasi citra dan teks untuk menghitung skor kemiripan laporan hilang dan temuan dengan target Top-5 Accuracy minimal 70%.
3. **Verifikasi Identitas:** Pemilik barang menjawab pertanyaan terkait ciri rahasia yang disimpan terenkripsi sebelum kontak penemu atau detail pengambilan dibuka.
4. **Serah Terima:** Sistem menerbitkan tiket QR dan kode OTP 6-digit dinamis (berlaku 5 menit via Redis) yang dipindai petugas satpam atau penemu saat barang diserahkan.

---

## 🛠️ Tech Stack

| Komponen | Teknologi | Keterangan |
| :--- | :--- | :--- |
| Frontend | React, Vite, TypeScript, Tailwind CSS, Shadcn UI | PWA dengan dukungan offline storage menggunakan Dexie.js dan Workbox. |
| Backend Core | Express.js (TypeScript) di Vercel Serverless (`sin1`) | REST API, validasi Zod, kalkulasi skor kemiripan, dan penyamaran foto publik dengan Sharp. |
| AI Inference | Python, ONNX Runtime di Docker Hugging Face Spaces | Ekstraksi vektor embedding 512-dimensi dengan pemantauan keep-alive berkala. |
| Basis Data | PostgreSQL 16 + ekstensi `pgvector` (Supabase / Neon) | Penyimpanan relasional transaksi laporan dan pencarian kemiripan vektor kosinus. |
| Storage & Cache | Cloudflare R2 & Upstash Redis | Penyimpanan berkas foto publik/privat serta pengelolaan kode OTP serah terima. |

---

## 🚀 Panduan Kloning dan Instalasi

Prasyarat: Node.js (versi 20 LTS atau lebih baru) dan Git.

### 1. Kloning Repositori
```bash
git clone https://github.com/username/SukaKetemu.git
cd SukaKetemu
```

### 2. Struktur Direktori
```text
SukaKetemu/
├── frontend/          # Aplikasi web client PWA (React + Vite)
├── backend/           # Core API Express.js (Serverless Vercel)
└── ai-service/        # Layanan inferensi model AI (Docker HFS)
```

### 3. Menjalankan Frontend
```bash
cd frontend
npm install
npm run dev
```
Aplikasi frontend dapat diakses melalui `http://localhost:5173`.

### 4. Menjalankan Backend
```bash
cd ../backend
npm install
npm run dev
```
Server backend berjalan di `http://localhost:3000`.

---

## 👥 Tim Pengembang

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
