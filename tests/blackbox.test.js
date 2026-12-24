const test = require('node:test');
const assert = require('node:assert/strict');

const BASE_URL = 'http://localhost:3000';

test('GET /rooms returns list of rooms', async () => {
  const res = await fetch(BASE_URL + '/rooms');
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(Array.isArray(data), true);
});

test('GET /rooms?sortOrder=asc sorts by price ascending', async () => {
  const res = await fetch(BASE_URL + '/rooms?sortOrder=asc');
  assert.equal(res.status, 200);
  const rooms = await res.json();
  if (rooms.length >= 2) {
    const firstPrice = Number(rooms[0].roomType.pricePerNight);
    const secondPrice = Number(rooms[1].roomType.pricePerNight);
    assert.equal(firstPrice <= secondPrice, true);
  }
});

test('POST /login rejects empty fields', async () => {
  const res = await fetch(BASE_URL + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: '', password: '' })
  });
  assert.equal(res.status, 400);
});

test('POST /login rejects wrong password', async () => {
  const res = await fetch(BASE_URL + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tester@mail.ru', password: 'wrong' })
  });
  assert.equal(res.status, 401);
});

test('POST /login returns token for valid user', async () => {
  const res = await fetch(BASE_URL + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tester@mail.ru', password: '123' })
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(typeof data.token, 'string');
});

test('PUT /rooms/1 denies access without token', async () => {
  const res = await fetch(BASE_URL + '/rooms/1', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ number: '999' })
  });
  assert.equal(res.status, 401);
});

test('PUT /rooms/1 denies access for USER role', async () => {
  const loginRes = await fetch(BASE_URL + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tester@mail.ru', password: '123' })
  });
  const loginData = await loginRes.json();

  const res = await fetch(BASE_URL + '/rooms/1', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + loginData.token
    },
    body: JSON.stringify({ number: '999' })
  });
  assert.equal(res.status, 403);
});

test('POST /bookings/add-room denies access without token', async () => {
  const res = await fetch(BASE_URL + '/bookings/add-room', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomId: 1, bookingDate: '2026-12-25' })
  });
  assert.equal(res.status, 401);
});

test('POST /bookings/add-room rejects past dates for an authenticated guest', async () => {
  const login = await fetch(BASE_URL + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testuser@example.com', password: 'Test123456' })
  });
  const { token } = await login.json();
  const res = await fetch(BASE_URL + '/bookings/add-room', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ roomId: 1, bookingDate: '2000-01-01' })
  });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /прошедшую дату/);
});

test('POST /register does not allow assigning ADMIN role', async () => {
  const email = `role-test-${Date.now()}@example.com`;
  const res = await fetch(BASE_URL + '/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Role test',
      email,
      password: 'Test123456',
      role: 'ADMIN'
    })
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.role, 'USER');
});

test('USER cannot view manager bookings', async () => {
  const loginRes = await fetch(BASE_URL + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tester@mail.ru', password: '123' })
  });
  const loginData = await loginRes.json();

  const res = await fetch(BASE_URL + '/manager/bookings', {
    headers: { Authorization: 'Bearer ' + loginData.token }
  });
  assert.equal(res.status, 403);
});

test('MANAGER receives the guest phone numbers as strings', async () => {
  const login = await fetch(BASE_URL + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'manager@example.com', password: 'Manager123456' })
  });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const res = await fetch(BASE_URL + '/manager/bookings', {
    headers: { Authorization: 'Bearer ' + token }
  });
  assert.equal(res.status, 200);
  const orders = await res.json();
  const order = orders.find(item => item.id === 101);
  assert.ok(order);
  assert.deepEqual(order.guest.phones, ['+7-911-111-22-33', '+7-921-444-55-66']);
});

test('USER cannot add rooms', async () => {
  const loginRes = await fetch(BASE_URL + '/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tester@mail.ru', password: '123' })
  });
  const loginData = await loginRes.json();

  const res = await fetch(BASE_URL + '/rooms', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + loginData.token
    },
    body: JSON.stringify({ number: '999', roomTypeId: 1 })
  });
  assert.equal(res.status, 403);
});
