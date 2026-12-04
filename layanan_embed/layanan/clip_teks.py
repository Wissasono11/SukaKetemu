"""clip_teks.py: jalur teks untuk endpoint /embed.

Hanya butuh numpy, tokenizers, dan onnxruntime (TANPA torch). Dipakai oleh skrip uji dan nanti oleh FastAPI.

Model teks: clip-ViT-B-32-multilingual-v1 = DistilBERT multibahasa + mean pooling + Dense 768->512.
Pooling dan Dense sudah ada DI DALAM file ONNX, jadi di sini cukup: kalimat -> token -> ONNX -> normalisasi.
"""
from __future__ import annotations

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

MAKS_TOKEN = 128  # sama dengan max_seq_length model (kalimat lebih panjang dipotong)


def muat_tokenizer(path_json: str, maks_token: int = MAKS_TOKEN) -> Tokenizer:
    tok = Tokenizer.from_file(path_json)
    pad_id = tok.token_to_id("[PAD]")
    if pad_id is None:
        raise ValueError("Token [PAD] tidak ada di tokenizer.json")
    tok.enable_truncation(max_length=maks_token)
    tok.enable_padding(pad_id=pad_id, pad_token="[PAD]")  # samakan panjang dalam satu batch
    return tok


def buat_sesi(path_onnx: str, threads: int = 2) -> ort.InferenceSession:
    opsi = ort.SessionOptions()
    opsi.intra_op_num_threads = threads
    return ort.InferenceSession(path_onnx, opsi, providers=["CPUExecutionProvider"])


def siapkan_teks(tok: Tokenizer, daftar_teks) -> tuple[np.ndarray, np.ndarray]:
    if isinstance(daftar_teks, str):
        daftar_teks = [daftar_teks]
    enc = tok.encode_batch(list(daftar_teks))
    ids = np.array([e.ids for e in enc], dtype=np.int64)
    mask = np.array([e.attention_mask for e in enc], dtype=np.int64)
    return ids, mask


def embed_teks(sesi: ort.InferenceSession, tok: Tokenizer, daftar_teks) -> np.ndarray:
    """Mengembalikan matriks (jumlah, 512) yang sudah dinormalisasi (panjang vektor = 1)."""
    ids, mask = siapkan_teks(tok, daftar_teks)
    v = sesi.run(None, {"input_ids": ids, "attention_mask": mask})[0]
    return v / np.linalg.norm(v, axis=1, keepdims=True)
