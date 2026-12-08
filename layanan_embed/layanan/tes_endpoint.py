"""tes_endpoint.py: uji cepat endpoint /embed (lokal atau di Hugging Face Spaces). Hanya pustaka standar Python.

Contoh:
    python tes_endpoint.py http://127.0.0.1:7860 --foto data/foto/kipas_hilang.jpeg --lokal model_onnx
    python tes_endpoint.py https://USER-NAMASPACE.hf.space --kunci RAHASIA --foto data/foto/kipas_hilang.jpeg --lokal model_onnx

Opsi:
    --kunci      nilai header X-API-Key (bila layanan memakai API_KEY)
    --hf-token   token Hugging Face (bila Space bersifat private)
    --foto       satu foto untuk diuji
    --lokal      folder model_onnx lokal; hasil endpoint dibandingkan dengan hitungan lokal (cosine harus ~1)
"""
import argparse
import json
import statistics
import sys
import time
import urllib.error
import urllib.request
import uuid


def multipart(fields, files):
    batas = uuid.uuid4().hex
    badan = b""
    for k, v in fields.items():
        badan += f'--{batas}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n'.encode() + v.encode("utf-8") + b"\r\n"
    for k, (nama, data, tipe) in files.items():
        badan += (f'--{batas}\r\nContent-Disposition: form-data; name="{k}"; filename="{nama}"\r\n'
                  f"Content-Type: {tipe}\r\n\r\n").encode() + data + b"\r\n"
    badan += f"--{batas}--\r\n".encode()
    return badan, f"multipart/form-data; boundary={batas}"


def panggil(url, header, fields=None, files=None, metode="POST", timeout=120):
    h = dict(header)
    data = None
    if metode == "POST":
        data, tipe = multipart(fields or {}, files or {})
        h["Content-Type"] = tipe
    req = urllib.request.Request(url, data=data, headers=h, method=metode)
    awal = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            hasil = json.loads(r.read())
            return r.status, hasil, (time.perf_counter() - awal) * 1000
    except urllib.error.HTTPError as e:
        isi = e.read().decode("utf-8", "replace")[:300]
        return e.code, isi, (time.perf_counter() - awal) * 1000


def cos(a, b):
    import math
    return sum(x * y for x, y in zip(a, b)) / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    ap.add_argument("--kunci", default="")
    ap.add_argument("--hf-token", default="")
    ap.add_argument("--foto", default="")
    ap.add_argument("--lokal", default="")
    ap.add_argument("--teks", default="tumbler biru tutup pink dengan gantungan kunci huruf A")
    a = ap.parse_args()

    base = a.url.rstrip("/")
    header = {}
    if a.kunci:
        header["X-API-Key"] = a.kunci
    if a.hf_token:
        header["Authorization"] = f"Bearer {a.hf_token}"

    gagal = 0

    def periksa(nama, kondisi, info=""):
        nonlocal gagal
        print(f"  [{'OK ' if kondisi else 'GAGAL'}] {nama} {info}")
        if not kondisi:
            gagal += 1

    print("1. /health")
    kode, hasil, _ = panggil(f"{base}/health", header, metode="GET")
    periksa("status 200 dan dim 512", kode == 200 and isinstance(hasil, dict) and hasil.get("dim") == 512, f"-> {hasil}")

    print("2. teks saja")
    kode, hasil, ms = panggil(f"{base}/embed", header, fields={"text": a.teks})
    ok = kode == 200 and isinstance(hasil, dict) and hasil["text_embedding"] and len(hasil["text_embedding"]) == 512 \
        and hasil["image_embedding"] is None
    periksa("512 angka teks", ok, f"({ms:.0f} ms total, {hasil.get('ms') if isinstance(hasil, dict) else '-'} ms di server)")
    vek_teks = hasil["text_embedding"] if ok else None

    vek_img = None
    if a.foto:
        print("3. foto saja")
        with open(a.foto, "rb") as f:
            data = f.read()
        tipe = "image/png" if a.foto.lower().endswith(".png") else "image/jpeg"
        kode, hasil, ms = panggil(f"{base}/embed", header, files={"image": (a.foto.split("/")[-1], data, tipe)})
        ok = kode == 200 and isinstance(hasil, dict) and hasil["image_embedding"] and len(hasil["image_embedding"]) == 512
        periksa("512 angka gambar", ok, f"({ms:.0f} ms total, {hasil.get('ms') if isinstance(hasil, dict) else '-'} ms di server)")
        vek_img = hasil["image_embedding"] if ok else None

        print("4. foto + teks dalam satu permintaan")
        kode, hasil, ms = panggil(f"{base}/embed", header, fields={"text": a.teks},
                                  files={"image": (a.foto.split("/")[-1], data, tipe)})
        ok = kode == 200 and isinstance(hasil, dict) and hasil["image_embedding"] and hasil["text_embedding"]
        periksa("dua vektor", ok, f"({ms:.0f} ms total)")

        print("5. kecepatan (5 permintaan foto berurutan)")
        waktu = []
        for _ in range(5):
            _, _, t = panggil(f"{base}/embed", header, files={"image": ("x.jpg", data, tipe)})
            waktu.append(t)
        print(f"     median {statistics.median(waktu):.0f} ms | maks {max(waktu):.0f} ms (termasuk jaringan)")

    print("6. penolakan input salah")
    kode, _, _ = panggil(f"{base}/embed", header)
    periksa("tanpa input -> 422", kode == 422, f"(kode {kode})")
    kode, _, _ = panggil(f"{base}/embed", header, files={"image": ("x.jpg", b"bukan gambar", "image/jpeg")})
    periksa("bukan gambar -> 415", kode == 415, f"(kode {kode})")
    if a.kunci:
        kode, _, _ = panggil(f"{base}/embed", {k: v for k, v in header.items() if k != "X-API-Key"}, fields={"text": "x"})
        periksa("tanpa kunci -> 401", kode == 401, f"(kode {kode})")

    if a.lokal:
        print("7. banding dengan hitungan lokal (cosine harus ~1)")
        sys.path.insert(0, ".")
        import clip_gambar
        import clip_teks
        st = clip_teks.buat_sesi(f"{a.lokal}/teks_fp32.onnx")
        tok = clip_teks.muat_tokenizer(f"{a.lokal}/tokenizer.json")
        lokal_t = clip_teks.embed_teks(st, tok, [a.teks])[0].tolist()
        if vek_teks:
            c = cos(vek_teks, lokal_t)
            periksa("teks endpoint = teks lokal", c > 0.9999, f"(cosine {c:.6f})")
        if a.foto and vek_img:
            sg = clip_gambar.buat_sesi(f"{a.lokal}/gambar_fp32.onnx")
            lokal_i = clip_gambar.embed_gambar(sg, [a.foto])[0].tolist()
            c = cos(vek_img, lokal_i)
            periksa("gambar endpoint = gambar lokal", c > 0.9999, f"(cosine {c:.6f})")

    print("\nHASIL:", "SEMUA OK" if gagal == 0 else f"{gagal} pemeriksaan GAGAL")
    sys.exit(1 if gagal else 0)


if __name__ == "__main__":
    main()
