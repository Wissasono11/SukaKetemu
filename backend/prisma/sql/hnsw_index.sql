-- Indeks vektor HNSW untuk mempercepat pencarian kemiripan kosinus 512-d (PRD NFR latensi p95 < 200ms)
-- Jalankan dengan: npx prisma db execute --file prisma/sql/hnsw_index.sql
CREATE INDEX IF NOT EXISTS report_embedding_hnsw_idx
  ON "Report"
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
