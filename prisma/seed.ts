import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const TICKET_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const usedTickets = new Set<string>();
function ticket() {
  let code: string;
  do {
    let c = "";
    for (let i = 0; i < 5; i++)
      c += TICKET_ALPHABET[Math.floor(Math.random() * TICKET_ALPHABET.length)];
    code = `VLT-${c}`;
  } while (usedTickets.has(code));
  usedTickets.add(code);
  return code;
}
function token(len = 24) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let t = "";
  for (let i = 0; i < len; i++)
    t += chars[Math.floor(Math.random() * chars.length)];
  return t;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const MODELS = [
  "Honda Civic",
  "Toyota Corolla",
  "VW Golf",
  "Jeep Compass",
  "Hyundai HB20",
  "Chevrolet Onix",
  "Fiat Pulse",
  "BMW 320i",
  "Mercedes C180",
  "Audi A3",
  "Renault Kwid",
  "Nissan Kicks",
];
const COLORS = ["Preto", "Branco", "Prata", "Cinza", "Vermelho", "Azul"];
const NAMES = [
  "Ana Souza",
  "Bruno Lima",
  "Carla Dias",
  "Diego Alves",
  "Eduarda Melo",
  "Felipe Rocha",
  "Gabriela Nunes",
  "Henrique Costa",
  "Isabela Cruz",
  "João Pedro",
  "Karina Reis",
  "Lucas Martins",
];

function plate() {
  const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const n = () => Math.floor(Math.random() * 10);
  return `${pick(L.split(""))}${pick(L.split(""))}${pick(L.split(""))}${n()}${pick(L.split(""))}${n()}${n()}`;
}
function phone() {
  return `+5511${rand(90000, 99999)}${rand(1000, 9999)}`;
}

