"""app.py: layanan embedding SukaKetemu (FastAPI + Gradio SDK).

POST /embed  (multipart/form-data atau application/json)
    text / image (multipart) atau text / image_base64 (JSON)
  Minimal salah satu harus ada. Hasil: vektor 512 dimensi, sudah dinormalisasi (panjang = 1),
  jadi cosine similarity = perkalian titik, siap dipakai pgvector (operator <=>).

GET /health  : cek layanan hidup.
GET /        : antarmuka Gradio untuk uji manual.

Pengaturan lewat variabel lingkungan (semuanya opsional):
  HF_MODEL_REPO (Ssaverstaps/sukaketemu-clip-onnx) | HF_TOKEN
  MODEL_DIR (model_onnx) | MODEL_GAMBAR | MODEL_TEKS | TOKENIZER | ORT_THREADS (2)
  API_KEY (kosong = tanpa kunci) | MAX_IMAGE_MB (8) | MAX_IMAGE_PIXELS (40000000)
  MAX_TEXT_CHARS (2000) | PUTAR_EXIF (0)
"""
from __future__ import annotations

import base64
import binascii
import io
import json
import os
import secrets
import threading
import time
from contextlib import asynccontextmanager
from pathlib import Path

import gradio as gr
import numpy as np
import uvicorn
from fastapi import Depends, FastAPI, Header, HTTPException, Request
from huggingface_hub import hf_hub_download
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

import clip_gambar
import clip_teks

MODEL_DIR = os.getenv("MODEL_DIR", "model_onnx")
HF_MODEL_REPO = os.getenv("HF_MODEL_REPO", "Ssaverstaps/sukaketemu-clip-onnx")
HF_TOKEN = os.getenv("HF_TOKEN") or None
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
_load_lock = threading.Lock()


def pastikan_model(path_lokal: str) -> str:
    """Pastikan file model tersedia secara lokal; unduh dari HF Model Repo bila belum ada."""
    p = Path(path_lokal)
    if p.exists():
        return str(p)
    if not HF_MODEL_REPO:
        raise RuntimeError(f"File model '{path_lokal}' tidak ditemukan dan HF_MODEL_REPO belum diset.")
    p.parent.mkdir(parents=True, exist_ok=True)
    hf_hub_download(
        repo_id=HF_MODEL_REPO,
        filename=p.name,
        local_dir=str(p.parent),
        token=HF_TOKEN,
    )
    return str(p)


def muat_sesi_model() -> None:
    """Inisialisasi sesi ONNX dan tokenizer satu kali secara thread-safe."""
    if "gambar" in state and "teks" in state and "tok" in state:
        return
    with _load_lock:
        if "gambar" in state and "teks" in state and "tok" in state:
            return
        path_gambar = pastikan_model(PATH_GAMBAR)
        path_teks = pastikan_model(PATH_TEKS)
        path_tok = pastikan_model(PATH_TOKENIZER)

        state["gambar"] = clip_gambar.buat_sesi(path_gambar, THREADS)
        state["teks"] = clip_teks.buat_sesi(path_teks, THREADS)
        state["tok"] = clip_teks.muat_tokenizer(path_tok)

        # pemanasan: permintaan pertama pengguna tidak perlu menanggung inisialisasi
        clip_teks.embed_teks(state["teks"], state["tok"], ["pemanasan"])
        clip_gambar.embed_gambar(state["gambar"], [Image.new("RGB", (64, 64))])


@asynccontextmanager
async def lifespan(app: FastAPI):
    muat_sesi_model()
    yield
    state.clear()


app = FastAPI(title="SukaKetemu Embed", version="1.1.0", lifespan=lifespan)


def cek_kunci(x_api_key: str | None = Header(default=None)) -> None:
    if not API_KEY:
        return
    if not x_api_key or not secrets.compare_digest(x_api_key.encode(), API_KEY.encode()):
        raise HTTPException(status_code=401, detail="API key tidak valid atau tidak ada (header X-API-Key).")


class HasilEmbed(BaseModel):
    dim: int
    normalized: bool
    embedding: list[float]
    text_embedding: list[float] | None
    image_embedding: list[float] | None
    ms: float


def _dekode_gambar(mentah: bytes) -> Image.Image:
    if not mentah:
        raise HTTPException(status_code=422, detail="Berkas gambar kosong.")
    if len(mentah) > MAKS_BYTES:
        raise HTTPException(status_code=413, detail=f"Gambar lebih dari {MAKS_BYTES / (1024 * 1024):g} MB.")
    try:
        img = Image.open(io.BytesIO(mentah))
        if img.width * img.height > MAKS_PIKSEL:
            raise HTTPException(status_code=413, detail="Resolusi gambar terlalu besar.")
        img.load()  # dekode penuh sekarang, agar berkas rusak ketahuan di sini
        return img
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(status_code=415, detail="Berkas bukan gambar yang valid (gunakan JPEG, PNG, atau WebP).")


def _gabung_vektor(vek_teks: np.ndarray | None, vek_gambar: np.ndarray | None) -> np.ndarray:
    if vek_teks is not None and vek_gambar is not None:
        gabung = vek_teks + vek_gambar
        norm = np.linalg.norm(gabung)
        return gabung if norm == 0 else gabung / norm
    return vek_gambar if vek_gambar is not None else vek_teks


