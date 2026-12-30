import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Boxes,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  ReceiptText,
  Search,
  ShoppingBag,
  Star,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useErp } from '../context/ErpContext';
import { exportRowsToExcel } from '../lib/excel';
import { exportReportToPdf } from '../lib/pdf';
import { downloadCSV, formatDisplayDate, formatINR, todayISO } from '../lib/format';
import {
  buildReportDataset,
  buildReportPreview,
  computeDatePreset,
  REPORT_CATEGORY_LABELS,
  REPORTS,
  type DatePreset,
  type ReportCategory,
  type ReportId,
  type ReportMeta,
  type SalesSummaryViewMode,
} from '../lib/report-engine';

const FAV_KEY = 'ff_report_favs_v1';
const DEFAULT_ROWS_PAGE = 100;

const CATEGORIES: {
  id: ReportCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'ALL', label: 'All Reports', icon: BarChart3 },
  { id: 'FAVOURITE', label: 'Favourites', icon: Star },
  { id: 'SALES', label: 'Sales', icon: ReceiptText },
  { id: 'PURCHASE', label: 'Purchase', icon: ShoppingBag },
  { id: 'INVENTORY', label: 'Inventory', icon: Boxes },
  { id: 'ACCOUNTS', label: 'Accounts', icon: Wallet },
  { id: 'GST', label: 'GST Returns', icon: FileText },
  { id: 'CUSTOMERS', label: 'Customers', icon: Users },
];

const CATEGORY_ICON_MAP: Record<Exclude<ReportCategory, 'ALL' | 'FAVOURITE'>, React.ComponentType<{ className?: string }>> = {
  SALES: ReceiptText,
  PURCHASE: ShoppingBag,
  INVENTORY: Boxes,
  ACCOUNTS: Wallet,
  GST: FileText,
  CUSTOMERS: Users,
};

const DATE_PRESETS: [DatePreset, string][] = [
  ['TODAY', 'Today'],
  ['YESTERDAY', 'Yesterday'],
  ['WEEK', '7 Days'],
  ['MONTH', 'This Month'],
  ['LAST_MONTH', 'Last Month'],
  ['FY', 'This FY'],
  ['ALL', 'All Dates'],
];

function statusTextClass(val: string): string {
  const up = val.toUpperCase();
  if (['CLOSED', 'PAID', 'APPROVED', 'ACTIVE', 'ISSUED', 'COMPLETED', 'FINAL'].some((k) => up.includes(k))) {
    return 'text-emerald-700 font-semibold';
  }
  if (['OPEN', 'PENDING', 'PARTIAL', 'LOW STOCK'].some((k) => up.includes(k))) {
    return 'text-amber-700 font-semibold';
  }
  if (['CANCELLED', 'REJECTED', 'OUT OF STOCK', 'VOID', 'UNPAID'].some((k) => up.includes(k))) {
    return 'text-red-700 font-semibold';
  }
  return 'text-slate-700';
}

function parseSortableValue(val: string | number): number | string {
  if (typeof val === 'number') return val;
  const s = String(val ?? '').trim();
  if (!s || s === '-' || s === '—') return -Infinity;
  const numCandidate = s.replace(/[₹,%\s+]/g, '');
  if (/^-?\d+(\.\d+)?$/.test(numCandidate)) return Number(numCandidate);
  return s.toLowerCase();
}

