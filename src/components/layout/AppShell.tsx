import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CalendarClock,
  FolderKanban,
  Images,
  BookOpenCheck,
  ReceiptIndianRupee,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { BRANDING, ROLE_META, hasPermission, type PermissionModule } from '@/lib/constants';
import { cn, relativeDaysFromToday } from '@/lib/utils';
import { Logo } from '@/components/ui/Logo';
import type { UserRole } from '@/types/studio';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  module: PermissionModule;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'workspace',
    label: 'Workspace',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, module: 'dashboard' },
      { to: '/clients', label: 'Clients & Packages', icon: Users, module: 'clients' },
      { to: '/bookings', label: 'Bookings & Crew', icon: CalendarClock, module: 'bookings' },
    ],
  },
  {
    id: 'production',
    label: 'Production',
    items: [
      { to: '/projects', label: 'Shoot Projects', icon: FolderKanban, module: 'projects' },
      { to: '/gallery', label: 'Gallery & Selection', icon: Images, module: 'gallery' },
      { to: '/albums', label: 'Album & Revisions', icon: BookOpenCheck, module: 'albums' },
    ],
  },
  {
    id: 'commerce',
    label: 'Delivery & Studio',
    items: [
      { to: '/delivery', label: 'Delivery & Billing', icon: ReceiptIndianRupee, module: 'delivery' },
      { to: '/reports', label: 'Report Center', icon: BarChart3, module: 'reports' },
      { to: '/settings', label: 'Settings', icon: Settings, module: 'settings' },
    ],
  },
];

