import api from './api';

export async function getAdminUsers() {
  const { data } = await api.get('/admin/users');
  return data.users;
}

export async function getAdminUserBookings(userId) {
  const { data } = await api.get(`/admin/users/${userId}/bookings`);
  return data.bookings;
}

export async function getAdminBookings() {
  const { data } = await api.get('/admin/bookings');
  return data.bookings;
}
