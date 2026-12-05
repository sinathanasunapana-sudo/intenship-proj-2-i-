class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

async function request(url, options = {}) {
  const config = {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  };

  const response = await fetch(url, config);
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiError(
      data?.error || `Request failed (${response.status})`,
      response.status,
      data?.fields || {}
    );
  }
  return data;
}

export const api = {
  auth: {
    session: () => request('/api/auth/session', { method: 'GET' }),
    me: () => request('/api/auth/me', { method: 'GET' }),
    register: (payload) =>
      request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
    login: (payload) =>
      request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
    logout: () => request('/api/auth/logout', { method: 'POST', body: '{}' }),
  },
  tasks: {
    list: (filters = {}) => {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.priority && filters.priority !== 'All') params.set('priority', filters.priority);
      if (filters.category && filters.category !== 'All') params.set('category', filters.category);
      if (filters.status && filters.status !== 'All') params.set('status', filters.status);
      if (filters.sortBy) params.set('sortBy', filters.sortBy);
      if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);
      const qs = params.toString();
      return request(`/api/tasks${qs ? `?${qs}` : ''}`, { method: 'GET' });
    },
    create: (payload) =>
      request('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
    update: (id, payload) =>
      request(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    remove: (id) => request(`/api/tasks/${id}`, { method: 'DELETE' }),
  },
};

export { ApiError };
