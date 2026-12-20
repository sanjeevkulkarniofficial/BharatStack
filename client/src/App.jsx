import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Clock,
  Database,
  FileCheck2,
  FileKey2,
  History,
  LayoutDashboard,
  Package,
  Settings,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LoadingState } from './components/UI';

// Route-level code splitting for faster initial loads
const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));

const UserOverview = lazy(() => import('./pages/user/UserOverview').then((m) => ({ default: m.UserOverview })));
const UserOrders = lazy(() => import('./pages/user/UserOrders').then((m) => ({ default: m.UserOrders })));
const UserConsent = lazy(() => import('./pages/user/UserConsent').then((m) => ({ default: m.UserConsent })));
const UserPrivacyData = lazy(() => import('./pages/user/UserPrivacyData').then((m) => ({ default: m.UserPrivacyData })));
const UserDeleteData = lazy(() => import('./pages/user/UserDeleteData').then((m) => ({ default: m.UserDeleteData })));
const UserCertificates = lazy(() => import('./pages/user/UserCertificates').then((m) => ({ default: m.UserCertificates })));
const UserNotifications = lazy(() => import('./pages/user/UserNotifications').then((m) => ({ default: m.UserNotifications })));

const CompanyOverview = lazy(() => import('./pages/company/CompanyOverview').then((m) => ({ default: m.CompanyOverview })));
const CompanyUsers = lazy(() => import('./pages/company/CompanyUsers').then((m) => ({ default: m.CompanyUsers })));
const CompanyOrders = lazy(() => import('./pages/company/CompanyOrders').then((m) => ({ default: m.CompanyOrders })));
const CompanyConsents = lazy(() => import('./pages/company/CompanyConsents').then((m) => ({ default: m.CompanyConsents })));
const CompanyLineage = lazy(() => import('./pages/company/CompanyLineage').then((m) => ({ default: m.CompanyLineage })));
const CompanyErasures = lazy(() => import('./pages/company/CompanyErasures').then((m) => ({ default: m.CompanyErasures })));
const CompanyRetention = lazy(() => import('./pages/company/CompanyRetention').then((m) => ({ default: m.CompanyRetention })));
const CompanyBreaches = lazy(() => import('./pages/company/CompanyBreaches').then((m) => ({ default: m.CompanyBreaches })));
const CompanyAudit = lazy(() => import('./pages/company/CompanyAudit').then((m) => ({ default: m.CompanyAudit })));
const CompanyProviders = lazy(() => import('./pages/company/CompanyProviders').then((m) => ({ default: m.CompanyProviders })));
const CompanySettings = lazy(() => import('./pages/company/CompanySettings').then((m) => ({ default: m.CompanySettings })));

const ProviderRequests = lazy(() => import('./pages/provider/ProviderRequests').then((m) => ({ default: m.ProviderRequests })));
const ProviderHistory = lazy(() => import('./pages/provider/ProviderHistory').then((m) => ({ default: m.ProviderHistory })));

const USER_NAV = [
  { to: '/user', label: 'Overview', icon: LayoutDashboard },
  { to: '/user/orders', label: 'My Orders', icon: Package },
  { to: '/user/consent', label: 'My Consent', icon: ShieldCheck },
  { to: '/user/privacy-data', label: 'Privacy & Data', icon: Database },
  { to: '/user/delete-data', label: 'Delete My Data', icon: Trash2 },
  { to: '/user/certificates', label: 'My Certificates', icon: FileCheck2 },
  { to: '/user/notifications', label: 'Notifications', icon: Bell },
];

const COMPANY_NAV = [
  { to: '/company', label: 'Overview', icon: LayoutDashboard },
  { to: '/company/users', label: 'Users', icon: Users },
  { to: '/company/orders', label: 'Orders', icon: Package },
  { to: '/company/consents', label: 'Consent Monitor', icon: ShieldCheck },
  { to: '/company/lineage', label: 'Data Lineage', icon: Database },
  { to: '/company/erasures', label: 'Erasure Requests', icon: Trash2 },
  { to: '/company/retention', label: 'Retention Clock', icon: Clock },
  { to: '/company/breaches', label: 'Breach Monitor', icon: AlertTriangle },
  { to: '/company/audit', label: 'Audit Explorer', icon: FileKey2 },
  { to: '/company/providers', label: 'Providers', icon: Truck },
  { to: '/company/settings', label: 'Settings', icon: Settings },
];

const PROVIDER_NAV = [
  { to: '/provider', label: 'Dispatch Board', icon: Truck },
  { to: '/provider/history', label: 'Activity & Acks', icon: History },
];

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState label="Verifying authenticated session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === 'company_admin' || user.role === 'support') return <Navigate to="/company" replace />;
    if (user.role === 'provider') return <Navigate to="/provider" replace />;
    return <Navigate to="/user" replace />;
  }
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'company_admin' || user.role === 'support') return <Navigate to="/company" replace />;
  if (user.role === 'provider') return <Navigate to="/provider" replace />;
  return <Navigate to="/user" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="mx-auto max-w-[1440px] px-6 py-10"><LoadingState label="Loading module..." /></div>}>
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Customer Portal */}
              <Route
                path="/user"
                element={
                  <ProtectedRoute allowedRoles={['customer']}>
                    <DashboardLayout navItems={USER_NAV} basePath="/user" />
                  </ProtectedRoute>
                }
              >
                <Route index element={<UserOverview />} />
                <Route path="orders" element={<UserOrders />} />
                <Route path="consent" element={<UserConsent />} />
                <Route path="privacy-data" element={<UserPrivacyData />} />
                <Route path="delete-data" element={<UserDeleteData />} />
                <Route path="certificates" element={<UserCertificates />} />
                <Route path="notifications" element={<UserNotifications />} />
              </Route>

              {/* Company Admin & Support Console */}
              <Route
                path="/company"
                element={
                  <ProtectedRoute allowedRoles={['company_admin', 'support']}>
                    <DashboardLayout navItems={COMPANY_NAV} basePath="/company" />
                  </ProtectedRoute>
                }
              >
                <Route index element={<CompanyOverview />} />
                <Route path="users" element={<CompanyUsers />} />
                <Route path="orders" element={<CompanyOrders />} />
                <Route path="consents" element={<CompanyConsents />} />
                <Route path="lineage" element={<CompanyLineage />} />
                <Route path="erasures" element={<CompanyErasures />} />
                <Route path="retention" element={<CompanyRetention />} />
                <Route path="breaches" element={<CompanyBreaches />} />
                <Route path="audit" element={<CompanyAudit />} />
                <Route path="providers" element={<CompanyProviders />} />
                <Route path="settings" element={<CompanySettings />} />
              </Route>

              {/* Isolated Service Provider Terminal */}
              <Route
                path="/provider"
                element={
                  <ProtectedRoute allowedRoles={['provider']}>
                    <DashboardLayout navItems={PROVIDER_NAV} basePath="/provider" />
                  </ProtectedRoute>
                }
              >
                <Route index element={<ProviderRequests />} />
                <Route path="history" element={<ProviderHistory />} />
              </Route>

              <Route path="*" element={<HomeRedirect />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  );
}
