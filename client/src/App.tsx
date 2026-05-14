import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/layouts/AppShell";
import { PortalShell } from "@/layouts/PortalShell";
import { LoginPage } from "@/pages/LoginPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { AdminDashboardPage } from "@/pages/AdminDashboardPage";
import { StaffUsersPage } from "@/pages/StaffUsersPage";
import { PatientsPage } from "@/pages/PatientsPage";
import { PatientDetailPage } from "@/pages/PatientDetailPage";
import { AppointmentsPage } from "@/pages/AppointmentsPage";
import { QueuePage } from "@/pages/QueuePage";
import { ConsultationPage } from "@/pages/ConsultationPage";
import { LabPage } from "@/pages/LabPage";
import { PharmacyPage } from "@/pages/PharmacyPage";
import { BillingPage } from "@/pages/BillingPage";
import { MessagesPage } from "@/pages/MessagesPage";
import { PortalHomePage } from "@/pages/PortalHomePage";
import { PortalBookPage, PortalMessagesPage } from "@/pages/PortalPages";
import { RoleDashboardPage } from "@/pages/RoleDashboardPage";
import { RequirePortal, RequireStaff } from "@/routes/RequireAuth";
import { useAuthStore } from "@/store/authStore";

function HomeRedirect() {
  const token = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  if (!token) return <Navigate to="/login" replace />;
  if (user?.roles.length === 1 && user.roles[0] === "PATIENT") return <Navigate to="/portal" replace />;
  return <Navigate to="/app/admin" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      <Route element={<RequireStaff />}>
        <Route path="/app" element={<AppShell />}>
          <Route path="admin" element={<AdminDashboardPage />} />
          <Route path="staff" element={<StaffUsersPage />} />
          <Route path="patients" element={<PatientsPage />} />
          <Route path="patients/:id" element={<PatientDetailPage />} />
          <Route path="appointments" element={<AppointmentsPage />} />
          <Route path="queue" element={<QueuePage />} />
          <Route path="consultation" element={<ConsultationPage />} />
          <Route path="doctor" element={<RoleDashboardPage role="DOCTOR" />} />
          <Route path="nurse" element={<RoleDashboardPage role="NURSE" />} />
          <Route path="reception" element={<RoleDashboardPage role="RECEPTIONIST" />} />
          <Route path="lab-desk" element={<RoleDashboardPage role="LAB_TECH" />} />
          <Route path="lab" element={<LabPage />} />
          <Route path="pharmacy-home" element={<RoleDashboardPage role="PHARMACIST" />} />
          <Route path="accountant" element={<RoleDashboardPage role="ACCOUNTANT" />} />
          <Route path="pharmacy" element={<PharmacyPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="messages" element={<MessagesPage />} />
        </Route>
      </Route>

      <Route element={<RequirePortal />}>
        <Route path="/portal" element={<PortalShell />}>
          <Route index element={<PortalHomePage />} />
          <Route path="book" element={<PortalBookPage />} />
          <Route path="messages" element={<PortalMessagesPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
