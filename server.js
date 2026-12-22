require('dotenv').config();const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const app = express();
const JWT_SECRET = 'super_secret_key_123';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Нужна авторизация' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Неверный или просроченный токен' });
  }
}

app.post('/register', async (req, res) => {
  const { fullName, email, password, role } = req.body;

  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'Заполните все поля' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  let userRole = 'USER';
  if (role) {
    userRole = role;
  }

  try {
    const guest = await prisma.guest.create({
      data: {
        fullName,
        email,
        password: hashedPassword,
        role: userRole,
        phones: []
      }
    });
    res.status(201).json({ id: guest.id, email: guest.email, role: guest.role });
  } catch (err) {
    res.status(400).json({ error: 'Пользователь с таким email уже существует' });
  }
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Заполните все поля' });
  }

  const guest = await prisma.guest.findUnique({ where: { email } });
  if (!guest || !guest.password) {
    return res.status(401).json({ error: 'Неверный логин или пароль' });
  }

  const isMatch = await bcrypt.compare(password, guest.password);
  if (!isMatch) {
    return res.status(401).json({ error: 'Неверный логин или пароль' });
  }

  const token = jwt.sign(
    { id: guest.id, email: guest.email, role: guest.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.json({ message: 'Успешный вход', token, role: guest.role });
});

app.get('/rooms', async (req, res) => {
  const { search, roomTypeId, maxPrice, sortOrder } = req.query;

  const where = {};

  if (search) {
    where.number = { contains: search, mode: 'insensitive' };
  }

  if (roomTypeId) {
    where.roomTypeId = Number(roomTypeId);
  }

  if (maxPrice) {
    where.roomType = {
      pricePerNight: { lte: Number(maxPrice) }
    };
  }

  let orderBy = { id: 'asc' };
  if (sortOrder === 'asc' || sortOrder === 'desc') {
    orderBy = {
      roomType: { pricePerNight: sortOrder }
    };
  }

  const rooms = await prisma.room.findMany({
    where,
    include: { roomType: true },
    orderBy
  });

  res.json(rooms);
});

app.put('/rooms/:id', authMiddleware, async (req, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Нет доступа: нужны права админа' });
  }

  const roomId = Number(req.params.id);
  const { number, roomTypeId } = req.body;

  const existingRoom = await prisma.room.findUnique({ where: { id: roomId } });
  if (!existingRoom) {
    return res.status(404).json({ error: 'Номер не найден' });
  }

  if (!number && !roomTypeId) {
    return res.status(400).json({ error: 'Неверные данные для обновления' });
  }

  let newNumber = existingRoom.number;
  if (number) {
    newNumber = number;
  }

  let newRoomTypeId = existingRoom.roomTypeId;
  if (roomTypeId) {
    newRoomTypeId = Number(roomTypeId);
  }

  const updatedRoom = await prisma.room.update({
    where: { id: roomId },
    data: {
      number: newNumber,
      roomTypeId: newRoomTypeId
    },
    include: { roomType: true }
  });

  res.json({ message: 'Успешно обновлено', room: updatedRoom });
});

app.post('/bookings/add-room', authMiddleware, async (req, res) => {
  const { roomId, bookingDate } = req.body;

  if (!roomId || !bookingDate) {
    return res.status(400).json({ error: 'Укажите номер и дату' });
  }

  const room = await prisma.room.findUnique({
    where: { id: Number(roomId) },
    include: { roomType: true }
  });

  if (!room) {
    return res.status(404).json({ error: 'Номер не найден' });
  }

  const targetDate = new Date(bookingDate);

  const alreadyBooked = await prisma.bookingRoom.findFirst({
    where: {
      roomId: room.id,
      booking: { bookingDate: targetDate }
    }
  });

  if (alreadyBooked) {
    return res.status(409).json({ error: 'Номер уже занят на эту дату' });
  }

  const booking = await prisma.booking.create({
    data: {
      guestId: req.user.id,
      bookingDate: targetDate,
      paymentMethod: 'Карта',
      status: 'В корзине',
      bookingRooms: {
        create: {
          roomId: room.id,
          priceAtBooking: room.roomType.pricePerNight
        }
      }
    },
    include: { bookingRooms: true }
  });

  res.status(201).json({
    message: 'Номер добавлен в бронирование',
    totalPrice: room.roomType.pricePerNight,
    booking
  });
});

async function start() {
  try {
    await prisma.$connect();
    console.log('Успешное подключение к PostgreSQL через Prisma');
    app.listen(3000, () => {
      console.log('Сервер запущен на http://localhost:3000');
    });
  } catch (err) {
    console.error('Ошибка подключения к БД:', err);
  }
}

start();