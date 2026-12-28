import { API_URL } from '@/constants/api';
import { setActionHeader } from '@/lib/actionDetails';
import { getAllRequestHeaders } from '@/utils/requestHeaders';
import axios from 'axios';

import { setupRefreshInterceptor } from './interceptors';

const isServer = typeof window === 'undefined';

const axiosInstance = axios.create({
  baseURL: isServer ? API_URL : '/api/v1',
  timeout: 30000,
});

axiosInstance.interceptors.request.use(
  async (config) => {
    try {
      setActionHeader(config);
      const analyticsHeaders = await getAllRequestHeaders();

      if (config.headers && typeof config.headers.set === 'function') {
        for (const [key, value] of Object.entries(analyticsHeaders)) {
          config.headers.set(key, value);
        }
      }

      config.withCredentials = true;
    } catch (error) {
      console.warn('Failed to add analytics headers:', error);

      if (config.headers && typeof config.headers.set === 'function') {
        config.headers.set('X-Client', 'unknown');
        config.headers.set('X-OS', 'unknown');
        config.headers.set('X-Device', 'unknown');
      }
    }

    return config;
  },
  (error: unknown) => Promise.reject(error)
);

setupRefreshInterceptor(axiosInstance);

export default axiosInstance;
