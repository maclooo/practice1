require('dotenv').config();
const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { validateLogin, validateRoomUpdate, calculateBookingTotal, isPastBookingDate } = require('./helpers');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
const app = express();
const JWT_SECRET = process.env.JWT_SECRET;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Нужна авторизация' });
  }

  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Неверный или просроченный токен' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Недостаточно прав' });
    }
    next();
  };
}

function parseBookingDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return null;
  }
  return date;
}

app.post('/register', async (req, res) => {
  const { fullName, email, password } = req.body;

  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'Заполните все поля' });
  }

  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Пароль должен содержать не менее 6 символов' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const guest = await prisma.guest.create({
      data: {
        fullName,
        email,
        password: hashedPassword,
        role: 'USER'
      }
    });
    res.status(201).json({ id: guest.id, email: guest.email, role: guest.role });
  } catch (err) {
    res.status(400).json({ error: 'Пользователь с таким email уже существует' });
  }
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!validateLogin(email, password)) {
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
    where.roomType = { pricePerNight: { lte: Number(maxPrice) } };
  }

  let orderBy = { id: 'asc' };
  if (sortOrder === 'asc' || sortOrder === 'desc') {
    orderBy = { roomType: { pricePerNight: sortOrder } };
  }

  const rooms = await prisma.room.findMany({
    where,
    include: { roomType: true },
    orderBy
  });

  res.json(rooms);
});

app.get('/room-types', async (req, res) => {
  const roomTypes = await prisma.roomType.findMany({ orderBy: { name: 'asc' } });
  res.json(roomTypes);
});

app.post('/rooms', authMiddleware, requireRole('ADMIN'), async (req, res) => {
  const { number, roomTypeId } = req.body;
  const parsedRoomTypeId = Number(roomTypeId);

  if (!number || !Number.isInteger(parsedRoomTypeId) || parsedRoomTypeId <= 0) {
    return res.status(400).json({ error: 'Укажите номер комнаты и тип номера' });
  }

  try {
    const room = await prisma.room.create({
      data: { number: String(number).trim(), roomTypeId: parsedRoomTypeId },
      include: { roomType: true }
    });
    res.status(201).json({ message: 'Номер добавлен', room });
  } catch (err) {
    res.status(400).json({ error: 'Не удалось добавить номер. Проверьте номер комнаты и тип.' });
  }
});

app.put('/rooms/:id', authMiddleware, requireRole('ADMIN'), async (req, res) => {
  const roomId = Number(req.params.id);
  const { number, roomTypeId } = req.body;

  if (!Number.isInteger(roomId) || roomId <= 0) {
    return res.status(400).json({ error: 'Некорректный номер комнаты' });
  }

  const existingRoom = await prisma.room.findUnique({ where: { id: roomId } });
  if (!existingRoom) {
    return res.status(404).json({ error: 'Номер не найден' });
  }

  if (!validateRoomUpdate(number, roomTypeId)) {
    return res.status(400).json({ error: 'Неверные данные для обновления' });
  }

  const data = {};
  if (number !== undefined) data.number = String(number).trim();
  if (roomTypeId !== undefined) data.roomTypeId = Number(roomTypeId);

  try {
    const room = await prisma.room.update({
      where: { id: roomId },
      data,
      include: { roomType: true }
    });
    res.json({ message: 'Успешно обновлено', room });
  } catch (err) {
    res.status(400).json({ error: 'Не удалось обновить номер' });
  }
});

const cancelledStatuses = ['Отменён', 'Отмен.'];

function hasBookingConflict(tx, bookingDate, roomIds) {
  return tx.bookingRoom.findFirst({
    where: {
      roomId: { in: roomIds },
      booking: { bookingDate, status: { notIn: [...cancelledStatuses, 'В корзине'] } }
    },
    select: { id: true }
  });
}

