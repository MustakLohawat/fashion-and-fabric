import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BadgePercent,
  BarChart3,
  Bell,
  Boxes,
  Calendar,
  ChevronsLeft,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Tags,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { todayISO } from '../lib/format';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pos', label: 'POS Billing', icon: ReceiptText, shortcut: 'Ctrl B' },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/brands', label: 'Brands & Categories', icon: Tags },
  { to: '/offers', label: 'Brand Offers', icon: BadgePercent },
  { to: '/purchase', label: 'Purchase', icon: ShoppingBag },
  { to: '/stock', label: 'Stock Management', icon: Boxes },
  { to: '/transfers', label: 'Stock Transfer', icon: ArrowLeftRight },
  { to: '/returns', label: 'Sales Return / Exchange', icon: RotateCcw },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    settings,
    branches,
    activeBranchId,
    setActiveBranchId,
    staff,
    activeOperatorId,
    switchOperator,
    isManagerView,
    actorName,
    actorRole,
    products,
    parties,
    returns,
    dayClosings,
    pendingOtpRequests,
    signOut,
    toasts,
    dismissToast,
  } = useErp();

  const location = useLocation();
  const navigate = useNavigate();
  const today = todayISO();
  const isPosFullscreen = location.pathname === '/pos';

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [operatorMenuOpen, setOperatorMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  // Global keyboard shortcuts: Ctrl+B -> POS, Ctrl+K -> Quick Jump
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        navigate('/pos');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setNewMenuOpen(false);
        setOperatorMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const cmdResults = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const pages = NAV_ITEMS.filter((n) => !q || n.label.toLowerCase().includes(q)).map((n) => ({
      id: `nav-${n.to}`,
      title: n.label,
      subtitle: 'Navigate to module',
      action: () => navigate(n.to),
    }));
    const quickActions = [
      { id: 'act-add-user', title: 'Add User / Staff', subtitle: 'Settings → Users & Roles', action: () => navigate('/settings?tab=users') },
      { id: 'act-register', title: 'Sales Register (Date-wise)', subtitle: 'Accounts → Sales Register', action: () => navigate('/accounts?tab=register') },
      { id: 'act-upi', title: 'Bank & UPI QR Setup (PhonePe)', subtitle: 'Accounts → Bank & UPI QR', action: () => navigate('/accounts?tab=banks') },
    ].filter((a) => !q || a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q));
    const prods = q
      ? products
          .filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.barcode.toLowerCase().includes(q) ||
              (p.brandName || '').toLowerCase().includes(q)
          )
          .slice(0, 5)
          .map((p) => ({
            id: `prod-${p.id}`,
            title: p.name,
            subtitle: `${p.barcode} · ${p.brandName || 'Product'} · Stock ${p.totalStock}`,
            action: () => navigate('/products'),
          }))
      : [];
    const custs = q
      ? parties
          .filter((pt) => pt.name.toLowerCase().includes(q) || (pt.phone || '').includes(q))
          .slice(0, 4)
          .map((pt) => ({
            id: `pty-${pt.id}`,
            title: pt.name,
            subtitle: `${pt.partyType} · ${pt.phone || 'No phone'}`,
            action: () => navigate(pt.partyType === 'CUSTOMER' ? '/customers' : '/suppliers'),
          }))
      : [];
    return [...quickActions, ...pages.slice(0, 6), ...prods, ...custs];
  }, [cmdQuery, products, parties, navigate]);

  const managerAccounts = useMemo(
    () => staff.filter((s) => s.role === 'MANAGER' && s.isActive),
    [staff]
  );

  const adminAlertCount = useMemo(() => {
    if (isManagerView) return 0;
    const pendingRef = returns.filter((r) => r.approvalStatus === 'PENDING_ADMIN').length;
    const activeOtp = pendingOtpRequests.filter((r) => r.expiresAt > Date.now()).length;
    const closedToday = dayClosings.some((dc) => dc.date === today) ? 1 : 0;
    return pendingRef + activeOtp + closedToday;
  }, [isManagerView, returns, pendingOtpRequests, dayClosings, today]);

  const initials = (actorName || user?.displayName || user?.email || 'MB')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const mmLabel = `${settings?.thermalWidthMm || 58}mm`;
  const fyStart = `${today.slice(0, 4)}-04-01`;
  const shortToday = today.slice(5);
  const fyYear =
    Number(today.slice(5, 7)) >= 4
      ? `FY ${today.slice(0, 4)}-${String(Number(today.slice(2, 4)) + 1).padStart(2, '0')}`
      : `FY ${Number(today.slice(0, 4)) - 1}-${today.slice(2, 4)}`;

  const toastLayer = toasts.length > 0 && (
    <div className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs font-semibold shadow-md ${
            t.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : t.tone === 'info'
              ? 'bg-white border-slate-200 text-slate-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span>{t.message}</span>
          <button type="button" onClick={() => dismissToast(t.id)} className="opacity-60 hover:opacity-100 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );

  // Fullscreen POS billing mode (exact match to F&F.POS screenshots)
  if (isPosFullscreen) {
    return (
      <div className="min-h-screen bg-[#EEF6FB] text-slate-900 flex flex-col">
        {children}
        {toastLayer}
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="h-14 px-3 border-b border-slate-200 flex items-center gap-2 shrink-0 bg-white">
        {collapsed ? (
          <img
            src="/assets/aistudio/WhatsApp_Image_2026-12-30_at_11.57.28_AM_2d9413e3.jpeg"
            alt="Fashion & Fabric"
            className="w-9 h-7 object-contain mx-auto mix-blend-multiply"
          />
        ) : (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-30_at_11.57.28_AM_2d9413e3.jpeg"
              alt="Fashion & Fabric — A Multi Brand Store"
              className="h-9 w-auto max-w-[168px] object-contain mix-blend-multiply"
            />
          </div>
        )}
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden ml-auto p-1 text-slate-500"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Section label */}
      <div className="px-4 pt-3.5 pb-1.5 flex items-center justify-between">
        {!collapsed && (
          <span className="text-[10px] font-semibold tracking-[0.12em] text-slate-400">
            NAVIGATE
          </span>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-1 rounded hover:bg-slate-100 text-slate-400 cursor-pointer"
          aria-label="Toggle sidebar"
        >
          <ChevronsLeft className={`w-3.5 h-3.5 transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-0.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon, shortcut }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setDrawerOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#E0F2FE] text-[#0284C7] font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="flex-1 truncate">{label}</span>}
            {!collapsed && shortcut && (
              <span className="text-[10px] font-mono font-semibold text-[#0284C7] bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                {shortcut}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Quiet Footer */}
      {!collapsed && (
        <div className="px-4 py-3 border-t border-slate-100 text-[10px] font-mono text-slate-400 truncate">
          {settings?.companyName || 'FASHION & FABRIC'} · {today}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EEF6FB] flex">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all ${collapsed ? 'w-[68px]' : 'w-[228px]'}`}>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-60 h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar matching screenshot */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-1.5 -ml-1 rounded-md text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-700 whitespace-nowrap shrink-0 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-semibold">{fyYear}</span>
              <span className="text-slate-400">{fyStart.slice(5)} → {shortToday}</span>
            </div>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex-1 max-w-md flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300 text-xs text-slate-400 transition-colors cursor-pointer min-w-0"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Jump to anywhere or run a search...</span>
              </span>
              <kbd className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-500 shrink-0">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={activeBranchId}
              disabled={isManagerView}
              onChange={(e) => setActiveBranchId(e.target.value)}
              className="hidden md:block px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg bg-white hover:border-slate-300 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed focus:outline-none cursor-pointer"
              aria-label="Filter by branch"
              title={isManagerView ? 'Locked to assigned branch for Shop Manager' : 'Filter by branch'}
            >
              {!isManagerView && <option value="">All Branches</option>}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}{isManagerView ? ' (Locked)' : ''}</option>
              ))}
            </select>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNewMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
              {newMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setNewMenuOpen(false)} />
                  <div className="absolute right-0 top-10 z-20 w-44 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
                    <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/pos'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">New POS Bill</button>
                    <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/products'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">Add Product</button>
                    <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/customers?new=1'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">Add Customer</button>
                    <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/purchase'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">New Purchase</button>
                    {!isManagerView && (
                      <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/offers'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">New Offer</button>
                    )}
                    <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/accounts?tab=register'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">Sales Register</button>
                    <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/accounts?new=expense'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">Record Expense</button>
                    {!isManagerView && (
                      <>
                        <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/settings?tab=users'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">Add User / Staff</button>
                        <button type="button" onClick={() => { setNewMenuOpen(false); navigate('/accounts?tab=banks'); }} className="w-full px-3 py-2 text-left hover:bg-sky-50 font-medium text-slate-800 cursor-pointer">Bank &amp; UPI QR</button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            {!isManagerView && (
              <button
                type="button"
                onClick={() => navigate('/')}
                className="relative p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 text-slate-600 hover:text-amber-700 cursor-pointer"
                title="Admin notifications (Refund approvals, Delete OTP, Day Close)"
                aria-label="Admin notifications"
              >
                <Bell className="w-4 h-4" />
                {adminAlertCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {adminAlertCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
              title="Thermal printer configuration"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>{mmLabel} · Ready</span>
            </button>

            <div className="relative flex items-center gap-2 pl-2 border-l border-slate-200">
              <button
                type="button"
                onClick={() => setOperatorMenuOpen((v) => !v)}
                className="flex items-center gap-2 hover:bg-slate-50 rounded-lg px-1.5 py-1 cursor-pointer"
                title="Switch Operator Role (ADMIN / SHOP_MANAGER)"
              >
                <div className={`w-7 h-7 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 ${isManagerView ? 'bg-[#0284C7]' : 'bg-amber-500'}`}>
                  {initials}
                </div>
                <div className="hidden md:block leading-tight text-left">
                  <div className="text-xs font-semibold text-slate-900 max-w-[125px] truncate">
                    {actorName || user?.displayName || 'Showroom Admin'}
                  </div>
                  <div className={`text-[10px] font-bold flex items-center gap-1 ${isManagerView ? 'text-[#0284C7]' : 'text-amber-600'}`}>
                    <span>{isManagerView ? 'SHOP MANAGER' : 'ADMIN'}</span>
                    <span className="text-slate-400 font-normal">▾</span>
                  </div>
                </div>
              </button>

              {operatorMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setOperatorMenuOpen(false)} />
                  <div className="absolute right-0 top-11 z-20 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 text-xs">
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Switch Active Role
                    </div>
                    <button
                      type="button"
                      onClick={() => { switchOperator('ADMIN'); setOperatorMenuOpen(false); }}
                      className={`w-full px-3 py-2 text-left hover:bg-sky-50 flex items-center justify-between cursor-pointer ${activeOperatorId === 'ADMIN' ? 'bg-sky-50 text-[#0284C7] font-bold' : 'text-slate-800'}`}
                    >
                      <span>{user?.displayName || 'Mahendra Bhansali'}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">ADMIN</span>
                    </button>
                    {managerAccounts.map((m) => {
                      const bName = branches.find((b) => b.id === m.branchId)?.name || 'Branch';
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => { switchOperator(m.id); setOperatorMenuOpen(false); }}
                          className={`w-full px-3 py-2 text-left hover:bg-sky-50 flex items-center justify-between cursor-pointer ${activeOperatorId === m.id ? 'bg-sky-50 text-[#0284C7] font-bold' : 'text-slate-800'}`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="truncate">{m.name}</div>
                            <div className="text-[10px] text-slate-400 font-normal truncate">{bName} · ≤{m.maxDiscountPercent ?? 10}%</div>
                          </div>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-[#0284C7] shrink-0">MANAGER</span>
                        </button>
                      );
                    })}
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => { setOperatorMenuOpen(false); signOut(); }}
                      className="w-full px-3 py-2 text-left hover:bg-red-50 text-red-600 font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Ctrl+K Quick Jump Command Palette */}
      {cmdOpen && (
        <div className="fixed inset-0 z-[70] bg-slate-900/40 flex items-start justify-center pt-20 p-4" onClick={() => setCmdOpen(false)}>
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search pages, products, barcodes, customers..."
                className="flex-1 text-sm focus:outline-none"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="text-xs text-slate-400 px-1.5 py-0.5 border border-slate-200 rounded cursor-pointer">
                Esc
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {cmdResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No matches found</div>
              ) : (
                cmdResults.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      r.action();
                      setCmdOpen(false);
                      setCmdQuery('');
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-sky-50 cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-slate-900">{r.title}</div>
                    <div className="text-[11px] text-slate-500">{r.subtitle}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {toastLayer}
    </div>
  );
}
