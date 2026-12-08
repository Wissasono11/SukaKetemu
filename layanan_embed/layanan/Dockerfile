FROM python:3.11-slim

# Hugging Face Spaces menjalankan container sebagai pengguna dengan uid 1000
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    PYTHONUNBUFFERED=1

WORKDIR $HOME/app

COPY --chown=user requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=user . .

# Pengaturan layanan (bisa diubah di Settings > Variables and secrets pada Space)
ENV MODEL_DIR=model_onnx \
    ORT_THREADS=2

EXPOSE 7860
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