async function main() {
  console.log("Limpando dados antigos...");
  await prisma.smsLog.deleteMany();
  await prisma.serviceRequest.deleteMany();
  await prisma.specialDate.deleteMany();
  await prisma.priceRule.deleteMany();
  await prisma.user.deleteMany();
  await prisma.establishment.deleteMany();

  const pass = await bcrypt.hash("123456", 10);

  console.log("Criando estabelecimentos...");
  const estab1 = await prisma.establishment.create({
    data: {
      name: "Estacionamento Central Plaza",
      cnpj: "12.345.678/0001-90",
      address: "Av. Paulista, 1500 - São Paulo, SP",
      phone: "+551133334444",
      basePrice: 15,
      platformFeePct: 10,
    },
  });
  const estab2 = await prisma.establishment.create({
    data: {
      name: "Shopping Center Plaza",
      cnpj: "98.765.432/0001-10",
      address: "Rua das Flores, 200 - São Paulo, SP",
      phone: "+551144445555",
      basePrice: 25,
      platformFeePct: 10,
    },
  });

  console.log("Criando regras de preço e datas especiais...");
  for (const est of [estab1, estab2]) {
    await prisma.priceRule.create({
      data: {
        establishmentId: est.id,
        name: "Preço Padrão",
        basePrice: est.basePrice,
        multiplier: 1,
        weekdays: "0,1,2,3,4,5,6",
        startTime: "00:00",
        endTime: "23:59",
        active: true,
        validFrom: new Date(),
      },
    });
    await prisma.priceRule.create({
      data: {
        establishmentId: est.id,
        name: "Happy Hour (noite)",
        basePrice: est.basePrice,
        multiplier: 1.3,
        weekdays: "4,5,6",
        startTime: "18:00",
        endTime: "23:59",
        active: true,
        validFrom: new Date(),
      },
    });
    await prisma.specialDate.createMany({
      data: [
        {
          establishmentId: est.id,
          name: "Natal",
          date: new Date("2026-12-24"),
          multiplier: 1.5,
          active: true,
        },
        {
          establishmentId: est.id,
          name: "Ano Novo",
          date: new Date("2026-12-31"),
          multiplier: 2,
          active: true,
        },
      ],
    });
  }

  console.log("Criando usuários (todos os níveis de acesso)...");
  await prisma.user.create({
    data: {
      name: "Admin Master",
      email: "master@valet.com",
      passwordHash: pass,
      role: "ADMIN_MASTER",
      status: "ACTIVE",
    },
  });

  // Estabelecimento 1
  await prisma.user.create({
    data: {
      name: "João Administrador",
      email: "admin@valet.com",
      passwordHash: pass,
      role: "ADMIN_ESTABELECIMENTO",
      establishmentId: estab1.id,
      status: "ACTIVE",
    },
  });
  await prisma.user.create({
    data: {
      name: "Fernanda Finanças",
      email: "financeiro@valet.com",
      passwordHash: pass,
      role: "FINANCEIRO",
      establishmentId: estab1.id,
      status: "ACTIVE",
    },
  });
  await prisma.user.create({
    data: {
      name: "Roberto Santos",
      email: "supervisor@valet.com",
      passwordHash: pass,
      role: "SUPERVISOR",
      establishmentId: estab1.id,
      sector: "Supervisão",
      rating: 4.9,
      status: "ACTIVE",
      lastActivityAt: new Date(),
    },
  });

  const valetMeta = [
    { name: "Carlos Manobrista", sector: "Setor A", rating: 4.8, status: "ACTIVE", last: 2 * 60 },
    { name: "Ana Silva", sector: "Setor B", rating: 4.6, status: "ACTIVE", last: 60 },
    { name: "Tiago Oliveira", sector: "Setor A", rating: 4.3, status: "ACTIVE", last: 25 },
    { name: "Marina Costa", sector: null, rating: 0, status: "PENDING", last: null },
  ];
  const valets1 = [];
  for (const [i, m] of valetMeta.entries()) {
    valets1.push(
      await prisma.user.create({
        data: {
          name: m.name,
          email: i === 0 ? "manobrista@valet.com" : `manobrista${i}@valet.com`,
          passwordHash: pass,
          role: "MANOBRISTA",
          phone: phone(),
          establishmentId: estab1.id,
          sector: m.sector,
          rating: m.rating,
          status: m.status,
          active: m.status !== "INACTIVE",
          lastActivityAt:
            m.last != null ? new Date(Date.now() - m.last * 60000) : null,
        },
      })
    );
  }
  // Manobristas que atendem (exclui o pendente)
  const activeValets1 = valets1.filter((v) => v.status === "ACTIVE");

  // Estabelecimento 2
  await prisma.user.create({
    data: {
      name: "Marina Admin",
      email: "admin2@valet.com",
      passwordHash: pass,
      role: "ADMIN_ESTABELECIMENTO",
      establishmentId: estab2.id,
      status: "ACTIVE",
    },
  });
  const valets2 = [];
  for (const [i, nome] of ["Rafael Valet", "Bruno Valet"].entries()) {
    valets2.push(
      await prisma.user.create({
        data: {
          name: nome,
          email: `manobrista.plaza${i}@valet.com`,
          passwordHash: pass,
          role: "MANOBRISTA",
          phone: phone(),
          establishmentId: estab2.id,
          sector: `Setor ${i + 1}`,
          rating: 4 + Math.random(),
          status: "ACTIVE",
          lastActivityAt: new Date(Date.now() - rand(5, 120) * 60000),
        },
      })
    );
  }

  console.log("Gerando histórico de solicitações...");
  const methods = ["PIX", "CREDIT", "DEBIT", "CASH"];

  async function makeRequests(
    estabId: string,
    valets: { id: string }[],
    basePrice: number,
    daysBack: number,
    perDay: number
  ) {
    for (let d = daysBack; d >= 0; d--) {
      const count = d === 0 ? Math.ceil(perDay / 2) : rand(perDay - 2, perDay + 2);
      for (let i = 0; i < count; i++) {
        const checkedInAt = new Date();
        checkedInAt.setDate(checkedInAt.getDate() - d);
        checkedInAt.setHours(rand(8, 22), rand(0, 59), 0, 0);

        const valet = pick(valets);
        const tip = pick([0, 0, 5, 10, 10, 15, 20]);
        const channel = pick(["LINK", "LINK", "LINK", "BALCAO"]); // ~75% link

        let status = "DELIVERED";
        let paymentStatus = "PAID";
        let offlinePayment = channel === "BALCAO";
        let deliveredAt: Date | null = new Date(
          checkedInAt.getTime() + rand(40, 180) * 60000
        );
        let requestedAt: Date | null = new Date(
          checkedInAt.getTime() + rand(30, 150) * 60000
        );
        let retrievingAt: Date | null = new Date(
          requestedAt.getTime() + rand(1, 5) * 60000
        );
        let readyAt: Date | null = new Date(
          retrievingAt.getTime() + rand(3, 8) * 60000
        );

        if (d === 0) {
          status = pick([
            "PARKED",
            "REQUESTED",
            "REQUESTED",
            "RETRIEVING",
            "READY",
            "DELIVERED",
          ]);
          if (status === "PARKED") {
            requestedAt = retrievingAt = readyAt = deliveredAt = null;
            paymentStatus = "PENDING";
            offlinePayment = false;
          } else if (status === "REQUESTED") {
            requestedAt = new Date(Date.now() - rand(1, 10) * 60000);
            retrievingAt = readyAt = deliveredAt = null;
            paymentStatus = pick(["PENDING", "PAID"]);
            offlinePayment = false;
          } else if (status === "RETRIEVING") {
            requestedAt = new Date(Date.now() - rand(5, 15) * 60000);
            retrievingAt = new Date(Date.now() - rand(1, 4) * 60000);
            readyAt = deliveredAt = null;
            paymentStatus = pick(["PENDING", "PAID"]);
            offlinePayment = false;
          } else if (status === "READY") {
            requestedAt = new Date(Date.now() - rand(8, 20) * 60000);
            retrievingAt = new Date(Date.now() - rand(5, 8) * 60000);
            readyAt = new Date(Date.now() - rand(1, 3) * 60000);
            deliveredAt = null;
            paymentStatus = pick(["PENDING", "PAID"]);
            offlinePayment = paymentStatus === "PAID" && channel === "BALCAO";
          }
        }

        const isPaid = paymentStatus === "PAID";
        await prisma.serviceRequest.create({
          data: {
            ticketCode: ticket(),
            establishmentId: estabId,
            customerName: pick(NAMES),
            customerPhone: phone(),
            vehiclePlate: plate(),
            vehicleModel: pick(MODELS),
            vehicleColor: pick(COLORS),
            spot: `${pick(["A", "B", "C"])}${rand(1, 40)}`,
            channel,
            checkedInById: valet.id,
            retrievedById: status === "DELIVERED" ? valet.id : null,
            status,
            accessToken: token(),
            tokenExpires: new Date(checkedInAt.getTime() + 12 * 3600000),
            basePrice,
            tipAmount: status === "DELIVERED" || isPaid ? tip : 0,
            paymentStatus,
            paymentMethod: isPaid
              ? offlinePayment
                ? "CASH"
                : pick(methods)
              : null,
            offlinePayment,
            rating: status === "DELIVERED" ? pick([4, 5, 5, 5, 3]) : null,
            checkedInAt,
            requestedAt,
            retrievingAt,
            readyAt,
            deliveredAt,
            createdAt: checkedInAt,
          },
        });
      }
    }
  }

  await makeRequests(estab1.id, activeValets1, estab1.basePrice, 12, 16);
  await makeRequests(estab2.id, valets2, estab2.basePrice, 12, 8);

  const total = await prisma.serviceRequest.count();
  console.log(`\n✅ Seed concluído! ${total} solicitações criadas.`);
  console.log("\nUsuários de demonstração (senha: 123456):");
  console.log("  master@valet.com        -> Admin Master");
  console.log("  admin@valet.com         -> Admin Estabelecimento (Central Plaza)");
  console.log("  financeiro@valet.com    -> Usuário Financeiro");
  console.log("  supervisor@valet.com    -> Supervisor");
  console.log("  manobrista@valet.com    -> Manobrista");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
