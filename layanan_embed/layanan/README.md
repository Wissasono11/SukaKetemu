---
title: SukaKetemu Embed
emoji: 🔎
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# SukaKetemu Embed

Layanan embedding untuk pencocokan barang hilang dan temuan. Mengubah teks dan/atau foto menjadi vektor 512 dimensi
(sudah dinormalisasi) memakai CLIP ViT-B/32 (gambar) dan CLIP multibahasa (teks Indonesia) dalam format ONNX.

## Endpoint

`POST /embed` (multipart/form-data), kirim minimal salah satu:

| Field | Isi |
|---|---|
| `text` | teks laporan, maksimal 2000 karakter (dipotong model di 128 token) |
| `image` | foto JPEG/PNG/WebP, maksimal 8 MB |

Contoh:

```
curl -X POST https://<ruang>.hf.space/embed \
  -H "X-API-Key: <kunci>" \
  -F "text=tumbler biru tutup pink" \
  -F "image=@foto.jpg"
```

Respons:

```json
{"dim": 512, "normalized": true, "text_embedding": [ ... ], "image_embedding": [ ... ], "ms": 41.3}
```

Field yang tidak dikirim bernilai `null`. Kode galat: 401 (kunci salah), 413 (terlalu besar), 415 (bukan gambar valid),
422 (tidak ada input).

`GET /health` untuk cek layanan.

## Variabel lingkungan

`API_KEY` (rahasia; kosong = tanpa kunci), `MODEL_DIR`, `MODEL_GAMBAR`, `MODEL_TEKS`, `TOKENIZER`, `ORT_THREADS`,
`MAX_IMAGE_MB`, `MAX_IMAGE_PIXELS`, `MAX_TEXT_CHARS`, `PUTAR_EXIF`.
