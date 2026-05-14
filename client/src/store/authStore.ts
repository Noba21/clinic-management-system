import { create } from "zustand";
import { persist } from "zustand/middleware";

export type AuthUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  permissions: string[];
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  /** Present for portal users linked to a patient record */
  patientId?: string | null;
};

type AuthState = {
  accessToken: string | null;
  user: AuthUser | null;
  setAuth: (token: string, user: AuthUser) => void;
  clear: () => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      setAuth: (accessToken, user) => set({ accessToken, user }),
      clear: () => set({ accessToken: null, user: null }),
    }),
    { name: "cms-auth" }
  )
);

export function can(p: string, user: AuthUser | null) {
  if (!user) return false;
  if (user.roles.includes("SUPER_ADMIN")) return true;
  if (user.permissions.includes("*")) return true;
  return user.permissions.includes(p);
}
