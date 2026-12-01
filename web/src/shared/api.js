const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'st_admin_token';

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (API_BASE && url.startsWith('/')) {
    return `${API_BASE}${url}`;
  }
  return url;
}

export function getAdminToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request(path, options = {}, { auth = false } = {}) {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const token = getAdminToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    if (auth && res.status === 401) {
      setAdminToken('');
    }
    const msg = typeof data === 'object' && data?.error ? data.error : 'Request failed.';
    const error = new Error(msg);
    error.status = res.status;
    throw error;
  }

  return data;
}

export const storeApi = {
  getBootstrap: () => request('/api/store/bootstrap'),
  getProducts: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/products${suffix}`);
  },
  getProduct: (slugOrId) => request(`/api/products/${encodeURIComponent(slugOrId)}`),
  uploadPaymentProof: (file) => {
    const fd = new FormData();
    fd.append('proof', file);
    return request('/api/orders/upload-proof', { method: 'POST', body: fd });
  },
  placeOrder: (payload) =>
    request('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),
  trackOrder: (orderNumber, phone) =>
    request(
      `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&phone=${encodeURIComponent(phone)}`
    ),
};

export const adminApi = {
  login: (password) =>
    request('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) }),
  verify: () => request('/api/admin/verify', {}, { auth: true }),
  changePassword: (currentPassword, newPassword) =>
    request(
      '/api/admin/change-password',
      { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) },
      { auth: true }
    ),
  getOverview: () => request('/api/admin/overview', {}, { auth: true }),
  uploadImages: (files) => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('images', f));
    return request('/api/admin/upload', { method: 'POST', body: fd }, { auth: true });
  },
  getOrders: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/admin/orders${suffix}`, {}, { auth: true });
  },
  updateOrder: (id, payload) =>
    request(`/api/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, { auth: true }),
  getProducts: () => request('/api/admin/products', {}, { auth: true }),
  createProduct: (payload) =>
    request('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) }, { auth: true }),
  updateProduct: (id, payload) =>
    request(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, { auth: true }),
  deleteProduct: (id) =>
    request(`/api/admin/products/${id}`, { method: 'DELETE' }, { auth: true }),
  getCategories: () => request('/api/admin/categories', {}, { auth: true }),
  createCategory: (payload) =>
    request('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) }, { auth: true }),
  updateCategory: (id, payload) =>
    request(`/api/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, { auth: true }),
  deleteCategory: (id) =>
    request(`/api/admin/categories/${id}`, { method: 'DELETE' }, { auth: true }),
  getCollections: () => request('/api/admin/collections', {}, { auth: true }),
  createCollection: (payload) =>
    request('/api/admin/collections', { method: 'POST', body: JSON.stringify(payload) }, { auth: true }),
  updateCollection: (id, payload) =>
    request(`/api/admin/collections/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, { auth: true }),
  deleteCollection: (id) =>
    request(`/api/admin/collections/${id}`, { method: 'DELETE' }, { auth: true }),
  getComingSoon: () => request('/api/admin/coming-soon', {}, { auth: true }),
  createComingSoon: (payload) =>
    request('/api/admin/coming-soon', { method: 'POST', body: JSON.stringify(payload) }, { auth: true }),
  updateComingSoon: (id, payload) =>
    request(`/api/admin/coming-soon/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, { auth: true }),
  deleteComingSoon: (id) =>
    request(`/api/admin/coming-soon/${id}`, { method: 'DELETE' }, { auth: true }),
  getSettings: () => request('/api/admin/settings', {}, { auth: true }),
  updateSettings: (payload) =>
    request('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }, { auth: true }),
};
