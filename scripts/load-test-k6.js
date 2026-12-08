import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:3001/api').replace(/\/+$/, '');

export const options = {
  vus: 10,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<200'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const healthRes = http.get(`${BASE_URL}/health`);
  check(healthRes, {
    'GET /health status 200': (r) => r.status === 200,
  });

  const reportsRes = http.get(`${BASE_URL}/reports?limit=20`);
  check(reportsRes, {
    'GET /reports?limit=20 status 200': (r) => r.status === 200,
  });

  const hierarchyRes = http.get(`${BASE_URL}/locations/hierarchy`);
  check(hierarchyRes, {
    'GET /locations/hierarchy status 200': (r) => r.status === 200,
  });

  sleep(1);
}