export default function Reports() {
  const {
    settings,
    branches,
    activeBranchId,
    isManagerView,
    activeManagerStaff,
    invoices,
    purchases,
    products,
    stockLevels,
    stockLedger,
    returns,
    ledger,
    dayClosings,
    parties,
  } = useErp();

  const [searchParams, setSearchParams] = useSearchParams();
  const today = todayISO();
  const monthStart = `${today.slice(0, 7)}-01`;

  const [category, setCategory] = useState<ReportCategory>('ALL');
  const [hubSearch, setHubSearch] = useState('');
  const [fromDate, setFromDate] = useState(monthStart);
  const [toDate, setToDate] = useState(today);
  const [datePreset, setDatePreset] = useState<DatePreset | 'CUSTOM'>('MONTH');
  const [branchFilter, setBranchFilter] = useState(isManagerView ? activeBranchId : '');

  // Detail view controls
  const [tableSearch, setTableSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentModeFilter, setPaymentModeFilter] = useState('');
  const [salesViewMode, setSalesViewMode] = useState<SalesSummaryViewMode>('ITEM');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showChart, setShowChart] = useState(true);
  const [showAllRows, setShowAllRows] = useState(false);

  const [favs, setFavs] = useState<ReportId[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      if (raw) return JSON.parse(raw) as ReportId[];
    } catch {
      // ignore storage errors
    }
    return ['date_register', 'sales_summary', 'brand_sales', 'gst_slabs', 'stock_summary'];
  });

  useEffect(() => {
    if (isManagerView && activeBranchId) {
      setBranchFilter(activeBranchId);
    }
  }, [isManagerView, activeBranchId]);

  const allowedReports = useMemo(
    () => REPORTS.filter((r) => !(isManagerView && r.adminOnly)),
    [isManagerView]
  );

  const activeParamId = searchParams.get('id') as ReportId | null;
  const openedMeta = useMemo(() => {
    if (!activeParamId) return null;
    return allowedReports.find((r) => r.id === activeParamId) || null;
  }, [activeParamId, allowedReports]);

  // Reset per-report UI controls whenever user opens a different report
  useEffect(() => {
    setTableSearch('');
    setBrandFilter('');
    setCategoryFilter('');
    setPaymentModeFilter('');
    setSalesViewMode('ITEM');
    setSortCol(null);
    setSortDir('desc');
    setShowAllRows(false);
    setShowChart(true);
  }, [activeParamId]);

  const openReport = (id: ReportId) => {
    setSearchParams({ id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeReport = () => {
    setSearchParams({});
  };

  const toggleFav = (id: ReportId) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const applyPreset = (p: DatePreset) => {
    const { from, to } = computeDatePreset(p, today);
    setDatePreset(p);
    setFromDate(from);
    setToDate(to);
  };

  const inRange = (date?: string) => {
    if (!date) return true;
    if (fromDate && date < fromDate) return false;
    if (toDate && date > toDate) return false;
    return true;
  };

  const inBranch = (branchId?: string) => {
    if (!branchFilter) return true;
    return branchId === branchFilter;
  };

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.brandName?.trim()) set.add(p.brandName.trim());
    }
    for (const inv of invoices) {
      for (const it of inv.items) {
        if (it.brandName?.trim()) set.add(it.brandName.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products, invoices]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.categoryName?.trim()) set.add(p.categoryName.trim());
    }
    for (const inv of invoices) {
      for (const it of inv.items) {
        if (it.categoryName?.trim()) set.add(it.categoryName.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products, invoices]);

  const reportCtx = useMemo(
    () => ({
      invoices: invoices.filter((i) => i.status !== 'HELD' && inRange(i.date) && inBranch(i.branchId)),
      purchases: purchases.filter((p) => inRange(p.date) && inBranch(p.branchId)),
      returns: returns.filter((r) => inRange(r.date) && inBranch(r.branchId)),
      ledger: ledger.filter((l) => inRange(l.date) && inBranch(l.branchId)),
      stockLedger: stockLedger.filter((s) => inRange(s.date) && inBranch(s.branchId)),
      dayClosings: dayClosings.filter((d) => inRange(d.date) && inBranch(d.branchId)),
      products,
      stockLevels,
      parties,
      branchFilter,
      brandFilter,
      categoryFilter,
      paymentModeFilter,
      salesViewMode,
      isManagerView,
    }),
    [
      invoices,
      purchases,
      returns,
      ledger,
      stockLedger,
      dayClosings,
      products,
      stockLevels,
      parties,
      fromDate,
      toDate,
      branchFilter,
      brandFilter,
      categoryFilter,
      paymentModeFilter,
      salesViewMode,
      isManagerView,
    ]
  );

  // Filtered reports for the Hub view
  const hubReports = useMemo(() => {
    const q = hubSearch.trim().toLowerCase();
    return allowedReports.filter((r) => {
      if (category === 'FAVOURITE' && !favs.includes(r.id)) return false;
      if (category !== 'ALL' && category !== 'FAVOURITE' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.desc.toLowerCase().includes(q) ||
        REPORT_CATEGORY_LABELS[r.category].toLowerCase().includes(q)
      );
    });
  }, [allowedReports, category, favs, hubSearch]);

  const groupedHub = useMemo(() => {
    const groups: { category: Exclude<ReportCategory, 'ALL' | 'FAVOURITE'>; items: ReportMeta[] }[] = [];
    const order: Exclude<ReportCategory, 'ALL' | 'FAVOURITE'>[] = ['SALES', 'PURCHASE', 'INVENTORY', 'ACCOUNTS', 'GST', 'CUSTOMERS'];
    for (const cat of order) {
      const items = hubReports.filter((r) => r.category === cat);
      if (items.length > 0) groups.push({ category: cat, items });
    }
    return groups;
  }, [hubReports]);

  // Active report dataset (only computed when a report is opened)
  const dataset = useMemo(() => {
    if (!openedMeta) return null;
    return buildReportDataset(openedMeta.id, reportCtx);
  }, [openedMeta, reportCtx]);

  const processedRows = useMemo(() => {
    if (!dataset) return [];
    const q = tableSearch.trim().toLowerCase();
    const filtered = q
      ? dataset.rows.filter((row) => row.some((cell) => String(cell).toLowerCase().includes(q)))
      : dataset.rows;

    if (sortCol === null) return filtered;

    return [...filtered].sort((a, b) => {
      const av = parseSortableValue(a[sortCol]);
      const bv = parseSortableValue(b[sortCol]);
      let cmp = 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [dataset, tableSearch, sortCol, sortDir]);

  const visibleRows = showAllRows ? processedRows : processedRows.slice(0, DEFAULT_ROWS_PAGE);

  const canViewReports = !isManagerView || activeManagerStaff?.canViewReports !== false;

  if (!canViewReports) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2 max-w-lg mx-auto my-8">
        <BarChart3 className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">Reports Access Restricted</h2>
        <p className="text-xs text-slate-500">
          Admin has disabled report viewing for {activeManagerStaff?.name || 'this manager'}. Contact Admin in Settings to enable access.
        </p>
      </div>
    );
  }

  const branchLabel = branchFilter ? branches.find((b) => b.id === branchFilter)?.name || 'Branch' : 'All Branches';
  const rangeLabel =
    fromDate || toDate
      ? `${fromDate ? formatDisplayDate(fromDate) : 'Start'} to ${toDate ? formatDisplayDate(toDate) : 'Today'}`
      : 'All Dates';

  const handleSort = (colIdx: number) => {
    if (sortCol === colIdx) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(colIdx);
      setSortDir(dataset?.rightCols.includes(colIdx) ? 'desc' : 'asc');
    }
  };

  const handleExportExcel = () => {
    if (!openedMeta || !dataset) return;
    const out = !tableSearch.trim() && dataset.totals ? [...processedRows, dataset.totals] : processedRows;
    const modeTag = openedMeta.supportsSalesView ? `_${salesViewMode}` : '';
    exportRowsToExcel(`FF_${openedMeta.id}${modeTag}_${today}.xlsx`, openedMeta.title, dataset.headers, out);
  };

  const handleExportCSV = () => {
    if (!openedMeta || !dataset) return;
    const out = !tableSearch.trim() && dataset.totals ? [...processedRows, dataset.totals] : processedRows;
    const modeTag = openedMeta.supportsSalesView ? `_${salesViewMode}` : '';
    downloadCSV(`FF_${openedMeta.id}${modeTag}_${today}.csv`, dataset.headers, out);
  };

  const handleExportPdf = () => {
    if (!openedMeta || !dataset) return;
    const filterParts = [
      branchLabel,
      `Period: ${dataset.dateDriven ? rangeLabel : 'Live Snapshot'}`,
      brandFilter ? `Brand: ${brandFilter}` : '',
      categoryFilter ? `Category: ${categoryFilter}` : '',
      paymentModeFilter ? `Mode: ${paymentModeFilter}` : '',
      openedMeta.supportsSalesView ? `View: ${salesViewMode === 'ITEM' ? 'Article/Item' : salesViewMode === 'BILL' ? 'Bill-wise' : 'Date-wise'}` : '',
      `Rows: ${processedRows.length}`,
    ].filter(Boolean);
    const modeTag = openedMeta.supportsSalesView ? `_${salesViewMode}` : '';
    exportReportToPdf({
      filename: `FF_${openedMeta.id}${modeTag}_${today}.pdf`,
      title: openedMeta.title,
      subtitle: filterParts.join('  ·  '),
      companyName: settings?.companyName || 'FASHION & FABRIC',
      gstin: settings?.gstin,
      address: settings?.address,
      phone: settings?.phone,
      headers: dataset.headers,
      rows: processedRows,
      rightCols: dataset.rightCols,
      totals: !tableSearch.trim() ? dataset.totals : undefined,
      kpis: dataset.kpis.map((k) => ({ label: k.label, value: k.value })),
    });
  };

  // ===========================================================================
  // VIEW B: FOCUSED FULL-WIDTH REPORT DETAIL VIEW (when a report is clicked)
  // ===========================================================================
  if (openedMeta && dataset) {
    const isFav = favs.includes(openedMeta.id);
    const CatIcon = CATEGORY_ICON_MAP[openedMeta.category];

    return (
      <div className="space-y-5">
        {/* Top Breadcrumb + Back Button + Quick Switch + Exports */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={closeReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Reports
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 min-w-0">
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{REPORT_CATEGORY_LABELS[openedMeta.category]}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold text-slate-700 truncate">{openedMeta.title}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={openedMeta.id}
              onChange={(e) => openReport(e.target.value as ReportId)}
              aria-label="Switch report"
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg bg-white max-w-[210px] cursor-pointer"
            >
              {allowedReports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => toggleFav(openedMeta.id)}
              title={isFav ? 'Remove from Favourites' : 'Add to Favourites'}
              className="p-1.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
            </button>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1E36] hover:bg-[#132C4E] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              title="Print report"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Dedicated Report Surface */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:border-0">
          {/* Print-only executive header */}
          <div className="hidden print:block px-6 pt-5 pb-4 border-b-2 border-[#0B1E36]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-lg font-extrabold text-[#0B1E36] tracking-tight">
                  {settings?.companyName || 'FASHION & FABRIC'}
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {[settings?.address, settings?.gstin ? `GSTIN: ${settings.gstin}` : '', settings?.phone ? `Ph: ${settings.phone}` : '']
                    .filter(Boolean)
                    .join('  ·  ')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-slate-900">{openedMeta.title}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {branchLabel} · {dataset.dateDriven ? rangeLabel : 'Live Snapshot'}
                </div>
              </div>
            </div>
          </div>

          {/* Screen Title & Metadata Header */}
          <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4 print:hidden">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[#0B1E36] text-[#D4A94B] flex items-center justify-center shrink-0">
                <CatIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-snug">
                  {openedMeta.title}
                </h1>
                <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{openedMeta.desc}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-medium text-slate-700">{branchLabel}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-medium text-slate-700 tabular-nums">
                    {dataset.dateDriven ? rangeLabel : 'Live stock / balance snapshot'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {openedMeta.supportsSalesView && (
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      ['ITEM', 'Article / Item'],
                      ['BILL', 'Bill-wise'],
                      ['DATE', 'Date-wise'],
                    ] as [SalesSummaryViewMode, string][]
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setSalesViewMode(m);
                        setSortCol(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        salesViewMode === m
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {dataset.chartData && dataset.chartData.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowChart((v) => !v)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  {showChart ? 'Hide Chart' : 'Show Chart'}
                </button>
              )}
            </div>
          </div>

          {/* Filter Toolbar (Branch + Date Presets + Custom Range) */}
          <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {dataset.dateDriven ? (
                DATE_PRESETS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPreset(key)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      datePreset === key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))
              ) : (
                <span className="px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  Live Snapshot (shows current showroom balance / stock)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={branchFilter}
                disabled={isManagerView}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium disabled:bg-slate-100 disabled:text-slate-500 cursor-pointer"
              >
                {!isManagerView && <option value="">All Branches</option>}
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                    {isManagerView ? ' (Locked)' : ''}
                  </option>
                ))}
              </select>

              {dataset.dateDriven && (
                <>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      setFromDate(e.target.value);
                      setDatePreset('CUSTOM');
                    }}
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 tabular-nums"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => {
                      setToDate(e.target.value);
                      setDatePreset('CUSTOM');
                    }}
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 tabular-nums"
                  />
                </>
              )}
            </div>
          </div>

          {/* Report-Specific KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-slate-200 border-b border-slate-200">
            {dataset.kpis.map((kpi) => (
              <div key={kpi.label} className="px-6 py-4 min-w-0">
                <div className="text-[11px] font-medium text-slate-500">{kpi.label}</div>
                <div
                  className={`text-lg font-bold tracking-tight tabular-nums mt-1 truncate ${
                    kpi.tone === 'positive'
                      ? 'text-emerald-700'
                      : kpi.tone === 'warning'
                      ? 'text-amber-700'
                      : kpi.tone === 'danger'
                      ? 'text-red-700'
                      : 'text-slate-900'
                  }`}
                >
                  {kpi.value}
                </div>
                {kpi.sub && (
                  <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums truncate">
                    {kpi.sub}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Full-width Visualization (toggleable) */}
          {showChart && dataset.chartData && dataset.chartData.length > 0 && (
            <div className="px-6 py-5 border-b border-slate-200 bg-slate-50/40 print:hidden">
              {dataset.chartTitle && (
                <div className="text-xs font-semibold text-slate-700 mb-3">{dataset.chartTitle}</div>
              )}
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataset.chartData} margin={{ top: 6, right: 16, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tickFormatter={(v) => `₹${Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k` : v}`}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(v: unknown) => [formatINR(Number(v)), 'Amount']}
                      contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                    />
                    <Bar dataKey="value" fill="#0284C7" radius={[4, 4, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Table Search, Brand/Category/Mode Filters & Controls */}
          <div className="px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder={`Search article, brand, barcode, bill...`}
                  className="w-full pl-9 pr-8 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0284C7]"
                />
                {tableSearch && (
                  <button
                    type="button"
                    onClick={() => setTableSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {openedMeta.supportsBrandFilter && (
                <select
                  value={brandFilter}
                  onChange={(e) => setBrandFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium cursor-pointer"
                >
                  <option value="">All Brands</option>
                  {availableBrands.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              )}

              {openedMeta.supportsCategoryFilter && (
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium cursor-pointer"
                >
                  <option value="">All Categories</option>
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              )}

              {openedMeta.supportsModeFilter && (
                <select
                  value={paymentModeFilter}
                  onChange={(e) => setPaymentModeFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium cursor-pointer"
                >
                  <option value="">All Payment Modes</option>
                  <option value="CASH">CASH</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">CARD</option>
                  <option value="CREDIT">CREDIT</option>
                  <option value="MIXED">MIXED</option>
                </select>
              )}

              {(brandFilter || categoryFilter || paymentModeFilter || tableSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setBrandFilter('');
                    setCategoryFilter('');
                    setPaymentModeFilter('');
                    setTableSearch('');
                  }}
                  className="text-xs font-medium text-[#0284C7] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums shrink-0">
              {sortCol !== null && (
                <button
                  type="button"
                  onClick={() => setSortCol(null)}
                  className="text-[#0284C7] hover:underline font-medium cursor-pointer"
                >
                  Reset sort
                </button>
              )}
              <span>
                {processedRows.length} {processedRows.length === 1 ? 'row' : 'rows'}
                {tableSearch.trim() ? ` (of ${dataset.rows.length})` : ''}
              </span>
            </div>
          </div>

          {/* Full-Width High-Density Sortable Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0 z-10">
                <tr>
                  {dataset.headers.map((h, i) => {
                    const isRight = dataset.rightCols.includes(i);
                    const activeSort = sortCol === i;
                    return (
                      <th key={h} className={`px-4 py-3 font-semibold whitespace-nowrap ${isRight ? 'text-right' : 'text-left'}`}>
                        <button
                          type="button"
                          onClick={() => handleSort(i)}
                          className={`inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ${
                            isRight ? 'flex-row-reverse' : ''
                          } ${activeSort ? 'text-[#0284C7]' : ''}`}
                        >
                          <span>{h}</span>
                          {activeSort ? (
                            sortDir === 'asc' ? (
                              <ArrowUp className="w-3 h-3 shrink-0" />
                            ) : (
                              <ArrowDown className="w-3 h-3 shrink-0" />
                            )
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 shrink-0" />
                          )}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={dataset.headers.length} className="px-6 py-14 text-center space-y-3">
                      <div className="text-sm font-medium text-slate-600">
                        {tableSearch.trim()
                          ? 'No rows match your search filter.'
                          : 'No records found for the selected branch and date range.'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {tableSearch.trim()
                          ? 'Try clearing your search text.'
                          : 'Expand the date range or switch to All Branches to inspect available records.'}
                      </div>
                      {!tableSearch.trim() && (dataset.dateDriven && datePreset !== 'ALL' || branchFilter) && (
                        <button
                          type="button"
                          onClick={() => {
                            applyPreset('ALL');
                            if (!isManagerView) setBranchFilter('');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] transition-colors cursor-pointer"
                        >
                          Show All Dates &amp; Branches
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-50/90 transition-colors">
                      {row.map((cell, cIdx) => {
                        const isRight = dataset.rightCols.includes(cIdx);
                        const isCurrency = dataset.currencyCols.includes(cIdx) && typeof cell === 'number';
                        const isStatus = dataset.statusCols.includes(cIdx);
                        return (
                          <td
                            key={cIdx}
                            className={`px-4 py-2.5 whitespace-nowrap ${
                              isRight ? 'text-right font-mono text-slate-800' : 'text-left text-slate-700'
                            } ${cIdx === 0 ? 'font-semibold text-slate-900' : ''} ${
                              isStatus ? statusTextClass(String(cell)) : ''
                            }`}
                          >
                            {isCurrency ? formatINR(Number(cell)) : cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>

              {dataset.totals && !tableSearch.trim() && processedRows.length > 0 && (
                <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-900 tabular-nums">
                  <tr>
                    {dataset.totals.map((cell, cIdx) => {
                      const isRight = dataset.rightCols.includes(cIdx);
                      const isCurrency = dataset.currencyCols.includes(cIdx) && typeof cell === 'number';
                      return (
                        <td
                          key={cIdx}
                          className={`px-4 py-3 whitespace-nowrap ${
                            isRight ? 'text-right font-mono' : 'text-left'
                          }`}
                        >
                          {isCurrency ? formatINR(Number(cell)) : cell}
                        </td>
                      );
                    })}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Pagination Footer for large tables */}
          {processedRows.length > DEFAULT_ROWS_PAGE && (
            <div className="px-6 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 print:hidden">
              <span className="tabular-nums">
                Showing {visibleRows.length} of {processedRows.length} rows
              </span>
              <button
                type="button"
                onClick={() => setShowAllRows((v) => !v)}
                className="font-semibold text-[#0284C7] hover:underline cursor-pointer"
              >
                {showAllRows ? `Show first ${DEFAULT_ROWS_PAGE} rows` : `Show all ${processedRows.length} rows`}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ===========================================================================
  // VIEW A: CLEAN EXECUTIVE REPORTS HUB (click any card to open full report)
  // ===========================================================================
  const renderReportCard = (r: ReportMeta) => {
    const isFav = favs.includes(r.id);
    const preview = buildReportPreview(r.id, reportCtx);
    const Icon = CATEGORY_ICON_MAP[r.category];

    return (
      <div
        key={r.id}
        role="button"
        tabIndex={0}
        onClick={() => openReport(r.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openReport(r.id);
          }
        }}
        className="group bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#0284C7] hover:shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-[#0B1E36] group-hover:text-[#D4A94B] flex items-center justify-center transition-colors shrink-0">
              <Icon className="w-4 h-4" />
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFav(r.id);
              }}
              title={isFav ? 'Remove from Favourites' : 'Pin to Favourites'}
              className="p-1.5 rounded-md hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Star
                className={`w-4 h-4 ${
                  isFav ? 'fill-amber-400 text-amber-500' : 'text-slate-300 group-hover:text-slate-400'
                }`}
              />
            </button>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#0284C7] transition-colors leading-snug">
              {r.title}
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{r.desc}</p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
          <div className="text-slate-500 tabular-nums truncate">
            <span>{preview.count}</span>
            <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
            <span className="font-semibold text-slate-800">{preview.metric}</span>
          </div>
          <span className="inline-flex items-center gap-1 font-semibold text-[#0284C7] whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
            Open
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Global Date/Branch Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Reports</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {allowedReports.length} showroom reports · Click any report to open full-width view with Excel, CSV &amp; PDF exports
            {isManagerView ? ' · Cost & profit restricted' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={branchFilter}
            disabled={isManagerView}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 font-medium disabled:bg-slate-100 disabled:text-slate-500 cursor-pointer"
          >
            {!isManagerView && <option value="">All Branches</option>}
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
                {isManagerView ? ' (Locked)' : ''}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setDatePreset('CUSTOM');
            }}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 tabular-nums"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setDatePreset('CUSTOM');
            }}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 tabular-nums"
          />
        </div>
      </div>

      {/* Search + Category Segmented Bar + Date Presets */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={hubSearch}
              onChange={(e) => setHubSearch(e.target.value)}
              placeholder="Search reports (e.g. GST, Salesman, Stock, Udhaar)..."
              className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
            {hubSearch && (
              <button
                type="button"
                onClick={() => setHubSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {DATE_PRESETS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  datePreset === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 border-t border-slate-100 pt-3">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = category === cat.id;
            const count =
              cat.id === 'ALL'
                ? allowedReports.length
                : cat.id === 'FAVOURITE'
                ? allowedReports.filter((r) => favs.includes(r.id)).length
                : allowedReports.filter((r) => r.category === cat.id).length;

            if (count === 0 && cat.id !== 'FAVOURITE' && cat.id !== 'ALL') return null;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B1E36] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#D4A94B]' : 'text-slate-400'}`} />
                <span>{cat.label}</span>
                <span className={`text-[11px] tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Report Cards Grid (Grouped cleanly by section when viewing All) */}
      {hubReports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <div className="text-sm font-semibold text-slate-700">
            {category === 'FAVOURITE'
              ? 'No favourite reports pinned yet'
              : 'No reports match your search'}
          </div>
          <p className="text-xs text-slate-500">
            {category === 'FAVOURITE'
              ? 'Click the star icon on any report card to pin it here for quick access.'
              : 'Clear your search query or select All Reports to browse every option.'}
          </p>
        </div>
      ) : category === 'ALL' && !hubSearch.trim() ? (
        <div className="space-y-7">
          {groupedHub.map((group) => (
            <section key={group.category} className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {REPORT_CATEGORY_LABELS[group.category]}
                </h2>
                <span className="text-xs text-slate-400 tabular-nums">
                  {group.items.length} {group.items.length === 1 ? 'report' : 'reports'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.items.map(renderReportCard)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {hubReports.map(renderReportCard)}
        </div>
      )}
    </div>
  );
}
