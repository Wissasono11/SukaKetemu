---
title: SukaKetemu Embed
emoji: 🔎
colorFrom: blue
colorTo: indigo
sdk: gradio
python_version: "3.11"
app_file: app.py
pinned: false
---

# SukaKetemu Embed

Layanan embedding untuk pencocokan barang hilang dan temuan. Mengubah teks dan/atau foto menjadi vektor 512 dimensi
(sudah dinormalisasi) memakai CLIP ViT-B/32 (gambar) dan CLIP multibahasa (teks Indonesia) dalam format ONNX.

File bobot ONNX dimuat otomatis dari Hugging Face Model Repo (`Ssaverstaps/sukaketemu-clip-onnx` secara default, bisa
diubah melalui variabel lingkungan `HF_MODEL_REPO`).

## Endpoint

`POST /embed`, mendukung `multipart/form-data` maupun `application/json` (kirim minimal salah satu):

| Field (`multipart`) | Field (`JSON`) | Isi |
|---|---|---|
| `text` | `text` | teks laporan, maksimal 2000 karakter (dipotong model di 128 token) |
| `image` | `image_base64` | foto JPEG/PNG/WebP (atau string base64 pada JSON), maksimal 8 MB |

Contoh:

```bash
curl -X POST https://<ruang>.hf.space/embed \
  -H "X-API-Key: <kunci>" \
  -F "text=tumbler biru tutup pink" \
  -F "image=@foto.jpg"
```

Respons:

```json
{
  "dim": 512,
  "normalized": true,
  "embedding": [ ... ],
  "text_embedding": [ ... ],
  "image_embedding": [ ... ],
  "ms": 41.3
}
```

Field `text_embedding` atau `image_embedding` yang tidak dikirim bernilai `null`. `embedding` berisi vektor terpadu
512 dimensi yang sudah dinormalisasi. Kode galat: 401 (kunci salah), 413 (terlalu besar), 415 (bukan gambar valid),
422 (tidak ada input atau input tidak valid).

`GET /health` untuk cek layanan. Antarmuka Gradio tersedia di `/`.

## Variabel lingkungan

`HF_MODEL_REPO` (`Ssaverstaps/sukaketemu-clip-onnx`), `HF_TOKEN` (rahasia; wajib jika Model Repo bersifat private),
`API_KEY` (rahasia; kosong = tanpa kunci), `MODEL_DIR`, `MODEL_GAMBAR`, `MODEL_TEKS`, `TOKENIZER`, `ORT_THREADS`,
`MAX_IMAGE_MB`, `MAX_IMAGE_PIXELS`, `MAX_TEXT_CHARS`, `PUTAR_EXIF`.
