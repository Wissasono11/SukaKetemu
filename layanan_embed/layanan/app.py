"""app.py: layanan embedding SukaKetemu.

POST /embed  (multipart/form-data)
    text   : teks laporan (opsional)
    image  : foto laporan (opsional; JPEG/PNG/WebP)
  Minimal salah satu harus ada. Hasil: vektor 512 dimensi, sudah dinormalisasi (panjang = 1),
  jadi cosine similarity = perkalian titik, siap dipakai pgvector (operator <=>).

GET /health  : cek layanan hidup.

Pengaturan lewat variabel lingkungan (semuanya opsional):
  MODEL_DIR (model_onnx) | MODEL_GAMBAR | MODEL_TEKS | TOKENIZER | ORT_THREADS (2)
  API_KEY (kosong = tanpa kunci)  | MAX_IMAGE_MB (8) | MAX_IMAGE_PIXELS (40000000)
  MAX_TEXT_CHARS (2000)  | PUTAR_EXIF (0)
"""
from __future__ import annotations

import io
import os
import secrets
import time
from contextlib import asynccontextmanager

import numpy as np
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel

import clip_gambar
import clip_teks

MODEL_DIR = os.getenv("MODEL_DIR", "model_onnx")
PATH_GAMBAR = os.getenv("MODEL_GAMBAR", f"{MODEL_DIR}/gambar_fp32.onnx")
PATH_TEKS = os.getenv("MODEL_TEKS", f"{MODEL_DIR}/teks_fp32.onnx")
PATH_TOKENIZER = os.getenv("TOKENIZER", f"{MODEL_DIR}/tokenizer.json")
THREADS = int(os.getenv("ORT_THREADS", "2"))
API_KEY = os.getenv("API_KEY", "")
MAKS_BYTES = int(float(os.getenv("MAX_IMAGE_MB", "8")) * 1024 * 1024)
MAKS_PIKSEL = int(os.getenv("MAX_IMAGE_PIXELS", "40000000"))
MAKS_KARAKTER = int(os.getenv("MAX_TEXT_CHARS", "2000"))
PUTAR_EXIF = os.getenv("PUTAR_EXIF", "0") == "1"
DIM = 512

state: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    state["gambar"] = clip_gambar.buat_sesi(PATH_GAMBAR, THREADS)
    state["teks"] = clip_teks.buat_sesi(PATH_TEKS, THREADS)
    state["tok"] = clip_teks.muat_tokenizer(PATH_TOKENIZER)
    # pemanasan: permintaan pertama pengguna tidak perlu menanggung inisialisasi
    clip_teks.embed_teks(state["teks"], state["tok"], ["pemanasan"])
    clip_gambar.embed_gambar(state["gambar"], [Image.new("RGB", (64, 64))])
    yield
    state.clear()


app = FastAPI(title="SukaKetemu Embed", version="1.0.0", lifespan=lifespan)


def cek_kunci(x_api_key: str | None = Header(default=None)) -> None:
    if not API_KEY:
        return
    if not x_api_key or not secrets.compare_digest(x_api_key.encode(), API_KEY.encode()):
        raise HTTPException(status_code=401, detail="API key tidak valid atau tidak ada (header X-API-Key).")


class HasilEmbed(BaseModel):
    dim: int
    normalized: bool
    text_embedding: list[float] | None
    image_embedding: list[float] | None
    ms: float


@app.get("/")
def akar():
    return {"layanan": "SukaKetemu Embed", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health():
    return {"status": "ok", "dim": DIM, "gambar": os.path.basename(PATH_GAMBAR), "teks": os.path.basename(PATH_TEKS)}


# fungsi biasa (bukan async): FastAPI menjalankannya di thread terpisah sehingga inferensi CPU tidak memblokir server
@app.post("/embed", response_model=HasilEmbed, dependencies=[Depends(cek_kunci)])
def embed(
    text: str | None = Form(default=None, max_length=MAKS_KARAKTER),
    image: UploadFile | None = File(default=None),
):
    awal = time.perf_counter()

    if text is not None:
        text = text.strip() or None  # teks kosong dianggap tidak dikirim
    if text is None and image is None:
        raise HTTPException(status_code=422, detail="Kirim minimal salah satu: 'text' atau 'image'.")

    vek_teks = vek_gambar = None

    if text is not None:
        vek_teks = clip_teks.embed_teks(state["teks"], state["tok"], [text])[0]

    if image is not None:
        mentah = image.file.read(MAKS_BYTES + 1)
        if not mentah:
            raise HTTPException(status_code=422, detail="Berkas gambar kosong.")
        if len(mentah) > MAKS_BYTES:
            raise HTTPException(status_code=413, detail=f"Gambar lebih dari {MAKS_BYTES / (1024 * 1024):g} MB.")
        try:
            img = Image.open(io.BytesIO(mentah))
            if img.width * img.height > MAKS_PIKSEL:
                raise HTTPException(status_code=413, detail="Resolusi gambar terlalu besar.")
            img.load()  # dekode penuh sekarang, agar berkas rusak ketahuan di sini
        except HTTPException:
            raise
        except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
            raise HTTPException(status_code=415, detail="Berkas bukan gambar yang valid (gunakan JPEG, PNG, atau WebP).")
        vek_gambar = clip_gambar.embed_gambar(state["gambar"], [img], PUTAR_EXIF)[0]

    return HasilEmbed(
        dim=DIM,
        normalized=True,
        text_embedding=None if vek_teks is None else vek_teks.astype(float).tolist(),
        image_embedding=None if vek_gambar is None else vek_gambar.astype(float).tolist(),
        ms=round((time.perf_counter() - awal) * 1000, 1),
    )
