import api from './api';

export async function getMyBookings() {
  const { data } = await api.get('/bookings/me');
  return data.bookings;
}

export async function cancelBooking(id) {
  const { data } = await api.post(`/bookings/${id}/cancel`);
  return data.booking;
}
