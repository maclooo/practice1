function validateLogin(email, password) {
  return typeof email === 'string' && email.trim().length > 0 &&
    typeof password === 'string' && password.length > 0;
}

function validateRoomUpdate(number, roomTypeId) {
  if (number === undefined && roomTypeId === undefined) return false;
  if (number !== undefined && (number === null || !String(number).trim())) return false;
  if (roomTypeId === undefined) return true;
  const id = Number(roomTypeId);
  return Number.isInteger(id) && id > 0;
}

function calculateBookingTotal(rooms) {
  const kopecks = rooms.reduce((sum, item) => sum + Math.round(Number(item.priceAtBooking) * 100), 0);
  return kopecks / 100;
}

const hotelDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' });

function isPastBookingDate(date, now = new Date()) {
  return date.toISOString().slice(0, 10) < hotelDate.format(now);
}

module.exports = { validateLogin, validateRoomUpdate, calculateBookingTotal, isPastBookingDate };
