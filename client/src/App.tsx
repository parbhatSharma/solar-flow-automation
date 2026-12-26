import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from './components/AppShell';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePage } from './pages/ModulePage';
import { SolarSizingPage } from './pages/SolarSizingPage';
import { ProductsPage } from './pages/ProductsPage';
import { CustomersPage } from './pages/CustomersPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { MembersPage } from './pages/MembersPage';
import { RooftopDesignerPage } from './pages/RooftopDesignerPage';
import { LandingPage } from './pages/LandingPage';
import { authApi } from './lib/api';
import type { ModuleKey } from './components/navigation';
import './styles.css';
import './components/AppShell.css';
import './pages/DashboardPage.css';
import './pages/SolarSizingPage.css';
import './pages/CustomersPage.css';
import './pages/InvoicesPage.css';

const QuotationsPage = lazy(() => import('./pages/QuotationsPage').then(module => ({ default: module.QuotationsPage })));
const QuotationWorkspace = lazy(() => import('./pages/QuotationWorkspace').then(module => ({ default: module.QuotationWorkspace })));
export type Notice = { kind: 'success' | 'info' | 'error'; message: string };
const moduleTitles: Record<ModuleKey, string> = { dashboard: 'Dashboard', leads: 'Leads', customers: 'Customers', quotations: 'Quotations', followups: 'Follow-ups', surveys: 'Site surveys', projects: 'Projects', inventory: 'Inventory', invoices: 'Invoices', payments: 'Payments', reports: 'Reports', products: 'Products', settings: 'Settings', clients: 'Clients', sizing: 'Solar System Sizing', rooftop: 'Rooftop Designer' };
export default function App() {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(null), 3400); return () => window.clearTimeout(timer); }, [notice]);
  const notify = (message: string, kind: Notice['kind'] = 'success') => setNotice({ message, kind });
  const location = useLocation();
  const authRoute = ['/login', '/signup', '/forgot-password', '/reset-password', '/schedule-demo', '/demo'].includes(location.pathname);
  if (authRoute) return <><Routes>
    <Route path="/login" element={<AuthPage mode="login" notify={notify} />} />
    <Route path="/signup" element={<Navigate to="/login" replace />} />
    <Route path="/forgot-password" element={<AuthPage mode="forgot" notify={notify} />} />
    <Route path="/reset-password" element={<AuthPage mode="reset" notify={notify} />} />
    <Route path="/schedule-demo" element={<AuthPage mode="demo" notify={notify} />} />
    <Route path="/demo" element={<Navigate to="/schedule-demo" replace />} />
  </Routes><Toast notice={notice} onClose={() => setNotice(null)} /></>;
  return <>
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/dashboard" element={<RoleAwareDashboard notify={notify} />} />
      <Route path="/members" element={<Navigate to="/clients" replace />} />
      <Route path="/clients" element={<SuperadminOnly><AppShell active="clients" notify={notify}><MembersPage notify={notify} /></AppShell></SuperadminOnly>} />
      <Route path="/rooftop" element={<SuperadminOnly><AppShell active="rooftop" notify={notify}><RooftopDesignerPage notify={notify} /></AppShell></SuperadminOnly>} />
      <Route path="/customers" element={<MemberOnly><AppShell active="customers" notify={notify}><CustomersPage notify={notify} /></AppShell></MemberOnly>} />
      <Route path="/sizing" element={<MemberOnly><AppShell active="sizing" notify={notify}><SolarSizingPage /></AppShell></MemberOnly>} />
      <Route path="/products" element={<MemberOnly><AppShell active="products" notify={notify}><ProductsPage notify={notify} /></AppShell></MemberOnly>} />
      <Route path="/invoices" element={<MemberOnly><AppShell active="invoices" notify={notify}><InvoicesPage notify={notify} /></AppShell></MemberOnly>} />
      <Route path="/quotations/new" element={<MemberOnly><Suspense fallback={<main className="page-content">Loading quotation builder…</main>}><AppShell active="quotations" notify={notify}><QuotationWorkspace notify={notify} /></AppShell></Suspense></MemberOnly>} />
      <Route path="/quotations/:quotationId/edit" element={<MemberOnly><Suspense fallback={<main className="page-content">Loading quotation editor…</main>}><AppShell active="quotations" notify={notify}><QuotationWorkspace notify={notify} /></AppShell></Suspense></MemberOnly>} />
      <Route path="/quotations" element={<MemberOnly><Suspense fallback={<main className="page-content">Loading quotations…</main>}><AppShell active="quotations" notify={notify}><QuotationsPage notify={notify} /></AppShell></Suspense></MemberOnly>} />
      {(Object.keys(moduleTitles) as ModuleKey[]).filter(key => key !== 'dashboard' && key !== 'clients' && key !== 'sizing' && key !== 'products' && key !== 'quotations' && key !== 'customers' && key !== 'invoices' && key !== 'rooftop').map(key => <Route key={key} path={`/${key === 'followups' ? 'follow-ups' : key}`} element={<MemberOnly><AppShell active={key} notify={notify}><ModulePage moduleKey={key} title={moduleTitles[key]} notify={notify} /></AppShell></MemberOnly>} />)}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
    <Toast notice={notice} onClose={() => setNotice(null)} />
  </>;
}
function RoleAwareDashboard({ notify }: { notify: (message: string, kind?: Notice['kind']) => void }) {
  const hasToken = Boolean(localStorage.getItem('solarflow_token'));
  const { isPending, isError } = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, enabled: hasToken, retry: false });
  if (!hasToken) return <AppShell active="dashboard" notify={notify}><DashboardPage notify={notify} /></AppShell>;
  if (isError) return <Navigate to="/login" replace />;
  if (isPending) return <AppShell active="dashboard" notify={notify}><main>Loading account…</main></AppShell>;
  return <AppShell active="dashboard" notify={notify}><DashboardPage notify={notify} /></AppShell>;
}
function MemberOnly({ children }: { children: React.ReactNode }) {
  const hasToken = Boolean(localStorage.getItem('solarflow_token'));
  const { data, isPending, isError } = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, enabled: hasToken, retry: false });
  if (!hasToken || isError) return <Navigate to="/login" replace />;
  if (isPending) return <main className="page-content">Loading account…</main>;
  return data?.user ? children : <Navigate to="/dashboard" replace />;
}
function SuperadminOnly({ children }: { children: React.ReactNode }) {
  const hasToken = Boolean(localStorage.getItem('solarflow_token'));
  const { data, isPending, isError } = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, enabled: hasToken, retry: false });
  if (!hasToken || isError) return <Navigate to="/login" replace />;
  if (isPending) return <main className="page-content">Loading account…</main>;
  return data?.user?.role === 'superadmin' ? children : <Navigate to="/dashboard" replace />;
}
function Toast({ notice, onClose }: { notice: Notice | null; onClose: () => void }) { if (!notice) return null; return <div className={`toast toast-${notice.kind}`} role="status"><span className="toast-dot" />{notice.message}<button onClick={onClose} aria-label="Dismiss notification">×</button></div>; }
