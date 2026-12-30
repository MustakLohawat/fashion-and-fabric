import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  KeyRound,
  Mail,
  Moon,
  Plus,
  ReceiptText,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { approveOrRejectRefund, clearDemoData, hasDemoDataLoaded } from '../lib/erp-data';
import { formatDisplayDate, formatINR, todayISO } from '../lib/format';
import ExcelImportModal from '../components/ExcelImportModal';
import ThermalReceiptModal from '../components/ThermalReceiptModal';
import type { Invoice, SalesReturn } from '../types/erp';

export default function Dashboard() {
  const {
    user,
    dataLoading,
    settings,
    branches,
    activeBranchId,
    isManagerView,
    actorName,
    actorRole,
    staff,
    products,
    stockLevels,
    invoices,
    returns,
    dayClosings,
    auditLogs,
    pendingOtpRequests,
    offers,
    transfers,
    parties,
    notify,
  } = useErp();

  const navigate = useNavigate();
  const [clearingDemo, setClearingDemo] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const today = todayISO();
  const currentMonth = today.slice(0, 7);
  const branchLabel = activeBranchId
    ? branches.find((b) => b.id === activeBranchId)?.name || 'Selected Branch'
    : 'All Branches';
  const fyLabel =
    Number(today.slice(5, 7)) >= 4
      ? `FY ${today.slice(0, 4)}-${String(Number(today.slice(2, 4)) + 1).padStart(2, '0')}`
      : `FY ${Number(today.slice(0, 4)) - 1}-${today.slice(2, 4)}`;

  const scopedInvoices = useMemo(() => {
    const base = invoices.filter((i) => i.status !== 'HELD');
    return activeBranchId ? base.filter((i) => i.branchId === activeBranchId) : base;
  }, [invoices, activeBranchId]);

  const todayInvoices = useMemo(() => scopedInvoices.filter((i) => i.date === today), [scopedInvoices, today]);
  const monthInvoices = useMemo(() => scopedInvoices.filter((i) => i.date.startsWith(currentMonth)), [scopedInvoices, currentMonth]);

  const todaySales = todayInvoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
  const monthSales = monthInvoices.reduce((s, i) => s + (i.totalAmount || 0), 0);

  const costMap = useMemo(() => {
    const m = new Map<string, number>();
    products.forEach((p) => m.set(p.id, p.purchaseRate));
    return m;
  }, [products]);

  const calcProfit = (list: Invoice[]) =>
    list.reduce((sum, inv) => {
      const cogs = inv.items.reduce((c, item) => c + (costMap.get(item.productId) || 0) * item.qty, 0);
      return sum + (inv.totalAmount - cogs);
    }, 0);

  const monthProfit = useMemo(() => Math.round(calcProfit(monthInvoices) * 100) / 100, [monthInvoices, costMap]);
  const todayProfit = useMemo(() => Math.round(calcProfit(todayInvoices) * 100) / 100, [todayInvoices, costMap]);

  const stockStats = useMemo(() => {
    if (activeBranchId) {
      const branchRows = stockLevels.filter((s) => s.branchId === activeBranchId);
      const totalPcs = branchRows.reduce((s, r) => s + Math.max(0, r.qty), 0);
      const totalCost = branchRows.reduce((s, r) => {
        const p = products.find((x) => x.id === r.productId);
        return s + Math.max(0, r.qty) * (p?.purchaseRate || 0);
      }, 0);
      const totalMrp = branchRows.reduce((s, r) => {
        const p = products.find((x) => x.id === r.productId);
        return s + Math.max(0, r.qty) * (p?.mrp || 0);
      }, 0);
      return { totalPcs, totalCost, totalMrp };
    }
    const totalPcs = products.reduce((s, p) => s + Math.max(0, p.totalStock), 0);
    const totalCost = products.reduce((s, p) => s + Math.max(0, p.totalStock) * p.purchaseRate, 0);
    const totalMrp = products.reduce((s, p) => s + Math.max(0, p.totalStock) * p.mrp, 0);
    return { totalPcs, totalCost, totalMrp };
  }, [activeBranchId, products, stockLevels]);

  const lowStockList = useMemo(() => {
    if (activeBranchId) {
      return stockLevels
        .filter((s) => s.branchId === activeBranchId && s.qty <= 2)
        .map((s) => ({ id: s.id, name: s.productName || '', barcode: s.barcode || '', qty: s.qty }));
    }
    return products
      .filter((p) => p.totalStock <= 2)
      .map((p) => ({ id: p.id, name: p.name, barcode: p.barcode, qty: p.totalStock }));
  }, [activeBranchId, products, stockLevels]);

  const transfersInTransit = useMemo(
    () => transfers.filter((t) => t.status === 'IN_TRANSIT').length,
    [transfers]
  );

  const customerUdhaar = useMemo(
    () =>
      parties
        .filter((p) => p.partyType === 'CUSTOMER' && p.currentBalance > 0)
        .reduce((s, p) => s + p.currentBalance, 0),
    [parties]
  );

  const topBrand = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of monthInvoices) {
      for (const item of inv.items) {
        const b = item.brandName || 'Other';
        map.set(b, (map.get(b) || 0) + item.amount);
      }
    }
    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    return sorted[0] ? { name: sorted[0][0], value: sorted[0][1] } : { name: '—', value: 0 };
  }, [monthInvoices]);

  const liveOffers = useMemo(
    () => offers.filter((o) => o.isActive && (!o.validTo || o.validTo >= today)),
    [offers, today]
  );

  // Last 7 days trend
  const last7Days = useMemo(() => {
    const points: { label: string; iso: string; sales: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = iso.slice(5);
      const sales = scopedInvoices.filter((inv) => inv.date === iso).reduce((s, inv) => s + inv.totalAmount, 0);
      points.push({ label, iso, sales });
    }
    return points;
  }, [scopedInvoices]);

  const isFreshWorkspace = !dataLoading && branches.length === 0 && products.length === 0;
  const demoActive = useMemo(
    () => hasDemoDataLoaded(products, invoices, transfers, branches, staff),
    [products, invoices, transfers, branches, staff]
  );

  // Admin-only Notification Bar datasets
  const latestClosings = useMemo(
    () => [...dayClosings].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2),
    [dayClosings]
  );
  const pendingRefunds = useMemo(
    () => returns.filter((r) => r.approvalStatus === 'PENDING_ADMIN'),
    [returns]
  );
  const modifiedAlerts = useMemo(
    () =>
      auditLogs
        .filter((l) => l.action === 'BILL_MODIFIED' || l.action === 'BILL_DELETED')
        .sort((a, b) => (b.date + b.refNo).localeCompare(a.date + a.refNo))
        .slice(0, 3),
    [auditLogs]
  );
  const activeOtpAlerts = useMemo(
    () => pendingOtpRequests.filter((r) => r.expiresAt > Date.now()),
    [pendingOtpRequests]
  );
  const adminEmail =
    settings?.adminEmails?.trim() || user?.email || 'fashionandfabriclohawat@gmail.com';
  const hasAdminNotifications =
    !isManagerView &&
    (latestClosings.length > 0 ||
      pendingRefunds.length > 0 ||
      modifiedAlerts.length > 0 ||
      activeOtpAlerts.length > 0);

  const handleRefundDecision = async (ret: SalesReturn, approve: boolean) => {
    if (!user || isManagerView) return;
    setApprovingId(ret.id);
    try {
      const bName = branches.find((b) => b.id === ret.branchId)?.name || 'Main Branch';
      const inv = ret.invoiceNo
        ? invoices.find((i) => i.invoiceNo.toLowerCase() === ret.invoiceNo?.toLowerCase())
        : undefined;
      await approveOrRejectRefund(
        user.uid,
        ret,
        approve,
        { name: actorName, role: actorRole },
        bName,
        inv?.id
      );
      notify(
        approve
          ? `Refund ${ret.creditNoteNo} approved · item restocked & ${formatINR(ret.amount)} paid out.`
          : `Refund ${ret.creditNoteNo} rejected.`,
        approve ? 'success' : 'info'
      );
    } catch {
      notify('Could not process refund approval', 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const handleClearDemo = async () => {
    if (!user) return;
    setClearingDemo(true);
    try {
      await clearDemoData(user.uid);
      setConfirmClearOpen(false);
      notify('Demo data cleared — workspace is ready for live showroom billing!');
    } catch {
      notify('Could not clear demo data', 'error');
    } finally {
      setClearingDemo(false);
    }
  };

  if (dataLoading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-24 bg-slate-200 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-xs text-slate-500 tabular-nums">
            {branchLabel} · {today}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/pos')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <ReceiptText className="w-3.5 h-3.5" />
            New Bill
          </button>
          <button
            type="button"
            onClick={() => navigate('/purchase')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Purchase
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Excel Import
          </button>
        </div>
      </div>

      {isFreshWorkspace && (
        <section className="bg-white border border-sky-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Live Workspace Ready</h2>
            <p className="text-xs text-slate-600 mt-1">
              Workspace is clean with zero demo records. Start by adding your showroom branch and first barcoded product.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/settings?tab=branches')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1E36] hover:bg-[#122D4F] rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Branch
            </button>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 bg-white rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Product
            </button>
          </div>
        </section>
      )}

      {demoActive && !isManagerView && (
        <section className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Demo Mode Active:</strong> Sample showroom products, bills, transfers &amp; staff are loaded for testing.
              Remove them cleanly before going live.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Demo Data (Go Live)
          </button>
        </section>
      )}

      {hasAdminNotifications && (
        <section className="bg-white border border-amber-300 rounded-xl overflow-hidden shadow-sm">
          <div className="px-4 py-2.5 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-950">
              <Bell className="w-4 h-4 text-amber-600" />
              <span>Admin Notification Bar</span>
              {pendingRefunds.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                  {pendingRefunds.length} Refund Approval
                </span>
              )}
              {activeOtpAlerts.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
                  {activeOtpAlerts.length} Delete OTP
                </span>
              )}
              {latestClosings.some((dc) => dc.date === today) && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                  Counter Closed Today
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/settings?tab=audit')}
              className="text-[11px] font-semibold text-amber-900 hover:underline cursor-pointer"
            >
              View Audit Logs →
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {/* Active Delete OTP Requests (ADMIN ONLY) */}
            {activeOtpAlerts.map((req) => (
              <div key={req.id} className="px-4 py-2.5 bg-red-50/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <KeyRound className="w-4 h-4 text-red-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-red-900">
                      Delete OTP Requested: {req.targetType} {req.refNo}
                    </div>
                    <div className="text-[11px] text-red-700 truncate">
                      {req.targetLabel} · by {req.requestedBy} ({req.requestedRole})
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-bold text-red-800 uppercase">OTP:</span>
                  <span className="font-mono text-base font-black tracking-[0.2em] bg-white border border-red-300 text-red-900 px-2.5 py-0.5 rounded select-all">
                    {req.adminCode}
                  </span>
                </div>
              </div>
            ))}

            {/* Pending Refund Approvals (with inline Approve / Reject) */}
            {pendingRefunds.map((ret) => (
              <div key={ret.id} className="px-4 py-2.5 bg-amber-50/50 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900">
                      Refund Approval Needed: {ret.creditNoteNo} · {formatINR(ret.amount)} ({ret.refundMode || 'CASH'})
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {ret.customerName || 'Walk-in'} {ret.invoiceNo ? `· Bill ${ret.invoiceNo}` : ''} · {ret.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={approvingId === ret.id}
                    onClick={() => handleRefundDecision(ret, true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Restock
                  </button>
                  <button
                    type="button"
                    disabled={approvingId === ret.id}
                    onClick={() => handleRefundDecision(ret, false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-red-200 text-red-700 hover:bg-red-50 font-bold cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}

            {/* Counter Night Day-Close Highlights */}
            {latestClosings.map((dc) => {
              const bName = branches.find((b) => b.id === dc.branchId)?.name || 'Main Branch';
              return (
                <div key={dc.id} className="px-4 py-2.5 bg-indigo-50/50 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Moon className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-indigo-950">
                        Counter Closed ({formatDisplayDate(dc.date)}) · {bName}
                      </div>
                      <div className="text-[11px] text-indigo-800">
                        By {dc.closedBy || 'Staff'} · Expected {formatINR(dc.expectedCash)} · Counted {formatINR(dc.countedCash)} · Variance{' '}
                        <strong className={dc.variance === 0 ? 'text-emerald-700' : 'text-red-700'}>
                          {formatINR(dc.variance)}
                        </strong>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/accounts?tab=close')}
                    className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer shrink-0"
                  >
                    View Closing →
                  </button>
                </div>
              );
            })}

            {/* Bill Modified / Deleted Email Alert Rows */}
            {modifiedAlerts.map((log) => {
              const subject = encodeURIComponent(`[Alert] ${log.action.replace('_', ' ')} — ${log.refNo}`);
              const body = encodeURIComponent(
                `FASHION & FABRIC LOHAWAT ERP\n\n${log.action}\nRef: ${log.refNo}\nDate: ${log.date}\nBy: ${log.actorName} (${log.actorRole})\n${log.summary}`
              );
              const mailHref = `mailto:${encodeURIComponent(adminEmail)}?subject=${subject}&body=${body}`;
              return (
                <div key={log.id} className="px-4 py-2 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className={`mr-2 px-1.5 py-0.5 rounded text-[10px] font-bold ${log.action === 'BILL_DELETED' ? 'bg-red-100 text-red-800' : 'bg-sky-100 text-sky-900'}`}>
                      {log.action.replace('_', ' ')}
                    </span>
                    <span className="font-mono font-bold text-slate-900">{log.refNo}</span>
                    <span className="ml-2 text-[11px] text-slate-600">{log.summary}</span>
                  </div>
                  <a
                    href={mailHref}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold shrink-0"
                  >
                    <Mail className="w-3 h-3" /> Email Admin
                  </a>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Dark Navy Showroom Hero Banner matching screenshot */}
      <section className="rounded-xl bg-gradient-to-r from-[#071525] via-[#0F233A] to-[#0B1E32] text-white px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="hidden sm:flex items-center justify-center bg-white rounded-xl px-3 py-2 shrink-0 shadow-sm">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-30_at_11.57.28_AM_2d9413e3.jpeg"
              alt="Fashion & Fabric Logo"
              className="h-11 w-auto object-contain mix-blend-multiply"
            />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="text-[10px] font-semibold tracking-[0.18em] text-sky-300 uppercase">
              {settings?.tagline || 'A Multi Brand Store · Lohawat'}
            </div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight truncate">
              {settings?.companyName || 'FASHION & FABRIC'}
            </h2>
            <div className="text-xs text-slate-300">
              {branchLabel} · {actorName || user?.displayName || 'Showroom Admin'} · {fyLabel}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-slate-300 mr-1">
            <Tag className="w-3 h-3" />
            LIVE OFFERS
          </span>
          {liveOffers.length === 0 ? (
            <button
              type="button"
              onClick={() => navigate('/offers')}
              className="text-xs text-sky-200 border border-sky-400/30 px-2.5 py-1 rounded hover:bg-sky-500/20 cursor-pointer"
            >
              Create offer
            </button>
          ) : (
            liveOffers.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => navigate('/offers')}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-100 bg-white/10 hover:bg-white/15 border border-white/15 px-2.5 py-1 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Tag className="w-3 h-3 text-sky-300" />
                {o.title}
              </button>
            ))
          )}
        </div>
      </section>

      {/* 8 KPI Cards (4x2) matching screenshot */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 border-l-4 border-l-[#0284C7] rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-slate-500">TODAY&apos;S SALES</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">{formatINR(todaySales)}</div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">{todayInvoices.length} bills</div>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-[#1E3A8A] rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-slate-500">THIS MONTH</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">{formatINR(monthSales)}</div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">{monthInvoices.length} bills</div>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-emerald-500 rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-slate-500">
            {isManagerView ? 'AVG BILL VALUE (MONTH)' : 'GROSS PROFIT (MONTH)'}
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {isManagerView
              ? formatINR(monthInvoices.length ? monthSales / monthInvoices.length : 0)
              : formatINR(monthProfit, true)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {isManagerView ? `${monthInvoices.reduce((s, i) => s + i.itemsCount, 0)} pcs sold` : `Today ${formatINR(todayProfit, true)}`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-slate-400 rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-slate-500">
            {isManagerView ? 'STOCK VALUE (MRP)' : 'STOCK VALUE (COST)'}
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatINR(isManagerView ? stockStats.totalMrp : stockStats.totalCost)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">{stockStats.totalPcs} pcs</div>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-amber-500 rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-slate-500">LOW STOCK VARIANTS</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">{lowStockList.length}</div>
          <div className="mt-1 text-[11px] text-slate-500">qty ≤ 2</div>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-orange-500 rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-slate-500">TRANSFERS IN-TRANSIT</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">{transfersInTransit}</div>
          <div className="mt-1 text-[11px] text-slate-500">Between branches</div>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-red-600 rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-slate-500">CUSTOMER UDHAAR</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">{formatINR(customerUdhaar)}</div>
          <div className="mt-1 text-[11px] text-slate-500">Pending credit</div>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-sky-500 rounded-xl p-4">
          <div className="text-[10px] font-bold tracking-wider text-slate-500">TOP BRAND (MONTH)</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 truncate">{topBrand.name}</div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">{formatINR(topBrand.value, true)}</div>
        </div>
      </section>

      {/* Bottom 2-column Row: Last 7 days sales + Low stock alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900">Last 7 days sales</h3>
            <button type="button" onClick={() => navigate('/reports')} className="text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer">
              Reports
            </button>
          </div>
          <div className="h-64 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={last7Days} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284C7" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0284C7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown) => [formatINR(Number(v)), 'Sales']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 12 }}
                />
                <Area type="monotone" dataKey="sales" stroke="#0369A1" strokeWidth={2.5} fill="url(#salesFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">Low stock alerts</h3>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          {lowStockList.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400 py-12">
              All variants healthy
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-y-auto max-h-64">
              {lowStockList.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{item.name}</div>
                    <div className="font-mono text-[11px] text-slate-400">{item.barcode}</div>
                  </div>
                  <span className="font-bold text-amber-700 tabular-nums shrink-0">{item.qty} pcs</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {receiptInvoice && (
        <ThermalReceiptModal
          invoice={receiptInvoice}
          settings={settings}
          onClose={() => setReceiptInvoice(null)}
        />
      )}

      {importOpen && (
        <ExcelImportModal initialMode="PRODUCTS" onClose={() => setImportOpen(false)} />
      )}

      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 text-red-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Remove Demo Data &amp; Go Live?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  This deletes only the demo showroom branches, sample staff, products, offers, demo bills, demo purchase,
                  demo transfer, and demo credit note. Any real products or bills you created will stay safe.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingDemo}
                onClick={handleClearDemo}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {clearingDemo ? 'Removing...' : 'Yes, Remove Demo Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
