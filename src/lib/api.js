const TOKEN_KEY = 'ems-token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* private mode — the session just won't survive a reload */
  }
};

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Fetch wrapper: injects the bearer token and unwraps `{ error }` bodies. */
async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      signal,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Is the API running on port 4000?');
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : {};

  if (!res.ok) {
    if (res.status === 401 && getToken()) setToken(null);
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.details);
  }
  return data;
}

const qs = (params = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      search.set(key, value);
    }
  }
  const str = search.toString();
  return str ? `?${str}` : '';
};

export const api = {
  health: () => request('/health'),

  auth: {
    login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
    register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
    me: (signal) => request('/auth/me', { signal }),
    updateMe: (payload) => request('/auth/me', { method: 'PATCH', body: payload }),
  },

  events: {
    list: (params, signal) => request(`/events${qs(params)}`, { signal }),
    get: (id, signal) => request(`/events/${id}`, { signal }),
    create: (payload) => request('/events', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/events/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) => request(`/events/${id}`, { method: 'DELETE' }),
  },

  registrations: {
    list: (params, signal) => request(`/registrations${qs(params)}`, { signal }),
    create: (payload) => request('/registrations', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/registrations/${id}`, { method: 'PATCH', body: payload }),
    checkIn: (id, checkedIn) => request(`/registrations/${id}/check-in`, { method: 'POST', body: { checkedIn } }),
    lookup: (code) => request(`/registrations/lookup/${encodeURIComponent(code)}`),
    remove: (id) => request(`/registrations/${id}`, { method: 'DELETE' }),
  },

  venues: {
    list: (params, signal) => request(`/venues${qs(params)}`, { signal }),
    create: (payload) => request('/venues', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/venues/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) => request(`/venues/${id}`, { method: 'DELETE' }),
  },

  tasks: {
    list: (params, signal) => request(`/tasks${qs(params)}`, { signal }),
    create: (payload) => request('/tasks', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/tasks/${id}`, { method: 'PATCH', body: payload }),
    remove: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
  },

  users: {
    list: (signal) => request('/users', { signal }),
    setRole: (id, role) => request(`/users/${id}/role`, { method: 'PATCH', body: { role } }),
    remove: (id) => request(`/users/${id}`, { method: 'DELETE' }),
  },

  stats: {
    overview: (params, signal) => request(`/stats/overview${qs(params)}`, { signal }),
    timeseries: (params, signal) => request(`/stats/timeseries${qs(params)}`, { signal }),
    categories: (signal) => request('/stats/categories', { signal }),
    funnel: (signal) => request('/stats/funnel', { signal }),
    topEvents: (params, signal) => request(`/stats/top-events${qs(params)}`, { signal }),
  },
};
