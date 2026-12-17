# SUBVERSO ROOF — Plataforma Oficial de Ingressos e Transporte

Sistema comercial completo de venda de ingressos, transporte oficial (ônibus e van), pagamento via PIX (Mercado Pago), envio de comprovantes, emissão de QR Code único e controle de portaria.

- **Stack:** Next.js (App Router), TypeScript, Tailwind CSS v4, PostgreSQL / Supabase, Mercado Pago PIX, `qrcode`, `jsqr` e Resend.
- **Valores monetários:** armazenados e calculados integralmente em **centavos (`INTEGER`)** no servidor.
- **Fuso horário:** `America/Sao_Paulo`.

---

## 1. Instalação Local

```bash
npm install
cp .env.example .env.local
```

Preencha as variáveis em `.env.local` (detalhes abaixo), aplique as migrations e execute o seed inicial:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Para produção local:

```bash
npm run build
npm run start
```

---

## 2. Variáveis de Ambiente (`.env.example`)

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | Sim | String de conexão PostgreSQL / Supabase |
| `NEXT_PUBLIC_SUPABASE_URL` | Para comprovantes | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Para cliente Supabase | Chave pública anônima |
| `SUPABASE_SERVICE_ROLE_KEY` | Para comprovantes | Chave service role (somente servidor) |
| `SESSION_SECRET` | Sim | Segredo aleatório (mínimo 32 caracteres) |
| `DATA_ENCRYPTION_KEY` | Sim | Chave hex de 64 caracteres (32 bytes) para AES-256-GCM |
| `MERCADOPAGO_ACCESS_TOKEN` | Para PIX | Access Token de produção do Mercado Pago |
| `MERCADOPAGO_WEBHOOK_SECRET` | Recomendado/Prod | Assinatura secreta de webhooks do Mercado Pago |
| `RESEND_API_KEY` | Para e-mail | API Key do Resend |
| `EMAIL_FROM` | Para e-mail | Remetente verificado (ex.: `SUBVERSO ROOF <ingressos@seudominio.com>`) |
| `NEXT_PUBLIC_APP_URL` | Sim | URL pública da aplicação (usada no webhook PIX e links) |
| `CRON_SECRET` | Opcional | Token Bearer para `/api/cron/expire-orders` (se omitido, usa `SESSION_SECRET`) |
| `ADMIN_SEED_NAME` / `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` | Seed | Credenciais iniciais do administrador |

---

## 3. Configuração do Mercado Pago (PIX e Webhook)

1. Acesse o painel de Desenvolvedores do Mercado Pago e crie uma aplicação de Checkout Transparente / Pagamentos.
2. Copie o **Access Token de Produção** para `MERCADOPAGO_ACCESS_TOKEN`.
3. Em **Webhooks**, cadastre a URL:
   - `https://SEU-DOMINIO/api/webhooks/mercadopago`
   - Evento: **Pagamentos (`payment`)**.
4. Copie a **Assinatura Secreta** para `MERCADOPAGO_WEBHOOK_SECRET`.
5. Segurança implementada:
   - Assinatura `x-signature` validada por HMAC-SHA256.
   - Pagamento sempre consultado na API do Mercado Pago e conferido em centavos.
   - Idempotência via tabela `webhook_events` (webhooks repetidos nunca duplicam ingressos).
   - Pagamento recebido após expiração da reserva entra em `refund_review` sem ultrapassar a capacidade.

---

## 4. Configuração de E-mail Transacional (Resend)

1. Crie uma conta em [resend.com](https://resend.com) e verifique seu domínio de envio.
2. Gere uma API Key e preencha `RESEND_API_KEY` e `EMAIL_FROM`.
3. A confirmação de pagamento dispara o envio automático com os códigos e informações do evento.

---

## 5. Deploy e Expiração Automática de Reservas

1. Suba o projeto (ex.: Vercel) com todas as variáveis de ambiente configuradas (nunca exponha chaves privadas com prefixo `NEXT_PUBLIC_`).
2. Rode `npm run db:migrate` e `npm run db:seed` apontando para o banco de produção.
3. Configure um Cron Job (a cada 1–5 minutos) chamando:
   - `POST https://SEU-DOMINIO/api/cron/expire-orders`
   - Header: `Authorization: Bearer <CRON_SECRET>`
   - Além disso, o próprio checkout já libera reservas expiradas antes de travar o estoque.

---

## 6. Backup e Segurança

- **Banco de dados:** habilite backups automáticos diários (Point-in-Time Recovery no Supabase ou `pg_dump` agendado).
- **Storage privado:** comprovantes ficam no bucket `receipts` (privado) e só são abertos via URL assinada de curta duração no admin.
- **LGPD:** CPF e telefone são criptografados (`AES-256-GCM`) e exibidos mascarados; exportações CSV protegem contra injeção de fórmulas (`=`, `+`, `-`, `@`).

---

## 7. Manual Rápido do Admin e Portaria

1. **Login da equipe:** acesse `/admin/login`.
2. **Eventos e Lotes:** na aba **Eventos & Lotes**, cadastre o evento como rascunho, crie as categorias (Pista, VIP, Open Bar etc.) com preço, capacidade e limite por CPF, e mude o status para **Publicado**.
3. **Transporte e Rotas:** na aba **Transporte & Rotas**, cadastre ônibus e vans (definindo se permitem compra sem ingresso) e edite as cidades/pontos de embarque (iniciando com Boituva, Tatuí e Capela do Alto).
4. **Pedidos e Comprovantes:** na aba **Pedidos & Relatórios**, filtre por evento, status ou cidade, visualize comprovantes, aprove/rejeite com motivo e exporte planilhas CSV (`Compradores`, `Passageiros`, `Ingressos`, `Resumo`).
5. **Portaria (`/portaria`):** faça login com perfil `portaria` ou `admin`, abra a câmera para ler os QR Codes (ou digite o código `SR-...`) e acompanhe a lista de passageiros por rota. A baixa como `UTILIZADO` é atômica, impedindo duas entradas com o mesmo ingresso.

---

## 8. Créditos das Imagens de Demonstração (`public/demo/`)

- `hero-rooftop.jpg`, `flyer-baile.jpg`, `gallery-1.jpg`, `artist-mc-vermelho.jpg`, `artist-dj-kaique.jpg`, `artist-mc-luna.jpg`, `artist-dj-nandin.jpg`: imagens originais geradas por IA (Nano Banana) exclusivamente para demonstração visual do evento exemplo.
- `artist-dj-breu.svg`, `gallery-2.svg`, `gallery-3.svg`: artes vetoriais originais criadas para o projeto SUBVERSO ROOF.
- Eventos marcados com `is_demo = TRUE` possuem cobrança real bloqueada no servidor e são ocultados automaticamente quando `DISABLE_DEMO_EVENTS="true"` ou em deploy de produção (`VERCEL_ENV="production"`).

