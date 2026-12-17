import fs from "node:fs";
import { getPool, withTransaction } from "../lib/db";
import { hashPassword } from "../lib/security";

if (fs.existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

async function seed() {
  const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_SEED_PASSWORD;
  const adminName = process.env.ADMIN_SEED_NAME?.trim() || "Administrador SUBVERSO";

  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO site_settings (id, brand_name, instagram_url)
       VALUES (1, 'SUBVERSO ROOF', 'https://www.instagram.com/subversoroof/')
       ON CONFLICT (id) DO NOTHING`
    );

    if (adminEmail && adminPassword && adminPassword.length >= 8) {
      const passwordHash = hashPassword(adminPassword);
      await client.query(
        `INSERT INTO staff_users (name, email, password_hash, role, active)
         VALUES ($1, $2, $3, 'admin', true)
         ON CONFLICT (email) DO NOTHING`,
        [adminName, adminEmail, passwordHash]
      );
      console.log(`Usuário admin verificado/criado: ${adminEmail}`);
    } else {
      console.log(
        "ADMIN_SEED_EMAIL ou ADMIN_SEED_PASSWORD (>=8 chars) não definidos; pulando criação de admin."
      );
    }

    const demoSlug = "subverso-roof-baile-no-topo";
    const existingDemo = await client.query<{ id: string }>(
      "SELECT id FROM events WHERE slug = $1 LIMIT 1",
      [demoSlug]
    );

    if (existingDemo.rowCount === 0) {
      const djs = [
        {
          name: "MC Vermelho",
          style: "Atração principal",
          time: "2h",
          photoUrl: "/demo/artist-mc-vermelho.jpg",
        },
        {
          name: "DJ Kaique Roof",
          style: "Baile funk",
          time: "0h30",
          photoUrl: "/demo/artist-dj-kaique.jpg",
        },
        {
          name: "MC Luna ZL",
          style: "Participação especial",
          time: "3h30",
          photoUrl: "/demo/artist-mc-luna.jpg",
        },
        {
          name: "DJ Nandin 015",
          style: "Abertura",
          time: "22h",
          photoUrl: "/demo/artist-dj-nandin.jpg",
        },
        {
          name: "DJ Breu",
          style: "Encerramento",
          time: "4h30",
          photoUrl: "/demo/artist-dj-breu.svg",
        },
      ];

      const rules = [
        "Documento oficial com foto obrigatório.",
        "Ingresso válido para uma entrada.",
        "Proibido entrar com bebidas, vidros ou objetos cortantes.",
      ];

      const highlights = [
        "Line-up completo",
        "Rooftop com vista",
        "8 horas de festa",
        "Transporte opcional de ônibus ou van",
      ];

      const galleryUrls = [
        "/demo/flyer-baile.jpg",
        "/demo/gallery-1.jpg",
        "/demo/gallery-2.svg",
        "/demo/gallery-3.svg",
      ];

      const evtRes = await client.query<{ id: string }>(
        `INSERT INTO events (
          slug, title, edition_label, subtitle, description, status,
          starts_at, ends_at, venue_name, full_address, age_rating,
          djs, rules, highlights, banner_url, gallery_urls, featured, is_demo
        ) VALUES (
          $1, $2, $3, $4, $5, 'published',
          $6, $7, $8, $9, $10,
          $11::jsonb, $12::jsonb, $13::jsonb, $14, $15::jsonb, true, true
        ) RETURNING id`,
        [
          demoSlug,
          "SUBVERSO ROOF: Baile no Topo",
          "PRÓXIMO EVENTO",
          "Uma noite de funk no alto da cidade, com DJs, MCs, luz vermelha e pista até o amanhecer.",
          "Uma noite de funk no alto da cidade, com DJs, MCs, luz vermelha e pista até o amanhecer.",
          "2027-03-20T22:00:00-03:00",
          "2027-03-21T06:00:00-03:00",
          "Rooftop Exemplo, Boituva/SP",
          "Rooftop Exemplo, Boituva/SP (endereço a definir)",
          "18 anos",
          JSON.stringify(djs),
          JSON.stringify(rules),
          JSON.stringify(highlights),
          "/demo/hero-rooftop.jpg",
          JSON.stringify(galleryUrls),
        ]
      );

      const eventId = evtRes.rows[0].id;

      await client.query(
        `INSERT INTO ticket_categories (
          event_id, name, description, price_cents, capacity, max_per_cpf, max_per_order, active, sort_order
        ) VALUES ($1, $2, $3, $4, $5, 4, 6, true, 1)`,
        [
          eventId,
          "Ingresso Pista",
          "Acesso completo à pista do rooftop durante as 8 horas de festa.",
          18000,
          300,
        ]
      );

      const vehicles = [
        {
          type: "bus",
          name: "Ônibus ida e volta",
          description: "Transporte oficial de ida e volta com embarque nas rotas cadastradas. Retorno às 6h30.",
          priceCents: 11000,
          capacity: 46,
        },
        {
          type: "van",
          name: "Van ida e volta",
          description: "Van executiva de ida e volta com vagas limitadas. Retorno às 6h30.",
          priceCents: 12000,
          capacity: 15,
        },
      ] as const;

      const demoRoutes = [
        ["Boituva", "a confirmar", "21h15", "Ponto exato a confirmar • Retorno às 6h30", 1],
        ["Tatuí", "a confirmar", "20h45", "Ponto exato a confirmar • Retorno às 6h30", 2],
        ["Capela do Alto", "a confirmar", "20h30", "Ponto exato a confirmar • Retorno às 6h30", 3],
      ] as const;

      for (const v of vehicles) {
        const vehRes = await client.query<{ id: string }>(
          `INSERT INTO transport_vehicles (
            event_id, type, name, description, price_cents, capacity,
            departure_at, return_at, allow_without_ticket, active
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, true)
          RETURNING id`,
          [
            eventId,
            v.type,
            v.name,
            v.description,
            v.priceCents,
            v.capacity,
            "2027-03-20T20:30:00-03:00",
            "2027-03-21T06:30:00-03:00",
          ]
        );

        const vehicleId = vehRes.rows[0].id;
        for (const [city, boardingPoint, departureTime, notes, sortOrder] of demoRoutes) {
          await client.query(
            `INSERT INTO transport_routes (
              vehicle_id, city, boarding_point, address_notes, departure_time, active, sort_order
            ) VALUES ($1, $2, $3, $4, $5, true, $6)`,
            [vehicleId, city, boardingPoint, notes, departureTime, sortOrder]
          );
        }
      }

      console.log("Evento exemplo 'SUBVERSO ROOF: Baile no Topo' semeado com sucesso.");
    } else {
      console.log("Evento exemplo já existente no banco.");
    }
  });

  await getPool().end();
  console.log("Seed concluído.");
}

seed().catch((err) => {
  console.error("Erro no seed:", err);
  process.exit(1);
});
