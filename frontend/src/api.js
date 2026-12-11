const API = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

export async function request(path, token, method = 'GET', body) {
  const response = await fetch(API + path, {
    method,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail;
    const error = new Error(typeof detail === 'string' ? detail :
      Array.isArray(detail) ? detail.map(x => x.loc.at(-1) + ': ' + x.msg).join('; ') :
      'Request failed. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export function searchPath(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === '') continue;
    let normalized = value;
    if (key.startsWith('date_')) {
      normalized = new Date(value + 'T' + (key === 'date_to' ? '23:59:59' : '00:00:00')).toISOString();
    }
    if (key.endsWith('_cents')) normalized = Math.round(Number(value) * 100);
    params.set(key, normalized);
  }
  return params.size ? '/events/search?' + params : '/events';
}
