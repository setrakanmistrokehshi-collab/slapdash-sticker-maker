import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import { GoProProvider } from './components/GoProModal.jsx';
import { RequireAdmin, RequireAuth, Spinner } from './components/Guards.jsx';
import { Character } from './components/Characters.jsx';
import { useAuth } from './lib/AuthContext.jsx';
import { useSettings } from './lib/SettingsContext.jsx';
import { ToastProvider } from './lib/ToastContext.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import Templates from './pages/Templates.jsx';
import Library from './pages/Library.jsx';
import { BillingSuccess, BillingCancel } from './pages/Billing.jsx';

const Editor = lazy(() => import('./pages/Editor.jsx'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const Overview = lazy(() => import('./pages/admin/Overview.jsx'));
const Users = lazy(() => import('./pages/admin/Users.jsx'));
const Creations = lazy(() => import('./pages/admin/Creations.jsx'));
const AdminTemplates = lazy(() => import('./pages/admin/Templates.jsx'));
const Payments = lazy(() => import('./pages/admin/Payments.jsx'));
const Settings = lazy(() => import('./pages/admin/Settings.jsx'));

function Maintenance() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 text-center p-6">
      <Character shape="cloud" color="#FB923C" className="w-40 h-40" />
      <h1 className="text-4xl">Slapdash is updating</h1>
      <p className="max-w-md">We are making things better. Back in a few minutes.</p>
    </main>
  );
}

export default function App() {
  const { maintenanceMode } = useSettings();
  const { isAdmin } = useAuth();
  const loc = useLocation();
  const exempt = loc.pathname.startsWith('/admin') || loc.pathname.startsWith('/login');
  if (maintenanceMode && !isAdmin && !exempt) return <Maintenance />;

  return (
    <ToastProvider>
      <GoProProvider>
        <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
            <Route index element={<Overview />} />
            <Route path="users" element={<Users />} />
            <Route path="creations" element={<Creations />} />
            <Route path="templates" element={<AdminTemplates />} />
            <Route path="payments" element={<Payments />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route
            path="*"
            element={
              <>
                <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-yellow focus:p-3">Skip to content</a>
                <Navbar />
                <div id="main">
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/editor" element={<Editor />} />
                    <Route path="/templates" element={<Templates />} />
                    <Route path="/library" element={<Library />} />
                    <Route path="/login" element={<Login mode="login" />} />
                    <Route path="/register" element={<Login mode="register" />} />
                    <Route path="/billing/success" element={<RequireAuth><BillingSuccess /></RequireAuth>} />
                    <Route path="/billing/cancel" element={<BillingCancel />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </div>
                <Footer />
              </>
            }
          />
        </Routes>
        </Suspense>
      </GoProProvider>
    </ToastProvider>
  );
}
