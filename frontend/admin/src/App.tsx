import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './theme';
import ToastRegion from './components/ToastRegion';
import { Shell } from './components/Shell';
import { AttendancePanel } from './attendance/AttendancePanel';
import { BusinessDashboardPage } from './pages/BusinessDashboardPage';
import { ServiceManagementPage } from './pages/ServiceManagementPage';
import { AccountManagementPage } from './pages/AccountManagementPage';
import { StaffManagementPage } from './pages/StaffManagementPage';
import { AppointmentPage } from './pages/AppointmentPage';
import { PaymentPage } from './pages/PaymentPage';
import { ReviewManagementPage } from './pages/ReviewManagementPage';

/**
 * Admin back-office entry point.
 *
 * The shell (sidebar, header, auth gate) lives in components/Shell.tsx and
 * each page in src/pages/. Shared types, helpers, and data hooks live in
 * lib/adminCore.ts. This file only wires providers and routes.
 */
export default function App() {
  return (
    <ThemeProvider>
      <ToastRegion />
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<BusinessDashboardPage />} />
            <Route path="services" element={<ServiceManagementPage />} />
            <Route path="accounts" element={<AccountManagementPage />} />
            <Route path="staff" element={<StaffManagementPage />} />
            <Route path="attendance" element={<AttendancePanel />} />
            <Route path="appointments" element={<AppointmentPage />} />
            <Route path="payments" element={<PaymentPage />} />
            <Route path="reviews" element={<ReviewManagementPage />} />
            {/* An unknown or bookmarked URL returns to the dashboard rather
                than rendering an empty document. */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
