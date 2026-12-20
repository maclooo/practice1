const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateLogin,
  validateRoomUpdate,
  calculateBookingTotal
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

test('calculateBookingTotal multiplies price by nights', () => {
  assert.equal(calculateBookingTotal(3500, 3), 10500);
});

test('calculateBookingTotal throws on zero nights', () => {
  assert.throws(() => calculateBookingTotal(3500, 0));
});