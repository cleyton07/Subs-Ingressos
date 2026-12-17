-- Migration 003: Suporte a evento exemplo (demo) e destaques/line-up estruturado
ALTER TABLE events
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS highlights JSONB NOT NULL DEFAULT '[]'::jsonb;
