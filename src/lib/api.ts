import axios from 'axios';
import { router } from 'expo-router';
import { getToken } from './storage';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://[IP_ADDRESS]';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Attach auth token to every request
api.interceptors.request.use(async (config) => {
  const token = await getToken();
  
  config.headers['x-client-secret'] = process.env.EXPO_PUBLIC_CLIENT_SECRET || 'scorehub_internal_secret_9942';
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401s globally — token expired, force logout and navigate to login
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Do not redirect if the failure was the login attempt itself
      if (!error.config?.url?.includes('/api/auth/')) {
        // Import dynamically to avoid circular deps with the store
        const { useAuthStore } = await import('@/store/authStore');
        useAuthStore.getState().clearUser();
        // Navigate to login — replace so the user cannot go back
        router.replace('/(auth)/login');
      }
    }
    return Promise.reject(error);
  }
);
