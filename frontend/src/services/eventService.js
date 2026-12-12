import api from './api';

export async function getUpcomingEvents() {
  const { data } = await api.get('/events');
  return data;
}

export async function searchEvents(filters) {
  const { data } = await api.get('/events/search', { params: filters });
  return data;
}

export async function createEvent(payload) {
  const { data } = await api.post('/events', payload);
  return data.event;
}

export async function updateEvent(id, payload) {
  const { data } = await api.put(`/events/${id}`, payload);
  return data.event;
}

export async function deleteEvent(id) {
  const { data } = await api.delete(`/events/${id}`);
  return data;
}

export async function addSeats(id, seats) {
  const { data } = await api.post(`/events/${id}/add-seats`, { seats });
  return data.event;
}

export async function bookEvent(id, tickets) {
  const { data } = await api.post(`/events/${id}/book`, { tickets });
  return data.booking;
}
