const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.detail || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function fetchEquipment({ search = '', status = 'All' } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (status && status !== 'All') params.set('status', status);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/equipment${query}`);
}

export function createEquipment(payload, token) {
  return request('/equipment', { method: 'POST', body: JSON.stringify(payload) }, token);
}

export function updateEquipment(id, payload, token) {
  return request(`/equipment/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token);
}

export function updateEquipmentStatus(id, status, token) {
  return request(
    `/equipment/${id}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token
  );
}

export function deleteEquipment(id, token) {
  return request(`/equipment/${id}`, { method: 'DELETE' }, token);
}

export function registerUser(payload) {
  return request('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
}

export function loginUser(payload) {
  return request('/auth/login', { method: 'POST', body: JSON.stringify(payload) });
}

export function fetchActivity() {
  return request('/activity');
}

