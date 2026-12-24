const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateLogin,
  validateRoomUpdate,
  calculateBookingTotal,
  isPastBookingDate
} = require('../helpers');

test('validateLogin returns true for filled fields', () => {
  assert.equal(validateLogin('tester@mail.ru', '123'), true);
});

test('validateLogin returns false when password is empty', () => {
  assert.equal(validateLogin('tester@mail.ru', ''), false);
});

test('validateRoomUpdate rejects empty update payload', () => {
  assert.equal(validateRoomUpdate('', undefined), false);
});

test('validateRoomUpdate rejects non-positive roomTypeId', () => {
  assert.equal(validateRoomUpdate('101', -1), false);
});

test('validateRoomUpdate accepts partial updates and rejects invalid types', () => {
  assert.equal(validateRoomUpdate('102', undefined), true);
  assert.equal(validateRoomUpdate(undefined, '2'), true);
  assert.equal(validateRoomUpdate('  ', 1), false);
  assert.equal(validateRoomUpdate('102', 'abc'), false);
  assert.equal(validateRoomUpdate('102', 1.5), false);
});

test('calculateBookingTotal adds the saved room prices', () => {
  const rooms = [{ priceAtBooking: '3500.10' }, { priceAtBooking: '5200.20' }];
  assert.equal(calculateBookingTotal(rooms), 8700.30);
});

test('calculateBookingTotal returns zero for an empty cart', () => {
  assert.equal(calculateBookingTotal([]), 0);
});

test('isPastBookingDate changes at midnight in Moscow', () => {
  const date = new Date('2027-01-01T00:00:00Z');
  assert.equal(isPastBookingDate(date, new Date('2026-12-31T21:00:00Z')), false);
  assert.equal(isPastBookingDate(date, new Date('2027-01-01T20:59:59Z')), false);
  assert.equal(isPastBookingDate(date, new Date('2027-01-01T21:00:00Z')), true);
});
