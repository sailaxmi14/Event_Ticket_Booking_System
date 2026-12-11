const request = require('supertest');
const app = require('../src/app');

describe('GET /api/health', () => {
  it('responds with HTTP 200', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
  });

  it('returns the expected JSON response', async () => {
    const response = await request(app).get('/api/health');

    expect(response.body).toEqual({ status: 'ok' });
  });
});
