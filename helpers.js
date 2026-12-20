function validateLogin(email, password) {
  if (!email || !password) {
    return false;
  }
  return true;
}

function validateRoomUpdate(number, roomTypeId) {
  if (!number && !roomTypeId) {
    return false;
  }
  if (roomTypeId !== undefined && Number(roomTypeId) <= 0) {
    return false;
  }
  return true;
}

function calculateBookingTotal(pricePerNight, nights) {
  if (pricePerNight <= 0 || nights <= 0) {
    throw new Error('Цена и количество ночей должны быть больше нуля');
  }
  return pricePerNight * nights;
}

module.exports = { validateLogin, validateRoomUpdate, calculateBookingTotal };