const ROUTE_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/clients': 'Clients & Packages',
  '/bookings': 'Bookings & Crew',
  '/projects': 'Shoot Projects',
  '/gallery': 'Gallery & Selection',
  '/albums': 'Album & Revisions',
  '/delivery': 'Delivery & Billing',
  '/reports': 'Report Center',
  '/settings': 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  const {
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    activeRole,
    setActiveRole,
    activeBranchId,
    setActiveBranchId,
    branches,
    settings,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    clients,
    bookings,
    projects,
    albums,
    deliveries,
  } = useStudioStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchFocused(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) setRoleMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: { type: string; refId: string; label: string; sub: string; to: string }[] = [];

    for (const c of clients) {
      if (c.clientName.toLowerCase().includes(q) || c.refId.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)) {
        results.push({ type: 'Client', refId: c.refId, label: c.clientName, sub: `${c.eventType} • ${c.city}`, to: '/clients' });
      }
    }
    for (const b of bookings) {
      if (b.shootTitle.toLowerCase().includes(q) || b.refId.toLowerCase().includes(q) || b.venue.toLowerCase().includes(q)) {
        results.push({ type: 'Booking', refId: b.refId, label: b.shootTitle, sub: b.venue, to: '/bookings' });
      }
    }
    for (const p of projects) {
      if (p.projectTitle.toLowerCase().includes(q) || p.refId.toLowerCase().includes(q)) {
        results.push({ type: 'Project', refId: p.refId, label: p.projectTitle, sub: p.status, to: '/projects' });
      }
    }
    for (const a of albums) {
      if (a.refId.toLowerCase().includes(q) || a.albumSize.toLowerCase().includes(q)) {
        results.push({ type: 'Album', refId: a.refId, label: `${a.albumSize} (${a.currentRevision})`, sub: a.status, to: '/albums' });
      }
    }
    for (const d of deliveries) {
      if (d.invoiceNumber.toLowerCase().includes(q) || d.refId.toLowerCase().includes(q)) {
        results.push({ type: 'Invoice', refId: d.invoiceNumber, label: d.refId, sub: `${d.status} • ${d.invoiceState}`, to: '/delivery' });
      }
    }
    return results.slice(0, 8);
  }, [searchQuery, clients, bookings, projects, albums, deliveries]);

  const currentLabel = ROUTE_LABELS[location.pathname] ?? 'Workspace';

  const renderSidebarContent = (isMobile = false) => {
    const compact = !isMobile && sidebarCollapsed;
    return (
      <div className="flex h-full flex-col bg-[var(--bg-sidebar)] text-[#F6F3EC]">
        {/* Brand Header */}
        <div className={cn('flex h-14 shrink-0 items-center border-b border-white/10 px-4', compact && 'justify-center px-2')}>
          <NavLink to="/" className="flex min-w-0 items-center gap-2.5">
            <Logo size="md" inverted />
            {!compact && (
              <div className="min-w-0 leading-tight">
                <p className="truncate font-display text-[15px] font-semibold tracking-wide text-[#F8F6F1]">
                  {BRANDING.product}
                </p>
                <p className="truncate text-[10px] uppercase tracking-[0.14em] text-[#C6A664]">
                  Studio Operating System
                </p>
              </div>
            )}
          </NavLink>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="ml-auto rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => hasPermission(activeRole, item.module, 'view'));
            if (visibleItems.length === 0) return null;
            const isGroupCollapsed = !compact && collapsedGroups[group.id];
            return (
              <div key={group.id}>
                {!compact && (
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                    }
                    className="mb-1.5 flex w-full items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9A9385] hover:text-[#DFC58C]"
                  >
                    <span>{group.label}</span>
                    {isGroupCollapsed ? (
                      <ChevronRight className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                )}
                {!isGroupCollapsed && (
                  <ul className="space-y-1">
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.to}>
                          <NavLink
                            to={item.to}
                            end={item.to === '/'}
                            title={compact ? item.label : undefined}
                            className={({ isActive }) =>
                              cn(
                                'group flex items-center gap-3 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors',
                                compact && 'justify-center px-0',
                                isActive
                                  ? 'bg-[#C6A664]/18 text-[#F8F6F1] ring-1 ring-inset ring-[#C6A664]/40'
                                  : 'text-[#C4BEB2] hover:bg-white/6 hover:text-[#F8F6F1]'
                              )
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <Icon
                                  className={cn(
                                    'h-4 w-4 shrink-0',
                                    isActive ? 'text-[#DFC58C]' : 'text-[#9A9385] group-hover:text-[#DFC58C]'
                                  )}
                                />
                                {!compact && <span className="truncate">{item.label}</span>}
                              </>
                            )}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer / Collapse / Branding */}
        <div className="border-t border-white/10 p-3">
          {!isMobile && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className={cn(
                'mb-2 flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[#A8A295] hover:bg-white/8 hover:text-white',
                compact && 'justify-center px-0'
              )}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {compact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              {!compact && <span>Collapse sidebar</span>}
            </button>
          )}
          {!compact && (
            <div className="rounded-md border border-white/8 bg-white/[0.03] px-2.5 py-2 text-[11px] leading-snug text-[#9A9385]">
              <p className="font-medium text-[#E5DEC9]">{settings.businessName}</p>
              <p className="mt-0.5 text-[10px] tracking-wide text-[#888174]">{BRANDING.poweredBy}</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="app-shell-root flex h-screen w-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar — always pinned full viewport height */}
      <aside
        className={cn(
          'no-print hidden h-screen shrink-0 overflow-hidden transition-all duration-200 lg:block',
          sidebarCollapsed ? 'w-[68px]' : 'w-[244px]'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 h-full w-[264px] max-w-[82vw]">{renderSidebarContent(true)}</div>
        </div>
      )}

      {/* Main Content Area — independent vertical scroll */}
      <div className="app-shell-scroll flex min-w-0 flex-1 flex-col overflow-y-auto overflow-x-clip">
        {/* Top App Header */}
        <header className="no-print sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-xs lg:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-1.5 text-xs text-[var(--text-muted)] sm:flex">
              <span className="font-medium text-[var(--text-secondary)]">{BRANDING.product}</span>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-medium text-[var(--text-primary)]">{currentLabel}</span>
            </div>
            <span className="truncate font-display text-sm font-semibold sm:hidden">{currentLabel}</span>
          </div>

          {/* Search + Controls */}
          <div className="flex items-center gap-2">
            {/* Global Search */}
            <div ref={searchRef} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search clients, bookings, invoices..."
                aria-label="Global search"
                className="h-9 w-56 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:w-72 focus:border-[var(--accent-brass)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] transition-all"
              />
              {searchFocused && searchQuery.trim().length >= 2 && (
                <div className="absolute right-0 mt-1.5 w-80 overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-elevated)]">
                  {searchResults.length === 0 ? (
                    <div className="px-3.5 py-4 text-center text-xs text-[var(--text-muted)]">
                      No matching records for &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto divide-y divide-[var(--border-default)]">
                      {searchResults.map((res, idx) => (
                        <li key={`${res.type}_${res.refId}_${idx}`}>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(res.to);
                              setSearchFocused(false);
                              setSearchQuery('');
                            }}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-[var(--bg-subtle)]"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-[var(--text-primary)]">{res.label}</p>
                              <p className="truncate text-[11px] text-[var(--text-muted)]">{res.sub}</p>
                            </div>
                            <span className="shrink-0 rounded bg-[var(--accent-brass-soft)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--accent-brass-ink)]">
                              {res.refId}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Branch Filter */}
            <div className="hidden items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 h-9 xl:flex">
              <Building2 className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
              <select
                value={activeBranchId}
                onChange={(e) => setActiveBranchId(e.target.value)}
                aria-label="Active branch filter"
                className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none"
              >
                <option value="all" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">All Branches</option>
                {branches.map((br) => (
                  <option key={br.id} value={br.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                    {br.city} ({br.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-[#DFC58C]" />}
            </button>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-brass)] px-1 text-[10px] font-bold text-white dark:text-[#121210]">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-elevated)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-default)] px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">Notifications</span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-medium text-[var(--accent-brass-ink)] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <ul className="max-h-80 overflow-y-auto divide-y divide-[var(--border-default)]">
                    {notifications.slice(0, 8).map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.linkTo);
                          }}
                          className={cn(
                            'flex w-full flex-col gap-0.5 px-3.5 py-2.5 text-left hover:bg-[var(--bg-subtle)]',
                            !n.read && 'bg-[var(--accent-brass-soft)]/50'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)]">{n.title}</span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {relativeDaysFromToday(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)]">{n.message}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Role Switcher */}
            <div ref={roleRef} className="relative">
              <button
                type="button"
                onClick={() => setRoleMenuOpen(!roleMenuOpen)}
                className="flex h-9 items-center gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 text-left hover:border-[var(--border-strong)]"
                aria-label="Switch demo role"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141413] text-[10px] font-semibold text-[#DFC58C]">
                  {ROLE_META[activeRole].demoActor.slice(0, 2).toUpperCase()}
                </span>
                <div className="hidden leading-none sm:block">
                  <p className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {ROLE_META[activeRole].shortLabel}
                  </p>
                  <p className="text-[9px] text-[var(--text-muted)]">Demo Role</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              </button>
              {roleMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-72 overflow-hidden rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-elevated)]">
                  <div className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-3.5 py-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-brass-ink)]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Frontend Demo Role Switcher
                    </div>
                    <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                      Simulates visibility & actions locally (not production auth).
                    </p>
                  </div>
                  <div className="p-1.5">
                    {(Object.keys(ROLE_META) as UserRole[]).map((roleKey) => {
                      const info = ROLE_META[roleKey];
                      const active = activeRole === roleKey;
                      return (
                        <button
                          key={roleKey}
                          type="button"
                          onClick={() => {
                            setActiveRole(roleKey);
                            setRoleMenuOpen(false);
                          }}
                          className={cn(
                            'flex w-full flex-col rounded-md px-2.5 py-2 text-left transition-colors',
                            active
                              ? 'bg-[var(--accent-brass-soft)] text-[var(--text-primary)]'
                              : 'hover:bg-[var(--bg-subtle)]'
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold">{info.label}</span>
                            {active && <span className="text-[10px] font-medium text-[var(--accent-brass-ink)]">Active</span>}
                          </div>
                          <span className="text-[11px] text-[var(--text-muted)]">{info.demoActor}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Demo Banner */}
        <div className="no-print shrink-0 border-b border-[var(--border-default)] bg-[var(--accent-brass-soft)]/55 px-4 py-1 text-[11px] text-[var(--accent-brass-ink)] lg:px-5">
          <span className="font-medium">Local Demo Mode:</span> All records, payments, galleries, and permissions are simulated in browser storage. No external servers or cloud uploads are used.
        </div>

        {/* Page Content */}
        <main className="flex-1 px-4 py-4 lg:px-5">{children}</main>
      </div>
    </div>
  );
}
