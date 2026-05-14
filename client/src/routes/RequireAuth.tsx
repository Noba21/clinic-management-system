import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";

export function RequireStaff() {
  const token = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  if (!token || !user) return <Navigate to="/login" replace />;
  if (user.roles.length === 1 && user.roles[0] === "PATIENT") return <Navigate to="/portal" replace />;
  return <Outlet />;
}

export function RequirePortal() {
  const token = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  if (!token || !user) return <Navigate to="/login" replace />;
  if (!user.permissions.includes("portal.self")) return <Navigate to="/app/admin" replace />;
  return <Outlet />;
}