function bookingTransaction(action) {
  return async (req, res) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const { httpStatus = 200, ...body } = await prisma.$transaction(
          tx => action(req, tx),
          { isolationLevel: 'Serializable' }
        );
        return res.status(httpStatus).json(body);
      } catch (error) {
        if (error.code !== 'P2034' && error.cause?.kind !== 'TransactionWriteConflict') throw error;
        if (attempt === 3) {
          return res.status(409).json({ error: 'Данные заказа изменились. Повторите попытку.' });
        }
      }
    }
  };
}

app.post('/bookings/add-room', authMiddleware, bookingTransaction(async (req, tx) => {
  const { roomId, bookingDate } = req.body;
  const parsedRoomId = Number(roomId);
  const targetDate = parseBookingDate(bookingDate);

  if (!Number.isInteger(parsedRoomId) || parsedRoomId <= 0 || !targetDate) {
    return { httpStatus: 400, error: 'Укажите корректный номер и дату' };
  }

  if (isPastBookingDate(targetDate)) {
    return { httpStatus: 400, error: 'Нельзя забронировать номер на прошедшую дату.' };
  }

  const room = await tx.room.findUnique({
    where: { id: parsedRoomId },
    include: { roomType: true }
  });

  if (!room) {
    return { httpStatus: 404, error: 'Номер не найден' };
  }

  const alreadyBooked = await hasBookingConflict(tx, targetDate, [room.id]);

  if (alreadyBooked) {
    return { httpStatus: 409, error: 'Номер уже занят на эту дату' };
  }

  let booking = await tx.booking.findFirst({
    where: {
      guestId: req.user.id,
      status: 'В корзине'
    },
    orderBy: { id: 'desc' }
  });

  if (booking && booking.bookingDate.getTime() !== targetDate.getTime()) {
    return { httpStatus: 409, error: 'В корзине уже есть номера на другую дату. Оформите заказ или удалите номера.' };
  }

  if (!booking) {
    booking = await tx.booking.create({
      data: {
        guestId: req.user.id,
        bookingDate: targetDate,
        paymentMethod: 'Карта',
        status: 'В корзине'
      }
    });
  }

  const duplicate = await tx.bookingRoom.findUnique({
    where: {
      bookingId_roomId: {
        bookingId: booking.id,
        roomId: room.id
      }
    }
  });

  if (duplicate) {
    return { httpStatus: 409, error: 'Этот номер уже добавлен в корзину' };
  }

  const bookingRoom = await tx.bookingRoom.create({
    data: {
      bookingId: booking.id,
      roomId: room.id,
      priceAtBooking: room.roomType.pricePerNight
    }
  });

  const total = await tx.bookingRoom.aggregate({
    where: { bookingId: booking.id },
    _sum: { priceAtBooking: true }
  });

  return {
    httpStatus: 201,
    message: 'Номер добавлен в корзину',
    totalPrice: Number(total._sum.priceAtBooking || 0),
    booking,
    bookingRoom
  };
}));

app.get('/cart', authMiddleware, async (req, res) => {
  const booking = await prisma.booking.findFirst({
    where: { guestId: req.user.id, status: 'В корзине' },
    include: {
      bookingRooms: {
        include: { room: { include: { roomType: true } } }
      }
    },
    orderBy: { id: 'desc' }
  });

  if (!booking) {
    return res.json({ booking: null, rooms: [], totalPrice: 0 });
  }

  const totalPrice = calculateBookingTotal(booking.bookingRooms);

  res.json({
    booking,
    rooms: booking.bookingRooms,
    totalPrice
  });
});

app.delete('/cart/:bookingRoomId', authMiddleware, bookingTransaction(async (req, tx) => {
  const bookingRoomId = Number(req.params.bookingRoomId);
  const item = await tx.bookingRoom.findFirst({
    where: {
      id: bookingRoomId,
      booking: { guestId: req.user.id, status: 'В корзине' }
    }
  });

  if (!item) {
    return { httpStatus: 404, error: 'Номер не найден в корзине' };
  }

  await tx.bookingRoom.delete({ where: { id: item.id } });

  const remaining = await tx.bookingRoom.count({
    where: { bookingId: item.bookingId }
  });

  if (remaining === 0) {
    await tx.booking.delete({ where: { id: item.bookingId } });
  }

  return { message: 'Номер удалён из корзины' };
}));

