"""clip_gambar.py: jalur gambar untuk endpoint /embed.

Hanya butuh numpy, pillow, dan onnxruntime (TANPA torch), supaya image Docker nanti ringan.
Dipakai oleh export_gambar_onnx.py (untuk menguji) dan nanti oleh layanan FastAPI.

Preprocessing meniru CLIPImageProcessor (model clip-ViT-B-32):
  RGB -> perkecil sisi terpendek jadi 224 (bicubic) -> potong tengah 224x224
  -> bagi 255 -> kurangi mean, bagi std -> susunan (3, 224, 224)
"""
from __future__ import annotations

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

UKURAN = 224
MEAN = np.array([0.48145466, 0.4578275, 0.40821073], dtype=np.float32)
STD = np.array([0.26862954, 0.26130258, 0.27577711], dtype=np.float32)


def siapkan_gambar(sumber, putar_exif: bool = False) -> np.ndarray:
    """sumber: path file, file-like (mis. unggahan), atau PIL.Image. Hasil: float32 (3, 224, 224).

    putar_exif=False meniru Eksperimen 1 (foto dibaca apa adanya). Foto HP kadang menyimpan arah
    putar di metadata EXIF; kalau ingin foto 'tegak' seperti yang dilihat manusia, set True
    (lakukan di ekspor, pengujian, dan layanan dengan nilai yang sama).
    """
    img = sumber if isinstance(sumber, Image.Image) else Image.open(sumber)
    if putar_exif:
        img = ImageOps.exif_transpose(img)
    img = img.convert("RGB")

    w, h = img.size
    if w <= h:
        nw, nh = UKURAN, max(UKURAN, int(UKURAN * h / w))
    else:
        nh, nw = UKURAN, max(UKURAN, int(UKURAN * w / h))
    img = img.resize((nw, nh), Image.BICUBIC)

    kiri, atas = (nw - UKURAN) // 2, (nh - UKURAN) // 2
    img = img.crop((kiri, atas, kiri + UKURAN, atas + UKURAN))

    arr = np.asarray(img, dtype=np.float32) / 255.0
    arr = (arr - MEAN) / STD
    return np.ascontiguousarray(arr.transpose(2, 0, 1))


def buat_sesi(path_onnx: str, threads: int = 2) -> ort.InferenceSession:
    opsi = ort.SessionOptions()
    opsi.intra_op_num_threads = threads
    return ort.InferenceSession(path_onnx, opsi, providers=["CPUExecutionProvider"])


def embed_gambar(sesi: ort.InferenceSession, daftar_sumber, putar_exif: bool = False) -> np.ndarray:
    """Mengembalikan matriks (jumlah, 512) yang sudah dinormalisasi (panjang vektor = 1)."""
    x = np.stack([siapkan_gambar(s, putar_exif) for s in daftar_sumber]).astype(np.float32)
    v = sesi.run(None, {"pixel_values": x})[0]
    return v / np.linalg.norm(v, axis=1, keepdims=True)
