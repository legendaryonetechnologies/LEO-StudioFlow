import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { DashboardPage } from '@/pages/DashboardPage';
import { ClientsPackagesPage } from '@/pages/ClientsPackagesPage';
import { BookingsCrewPage } from '@/pages/BookingsCrewPage';
import { ShootProjectsPage } from '@/pages/ShootProjectsPage';
import { GallerySelectionPage } from '@/pages/GallerySelectionPage';
import { AlbumRevisionsPage } from '@/pages/AlbumRevisionsPage';
import { DeliveryBillingPage } from '@/pages/DeliveryBillingPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/clients" element={<ClientsPackagesPage />} />
            <Route path="/bookings" element={<BookingsCrewPage />} />
            <Route path="/projects" element={<ShootProjectsPage />} />
            <Route path="/gallery" element={<GallerySelectionPage />} />
            <Route path="/albums" element={<AlbumRevisionsPage />} />
            <Route path="/delivery" element={<DeliveryBillingPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