app.post('/cart/checkout', authMiddleware, bookingTransaction(async (req, tx) => {
  const booking = await tx.booking.findFirst({
    where: { guestId: req.user.id, status: 'В корзине' },
    include: { bookingRooms: true },
    orderBy: { id: 'desc' }
  });

  if (!booking || booking.bookingRooms.length === 0) {
    return { httpStatus: 400, error: 'Корзина пуста' };
  }

  if (isPastBookingDate(booking.bookingDate)) {
    return { httpStatus: 400, error: 'Дата бронирования прошла. Удалите номера и выберите новую дату.' };
  }

  const roomIds = booking.bookingRooms.map(item => item.roomId);
  if (await hasBookingConflict(tx, booking.bookingDate, roomIds)) {
    return { httpStatus: 409, error: 'Один из номеров уже занят на эту дату. Измените корзину.' };
  }

  const updatedBooking = await tx.booking.update({
    where: { id: booking.id },
    data: { status: 'Новый' },
    include: {
      bookingRooms: {
        include: { room: { include: { roomType: true } } }
      }
    }
  });

  return { message: 'Заказ оформлен', booking: updatedBooking };
}));

app.get('/manager/bookings', authMiddleware, requireRole('MANAGER', 'ADMIN'), async (req, res) => {
  const bookings = await prisma.booking.findMany({
    where: { status: { not: 'В корзине' } },
    include: {
      guest: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phones: { select: { number: true }, orderBy: { id: 'asc' } }
        }
      },
      bookingRooms: {
        include: { room: { include: { roomType: true } } }
      },
      bookingServices: {
        include: { service: true }
      }
    },
    orderBy: [{ bookingDate: 'desc' }, { id: 'desc' }]
  });

  res.json(bookings.map(booking => ({
    ...booking,
    guest: {
      ...booking.guest,
      phones: booking.guest.phones.map(phone => phone.number)
    }
  })));
});

app.put('/manager/bookings/:id/status', authMiddleware, requireRole('MANAGER', 'ADMIN'), bookingTransaction(async (req, tx) => {
  const bookingId = Number(req.params.id);
  const { status } = req.body;
  const allowedStatuses = ['Новый', 'В обработке', 'Подтверждён', 'Отменён'];

  if (!Number.isInteger(bookingId) || bookingId <= 0 || !allowedStatuses.includes(status)) {
    return { httpStatus: 400, error: 'Некорректный заказ или статус' };
  }

  const booking = await tx.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.status === 'В корзине') {
    return { httpStatus: 404, error: 'Заказ не найден' };
  }

  if (cancelledStatuses.includes(booking.status) && status !== 'Отменён') {
    if (isPastBookingDate(booking.bookingDate)) {
      return { httpStatus: 400, error: 'Нельзя восстановить заказ на прошедшую дату.' };
    }
    const items = await tx.bookingRoom.findMany({
      where: { bookingId },
      select: { roomId: true }
    });
    if (await hasBookingConflict(tx, booking.bookingDate, items.map(item => item.roomId))) {
      return { httpStatus: 409, error: 'Один из номеров уже занят на эту дату.' };
    }
  }

  const updatedBooking = await tx.booking.update({
    where: { id: bookingId },
    data: { status }
  });

  return { message: 'Статус заказа обновлён', booking: updatedBooking };
}));

async function start() {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error('Не задан DATABASE_URL в .env');
    }
    if (!JWT_SECRET) {
      throw new Error('Не задан JWT_SECRET в .env');
    }
    await prisma.$connect();
    console.log('Успешное подключение к PostgreSQL через Prisma');
    app.listen(3000, () => {
      console.log('Сервер запущен на http://localhost:3000');
    });
  } catch (err) {
    console.error('Ошибка запуска:', err);
    process.exit(1);
  }
}

start();
