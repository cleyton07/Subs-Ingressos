-- Migration 001: Schema inicial SUBVERSO ROOF
-- Fuso horário padrão: America/Sao_Paulo | Valores monetários em centavos (INTEGER)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Equipe (Admin e Portaria)
CREATE TABLE IF NOT EXISTS staff_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'portaria')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Configurações gerais do site
CREATE TABLE IF NOT EXISTS site_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'SUBVERSO ROOF',
  logo_url TEXT,
  instagram_url TEXT NOT NULL DEFAULT 'https://www.instagram.com/subversoroof/',
  contact_email TEXT NOT NULL DEFAULT '[PREENCHER E-MAIL DE CONTATO]',
  contact_whatsapp TEXT NOT NULL DEFAULT '[PREENCHER WHATSAPP DE ATENDIMENTO]',
  pix_expiration_minutes INTEGER NOT NULL DEFAULT 15 CHECK (pix_expiration_minutes BETWEEN 5 AND 120),
  receipt_hold_minutes INTEGER NOT NULL DEFAULT 15 CHECK (receipt_hold_minutes BETWEEN 5 AND 120),
  service_fee_bps INTEGER NOT NULL DEFAULT 0 CHECK (service_fee_bps BETWEEN 0 AND 2000),
  privacy_policy_text TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Eventos
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  edition_label TEXT NOT NULL DEFAULT 'EVENTO',
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'ended', 'cancelled')),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  venue_name TEXT NOT NULL DEFAULT '[PREENCHER LOCAL]',
  full_address TEXT NOT NULL DEFAULT '[PREENCHER ENDEREÇO COMPLETO]',
  age_rating TEXT NOT NULL DEFAULT '18+',
  djs JSONB NOT NULL DEFAULT '[]'::jsonb,
  rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  banner_url TEXT,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Categorias / Lotes de Ingresso
CREATE TABLE IF NOT EXISTS ticket_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  capacity INTEGER NOT NULL CHECK (capacity >= 0),
  reserved_count INTEGER NOT NULL DEFAULT 0,
  sold_count INTEGER NOT NULL DEFAULT 0,
  max_per_cpf INTEGER NOT NULL DEFAULT 2 CHECK (max_per_cpf >= 1),
  max_per_order INTEGER NOT NULL DEFAULT 4 CHECK (max_per_order >= 1),
  sales_start_at TIMESTAMPTZ,
  sales_end_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_ticket_stock CHECK (
    reserved_count >= 0 AND sold_count >= 0 AND (reserved_count + sold_count) <= capacity
  )
);

-- 5. Veículos de Transporte (Ônibus e Van)
CREATE TABLE IF NOT EXISTS transport_vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('bus', 'van')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  capacity INTEGER NOT NULL CHECK (capacity >= 0),
  reserved_count INTEGER NOT NULL DEFAULT 0,
  sold_count INTEGER NOT NULL DEFAULT 0,
  departure_at TIMESTAMPTZ,
  return_at TIMESTAMPTZ,
  allow_without_ticket BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_transport_stock CHECK (
    reserved_count >= 0 AND sold_count >= 0 AND (reserved_count + sold_count) <= capacity
  )
);

-- 6. Rotas e Pontos de Embarque
CREATE TABLE IF NOT EXISTS transport_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  city TEXT NOT NULL,
  boarding_point TEXT NOT NULL,
  address_notes TEXT NOT NULL DEFAULT '',
  departure_time TEXT NOT NULL DEFAULT '[PREENCHER HORÁRIO]',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 7. Pedidos
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  buyer_name TEXT NOT NULL,
  buyer_cpf_hash TEXT NOT NULL,
  buyer_cpf_encrypted TEXT NOT NULL,
  buyer_cpf_masked TEXT NOT NULL,
  buyer_phone_encrypted TEXT NOT NULL,
  buyer_phone_masked TEXT NOT NULL,
  buyer_email TEXT NOT NULL,
  buyer_city TEXT NOT NULL,
  subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
  fee_cents INTEGER NOT NULL DEFAULT 0 CHECK (fee_cents >= 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'awaiting_review', 'paid', 'expired', 'cancelled', 'refund_review', 'rejected')
  ),
  expires_at TIMESTAMPTZ NOT NULL,
  access_token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Itens do Pedido
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('ticket', 'transport')),
  ticket_category_id UUID REFERENCES ticket_categories(id) ON DELETE RESTRICT,
  transport_vehicle_id UUID REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  transport_route_id UUID REFERENCES transport_routes(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0)
);

-- 9. Pagamentos (Mercado Pago PIX ou Aprovação Manual)
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('mercadopago', 'manual')),
  external_payment_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  qr_code TEXT,
  qr_code_base64 TEXT,
  expires_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Comprovantes de Pagamento (Storage Privado)
CREATE TABLE IF NOT EXISTS payment_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'application/pdf')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  sha256 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES staff_users(id),
  review_reason TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Ingressos e Passes de Transporte Emitidos
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  order_item_id UUID NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  ticket_type TEXT NOT NULL CHECK (ticket_type IN ('entry', 'transport')),
  ticket_category_id UUID REFERENCES ticket_categories(id),
  transport_vehicle_id UUID REFERENCES transport_vehicles(id),
  transport_route_id UUID REFERENCES transport_routes(id),
  holder_name TEXT NOT NULL,
  holder_cpf_masked TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  qr_token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'used', 'cancelled')),
  used_at TIMESTAMPTZ,
  used_by_staff_id UUID REFERENCES staff_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Idempotência de Webhooks
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  external_event_id TEXT NOT NULL,
  payment_id TEXT,
  payload_hash TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, external_event_id)
);

-- 13. Auditoria Administrativa
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id UUID REFERENCES staff_users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices operacionais e de performance
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_orders_event_status ON orders(event_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_cpf_hash_event ON orders(buyer_cpf_hash, event_id);
CREATE INDEX IF NOT EXISTS idx_orders_expires_at ON orders(expires_at) WHERE status IN ('pending', 'awaiting_review');
CREATE INDEX IF NOT EXISTS idx_tickets_event_status ON tickets(event_id, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON admin_audit_logs(created_at DESC);

-- Row Level Security (RLS)
ALTER TABLE staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Políticas de leitura pública apenas para catálogo publicado
DROP POLICY IF EXISTS public_read_site_settings ON site_settings;
CREATE POLICY public_read_site_settings ON site_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS public_read_published_events ON events;
CREATE POLICY public_read_published_events ON events
  FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS public_read_active_categories ON ticket_categories;
CREATE POLICY public_read_active_categories ON ticket_categories
  FOR SELECT USING (
    active = true AND EXISTS (
      SELECT 1 FROM events e WHERE e.id = ticket_categories.event_id AND e.status = 'published'
    )
  );

DROP POLICY IF EXISTS public_read_active_vehicles ON transport_vehicles;
CREATE POLICY public_read_active_vehicles ON transport_vehicles
  FOR SELECT USING (
    active = true AND EXISTS (
      SELECT 1 FROM events e WHERE e.id = transport_vehicles.event_id AND e.status = 'published'
    )
  );

DROP POLICY IF EXISTS public_read_active_routes ON transport_routes;
CREATE POLICY public_read_active_routes ON transport_routes
  FOR SELECT USING (active = true);

-- Buckets privados/públicos no Supabase Storage (ignora caso não esteja no Supabase Storage)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'receipts',
      'receipts',
      false,
      5242880,
      ARRAY['image/jpeg', 'image/png', 'application/pdf']
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'event-media',
      'event-media',
      true,
      10485760,
      ARRAY['image/jpeg', 'image/png', 'image/webp']
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
