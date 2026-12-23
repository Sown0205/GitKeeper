import axios from 'axios';

const BACKEND_URL = import.meta.env.REACT_APP_BACKEND_URL;

export const api = axios.create({
  baseURL: `${BACKEND_URL}/api`
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('gitkeeper_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('gitkeeper_token');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

export default api;
