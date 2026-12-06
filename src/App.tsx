import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ToastProvider } from './components/ui'
import { PublicLayout } from './pages/public/Layout'
import { Home } from './pages/public/Home'
import { BookSpecialist, BookDateTime, BookService, BookingForm, BookedPage, CancelPage } from './pages/public/Booking'
import { StaffLogin, StaffShell, RoleGuard } from './pages/staff/Shell'
import { SchedulePage } from './pages/staff/Schedule'
import { RequestsPage, AppointmentsPage, ClientsPage } from './pages/staff/Lists'
import { WorkSchedulesPage } from './pages/staff/Schedules'
import { ServicesPage, MastersPage, StaffPage } from './pages/staff/Catalog'
import { ReportsPage, AuditPage, SettingsPage } from './pages/staff/Owner'
import { CabinetPage } from './pages/staff/Cabinet'

const adm = ['ADMIN', 'OWNER'] as const
const own = ['OWNER'] as const
const g = (roles: readonly ('ADMIN' | 'OWNER' | 'MASTER')[], el: React.ReactNode) => <RoleGuard roles={[...roles]}>{el}</RoleGuard>

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="book/specialist" element={<BookSpecialist />} />
            <Route path="book/datetime" element={<BookDateTime />} />
            <Route path="book/service" element={<BookService />} />
            <Route path="book/form" element={<BookingForm />} />
            <Route path="booked/:token" element={<BookedPage />} />
            <Route path="cancel/:token" element={<CancelPage />} />
          </Route>
          <Route path="staff/login" element={<StaffLogin />} />
          <Route path="staff" element={<StaffShell />}>
            <Route index element={<Navigate to="schedule" replace />} />
            <Route path="cabinet" element={g(['MASTER'], <CabinetPage />)} />
            <Route path="schedule" element={g(adm, <SchedulePage />)} />
            <Route path="requests" element={g(adm, <RequestsPage />)} />
            <Route path="appointments" element={g(adm, <AppointmentsPage />)} />
            <Route path="clients" element={g(adm, <ClientsPage />)} />
            <Route path="work-schedules" element={g(adm, <WorkSchedulesPage />)} />
            <Route path="services" element={g(adm, <ServicesPage />)} />
            <Route path="masters" element={g(adm, <MastersPage />)} />
            <Route path="staff" element={g(own, <StaffPage />)} />
            <Route path="reports" element={g(own, <ReportsPage />)} />
            <Route path="audit" element={g(own, <AuditPage />)} />
            <Route path="settings" element={g(own, <SettingsPage />)} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  )
}
