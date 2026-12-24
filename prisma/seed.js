import "dotenv/config";
import pkg from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const { PrismaClient } = pkg;
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const rawBookings = [
  {
    id: 101,
    date: "2026-12-01T00:00:00.000Z",
    guest: "Иванов И.",
    phones: ["+7-911-111-22-33", "+7-921-444-55-66"],
    rooms: [
      { number: "101", type: "Стандарт", price: 3500 },
      { number: "102", type: "Стандарт", price: 3500 },
    ],
    services: [
      { name: "Завтрак", price: 800, qty: 4 },
      { name: "Трансфер", price: 1500, qty: 1 },
    ],
    paymentMethod: "Карта",
    status: "Подтверждён",
  },
  {
    id: 102,
    date: "2026-12-02T00:00:00.000Z",
    guest: "Петрова А.",
    phones: ["+7-903-333-44-55"],
    rooms: [{ number: "301", type: "Люкс", price: 8500 }],
    services: [
      { name: "СПА", price: 2500, qty: 2 },
      { name: "Ужин", price: 1800, qty: 1 },
    ],
    paymentMethod: "СБП",
    status: "Подтверждён",
  },
  {
    id: 103,
    date: "2026-12-03T00:00:00.000Z",
    guest: "Иванов И.",
    phones: ["+7-911-111-22-33", "+7-921-444-55-66"],
    rooms: [{ number: "205", type: "Комфорт", price: 5200 }],
    services: [
      { name: "Завтрак", price: 800, qty: 2 },
      { name: "Позд. выезд", price: 1500, qty: 1 },
    ],
    paymentMethod: "Карта",
    status: "Новый",
  },
  {
    id: 104,
    date: "2026-12-04T00:00:00.000Z",
    guest: "Сидоров П.",
    phones: ["+7-999-555-66-77"],
    rooms: [{ number: "104", type: "Стандарт", price: 3500 }],
    services: [{ name: "Парковка", price: 500, qty: 2 }],
    paymentMethod: "Нал.",
    status: "Подтверждён",
  },
  {
    id: 105,
    date: "2026-12-05T00:00:00.000Z",
    guest: "Морозова О.",
    phones: ["+7-916-222-88-99", "+7-495-100-20-30"],
    rooms: [
      { number: "302", type: "Люкс", price: 8500 },
      { number: "201", type: "Комфорт", price: 5200 },
    ],
    services: [
      { name: "СПА", price: 2500, qty: 2 },
      { name: "Завтрак", price: 800, qty: 4 },
    ],
    paymentMethod: "Карта",
    status: "Подтверждён",
  },
  {
    id: 106,
    date: "2026-12-06T00:00:00.000Z",
    guest: "Кузнецов А.",
    phones: ["+7-905-777-12-34"],
    rooms: [{ number: "101", type: "Стандарт", price: 3500 }],
    services: [{ name: "Завтрак", price: 800, qty: 1 }],
    paymentMethod: "СБП",
    status: "Отменён",
  },
  {
    id: 107,
    date: "2026-12-07T00:00:00.000Z",
    guest: "Петрова А.",
    phones: ["+7-903-333-44-55"],
    rooms: [
      { number: "301", type: "Люкс", price: 8500 },
      { number: "303", type: "Семейный", price: 6800 },
    ],
    services: [
      { name: "Трансфер", price: 1500, qty: 1 },
      { name: "Парковка", price: 500, qty: 3 },
    ],
    paymentMethod: "Карта",
    status: "Подтверждён",
  },
];

async function main() {
  const guestsByName = new Map();
  const roomTypesByName = new Map();
  const roomsByNumber = new Map();
  const servicesByName = new Map();

  for (const row of rawBookings) {
    let guest = guestsByName.get(row.guest);
    if (!guest) {
      guest = await prisma.guest.findFirst({
        where: { fullName: row.guest, email: null, phones: { equals: row.phones } },
        orderBy: { id: "asc" },
      });
      if (!guest) {
        guest = await prisma.guest.create({
          data: { fullName: row.guest, phones: row.phones },
        });
      }
      guestsByName.set(row.guest, guest);
    }

    const bookingRoomsData = [];
    for (const r of row.rooms) {
      let roomType = roomTypesByName.get(r.type);
      if (!roomType) {
        roomType = await prisma.roomType.upsert({
          where: { name: r.type },
          update: {},
          create: {
            name: r.type,
            pricePerNight: r.price,
          },
        });
        roomTypesByName.set(r.type, roomType);
      }

      let room = roomsByNumber.get(r.number);
      if (!room) {
        room = await prisma.room.upsert({
          where: { number: r.number },
          update: {},
          create: {
            number: r.number,
            roomTypeId: roomType.id,
          },
        });
        roomsByNumber.set(r.number, room);
      }

      bookingRoomsData.push({
        roomId: room.id,
        priceAtBooking: r.price,
      });
    }

    const bookingServicesData = [];
    for (const s of row.services) {
      let service = servicesByName.get(s.name);
      if (!service) {
        service = await prisma.service.upsert({
          where: { name: s.name },
          update: {},
          create: {
            name: s.name,
            price: s.price,
          },
        });
        servicesByName.set(s.name, service);
      }

      bookingServicesData.push({
        serviceId: service.id,
        quantity: s.qty,
        priceAtOrder: s.price,
      });
    }

    await prisma.booking.upsert({
      where: { id: row.id },
      update: {},
      create: {
        id: row.id,
        bookingDate: new Date(row.date),
        paymentMethod: row.paymentMethod,
        status: row.status,
        guestId: guest.id,
        bookingRooms: {
          create: bookingRoomsData,
        },
        bookingServices: {
          create: bookingServicesData,
        },
      },
    });
  }

  const testAccounts = [
    { fullName: "Тестовый пользователь", email: "tester@mail.ru", password: "123", role: "USER" },
    { fullName: "Тестовый пользователь", email: "testuser@example.com", password: "Test123456", role: "USER" },
    { fullName: "Тестовый менеджер", email: "manager@example.com", password: "Manager123456", role: "MANAGER" },
    { fullName: "Тестовый администратор", email: "admin@example.com", password: "Admin123456", role: "ADMIN" }
  ];

  for (const account of testAccounts) {
    const password = await bcrypt.hash(account.password, 10);
    await prisma.guest.upsert({
      where: { email: account.email },
      update: {
        fullName: account.fullName,
        password,
        role: account.role
      },
      create: {
        fullName: account.fullName,
        email: account.email,
        password,
        role: account.role,
        phones: []
      }
    });
  }

  console.log("Seed completed successfully");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
