import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.trim()) || '/api/v1';

const api = axios.create({ baseURL, timeout: 20000 });

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const msg = err.response?.data?.message || err.message || 'Something went wrong';
    if (err.response?.status === 401 && !String(msg).toLowerCase().includes('invalid credentials')) {
      localStorage.removeItem('upplan_token');
      delete api.defaults.headers.common.Authorization;
      if (!window.location.pathname.includes('/login')) window.location.href = '/login';
    }
    return Promise.reject(new Error(msg));
  }
);

export default api;
