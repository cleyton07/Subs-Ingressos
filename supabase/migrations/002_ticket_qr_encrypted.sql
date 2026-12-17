-- Migration 002: Armazenamento criptografado do token do QR para re-exibição segura ao titular
ALTER TABLE tickets
  ADD COLUMN IF NOT EXISTS qr_token_encrypted TEXT;
