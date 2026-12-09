export interface EmbeddingRequest {
  text: string;
  imageBase64?: string;
}

export interface EmbeddingResponse {
  // Vektor 512-d terpadu (atau terpisah jika model mengembalikan keduanya)
  embedding: number[];
  imageEmbedding?: number[];
  textEmbedding?: number[];
}

/**
 * Memanggil POST /embed pada kontainer Docker Hugging Face Spaces.
 * Mengembalikan null secara aman jika timeout (> 6 dtk) atau kontainer sedang rebuild,
 * sehingga memicu fallback PENDING_VECTOR tanpa error ke pengguna.
 */
export async function requestMultimodalEmbedding(
  payload: EmbeddingRequest
): Promise<EmbeddingResponse | null> {
  const baseUrl = process.env.AI_SERVICE_URL;
  const apiKey = process.env.AI_SERVICE_API_KEY;
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS || 6000);

  if (!baseUrl) {
    console.warn('AI_SERVICE_URL belum dikonfigurasi; fallback ke PENDING_VECTOR');
    return null;
  }

  if (!apiKey) {
    console.warn('AI_SERVICE_API_KEY belum dikonfigurasi; fallback ke PENDING_VECTOR');
    return null;
  }

  try {
    const response = await fetch(`${baseUrl}/embed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
        // Sengaja tidak menyertakan cookie/token SSO sesuai aturan isolasi layanan
      },
      body: JSON.stringify({
        text: payload.text,
        image_base64: payload.imageBase64 ?? null,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      console.error(`AI Service merespons status ${response.status}`);
      return null;
    }

    const data = (await response.json()) as {
      embedding?: number[];
      image_embedding?: number[];
      text_embedding?: number[];
    };

    if (!Array.isArray(data.embedding) || data.embedding.length !== 512) {
      console.error('Format vektor dari AI Service tidak valid (harus 512 dimensi)');
      return null;
    }

    return {
      embedding: data.embedding,
      imageEmbedding: data.image_embedding,
      textEmbedding: data.text_embedding,
    };
  } catch (error) {
    // Menangkap TimeoutError (AbortError) maupun kegagalan jaringan saat HFS rebuild
    console.warn(
      'Pemanggilan AI Service gagal/timeout, mengaktifkan fallback PENDING_VECTOR:',
      error instanceof Error ? error.message : 'Unknown error'
    );
    return null;
  }
}