def _jalankan_inferensi(text: str | None, mentah_gambar: bytes | None) -> HasilEmbed:
    awal = time.perf_counter()
    muat_sesi_model()

    vek_teks = vek_gambar = None
    if text is not None:
        vek_teks = clip_teks.embed_teks(state["teks"], state["tok"], [text])[0]
    if mentah_gambar is not None:
        img = _dekode_gambar(mentah_gambar)
        vek_gambar = clip_gambar.embed_gambar(state["gambar"], [img], PUTAR_EXIF)[0]

    vek_terpadu = _gabung_vektor(vek_teks, vek_gambar)
    return HasilEmbed(
        dim=DIM,
        normalized=True,
        embedding=vek_terpadu.astype(float).tolist(),
        text_embedding=None if vek_teks is None else vek_teks.astype(float).tolist(),
        image_embedding=None if vek_gambar is None else vek_gambar.astype(float).tolist(),
        ms=round((time.perf_counter() - awal) * 1000, 1),
    )


def _validasi_teks(nilai: object) -> str | None:
    if nilai is None:
        return None
    if not isinstance(nilai, str):
        raise HTTPException(status_code=422, detail="Field 'text' harus berupa string.")
    teks = nilai.strip() or None
    if teks is not None and len(teks) > MAKS_KARAKTER:
        raise HTTPException(status_code=422, detail=f"Teks melebihi batas {MAKS_KARAKTER} karakter.")
    return teks


def _dekode_base64_gambar(nilai: object) -> bytes | None:
    if nilai is None or nilai == "":
        return None
    if not isinstance(nilai, str):
        raise HTTPException(status_code=422, detail="Field 'image_base64' harus berupa string.")
    payload = nilai.split(",", 1)[1] if nilai.startswith("data:") and "," in nilai else nilai
    try:
        return base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=415, detail="Data 'image_base64' tidak valid.")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "dim": DIM,
        "repo": HF_MODEL_REPO,
        "gambar": os.path.basename(PATH_GAMBAR),
        "teks": os.path.basename(PATH_TEKS),
    }


@app.post("/embed", response_model=HasilEmbed, dependencies=[Depends(cek_kunci)])
async def embed(request: Request):
    content_type = (request.headers.get("content-type") or "").lower()
    text: str | None = None
    mentah_gambar: bytes | None = None

    if "application/json" in content_type:
        try:
            body = await request.json()
        except json.JSONDecodeError:
            raise HTTPException(status_code=422, detail="Body JSON tidak valid.")
        if not isinstance(body, dict):
            raise HTTPException(status_code=422, detail="Body JSON harus berupa objek.")
        text = _validasi_teks(body.get("text"))
        mentah_gambar = _dekode_base64_gambar(body.get("image_base64"))
    else:
        form = await request.form()
        raw_text = form.get("text")
        if raw_text is not None:
            text = _validasi_teks(raw_text)
        image_field = form.get("image")
        if image_field is not None:
            if not hasattr(image_field, "read"):
                raise HTTPException(status_code=422, detail="Field 'image' harus berupa berkas gambar.")
            mentah_gambar = await image_field.read(MAKS_BYTES + 1)

    if text is None and mentah_gambar is None:
        raise HTTPException(status_code=422, detail="Kirim minimal salah satu: 'text' atau 'image'.")

    return await run_in_threadpool(_jalankan_inferensi, text, mentah_gambar)


def uji_gradio(teks: str, gambar: Image.Image | None) -> dict:
    teks_bersih = (teks or "").strip() or None
    if teks_bersih is None and gambar is None:
        return {"error": "Masukkan teks dan/atau unggah gambar untuk menguji."}

    awal = time.perf_counter()
    muat_sesi_model()

    vek_teks = clip_teks.embed_teks(state["teks"], state["tok"], [teks_bersih])[0] if teks_bersih else None
    vek_gambar = clip_gambar.embed_gambar(state["gambar"], [gambar], PUTAR_EXIF)[0] if gambar is not None else None
    vek_terpadu = _gabung_vektor(vek_teks, vek_gambar)

    return {
        "dim": DIM,
        "normalized": True,
        "ms": round((time.perf_counter() - awal) * 1000, 1),
        "has_text": vek_teks is not None,
        "has_image": vek_gambar is not None,
        "embedding_preview": [round(float(x), 6) for x in vek_terpadu[:8]],
    }


demo = gr.Interface(
    fn=uji_gradio,
    inputs=[
        gr.Textbox(label="Deskripsi Barang (Opsional)", placeholder="mis. tumbler biru tutup pink"),
        gr.Image(type="pil", label="Foto Barang (Opsional)"),
    ],
    outputs=gr.JSON(label="Hasil Embedding (512-d)"),
    title="SukaKetemu Embed",
    description="Uji model CLIP ONNX (512 dimensi). Endpoint API aktif di POST /embed dan GET /health.",
)

if os.getenv("ENABLE_GRADIO_UI", "0") == "1":
    app = gr.mount_gradio_app(app, demo, path="/")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=7860)
