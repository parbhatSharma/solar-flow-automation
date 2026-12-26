import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronDown, CircleHelp, Command, Menu, Search, X, Zap } from 'lucide-react';
import { sections, type ModuleKey } from './navigation';
import type { Notice } from '../App';
import { authApi } from '../lib/api';
import { brand } from '../config/brand';

export function AppShell({ active, children, notify }: { active: ModuleKey; children: React.ReactNode; notify: (message: string, kind?: Notice['kind']) => void }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const navigate = useNavigate(); const location = useLocation();
  const { data: currentUserData } = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me, enabled: Boolean(localStorage.getItem('solarflow_token')), retry: false, staleTime: 60_000 });
  const currentUser = currentUserData?.user; const displayName = currentUser?.name ?? 'Prabhat Modgil'; const companyName = currentUser?.companyName ?? 'Atelier Solar'; const initials = displayName.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();
  const pageLabel = sections.flatMap(s => s.items).find(i => i.key === active)?.label ?? 'Dashboard';
  const isSuperadmin = currentUser?.role === 'superadmin';
  const roleLoading = Boolean(localStorage.getItem('solarflow_token')) && !currentUserData;
  const visibleSections = sections
    .map(section => ({
      ...section,
      items: section.items.filter(item => {
        if (item.key === 'clients' || item.key === 'rooftop') return isSuperadmin;
        return true;
      })
    }))
    .filter(section => section.items.length > 0);
  const results = [{ label: 'Rahul Sharma', type: 'Customer', route: '/customers' }, { label: 'QT-1024 · 5.4 kW rooftop system', type: 'Quotation', route: '/quotations' }, { label: 'Installation pipeline', type: 'Project', route: '/projects' }, { label: 'October lead report', type: 'Report', route: '/reports' }].filter(x => `${x.label} ${x.type}`.toLowerCase().includes(search.toLowerCase()));
  const handleSignOut = () => { localStorage.removeItem('solarflow_token'); sessionStorage.removeItem('solarflow_demo'); navigate('/login'); };
  return <div className="app-layout">
    <aside className={`sidebar ${drawerOpen ? 'sidebar-open' : ''}`}>
      <div className="brand-row"><Link className="brand-lockup" to="/dashboard" onClick={() => setDrawerOpen(false)}><img className="brand-logo-image" src="/assets/bhaskron-logo.png" alt={brand.name} /></Link><button className="icon-button sidebar-close" aria-label="Close menu" onClick={() => setDrawerOpen(false)}><X size={19} /></button></div>
      {!isSuperadmin && <button className="workspace-switcher" onClick={() => notify('Workspace switcher is coming soon.', 'info')}><span className="workspace-avatar">{companyName.charAt(0).toUpperCase()}</span><span className="workspace-copy"><b>{companyName}</b><small>Workspace</small></span><ChevronDown size={15} className="muted-icon" /></button>}
      <nav className="side-nav" aria-label="Main navigation">{visibleSections.map(section => <section className="nav-section" key={section.label}><div className="nav-section-title">{section.label}</div>{section.items.map(item => { const Icon = item.icon; const selected = active === item.key; return <Link key={item.key} to={item.key === 'followups' ? '/follow-ups' : `/${item.key}`} onClick={() => setDrawerOpen(false)} className={`nav-item ${selected ? 'nav-item-active' : ''}`} aria-current={selected ? 'page' : undefined}><Icon size={18} strokeWidth={selected ? 2.1 : 1.8} /><span>{item.label}</span></Link>; })}</section>)}</nav>
      {!isSuperadmin && !roleLoading && <div className="sidebar-bottom"><div className="solar-tip"><div className="tip-icon"><Zap size={16} fill="currentColor" /></div><div><strong>Bright things ahead</strong><span>Your pipeline is up 12% this month.</span></div><button aria-label="Dismiss tip" onClick={e => (e.currentTarget.parentElement as HTMLElement).remove()}>×</button></div><button className="profile-switch" onClick={() => navigate('/settings')}><span className="avatar avatar-dark">{initials}</span><span className="profile-copy"><b>{displayName}</b><small>{currentUser?.role === 'owner' ? 'Owner' : currentUser?.role === 'admin' ? 'Admin' : currentUser?.role === 'sales' ? 'Sales' : 'Member'} · {companyName}</small></span><ChevronDown size={15} /></button></div>}
    </aside>
    {drawerOpen && <button className="mobile-scrim" onClick={() => setDrawerOpen(false)} aria-label="Close navigation" />}
    <div className="main-column"><header className="topbar"><button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setDrawerOpen(true)}><Menu size={20} /></button><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageLabel}</strong></div><div className="topbar-actions"><div className={`search-wrap ${searchOpen ? 'search-wrap-open' : ''}`}><Search size={17} className="search-icon" /><input value={search} onFocus={() => setSearchOpen(true)} onChange={e => setSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setSearchOpen(false); setSearch(''); } if (e.key === 'Enter' && results[0]) { navigate(results[0].route); setSearchOpen(false); setSearch(''); } }} placeholder="Search anything..." aria-label="Search workspace" /><kbd><Command size={11} /> K</kbd>{searchOpen && <><button className="search-dismiss" aria-label="Close search" onClick={() => { setSearchOpen(false); setSearch(''); }} /><div className="search-popover"><div className="popover-caption">{search ? 'Matching records' : 'Quick access'}</div>{(search ? results : results.slice(0, 3)).map((item, i) => <button key={item.label} className="search-result" onClick={() => { navigate(item.route); setSearchOpen(false); setSearch(''); }}><span className="search-result-icon">{i === 0 ? 'RS' : <Search size={14} />}</span><span>{item.label}<small>{item.type}</small></span><span className="result-arrow">↗</span></button>)}{search && results.length === 0 && <div className="search-empty">No matches. Try a customer or quotation.</div>}<div className="search-footer">Press <kbd>↵</kbd> to open · <kbd>esc</kbd> to close</div></div></>}</div><button className="icon-button help-button" aria-label="Help" onClick={() => notify('Our solar support team is here to help.', 'info')}><CircleHelp size={18} /></button><div className="notification-wrap"><button className={`icon-button notification-button ${notificationsOpen ? 'button-selected' : ''}`} aria-label="Notifications" onClick={() => setNotificationsOpen(!notificationsOpen)}><Bell size={18} /><i /></button>{notificationsOpen && <div className="notification-popover"><div className="notification-title"><b>Notifications</b><button onClick={() => setNotificationsOpen(false)}>Mark all read</button></div><div className="notification-item"><span className="notification-symbol amber-symbol">↗</span><span><b>New quotation viewed</b><small>Rahul Sharma opened QT-1024 · 18m ago</small></span></div><div className="notification-item"><span className="notification-symbol green-symbol">✓</span><span><b>Project milestone complete</b><small>Site approval for Priya Nair · 2h ago</small></span></div><button className="notification-link" onClick={() => { setNotificationsOpen(false); navigate('/follow-ups'); }}>View all activity <span>→</span></button></div>}</div><div className="header-profile"><button className="header-user" onClick={() => setMenuOpen(!menuOpen)}><span className="avatar avatar-small">{initials}</span><span>{displayName.split(' ')[0]}</span><ChevronDown size={14} /></button>{menuOpen && <div className="profile-menu"><div className="profile-menu-person"><b>{displayName}</b><small>{currentUser?.email ?? 'prabhat@ateliersolar.in'}</small></div><button onClick={() => { navigate('/settings'); setMenuOpen(false); }}>Account settings</button><button onClick={handleSignOut}>Sign out</button></div>}</div></div></header><main className="page-content" key={location.pathname}>{children}</main><footer className="app-footer"><span>© 2026 {brand.name}</span><span><span className="online-dot" /> All systems operational</span></footer></div>
  </div>;
}
