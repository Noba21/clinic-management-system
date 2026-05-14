import axios from "axios";
import { useAuthStore } from "@/store/authStore";

const root = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
export const api = axios.create({
  baseURL: root ? `${root}/api/v1` : "/api/v1",
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refreshClient = axios.create({
          baseURL: root ? `${root}/api/v1` : "/api/v1",
          withCredentials: true,
        });
        const { data } = await refreshClient.post("/auth/refresh");
        useAuthStore.getState().setAuth(data.accessToken, data.user);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch {
        useAuthStore.getState().clear();
      }
    }
    return Promise.reject(err);
  }
);
