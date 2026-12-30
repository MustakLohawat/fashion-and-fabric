import { formatDisplayDate, formatINR } from './format';
import type {
  DayClosing,
  Invoice,
  InvoiceItem,
  LedgerEntry,
  Party,
  Product,
  Purchase,
  SalesReturn,
  StockLevel,
  StockLedgerEntry,
} from '../types/erp';

export type ReportCategory =
  | 'ALL'
  | 'FAVOURITE'
  | 'SALES'
  | 'PURCHASE'
  | 'INVENTORY'
  | 'ACCOUNTS'
  | 'GST'
  | 'CUSTOMERS';

export type ReportId =
  | 'date_register'
  | 'sales_summary'
  | 'daily_profit'
  | 'salesman_perf'
  | 'invoice_register'
  | 'brand_sales'
  | 'product_sales'
  | 'payment_mode'
  | 'returns_credit'
  | 'purchase_summary'
  | 'purchase_register'
  | 'supplier_dues'
  | 'stock_summary'
  | 'low_stock'
  | 'stock_ledger'
  | 'cash_book'
  | 'expenses'
  | 'day_closings'
  | 'gst_slabs'
  | 'customer_ledger'
  | 'customer_udhaar';

export type SalesSummaryViewMode = 'ITEM' | 'BILL' | 'DATE';

export interface ReportMeta {
  id: ReportId;
  category: Exclude<ReportCategory, 'ALL' | 'FAVOURITE'>;
  title: string;
  desc: string;
  adminOnly?: boolean;
  supportsBrandFilter?: boolean;
  supportsCategoryFilter?: boolean;
  supportsModeFilter?: boolean;
  supportsSalesView?: boolean;
}

export interface ReportKpi {
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'positive' | 'warning' | 'danger';
}

export interface ReportDataset {
  headers: string[];
  rows: (string | number)[][];
  rightCols: number[];
  currencyCols: number[];
  statusCols: number[];
  totals?: (string | number)[];
  chartData?: { name: string; value: number }[];
  chartTitle?: string;
  kpis: ReportKpi[];
  dateDriven: boolean;
}

export interface ReportContextData {
  invoices: Invoice[];
  purchases: Purchase[];
  returns: SalesReturn[];
  ledger: LedgerEntry[];
  stockLedger: StockLedgerEntry[];
  dayClosings: DayClosing[];
  products: Product[];
  stockLevels: StockLevel[];
  parties: Party[];
  branchFilter: string;
  brandFilter?: string;
  categoryFilter?: string;
  paymentModeFilter?: string;
  salesViewMode?: SalesSummaryViewMode;
  isManagerView: boolean;
}

export const REPORTS: ReportMeta[] = [
  {
    id: 'sales_summary',
    category: 'SALES',
    title: 'Sales Summary (Item / Brand / Date)',
    desc: 'Brand, article no, size, sold qty, live stock, discount %, GST & net sale',
    supportsBrandFilter: true,
    supportsCategoryFilter: true,
    supportsModeFilter: true,
    supportsSalesView: true,
  },
  {
    id: 'date_register',
    category: 'SALES',
    title: 'Sales Register (Date-wise)',
    desc: 'Daily bills, MRP, discount, Cash, UPI, Card, Credit, returns & day close',
    supportsModeFilter: true,
  },
  {
    id: 'daily_profit',
    category: 'SALES',
    title: 'Daily Profit & Margin',
    desc: 'MRP, discounts, net sales, COGS, gross profit & margin % by day',
    adminOnly: true,
    supportsBrandFilter: true,
    supportsModeFilter: true,
  },
  {
    id: 'brand_sales',
    category: 'SALES',
    title: 'Brand-wise Sales & Stock',
    desc: 'Articles sold, qty sold, stock left, sell-through %, discount & share %',
    supportsBrandFilter: true,
    supportsCategoryFilter: true,
    supportsModeFilter: true,
  },
  {
    id: 'product_sales',
    category: 'SALES',
    title: 'Article / Item Sales & Stock',
    desc: 'Barcode, brand, article, size/color, sold qty, stock left, disc % & GST',
    supportsBrandFilter: true,
    supportsCategoryFilter: true,
    supportsModeFilter: true,
  },
  {
    id: 'invoice_register',
    category: 'SALES',
    title: 'Sales Invoice Register',
    desc: 'Bill-wise customer, mobile, salesman, brands, MRP, disc %, GST & status',
    supportsBrandFilter: true,
    supportsModeFilter: true,
  },
  {
    id: 'salesman_perf',
    category: 'SALES',
    title: 'Salesman Performance',
    desc: 'Bills, pcs sold, MRP value, discount %, avg bill & revenue share',
    supportsModeFilter: true,
  },
  {
    id: 'payment_mode',
    category: 'SALES',
    title: 'Payment Mode Summary',
    desc: 'Cash, UPI, Card, Credit & Mixed bills, pcs, avg ticket & share %',
  },
  {
    id: 'returns_credit',
    category: 'SALES',
    title: 'Returns & Credit Notes',
    desc: 'Returned articles, qty, customer, refund mode & approval status',
  },
  {
    id: 'purchase_summary',
    category: 'PURCHASE',
    title: 'Purchase Summary',
    desc: 'Supplier-wise bills, qty pcs, taxable value, GST, paid & balance due',
    adminOnly: true,
  },
  {
    id: 'purchase_register',
    category: 'PURCHASE',
    title: 'Purchase Bill Register',
    desc: 'All active & cancelled supplier invoices with qty, GST & due balance',
    adminOnly: true,
  },
  {
    id: 'supplier_dues',
    category: 'PURCHASE',
    title: 'Supplier Payables',
    desc: 'Pending balances owed to distributors with GSTIN & mobile',
    adminOnly: true,
  },
  {
    id: 'stock_summary',
    category: 'INVENTORY',
    title: 'Current Stock Valuation',
    desc: 'Brand, article, size/color, HSN, live qty, period sold, cost & MRP value',
    supportsBrandFilter: true,
    supportsCategoryFilter: true,
  },
  {
    id: 'low_stock',
    category: 'INVENTORY',
    title: 'Low Stock Alert Report',
    desc: 'Brand, article, live qty, min level, reorder shortfall & recent sales',
    supportsBrandFilter: true,
    supportsCategoryFilter: true,
  },
  {
    id: 'stock_ledger',
    category: 'INVENTORY',
    title: 'Stock Movement Ledger',
    desc: 'Every sale, purchase, return, transfer & manual adjustment log',
    supportsBrandFilter: true,
  },
  {
    id: 'cash_book',
    category: 'ACCOUNTS',
    title: 'Cash & Bank Book',
    desc: 'All money-in and money-out voucher entries with payment mode',
  },
  {
    id: 'expenses',
    category: 'ACCOUNTS',
    title: 'Showroom Expenses',
    desc: 'Operational expenses grouped by head, voucher & payment mode',
  },
  {
    id: 'day_closings',
    category: 'ACCOUNTS',
    title: 'Day Closing History',
    desc: 'Opening cash, cash/UPI sales, expenses, expected vs counted & variance',
  },
  {
    id: 'gst_slabs',
    category: 'GST',
    title: 'GST Slab Summary (CGST/SGST)',
    desc: 'Tax rate-wise bills, qty, gross value, taxable base, CGST & SGST',
    supportsBrandFilter: true,
    supportsCategoryFilter: true,
  },
  {
    id: 'customer_ledger',
    category: 'CUSTOMERS',
    title: 'Customer Purchase Directory',
    desc: 'Visits, pcs bought, avg bill, total spend, loyalty points & dues',
  },
  {
    id: 'customer_udhaar',
    category: 'CUSTOMERS',
    title: 'Customer Udhaar / Dues',
    desc: 'Pending credit balances to recover with mobile & address',
  },
];

export const REPORT_CATEGORY_LABELS: Record<Exclude<ReportCategory, 'ALL' | 'FAVOURITE'>, string> = {
  SALES: 'Sales',
  PURCHASE: 'Purchase',
  INVENTORY: 'Inventory',
  ACCOUNTS: 'Accounts',
  GST: 'GST Returns',
  CUSTOMERS: 'Customers',
};

export type DatePreset = 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'LAST_MONTH' | 'FY' | 'ALL';

export function computeDatePreset(preset: DatePreset, todayStr: string): { from: string; to: string } {
  const [y, m, d] = todayStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const fmt = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  switch (preset) {
    case 'TODAY':
      return { from: todayStr, to: todayStr };
    case 'YESTERDAY': {
      const yst = new Date(dt);
      yst.setDate(dt.getDate() - 1);
      const s = fmt(yst);
      return { from: s, to: s };
    }
    case 'WEEK': {
      const wk = new Date(dt);
      wk.setDate(dt.getDate() - 6);
      return { from: fmt(wk), to: todayStr };
    }
    case 'MONTH':
      return { from: `${todayStr.slice(0, 7)}-01`, to: todayStr };
    case 'LAST_MONTH': {
      const start = new Date(y, m - 2, 1);
      const end = new Date(y, m - 1, 0);
      return { from: fmt(start), to: fmt(end) };
    }
    case 'FY': {
      const fyYear = m >= 4 ? y : y - 1;
      return { from: `${fyYear}-04-01`, to: todayStr };
    }
    case 'ALL':
      return { from: '', to: '' };
  }
}

function r2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function pct(part: number, whole: number): string {
  if (!Number.isFinite(whole) || whole <= 0) return '0.0%';
  return `${((part / whole) * 100).toFixed(1)}%`;
}

function getLiveQty(p: Product | undefined, branchFilter: string, stockLevels: StockLevel[]): number {
  if (!p) return 0;
  if (!branchFilter) return p.totalStock || 0;
  return stockLevels.find((s) => s.branchId === branchFilter && s.productId === p.id)?.qty || 0;
}

function buildProductLookups(products: Product[]) {
  const byId = new Map<string, Product>();
  const byBarcode = new Map<string, Product>();
  for (const p of products) {
    byId.set(p.id, p);
    if (p.barcode) byBarcode.set(p.barcode.trim().toLowerCase(), p);
    if (p.originalBarcode) byBarcode.set(p.originalBarcode.trim().toLowerCase(), p);
  }
  const find = (productId?: string, barcode?: string): Product | undefined => {
    if (productId && byId.has(productId)) return byId.get(productId);
    if (barcode) return byBarcode.get(barcode.trim().toLowerCase());
    return undefined;
  };
  return { byId, byBarcode, find };
}

function resolveLineInfo(item: InvoiceItem, prod?: Product) {
  const brand = (item.brandName || prod?.brandName || 'Unbranded').trim() || 'Unbranded';
  const category = (item.categoryName || prod?.categoryName || '-').trim() || '-';
  const article = (prod?.articleNo || prod?.sku || item.barcode || '-').trim() || '-';
  const size = (item.size || prod?.size || '').trim();
  const color = (item.color || prod?.color || '').trim();
  const sizeColor = [size, color].filter(Boolean).join(' / ') || '-';
  const hsn = (item.hsn || prod?.hsn || '-').trim() || '-';
  const qty = Number(item.qty) || 0;
  const mrpUnit = Number(item.mrp || prod?.mrp || item.rate || 0);
  const mrpValue = mrpUnit * qty;
  const netValue = Number(item.amount) || 0;
  // Reconciled total discount: guarantees MRP Value - Total Discount = Net Sale when MRP >= net
  const totalDisc = Math.max(0, mrpValue - netValue);
  const offerDisc = Number(item.offerDiscount) || 0;
  const manualDisc = Math.max(0, totalDisc - offerDisc);
  const gstPercent = Number(item.gstPercent ?? prod?.gstPercent ?? 0);
  const taxableValue = gstPercent > 0 ? netValue / (1 + gstPercent / 100) : netValue;
  const gstValue = netValue - taxableValue;
  const costValue = (Number(prod?.purchaseRate) || 0) * qty;
  return {
    brand,
    category,
    article,
    sizeColor,
    hsn,
    qty,
    mrpUnit,
    mrpValue,
    netValue,
    totalDisc,
    offerDisc,
    manualDisc,
    gstPercent,
    taxableValue,
    gstValue,
    costValue,
  };
}

function matchesItemFilters(
  brand: string,
  category: string,
  brandFilter?: string,
  categoryFilter?: string
): boolean {
  if (brandFilter && brand.toLowerCase() !== brandFilter.toLowerCase()) return false;
  if (categoryFilter && category.toLowerCase() !== categoryFilter.toLowerCase()) return false;
  return true;
}

function filterInvoicesByMode(invoices: Invoice[], modeFilter?: string): Invoice[] {
  if (!modeFilter) return invoices;
  return invoices.filter((i) => i.paymentMode === modeFilter);
}

export function buildReportPreview(id: ReportId, data: ReportContextData): { count: string; metric: string } {
  const { invoices, purchases, returns, ledger, stockLedger, dayClosings, products, stockLevels, parties, branchFilter } = data;
  switch (id) {
    case 'sales_summary': {
      const pcs = invoices.reduce((s, i) => s + (i.itemsCount || 0), 0);
      const net = invoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
      return { count: `${pcs} pcs`, metric: formatINR(net) };
    }
    case 'date_register': {
      const dates = new Set([...invoices.map((i) => i.date), ...returns.map((r) => r.date)]);
      const net = invoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
      return { count: `${dates.size} days`, metric: formatINR(net) };
    }
    case 'daily_profit': {
      const lookups = buildProductLookups(products);
      let profit = 0;
      for (const inv of invoices) {
        const c = inv.items.reduce((s, it) => s + (lookups.find(it.productId, it.barcode)?.purchaseRate || 0) * it.qty, 0);
        profit += (inv.totalAmount || 0) - c;
      }
      return { count: `${invoices.length} bills`, metric: formatINR(profit) };
    }
    case 'brand_sales': {
      const brands = new Set<string>();
      let qty = 0;
      for (const inv of invoices) {
        for (const it of inv.items) {
          brands.add(it.brandName || 'Unbranded');
          qty += it.qty;
        }
      }
      return { count: `${brands.size} brands`, metric: `${qty} pcs` };
    }
    case 'product_sales': {
      const skus = new Set<string>();
      let qty = 0;
      for (const inv of invoices) {
        for (const it of inv.items) {
          skus.add(it.barcode || it.name);
          qty += it.qty;
        }
      }
      return { count: `${skus.size} articles`, metric: `${qty} pcs` };
    }
    case 'invoice_register': {
      const net = invoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
      return { count: `${invoices.length} bills`, metric: formatINR(net) };
    }
    case 'salesman_perf': {
      const names = new Set(invoices.map((i) => (i.salesmanName || '').trim() || 'Unassigned'));
      const net = invoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
      return { count: `${names.size} staff`, metric: formatINR(net) };
    }
    case 'payment_mode': {
      const modes = new Set(invoices.map((i) => i.paymentMode));
      const net = invoices.reduce((s, i) => s + (i.totalAmount || 0), 0);
      return { count: `${modes.size} modes`, metric: formatINR(net) };
    }
    case 'returns_credit': {
      const total = returns.reduce((s, r) => s + (r.amount || 0), 0);
      return { count: `${returns.length} notes`, metric: formatINR(total) };
    }
    case 'purchase_summary':
    case 'purchase_register': {
      const active = purchases.filter((p) => p.paymentStatus !== 'CANCELLED');
      const total = active.reduce((s, p) => s + (p.totalAmount || 0), 0);
      return { count: `${active.length} bills`, metric: formatINR(total) };
    }
    case 'supplier_dues': {
      const sups = parties.filter((p) => p.partyType === 'SUPPLIER' && p.currentBalance > 0);
      const due = sups.reduce((s, p) => s + p.currentBalance, 0);
      return { count: `${sups.length} suppliers`, metric: formatINR(due) };
    }
    case 'stock_summary': {
      const mrpVal = products.reduce((s, p) => s + getLiveQty(p, branchFilter, stockLevels) * (p.mrp || 0), 0);
      return { count: `${products.length} SKUs`, metric: formatINR(mrpVal) };
    }
    case 'low_stock': {
      const low = products.filter((p) => getLiveQty(p, branchFilter, stockLevels) <= (p.minStock || 2));
      const out = low.filter((p) => getLiveQty(p, branchFilter, stockLevels) <= 0).length;
      return { count: `${low.length} SKUs`, metric: out > 0 ? `${out} out` : 'Reorder' };
    }
    case 'stock_ledger':
      return { count: `${stockLedger.length} moves`, metric: 'Live log' };
    case 'cash_book': {
      const inflow = ledger.filter((l) => l.direction === 'IN').reduce((s, l) => s + l.amount, 0);
      return { count: `${ledger.length} entries`, metric: formatINR(inflow) };
    }
    case 'expenses': {
      const exp = ledger.filter((l) => l.category === 'EXPENSE');
      const total = exp.reduce((s, l) => s + l.amount, 0);
      return { count: `${exp.length} entries`, metric: formatINR(total) };
    }
    case 'day_closings':
      return { count: `${dayClosings.length} days`, metric: dayClosings.length > 0 ? 'Closed' : 'No closings' };
    case 'gst_slabs': {
      const gst = invoices.reduce((s, i) => s + (i.gstAmount || 0), 0);
      return { count: 'CGST + SGST', metric: formatINR(gst) };
    }
    case 'customer_ledger': {
      const custs = parties.filter((p) => p.partyType === 'CUSTOMER');
      return { count: `${custs.length} customers`, metric: 'Directory' };
    }
    case 'customer_udhaar': {
      const dues = parties.filter((p) => p.partyType === 'CUSTOMER' && p.currentBalance > 0);
      const total = dues.reduce((s, c) => s + c.currentBalance, 0);
      return { count: `${dues.length} customers`, metric: formatINR(total) };
    }
  }
}

export function buildReportDataset(id: ReportId, data: ReportContextData): ReportDataset {
  const {
    invoices: rawInvoices,
    purchases,
    returns,
    ledger,
    stockLedger,
    dayClosings,
    products,
    stockLevels,
    parties,
    branchFilter,
    brandFilter,
    categoryFilter,
    paymentModeFilter,
    salesViewMode = 'ITEM',
    isManagerView,
  } = data;

  const lookups = buildProductLookups(products);
  const invoices = filterInvoicesByMode(rawInvoices, paymentModeFilter);

  // Sold qty per product in the selected period (used by Inventory reports!)
  const soldQtyByProductId = new Map<string, number>();
  for (const inv of rawInvoices) {
    for (const item of inv.items) {
      const prod = lookups.find(item.productId, item.barcode);
      const key = prod?.id || item.productId;
      soldQtyByProductId.set(key, (soldQtyByProductId.get(key) || 0) + (Number(item.qty) || 0));
    }
  }

  // Live stock aggregated by brand (used by Brand-wise Sales & Stock!)
  const stockByBrand = new Map<string, number>();
  for (const p of products) {
    const b = (p.brandName || 'Unbranded').trim() || 'Unbranded';
    stockByBrand.set(b, (stockByBrand.get(b) || 0) + getLiveQty(p, branchFilter, stockLevels));
  }

  switch (id) {
    // =========================================================================
    // 1. SALES SUMMARY (3 Official Views: Article/Item, Bill-wise, Date-wise)
    // =========================================================================
    case 'sales_summary': {
      if (salesViewMode === 'BILL') {
        const rows: (string | number)[][] = [];
        let tPcs = 0, tMrp = 0, tDisc = 0, tTaxable = 0, tGst = 0, tNet = 0;
        const sorted = [...invoices].sort((a, b) => (b.date + b.invoiceNo).localeCompare(a.date + a.invoiceNo));
        for (const inv of sorted) {
          const matching = inv.items.filter((it) => {
            const p = lookups.find(it.productId, it.barcode);
            const info = resolveLineInfo(it, p);
            return matchesItemFilters(info.brand, info.category, brandFilter, categoryFilter);
          });
          if (matching.length === 0) continue;
          const brands = Array.from(new Set(matching.map((it) => resolveLineInfo(it, lookups.find(it.productId, it.barcode)).brand))).join(', ');
          let pcs = 0, mrp = 0, disc = 0, taxable = 0, gst = 0, net = 0;
          for (const it of matching) {
            const info = resolveLineInfo(it, lookups.find(it.productId, it.barcode));
            pcs += info.qty;
            mrp += info.mrpValue;
            disc += info.totalDisc;
            taxable += info.taxableValue;
            gst += info.gstValue;
            net += info.netValue;
          }
          tPcs += pcs; tMrp += mrp; tDisc += disc; tTaxable += taxable; tGst += gst; tNet += net;
          rows.push([
            formatDisplayDate(inv.date),
            inv.invoiceNo + (inv.modifiedCount ? ` (R${inv.modifiedCount})` : ''),
            inv.customerName || 'Walk-in',
            inv.customerPhone || '-',
            brands,
            pcs,
            inv.paymentMode,
            r2(mrp),
            r2(disc),
            pct(disc, mrp),
            r2(taxable),
            r2(gst),
            r2(net),
            inv.status,
          ]);
        }
        return {
          headers: ['Date', 'Invoice #', 'Customer', 'Mobile', 'Brand(s)', 'Pcs', 'Mode', 'MRP (₹)', 'Discount (₹)', 'Disc %', 'Taxable (₹)', 'GST (₹)', 'Net Sale (₹)', 'Status'],
          rows,
          rightCols: [5, 7, 8, 9, 10, 11, 12],
          currencyCols: [7, 8, 10, 11, 12],
          statusCols: [13],
          totals: ['TOTAL', `${rows.length} bills`, '', '', '', tPcs, '', r2(tMrp), r2(tDisc), pct(tDisc, tMrp), r2(tTaxable), r2(tGst), r2(tNet), ''],
          kpis: [
            { label: 'Net Sales', value: formatINR(tNet), sub: `${rows.length} bills`, tone: 'positive' },
            { label: 'Pieces Sold', value: String(tPcs), sub: `Avg ${formatINR(rows.length > 0 ? tNet / rows.length : 0)} / bill` },
            { label: 'Total Discount', value: formatINR(tDisc), sub: `${pct(tDisc, tMrp)} of MRP`, tone: tDisc > 0 ? 'warning' : 'default' },
            { label: 'Taxable / GST', value: formatINR(tGst), sub: `Base ${formatINR(tTaxable)}` },
          ],
          dateDriven: true,
        };
      }

      if (salesViewMode === 'DATE') {
        type DateAgg = {
          bills: Set<string>;
          qty: number;
          mrp: number;
          manualDisc: number;
          offerDisc: number;
          totalDisc: number;
          taxable: number;
          gst: number;
          net: number;
          brands: Map<string, number>;
        };
        const map = new Map<string, DateAgg>();
        for (const inv of invoices) {
          for (const it of inv.items) {
            const p = lookups.find(it.productId, it.barcode);
            const info = resolveLineInfo(it, p);
            if (!matchesItemFilters(info.brand, info.category, brandFilter, categoryFilter)) continue;
            const prev = map.get(inv.date) || {
              bills: new Set<string>(), qty: 0, mrp: 0, manualDisc: 0, offerDisc: 0, totalDisc: 0, taxable: 0, gst: 0, net: 0, brands: new Map<string, number>(),
            };
            prev.bills.add(inv.id);
            prev.qty += info.qty;
            prev.mrp += info.mrpValue;
            prev.manualDisc += info.manualDisc;
            prev.offerDisc += info.offerDisc;
            prev.totalDisc += info.totalDisc;
            prev.taxable += info.taxableValue;
            prev.gst += info.gstValue;
            prev.net += info.netValue;
            prev.brands.set(info.brand, (prev.brands.get(info.brand) || 0) + info.qty);
            map.set(inv.date, prev);
          }
        }
        const entries = Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
        const sum = (fn: (v: DateAgg) => number) => r2(entries.reduce((s, [, v]) => s + fn(v), 0));
        const tBills = entries.reduce((s, [, v]) => s + v.bills.size, 0);
        const tQty = sum((v) => v.qty);
        const tMrp = sum((v) => v.mrp);
        const tManual = sum((v) => v.manualDisc);
        const tOffer = sum((v) => v.offerDisc);
        const tDisc = sum((v) => v.totalDisc);
        const tTaxable = sum((v) => v.taxable);
        const tGst = sum((v) => v.gst);
        const tNet = sum((v) => v.net);
        return {
          headers: ['Date', 'Bills', 'Pcs Sold', 'Top Brand', 'MRP Value (₹)', 'Manual Disc (₹)', 'Offer Disc (₹)', 'Total Disc (₹)', 'Disc %', 'Taxable (₹)', 'GST (₹)', 'Net Sales (₹)'],
          rows: entries.map(([d, v]) => {
            const topBrand = Array.from(v.brands.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
            return [
              formatDisplayDate(d),
              v.bills.size,
              v.qty,
              topBrand,
              r2(v.mrp),
              r2(v.manualDisc),
              r2(v.offerDisc),
              r2(v.totalDisc),
              pct(v.totalDisc, v.mrp),
              r2(v.taxable),
              r2(v.gst),
              r2(v.net),
            ];
          }),
          rightCols: [1, 2, 4, 5, 6, 7, 8, 9, 10, 11],
          currencyCols: [4, 5, 6, 7, 9, 10, 11],
          statusCols: [],
          totals: ['TOTAL', tBills, tQty, '', tMrp, tManual, tOffer, tDisc, pct(tDisc, tMrp), tTaxable, tGst, tNet],
          chartData: entries.slice(0, 14).reverse().map(([d, v]) => ({ name: d.slice(5), value: Math.round(v.net) })),
          chartTitle: 'Daily Net Sales Trend',
          kpis: [
            { label: 'Net Sales', value: formatINR(tNet), sub: `${tBills} bills · ${entries.length} days`, tone: 'positive' },
            { label: 'Pieces Sold', value: String(tQty), sub: `MRP ${formatINR(tMrp)}` },
            { label: 'Total Discount', value: formatINR(tDisc), sub: `${pct(tDisc, tMrp)} · Offer ${formatINR(tOffer)}`, tone: tDisc > 0 ? 'warning' : 'default' },
            { label: 'Taxable / GST', value: formatINR(tGst), sub: `Base ${formatINR(tTaxable)}` },
          ],
          dateDriven: true,
        };
      }

      // DEFAULT ('ITEM'): Official Consolidated Brand / Article / Stock / Discount Sales Summary
      type ItemAgg = {
        barcode: string;
        brand: string;
        article: string;
        name: string;
        category: string;
        sizeColor: string;
        hsn: string;
        bills: Set<string>;
        qty: number;
        stockLeft: number;
        mrpValue: number;
        manualDisc: number;
        offerDisc: number;
        totalDisc: number;
        taxableValue: number;
        gstPercent: number;
        gstValue: number;
        netValue: number;
      };
      const map = new Map<string, ItemAgg>();
      const allBillsSet = new Set<string>();
      for (const inv of invoices) {
        for (const it of inv.items) {
          const prod = lookups.find(it.productId, it.barcode);
          const info = resolveLineInfo(it, prod);
          if (!matchesItemFilters(info.brand, info.category, brandFilter, categoryFilter)) continue;
          allBillsSet.add(inv.id);
          const key = prod?.id || it.barcode || `${info.brand}|${info.article}|${it.name}`;
          const prev = map.get(key) || {
            barcode: prod?.barcode || it.barcode || '-',
            brand: info.brand,
            article: info.article,
            name: prod?.name || it.name,
            category: info.category,
            sizeColor: info.sizeColor,
            hsn: info.hsn,
            bills: new Set<string>(),
            qty: 0,
            stockLeft: getLiveQty(prod, branchFilter, stockLevels),
            mrpValue: 0,
            manualDisc: 0,
            offerDisc: 0,
            totalDisc: 0,
            taxableValue: 0,
            gstPercent: info.gstPercent,
            gstValue: 0,
            netValue: 0,
          };
          prev.bills.add(inv.id);
          prev.qty += info.qty;
          prev.mrpValue += info.mrpValue;
          prev.manualDisc += info.manualDisc;
          prev.offerDisc += info.offerDisc;
          prev.totalDisc += info.totalDisc;
          prev.taxableValue += info.taxableValue;
          prev.gstValue += info.gstValue;
          prev.netValue += info.netValue;
          map.set(key, prev);
        }
      }
      const entries = Array.from(map.values()).sort((a, b) => b.netValue - a.netValue);
      const tQty = entries.reduce((s, v) => s + v.qty, 0);
      const tStock = entries.reduce((s, v) => s + v.stockLeft, 0);
      const tMrp = r2(entries.reduce((s, v) => s + v.mrpValue, 0));
      const tDisc = r2(entries.reduce((s, v) => s + v.totalDisc, 0));
      const tOffer = r2(entries.reduce((s, v) => s + v.offerDisc, 0));
      const tTaxable = r2(entries.reduce((s, v) => s + v.taxableValue, 0));
      const tGst = r2(entries.reduce((s, v) => s + v.gstValue, 0));
      const tNet = r2(entries.reduce((s, v) => s + v.netValue, 0));
      const brandTotals = new Map<string, number>();
      for (const v of entries) brandTotals.set(v.brand, (brandTotals.get(v.brand) || 0) + v.netValue);
      const chartData = Array.from(brandTotals.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name, value]) => ({ name, value: Math.round(value) }));

      return {
        headers: [
          'Brand',
          'Article No',
          'Product Name',
          'Category',
          'Size / Color',
          'Barcode',
          'Bills',
          'Sold Qty',
          'Stock Left',
          'MRP Value (₹)',
          'Disc (₹)',
          'Disc %',
          'Taxable (₹)',
          'GST %',
          'GST (₹)',
          'Net Sale (₹)',
        ],
        rows: entries.map((v) => [
          v.brand,
          v.article,
          v.name,
          v.category,
          v.sizeColor,
          v.barcode,
          v.bills.size,
          v.qty,
          v.stockLeft,
          r2(v.mrpValue),
          r2(v.totalDisc),
          pct(v.totalDisc, v.mrpValue),
          r2(v.taxableValue),
          `${v.gstPercent}%`,
          r2(v.gstValue),
          r2(v.netValue),
        ]),
        rightCols: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
        currencyCols: [9, 10, 12, 14, 15],
        statusCols: [],
        totals: [
          'TOTAL',
          `${entries.length} articles`,
          '',
          '',
          '',
          '',
          allBillsSet.size,
          tQty,
          tStock,
          tMrp,
          tDisc,
          pct(tDisc, tMrp),
          tTaxable,
          '',
          tGst,
          tNet,
        ],
        chartData,
        chartTitle: 'Net Sales by Brand',
        kpis: [
          { label: 'Net Sales', value: formatINR(tNet), sub: `${allBillsSet.size} bills · ${entries.length} articles`, tone: 'positive' },
          { label: 'Sold / Stock Left', value: `${tQty} / ${tStock} pcs`, sub: `Sell-through ${pct(tQty, tQty + tStock)}` },
          { label: 'Total Discount', value: formatINR(tDisc), sub: `${pct(tDisc, tMrp)} · Offer ${formatINR(tOffer)}`, tone: tDisc > 0 ? 'warning' : 'default' },
          { label: 'Taxable / GST', value: formatINR(tGst), sub: `Base ${formatINR(tTaxable)}` },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 2. DATE-WISE SALES REGISTER
    // =========================================================================
    case 'date_register': {
      type DayAgg = { bills: number; qty: number; mrp: number; disc: number; cash: number; upi: number; card: number; credit: number; returns: number; net: number };
      const map = new Map<string, DayAgg>();
      for (const inv of invoices) {
        const prev = map.get(inv.date) || { bills: 0, qty: 0, mrp: 0, disc: 0, cash: 0, upi: 0, card: 0, credit: 0, returns: 0, net: 0 };
        let c = 0, u = 0, k = 0, cr = 0;
        if (inv.paymentMode === 'CASH') c = inv.totalAmount || 0;
        else if (inv.paymentMode === 'UPI') u = inv.totalAmount || 0;
        else if (inv.paymentMode === 'CARD') k = inv.totalAmount || 0;
        else if (inv.paymentMode === 'CREDIT') cr = inv.totalAmount || 0;
        else if (inv.paymentMode === 'MIXED') {
          c = inv.cashReceived || 0;
          u = inv.upiAmount || 0;
          k = inv.cardAmount || 0;
        }
        const invMrp = inv.items.reduce((s, it) => s + (it.mrp || it.rate || 0) * (it.qty || 0), 0);
        const invDisc = Math.max(0, invMrp - (inv.totalAmount || 0));
        map.set(inv.date, {
          bills: prev.bills + 1,
          qty: prev.qty + (inv.itemsCount || 0),
          mrp: prev.mrp + invMrp,
          disc: prev.disc + invDisc,
          cash: prev.cash + c,
          upi: prev.upi + u,
          card: prev.card + k,
          credit: prev.credit + cr,
          returns: prev.returns,
          net: prev.net + (inv.totalAmount || 0),
        });
      }
      for (const r of returns) {
        const prev = map.get(r.date) || { bills: 0, qty: 0, mrp: 0, disc: 0, cash: 0, upi: 0, card: 0, credit: 0, returns: 0, net: 0 };
        map.set(r.date, { ...prev, returns: prev.returns + (r.amount || 0) });
      }
      const closedDates = new Set(dayClosings.map((dc) => dc.date));
      const entries = Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
      const sum = (fn: (v: DayAgg) => number) => r2(entries.reduce((s, [, v]) => s + fn(v), 0));
      const tNet = sum((v) => v.net);
      const tCash = sum((v) => v.cash);
      const tDigital = sum((v) => v.upi + v.card);
      const tReturns = sum((v) => v.returns);
      const tBills = sum((v) => v.bills);
      const tDisc = sum((v) => v.disc);
      const tMrp = sum((v) => v.mrp);
      return {
        headers: ['Date', 'Bills', 'Pcs', 'MRP (₹)', 'Discount (₹)', 'Cash (₹)', 'UPI (₹)', 'Card (₹)', 'Credit (₹)', 'Returns (₹)', 'Net Sale (₹)', 'Day Close'],
        rows: entries.map(([d, v]) => [
          formatDisplayDate(d),
          v.bills,
          v.qty,
          r2(v.mrp),
          r2(v.disc),
          r2(v.cash),
          r2(v.upi),
          r2(v.card),
          r2(v.credit),
          r2(v.returns),
          r2(v.net),
          closedDates.has(d) ? 'CLOSED' : 'OPEN',
        ]),
        rightCols: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        currencyCols: [3, 4, 5, 6, 7, 8, 9, 10],
        statusCols: [11],
        totals: ['TOTAL', tBills, sum((v) => v.qty), tMrp, tDisc, tCash, sum((v) => v.upi), sum((v) => v.card), sum((v) => v.credit), tReturns, tNet, ''],
        chartData: entries.slice(0, 14).reverse().map(([d, v]) => ({ name: d.slice(5), value: Math.round(v.net) })),
        chartTitle: 'Daily Net Sales Register',
        kpis: [
          { label: 'Total Net Sale', value: formatINR(tNet), sub: `${tBills} bills · ${entries.length} days`, tone: 'positive' },
          { label: 'Cash / Digital', value: `${formatINR(tCash)}`, sub: `UPI + Card ${formatINR(tDigital)}` },
          { label: 'Discounts Given', value: formatINR(tDisc), sub: `${pct(tDisc, tMrp)} of MRP`, tone: tDisc > 0 ? 'warning' : 'default' },
          { label: 'Returns / CN', value: formatINR(tReturns), tone: tReturns > 0 ? 'warning' : 'default' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 3. DAILY PROFIT & MARGIN (Admin Only)
    // =========================================================================
    case 'daily_profit': {
      type ProfitAgg = { bills: Set<string>; qty: number; mrp: number; disc: number; sales: number; cost: number; brands: Set<string> };
      const map = new Map<string, ProfitAgg>();
      for (const inv of invoices) {
        for (const it of inv.items) {
          const prod = lookups.find(it.productId, it.barcode);
          const info = resolveLineInfo(it, prod);
          if (!matchesItemFilters(info.brand, info.category, brandFilter, categoryFilter)) continue;
          const prev = map.get(inv.date) || { bills: new Set<string>(), qty: 0, mrp: 0, disc: 0, sales: 0, cost: 0, brands: new Set<string>() };
          prev.bills.add(inv.id);
          prev.qty += info.qty;
          prev.mrp += info.mrpValue;
          prev.disc += info.totalDisc;
          prev.sales += info.netValue;
          prev.cost += info.costValue;
          prev.brands.add(info.brand);
          map.set(inv.date, prev);
        }
      }
      const entries = Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
      const tBills = entries.reduce((s, [, v]) => s + v.bills.size, 0);
      const tQty = entries.reduce((s, [, v]) => s + v.qty, 0);
      const tMrp = r2(entries.reduce((s, [, v]) => s + v.mrp, 0));
      const tDisc = r2(entries.reduce((s, [, v]) => s + v.disc, 0));
      const tSales = r2(entries.reduce((s, [, v]) => s + v.sales, 0));
      const tCost = r2(entries.reduce((s, [, v]) => s + v.cost, 0));
      const tProfit = r2(tSales - tCost);
      return {
        headers: ['Date', 'Bills', 'Pcs Sold', 'Brands', 'MRP (₹)', 'Discount (₹)', 'Net Sales (₹)', 'COGS (₹)', 'Gross Profit (₹)', 'Margin %'],
        rows: entries.map(([d, v]) => {
          const profit = v.sales - v.cost;
          return [
            formatDisplayDate(d),
            v.bills.size,
            v.qty,
            Array.from(v.brands).slice(0, 3).join(', ') + (v.brands.size > 3 ? ` +${v.brands.size - 3}` : ''),
            r2(v.mrp),
            r2(v.disc),
            r2(v.sales),
            r2(v.cost),
            r2(profit),
            pct(profit, v.sales),
          ];
        }),
        rightCols: [1, 2, 4, 5, 6, 7, 8, 9],
        currencyCols: [4, 5, 6, 7, 8],
        statusCols: [],
        totals: ['TOTAL', tBills, tQty, '', tMrp, tDisc, tSales, tCost, tProfit, pct(tProfit, tSales)],
        chartData: entries.slice(0, 14).reverse().map(([d, v]) => ({ name: d.slice(5), value: Math.round(v.sales - v.cost) })),
        chartTitle: 'Daily Gross Profit',
        kpis: [
          { label: 'Net Sales', value: formatINR(tSales), sub: `${tQty} pcs sold` },
          { label: 'Cost of Goods', value: formatINR(tCost), sub: `Discounts ${formatINR(tDisc)}` },
          { label: 'Gross Profit', value: formatINR(tProfit), tone: tProfit >= 0 ? 'positive' : 'danger' },
          { label: 'Net Margin %', value: pct(tProfit, tSales), tone: tSales > 0 && tProfit / tSales >= 0.2 ? 'positive' : 'warning' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 4. BRAND-WISE SALES & LIVE STOCK
    // =========================================================================
    case 'brand_sales': {
      type BrandAgg = { articles: Set<string>; qty: number; mrp: number; disc: number; gst: number; sales: number };
      const map = new Map<string, BrandAgg>();
      for (const inv of invoices) {
        for (const it of inv.items) {
          const prod = lookups.find(it.productId, it.barcode);
          const info = resolveLineInfo(it, prod);
          if (!matchesItemFilters(info.brand, info.category, brandFilter, categoryFilter)) continue;
          const prev = map.get(info.brand) || { articles: new Set<string>(), qty: 0, mrp: 0, disc: 0, gst: 0, sales: 0 };
          prev.articles.add(info.article);
          prev.qty += info.qty;
          prev.mrp += info.mrpValue;
          prev.disc += info.totalDisc;
          prev.gst += info.gstValue;
          prev.sales += info.netValue;
          map.set(info.brand, prev);
        }
      }
      const entries = Array.from(map.entries()).sort((a, b) => b[1].sales - a[1].sales);
      const tQty = entries.reduce((s, [, v]) => s + v.qty, 0);
      const tStock = entries.reduce((s, [b]) => s + (stockByBrand.get(b) || 0), 0);
      const tMrp = r2(entries.reduce((s, [, v]) => s + v.mrp, 0));
      const tDisc = r2(entries.reduce((s, [, v]) => s + v.disc, 0));
      const tGst = r2(entries.reduce((s, [, v]) => s + v.gst, 0));
      const tSales = r2(entries.reduce((s, [, v]) => s + v.sales, 0));
      return {
        headers: ['Brand', 'Articles Sold', 'Qty Sold', 'Stock Left', 'Sell-Through', 'MRP Value (₹)', 'Discount (₹)', 'Disc %', 'Avg Rate (₹)', 'GST (₹)', 'Net Sales (₹)', 'Share %'],
        rows: entries.map(([b, v]) => {
          const left = stockByBrand.get(b) || 0;
          return [
            b,
            v.articles.size,
            v.qty,
            left,
            pct(v.qty, v.qty + left),
            r2(v.mrp),
            r2(v.disc),
            pct(v.disc, v.mrp),
            r2(v.qty > 0 ? v.sales / v.qty : 0),
            r2(v.gst),
            r2(v.sales),
            pct(v.sales, tSales),
          ];
        }),
        rightCols: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
        currencyCols: [5, 6, 8, 9, 10],
        statusCols: [],
        totals: ['TOTAL', '', tQty, tStock, pct(tQty, tQty + tStock), tMrp, tDisc, pct(tDisc, tMrp), r2(tQty > 0 ? tSales / tQty : 0), tGst, tSales, '100.0%'],
        chartData: entries.slice(0, 10).map(([b, v]) => ({ name: b, value: Math.round(v.sales) })),
        chartTitle: 'Top Brands by Net Sales',
        kpis: [
          { label: 'Top Brand', value: entries[0]?.[0] || '—', sub: `${entries.length} brands sold` },
          { label: 'Sold / Stock Left', value: `${tQty} / ${tStock} pcs`, sub: `Sell-through ${pct(tQty, tQty + tStock)}` },
          { label: 'Total Discount', value: formatINR(tDisc), sub: `${pct(tDisc, tMrp)} of MRP`, tone: tDisc > 0 ? 'warning' : 'default' },
          { label: 'Brand Net Sales', value: formatINR(tSales), sub: `GST ${formatINR(tGst)}`, tone: 'positive' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 5. ARTICLE / PRODUCT SALES & STOCK
    // =========================================================================
    case 'product_sales': {
      type ProdAgg = { barcode: string; brand: string; article: string; name: string; category: string; sizeColor: string; qty: number; stockLeft: number; mrp: number; disc: number; gst: number; amount: number };
      const map = new Map<string, ProdAgg>();
      for (const inv of invoices) {
        for (const it of inv.items) {
          const prod = lookups.find(it.productId, it.barcode);
          const info = resolveLineInfo(it, prod);
          if (!matchesItemFilters(info.brand, info.category, brandFilter, categoryFilter)) continue;
          const key = prod?.id || it.barcode || it.name;
          const prev = map.get(key) || {
            barcode: prod?.barcode || it.barcode || '-',
            brand: info.brand,
            article: info.article,
            name: prod?.name || it.name,
            category: info.category,
            sizeColor: info.sizeColor,
            qty: 0,
            stockLeft: getLiveQty(prod, branchFilter, stockLevels),
            mrp: 0,
            disc: 0,
            gst: 0,
            amount: 0,
          };
          prev.qty += info.qty;
          prev.mrp += info.mrpValue;
          prev.disc += info.totalDisc;
          prev.gst += info.gstValue;
          prev.amount += info.netValue;
          map.set(key, prev);
        }
      }
      const entries = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
      const tQty = entries.reduce((s, v) => s + v.qty, 0);
      const tStock = entries.reduce((s, v) => s + v.stockLeft, 0);
      const tMrp = r2(entries.reduce((s, v) => s + v.mrp, 0));
      const tDisc = r2(entries.reduce((s, v) => s + v.disc, 0));
      const tGst = r2(entries.reduce((s, v) => s + v.gst, 0));
      const tSales = r2(entries.reduce((s, v) => s + v.amount, 0));
      return {
        headers: ['Barcode', 'Brand', 'Article No', 'Product', 'Category', 'Size / Color', 'Qty Sold', 'Stock Left', 'MRP (₹)', 'Disc (₹)', 'Disc %', 'Avg Rate (₹)', 'GST (₹)', 'Net Sales (₹)'],
        rows: entries.map((v) => [
          v.barcode,
          v.brand,
          v.article,
          v.name,
          v.category,
          v.sizeColor,
          v.qty,
          v.stockLeft,
          r2(v.mrp),
          r2(v.disc),
          pct(v.disc, v.mrp),
          r2(v.qty > 0 ? v.amount / v.qty : 0),
          r2(v.gst),
          r2(v.amount),
        ]),
        rightCols: [6, 7, 8, 9, 10, 11, 12, 13],
        currencyCols: [8, 9, 11, 12, 13],
        statusCols: [],
        totals: ['TOTAL', '', `${entries.length} SKUs`, '', '', '', tQty, tStock, tMrp, tDisc, pct(tDisc, tMrp), r2(tQty > 0 ? tSales / tQty : 0), tGst, tSales],
        chartData: entries.slice(0, 8).map((v) => ({ name: (v.article !== '-' ? v.article : v.name).slice(0, 16), value: Math.round(v.amount) })),
        chartTitle: 'Top Selling Articles',
        kpis: [
          { label: 'Articles Sold', value: String(entries.length), sub: `Top: ${entries[0]?.brand || '—'}` },
          { label: 'Sold / Stock Left', value: `${tQty} / ${tStock} pcs`, sub: `Sell-through ${pct(tQty, tQty + tStock)}` },
          { label: 'Total Discount', value: formatINR(tDisc), sub: `${pct(tDisc, tMrp)} of MRP`, tone: tDisc > 0 ? 'warning' : 'default' },
          { label: 'Article Net Sales', value: formatINR(tSales), tone: 'positive' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 6. INVOICE REGISTER
    // =========================================================================
    case 'invoice_register': {
      const sorted = [...invoices].sort((a, b) => (b.date + b.invoiceNo).localeCompare(a.date + a.invoiceNo));
      const rows: (string | number)[][] = [];
      let tItems = 0, tMrp = 0, tDisc = 0, tTaxable = 0, tGst = 0, tNet = 0;
      for (const i of sorted) {
        const brands = Array.from(new Set(i.items.map((it) => resolveLineInfo(it, lookups.find(it.productId, it.barcode)).brand)));
        if (brandFilter && !brands.some((b) => b.toLowerCase() === brandFilter.toLowerCase())) continue;
        const mrp = i.items.reduce((s, it) => s + (it.mrp || it.rate || 0) * (it.qty || 0), 0);
        const disc = Math.max(0, mrp - (i.totalAmount || 0));
        const gst = i.gstAmount || 0;
        const taxable = i.taxableAmount || Math.max(0, (i.totalAmount || 0) - gst);
        tItems += i.itemsCount || 0; tMrp += mrp; tDisc += disc; tTaxable += taxable; tGst += gst; tNet += i.totalAmount || 0;
        rows.push([
          i.invoiceNo + (i.modifiedCount ? ` (Rev ${i.modifiedCount})` : ''),
          formatDisplayDate(i.date),
          i.branchName || '-',
          i.customerName || 'Walk-in',
          i.customerPhone || '-',
          i.salesmanName || '-',
          brands.join(', '),
          i.itemsCount,
          i.paymentMode,
          r2(mrp),
          r2(disc),
          pct(disc, mrp),
          r2(taxable),
          r2(gst),
          r2(i.totalAmount || 0),
          i.status,
        ]);
      }
      return {
        headers: ['Invoice No', 'Date', 'Branch', 'Customer', 'Mobile', 'Salesman', 'Brand(s)', 'Pcs', 'Mode', 'MRP (₹)', 'Discount (₹)', 'Disc %', 'Taxable (₹)', 'GST (₹)', 'Net Amount (₹)', 'Status'],
        rows,
        rightCols: [7, 9, 10, 11, 12, 13, 14],
        currencyCols: [9, 10, 12, 13, 14],
        statusCols: [15],
        totals: ['TOTAL', `${rows.length} bills`, '', '', '', '', '', tItems, '', r2(tMrp), r2(tDisc), pct(tDisc, tMrp), r2(tTaxable), r2(tGst), r2(tNet), ''],
        kpis: [
          { label: 'Total Invoices', value: String(rows.length), sub: `${tItems} pcs sold` },
          { label: 'Gross MRP Value', value: formatINR(tMrp) },
          { label: 'Total Discounts', value: formatINR(tDisc), sub: `${pct(tDisc, tMrp)} of MRP`, tone: tDisc > 0 ? 'warning' : 'default' },
          { label: 'Net Revenue', value: formatINR(tNet), sub: `GST ${formatINR(tGst)}`, tone: 'positive' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 7. SALESMAN PERFORMANCE
    // =========================================================================
    case 'salesman_perf': {
      const map = new Map<string, { bills: number; qty: number; mrp: number; disc: number; sales: number }>();
      for (const inv of invoices) {
        const key = (inv.salesmanName || '').trim() || 'Unassigned';
        const mrp = inv.items.reduce((s, it) => s + (it.mrp || it.rate || 0) * (it.qty || 0), 0);
        const disc = Math.max(0, mrp - (inv.totalAmount || 0));
        const prev = map.get(key) || { bills: 0, qty: 0, mrp: 0, disc: 0, sales: 0 };
        map.set(key, {
          bills: prev.bills + 1,
          qty: prev.qty + (inv.itemsCount || 0),
          mrp: prev.mrp + mrp,
          disc: prev.disc + disc,
          sales: prev.sales + (inv.totalAmount || 0),
        });
      }
      const entries = Array.from(map.entries()).sort((a, b) => b[1].sales - a[1].sales);
      const tBills = entries.reduce((s, [, v]) => s + v.bills, 0);
      const tQty = entries.reduce((s, [, v]) => s + v.qty, 0);
      const tMrp = r2(entries.reduce((s, [, v]) => s + v.mrp, 0));
      const tDisc = r2(entries.reduce((s, [, v]) => s + v.disc, 0));
      const tSales = r2(entries.reduce((s, [, v]) => s + v.sales, 0));
      return {
        headers: ['Salesman', 'Bills', 'Pcs Sold', 'MRP Value (₹)', 'Discount (₹)', 'Disc %', 'Avg Bill (₹)', 'Net Sales (₹)', 'Share %'],
        rows: entries.map(([name, v]) => [
          name,
          v.bills,
          v.qty,
          r2(v.mrp),
          r2(v.disc),
          pct(v.disc, v.mrp),
          r2(v.bills > 0 ? v.sales / v.bills : 0),
          r2(v.sales),
          pct(v.sales, tSales),
        ]),
        rightCols: [1, 2, 3, 4, 5, 6, 7, 8],
        currencyCols: [3, 4, 6, 7],
        statusCols: [],
        totals: ['TOTAL', tBills, tQty, tMrp, tDisc, pct(tDisc, tMrp), r2(tBills > 0 ? tSales / tBills : 0), tSales, '100.0%'],
        chartData: entries.slice(0, 10).map(([name, v]) => ({ name, value: Math.round(v.sales) })),
        chartTitle: 'Sales by Salesman',
        kpis: [
          { label: 'Active Salesmen', value: String(entries.length), sub: `Top: ${entries[0]?.[0] || '—'}` },
          { label: 'Total Bills / Pcs', value: `${tBills} / ${tQty}` },
          { label: 'Discount Given', value: formatINR(tDisc), sub: `${pct(tDisc, tMrp)} of MRP`, tone: tDisc > 0 ? 'warning' : 'default' },
          { label: 'Total Net Sales', value: formatINR(tSales), tone: 'positive' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 8. PAYMENT MODE SUMMARY
    // =========================================================================
    case 'payment_mode': {
      const map = new Map<string, { bills: number; qty: number; amount: number }>();
      for (const inv of rawInvoices) {
        const prev = map.get(inv.paymentMode) || { bills: 0, qty: 0, amount: 0 };
        map.set(inv.paymentMode, { bills: prev.bills + 1, qty: prev.qty + (inv.itemsCount || 0), amount: prev.amount + inv.totalAmount });
      }
      const entries = Array.from(map.entries()).sort((a, b) => b[1].amount - a[1].amount);
      const tBills = entries.reduce((s, [, v]) => s + v.bills, 0);
      const tQty = entries.reduce((s, [, v]) => s + v.qty, 0);
      const tAmt = r2(entries.reduce((s, [, v]) => s + v.amount, 0));
      return {
        headers: ['Payment Mode', 'Bills', 'Pcs Sold', 'Avg Bill (₹)', 'Amount (₹)', 'Share %'],
        rows: entries.map(([m, v]) => [m, v.bills, v.qty, r2(v.bills > 0 ? v.amount / v.bills : 0), r2(v.amount), pct(v.amount, tAmt)]),
        rightCols: [1, 2, 3, 4, 5],
        currencyCols: [3, 4],
        statusCols: [],
        totals: ['TOTAL', tBills, tQty, r2(tBills > 0 ? tAmt / tBills : 0), tAmt, '100.0%'],
        chartData: entries.map(([m, v]) => ({ name: m, value: Math.round(v.amount) })),
        chartTitle: 'Collection by Payment Mode',
        kpis: [
          { label: 'Payment Modes', value: String(entries.length), sub: `Primary: ${entries[0]?.[0] || '—'}` },
          { label: 'Total Bills', value: String(tBills), sub: `${tQty} pcs sold` },
          { label: 'Avg Ticket Size', value: formatINR(tBills > 0 ? tAmt / tBills : 0) },
          { label: 'Total Collected', value: formatINR(tAmt), tone: 'positive' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 9. RETURNS & CREDIT NOTES
    // =========================================================================
    case 'returns_credit': {
      const totalAmt = r2(returns.reduce((s, r) => s + (r.amount || 0), 0));
      const pending = returns.filter((r) => r.approvalStatus === 'PENDING_ADMIN').length;
      const issued = returns.filter((r) => r.approvalStatus !== 'PENDING_ADMIN' && r.approvalStatus !== 'REJECTED').length;
      const totalQty = returns.reduce((s, r) => s + r.items.reduce((q, it) => q + (it.qty || 0), 0), 0);
      return {
        headers: ['Credit Note #', 'Date', 'Original Bill', 'Customer', 'Mobile', 'Articles Returned', 'Qty', 'Type', 'Mode', 'Amount (₹)', 'Status'],
        rows: returns.map((r) => [
          r.creditNoteNo,
          formatDisplayDate(r.date),
          r.invoiceNo || '-',
          r.customerName || 'Walk-in',
          r.customerPhone || '-',
          r.items.map((it) => `${it.name} (×${it.qty})`).join(', ') || '-',
          r.items.reduce((q, it) => q + (it.qty || 0), 0),
          r.returnType,
          r.refundMode || '-',
          r2(r.amount),
          r.approvalStatus === 'PENDING_ADMIN'
            ? 'PENDING ADMIN'
            : r.approvalStatus === 'REJECTED'
            ? 'REJECTED'
            : r.status,
        ]),
        rightCols: [6, 9],
        currencyCols: [9],
        statusCols: [10],
        totals: ['TOTAL', `${returns.length} notes`, '', '', '', '', totalQty, '', '', totalAmt, ''],
        kpis: [
          { label: 'Total Notes', value: String(returns.length), sub: `${totalQty} pcs returned` },
          { label: 'Pending Approval', value: String(pending), tone: pending > 0 ? 'warning' : 'default' },
          { label: 'Approved / Active', value: String(issued) },
          { label: 'Total Value', value: formatINR(totalAmt), tone: totalAmt > 0 ? 'warning' : 'default' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 10. PURCHASE SUMMARY (Admin Only)
    // =========================================================================
    case 'purchase_summary': {
      const map = new Map<string, { bills: number; qty: number; taxable: number; gst: number; total: number; paid: number }>();
      for (const p of purchases) {
        if (p.paymentStatus === 'CANCELLED') continue;
        const key = p.supplierName || 'Supplier';
        const gst = p.gstAmount || 0;
        const taxable = p.subtotal || Math.max(0, p.totalAmount - gst);
        const prev = map.get(key) || { bills: 0, qty: 0, taxable: 0, gst: 0, total: 0, paid: 0 };
        map.set(key, {
          bills: prev.bills + 1,
          qty: prev.qty + (p.itemsCount || 0),
          taxable: prev.taxable + taxable,
          gst: prev.gst + gst,
          total: prev.total + p.totalAmount,
          paid: prev.paid + p.paidAmount,
        });
      }
      const entries = Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
      const tBills = entries.reduce((s, [, v]) => s + v.bills, 0);
      const tQty = entries.reduce((s, [, v]) => s + v.qty, 0);
      const tTaxable = r2(entries.reduce((s, [, v]) => s + v.taxable, 0));
      const tGst = r2(entries.reduce((s, [, v]) => s + v.gst, 0));
      const tTotal = r2(entries.reduce((s, [, v]) => s + v.total, 0));
      const tPaid = r2(entries.reduce((s, [, v]) => s + v.paid, 0));
      const tDue = r2(tTotal - tPaid);
      return {
        headers: ['Supplier', 'Bills', 'Qty Pcs', 'Taxable (₹)', 'GST (₹)', 'Total Purchase (₹)', 'Paid (₹)', 'Due (₹)'],
        rows: entries.map(([s, v]) => [s, v.bills, v.qty, r2(v.taxable), r2(v.gst), r2(v.total), r2(v.paid), r2(v.total - v.paid)]),
        rightCols: [1, 2, 3, 4, 5, 6, 7],
        currencyCols: [3, 4, 5, 6, 7],
        statusCols: [],
        totals: ['TOTAL', tBills, tQty, tTaxable, tGst, tTotal, tPaid, tDue],
        chartData: entries.slice(0, 10).map(([s, v]) => ({ name: s.slice(0, 16), value: Math.round(v.total) })),
        chartTitle: 'Purchases by Supplier',
        kpis: [
          { label: 'Active Bills', value: String(tBills), sub: `${tQty} pcs purchased` },
          { label: 'Total Purchase', value: formatINR(tTotal), sub: `Input GST ${formatINR(tGst)}` },
          { label: 'Total Paid', value: formatINR(tPaid), tone: 'positive' },
          { label: 'Balance Due', value: formatINR(tDue), tone: tDue > 0 ? 'danger' : 'default' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 11. PURCHASE REGISTER (Admin Only)
    // =========================================================================
    case 'purchase_register': {
      const active = purchases.filter((p) => p.paymentStatus !== 'CANCELLED');
      const tQty = active.reduce((s, p) => s + (p.itemsCount || 0), 0);
      const tGst = r2(active.reduce((s, p) => s + (p.gstAmount || 0), 0));
      const tTotal = r2(active.reduce((s, p) => s + p.totalAmount, 0));
      const tPaid = r2(active.reduce((s, p) => s + p.paidAmount, 0));
      const cancelled = purchases.length - active.length;
      return {
        headers: ['Bill No', 'Date', 'Branch', 'Supplier', 'Pcs', 'GST (₹)', 'Total (₹)', 'Paid (₹)', 'Due (₹)', 'Status'],
        rows: purchases.map((p) => [
          p.billNo,
          formatDisplayDate(p.date),
          p.branchName || '-',
          p.supplierName || '-',
          p.itemsCount || 0,
          r2(p.gstAmount || 0),
          r2(p.totalAmount),
          r2(p.paidAmount),
          r2(Math.max(0, p.totalAmount - p.paidAmount)),
          p.paymentStatus,
        ]),
        rightCols: [4, 5, 6, 7, 8],
        currencyCols: [5, 6, 7, 8],
        statusCols: [9],
        totals: ['TOTAL', `${active.length} active`, '', '', tQty, tGst, tTotal, tPaid, r2(tTotal - tPaid), ''],
        kpis: [
          { label: 'Total Bills', value: String(purchases.length), sub: `${tQty} pcs inward` },
          { label: 'Active Purchase', value: formatINR(tTotal), sub: `GST ${formatINR(tGst)}` },
          { label: 'Amount Paid', value: formatINR(tPaid), tone: 'positive' },
          { label: 'Cancelled Bills', value: String(cancelled), tone: cancelled > 0 ? 'danger' : 'default' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 12. SUPPLIER PAYABLES (Admin Only)
    // =========================================================================
    case 'supplier_dues': {
      const sups = parties.filter((p) => p.partyType === 'SUPPLIER' && p.currentBalance > 0).sort((a, b) => b.currentBalance - a.currentBalance);
      const tDue = r2(sups.reduce((s, p) => s + p.currentBalance, 0));
      const highest = sups[0]?.currentBalance || 0;
      return {
        headers: ['Supplier', 'Mobile', 'GSTIN', 'Address', 'Payable Balance (₹)'],
        rows: sups.map((p) => [p.name, p.phone || '-', p.gstin || '-', p.address || '-', r2(p.currentBalance)]),
        rightCols: [4],
        currencyCols: [4],
        statusCols: [],
        totals: ['TOTAL', `${sups.length} suppliers`, '', '', tDue],
        kpis: [
          { label: 'Suppliers Due', value: String(sups.length) },
          { label: 'Total Payable', value: formatINR(tDue), tone: tDue > 0 ? 'danger' : 'positive' },
          { label: 'Highest Balance', value: formatINR(highest) },
          { label: 'Top Creditor', value: sups[0]?.name || '—' },
        ],
        dateDriven: false,
      };
    }

    // =========================================================================
    // 13. CURRENT STOCK VALUATION (with Brand, Article, Period Sold Qty)
    // =========================================================================
    case 'stock_summary': {
      const filteredProds = products.filter((p) =>
        matchesItemFilters(p.brandName || 'Unbranded', p.categoryName || '-', brandFilter, categoryFilter)
      );
      let totalQty = 0, totalSold = 0, totalMrp = 0, totalCost = 0, lowCount = 0;
      const rows = filteredProds.map((p) => {
        const qty = getLiveQty(p, branchFilter, stockLevels);
        const sold = soldQtyByProductId.get(p.id) || 0;
        const mrpVal = qty * p.mrp;
        const costVal = qty * p.purchaseRate;
        const status = qty <= 0 ? 'OUT OF STOCK' : qty <= (p.minStock || 2) ? 'LOW STOCK' : 'IN STOCK';
        totalQty += qty; totalSold += sold; totalMrp += mrpVal; totalCost += costVal;
        if (qty <= (p.minStock || 2)) lowCount++;
        const sizeColor = [p.size, p.color].filter(Boolean).join(' / ') || '-';
        return isManagerView
          ? [p.barcode, p.brandName || 'Unbranded', p.articleNo || p.sku || '-', p.name, p.categoryName || '-', sizeColor, qty, sold, r2(p.mrp), r2(mrpVal), status]
          : [p.barcode, p.brandName || 'Unbranded', p.articleNo || p.sku || '-', p.name, p.categoryName || '-', sizeColor, p.hsn || '-', `${p.gstPercent || 0}%`, qty, sold, r2(p.purchaseRate), r2(p.mrp), r2(costVal), r2(mrpVal), status];
      });
      return isManagerView
        ? {
            headers: ['Barcode', 'Brand', 'Article No', 'Product', 'Category', 'Size / Color', 'Stock Qty', 'Sold (Period)', 'MRP (₹)', 'MRP Value (₹)', 'Status'],
            rows,
            rightCols: [6, 7, 8, 9],
            currencyCols: [8, 9],
            statusCols: [10],
            totals: ['TOTAL', '', `${rows.length} SKUs`, '', '', '', totalQty, totalSold, '', r2(totalMrp), ''],
            kpis: [
              { label: 'Total SKUs', value: String(rows.length), sub: `${totalQty} live units` },
              { label: 'Sold in Period', value: `${totalSold} pcs` },
              { label: 'Total MRP Value', value: formatINR(totalMrp), tone: 'positive' },
              { label: 'Low / Out Stock', value: String(lowCount), tone: lowCount > 0 ? 'warning' : 'default' },
            ],
            dateDriven: false,
          }
        : {
            headers: ['Barcode', 'Brand', 'Article No', 'Product', 'Category', 'Size / Color', 'HSN', 'GST %', 'Stock Qty', 'Sold (Period)', 'Cost (₹)', 'MRP (₹)', 'Cost Value (₹)', 'MRP Value (₹)', 'Status'],
            rows,
            rightCols: [7, 8, 9, 10, 11, 12, 13],
            currencyCols: [10, 11, 12, 13],
            statusCols: [14],
            totals: ['TOTAL', '', `${rows.length} SKUs`, '', '', '', '', '', totalQty, totalSold, '', '', r2(totalCost), r2(totalMrp), ''],
            kpis: [
              { label: 'Total SKUs / Units', value: `${rows.length} / ${totalQty}`, sub: `${totalSold} sold in period` },
              { label: 'Stock Cost Value', value: formatINR(totalCost) },
              { label: 'Stock MRP Value', value: formatINR(totalMrp), tone: 'positive' },
              { label: 'Low / Out Stock', value: String(lowCount), tone: lowCount > 0 ? 'warning' : 'default' },
            ],
            dateDriven: false,
          };
    }

    // =========================================================================
    // 14. LOW STOCK ALERT REPORT
    // =========================================================================
    case 'low_stock': {
      const low = products.filter((p) => {
        if (!matchesItemFilters(p.brandName || 'Unbranded', p.categoryName || '-', brandFilter, categoryFilter)) return false;
        return getLiveQty(p, branchFilter, stockLevels) <= (p.minStock || 2);
      });
      const outOfStock = low.filter((p) => getLiveQty(p, branchFilter, stockLevels) <= 0).length;
      const totalShort = low.reduce((s, p) => s + Math.max(0, (p.minStock || 2) - getLiveQty(p, branchFilter, stockLevels)), 0);
      return {
        headers: ['Barcode', 'Brand', 'Article No', 'Product', 'Category', 'Size / Color', 'Live Qty', 'Min Level', 'Shortfall', 'Sold (Period)', 'Status'],
        rows: low.map((p) => {
          const qty = getLiveQty(p, branchFilter, stockLevels);
          const min = p.minStock || 2;
          const sizeColor = [p.size, p.color].filter(Boolean).join(' / ') || '-';
          return [
            p.barcode,
            p.brandName || 'Unbranded',
            p.articleNo || p.sku || '-',
            p.name,
            p.categoryName || '-',
            sizeColor,
            qty,
            min,
            Math.max(0, min - qty),
            soldQtyByProductId.get(p.id) || 0,
            qty <= 0 ? 'OUT OF STOCK' : 'LOW STOCK',
          ];
        }),
        rightCols: [6, 7, 8, 9],
        currencyCols: [],
        statusCols: [10],
        kpis: [
          { label: 'Alert SKUs', value: String(low.length), tone: low.length > 0 ? 'warning' : 'positive' },
          { label: 'Out of Stock', value: String(outOfStock), tone: outOfStock > 0 ? 'danger' : 'positive' },
          { label: 'Reorder Needed', value: `${totalShort} pcs` },
          { label: 'Catalog Health', value: products.length > 0 ? `${Math.round(((products.length - low.length) / products.length) * 100)}% OK` : '—' },
        ],
        dateDriven: false,
      };
    }

    // =========================================================================
    // 15. STOCK MOVEMENT LEDGER
    // =========================================================================
    case 'stock_ledger': {
      const rows: (string | number)[][] = [];
      let inQty = 0, outQty = 0;
      for (const s of stockLedger) {
        const prod = lookups.find(s.productId, s.barcode);
        const brand = prod?.brandName || 'Unbranded';
        if (brandFilter && brand.toLowerCase() !== brandFilter.toLowerCase()) continue;
        if (s.qtyDelta > 0) inQty += s.qtyDelta;
        else outQty += Math.abs(s.qtyDelta);
        rows.push([
          formatDisplayDate(s.date),
          s.moveType,
          s.refNo || '-',
          s.branchName || '-',
          brand,
          prod?.articleNo || prod?.sku || s.barcode || '-',
          s.productName || '-',
          s.qtyDelta > 0 ? `+${s.qtyDelta}` : s.qtyDelta,
          s.notes || '-',
        ]);
      }
      const net = inQty - outQty;
      return {
        headers: ['Date', 'Type', 'Ref #', 'Branch', 'Brand', 'Article / Barcode', 'Product', 'Qty Δ', 'Notes'],
        rows,
        rightCols: [7],
        currencyCols: [],
        statusCols: [],
        kpis: [
          { label: 'Total Movements', value: String(rows.length) },
          { label: 'Stock In (+)', value: `+${inQty}`, tone: 'positive' },
          { label: 'Stock Out (−)', value: `-${outQty}`, tone: outQty > 0 ? 'warning' : 'default' },
          { label: 'Net Change', value: net > 0 ? `+${net}` : String(net) },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 16. CASH & BANK BOOK
    // =========================================================================
    case 'cash_book': {
      const sorted = [...ledger].sort((a, b) => (b.date + b.entryNo).localeCompare(a.date + a.entryNo));
      const totalIn = r2(sorted.filter((l) => l.direction === 'IN').reduce((s, l) => s + l.amount, 0));
      const totalOut = r2(sorted.filter((l) => l.direction === 'OUT').reduce((s, l) => s + l.amount, 0));
      const net = r2(totalIn - totalOut);
      return {
        headers: ['Voucher', 'Date', 'Category', 'Party / Head', 'Description', 'Mode', 'In (₹)', 'Out (₹)'],
        rows: sorted.map((l) => [
          l.entryNo || '-',
          formatDisplayDate(l.date),
          l.category,
          l.partyName || '-',
          l.description || '-',
          l.paymentMode || '-',
          l.direction === 'IN' ? r2(l.amount) : 0,
          l.direction === 'OUT' ? r2(l.amount) : 0,
        ]),
        rightCols: [6, 7],
        currencyCols: [6, 7],
        statusCols: [],
        totals: ['TOTAL', `${sorted.length} entries`, '', '', '', '', totalIn, totalOut],
        kpis: [
          { label: 'Voucher Entries', value: String(sorted.length) },
          { label: 'Total Money In', value: formatINR(totalIn), tone: 'positive' },
          { label: 'Total Money Out', value: formatINR(totalOut), tone: totalOut > 0 ? 'warning' : 'default' },
          { label: 'Net Cash Flow', value: formatINR(net), tone: net >= 0 ? 'positive' : 'danger' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 17. EXPENSES
    // =========================================================================
    case 'expenses': {
      const exp = ledger.filter((l) => l.category === 'EXPENSE');
      const total = r2(exp.reduce((s, l) => s + l.amount, 0));
      const maxExp = exp.length > 0 ? Math.max(...exp.map((l) => l.amount)) : 0;
      const avg = exp.length > 0 ? total / exp.length : 0;
      const byHead = new Map<string, number>();
      for (const l of exp) {
        const k = l.partyName || 'General';
        byHead.set(k, (byHead.get(k) || 0) + l.amount);
      }
      const chartData = Array.from(byHead.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, value]) => ({ name, value: Math.round(value) }));
      return {
        headers: ['Voucher', 'Date', 'Head', 'Description', 'Mode', 'Amount (₹)'],
        rows: exp.map((l) => [l.entryNo || '-', formatDisplayDate(l.date), l.partyName || '-', l.description || '-', l.paymentMode || '-', r2(l.amount)]),
        rightCols: [5],
        currencyCols: [5],
        statusCols: [],
        totals: ['TOTAL', `${exp.length} expenses`, '', '', '', total],
        chartData: chartData.length > 0 ? chartData : undefined,
        chartTitle: 'Expenses by Head',
        kpis: [
          { label: 'Expense Vouchers', value: String(exp.length) },
          { label: 'Total Expenses', value: formatINR(total), tone: total > 0 ? 'warning' : 'default' },
          { label: 'Largest Entry', value: formatINR(maxExp) },
          { label: 'Average Expense', value: formatINR(avg) },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 18. DAY CLOSINGS
    // =========================================================================
    case 'day_closings': {
      const totalCash = r2(dayClosings.reduce((s, d) => s + (d.cashSales ?? 0), 0));
      const totalCounted = r2(dayClosings.reduce((s, d) => s + (d.countedCash ?? 0), 0));
      const netVar = r2(dayClosings.reduce((s, d) => s + (d.variance ?? 0), 0));
      return {
        headers: ['Date', 'Closed By', 'Opening', 'Cash Sales', 'UPI Sales', 'Expenses', 'Expected', 'Counted', 'Variance'],
        rows: dayClosings.map((d) => [
          formatDisplayDate(d.date),
          d.closedBy || '-',
          r2(d.openingCash ?? 0),
          r2(d.cashSales ?? 0),
          r2(d.upiSales ?? 0),
          r2(d.expenses ?? 0),
          r2(d.expectedCash ?? 0),
          r2(d.countedCash ?? 0),
          r2(d.variance ?? 0),
        ]),
        rightCols: [2, 3, 4, 5, 6, 7, 8],
        currencyCols: [2, 3, 4, 5, 6, 7, 8],
        statusCols: [],
        kpis: [
          { label: 'Days Closed', value: String(dayClosings.length) },
          { label: 'Cash Sales Logged', value: formatINR(totalCash) },
          { label: 'Total Counted Cash', value: formatINR(totalCounted) },
          { label: 'Net Variance', value: formatINR(netVar), tone: netVar === 0 ? 'positive' : 'danger' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 19. GST SLAB SUMMARY (CGST / SGST)
    // =========================================================================
    case 'gst_slabs': {
      type SlabAgg = { bills: Set<string>; qty: number; gross: number; taxable: number; gst: number };
      const map = new Map<number, SlabAgg>();
      for (const inv of rawInvoices) {
        for (const it of inv.items) {
          const prod = lookups.find(it.productId, it.barcode);
          const info = resolveLineInfo(it, prod);
          if (!matchesItemFilters(info.brand, info.category, brandFilter, categoryFilter)) continue;
          const prev = map.get(info.gstPercent) || { bills: new Set<string>(), qty: 0, gross: 0, taxable: 0, gst: 0 };
          prev.bills.add(inv.id);
          prev.qty += info.qty;
          prev.gross += info.netValue;
          prev.taxable += info.taxableValue;
          prev.gst += info.gstValue;
          map.set(info.gstPercent, prev);
        }
      }
      const entries = Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
      const tQty = entries.reduce((s, [, v]) => s + v.qty, 0);
      const tGross = r2(entries.reduce((s, [, v]) => s + v.gross, 0));
      const tTaxable = r2(entries.reduce((s, [, v]) => s + v.taxable, 0));
      const tGst = r2(entries.reduce((s, [, v]) => s + v.gst, 0));
      return {
        headers: ['GST Slab', 'Bills', 'Qty Sold', 'Gross Value (₹)', 'Taxable Value (₹)', 'CGST (₹)', 'SGST (₹)', 'Total GST (₹)'],
        rows: entries.map(([rate, v]) => [
          `${rate}% GST`,
          v.bills.size,
          v.qty,
          r2(v.gross),
          r2(v.taxable),
          r2(v.gst / 2),
          r2(v.gst / 2),
          r2(v.gst),
        ]),
        rightCols: [1, 2, 3, 4, 5, 6, 7],
        currencyCols: [3, 4, 5, 6, 7],
        statusCols: [],
        totals: ['TOTAL', '', tQty, tGross, tTaxable, r2(tGst / 2), r2(tGst / 2), tGst],
        chartData: entries.map(([rate, v]) => ({ name: `${rate}% GST`, value: Math.round(v.gst) })),
        chartTitle: 'Output GST by Tax Slab',
        kpis: [
          { label: 'GST Slabs', value: String(entries.length), sub: `${tQty} pcs billed` },
          { label: 'Taxable Value', value: formatINR(tTaxable) },
          { label: 'CGST / SGST (each)', value: formatINR(tGst / 2) },
          { label: 'Total Output GST', value: formatINR(tGst), tone: 'positive' },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 20. CUSTOMER PURCHASE DIRECTORY
    // =========================================================================
    case 'customer_ledger': {
      const spend = new Map<string, { bills: number; qty: number; total: number }>();
      for (const inv of rawInvoices) {
        if (!inv.customerId) continue;
        const prev = spend.get(inv.customerId) || { bills: 0, qty: 0, total: 0 };
        spend.set(inv.customerId, { bills: prev.bills + 1, qty: prev.qty + (inv.itemsCount || 0), total: prev.total + inv.totalAmount });
      }
      const custs = parties.filter((p) => p.partyType === 'CUSTOMER');
      const totalVisits = Array.from(spend.values()).reduce((s, v) => s + v.bills, 0);
      const totalQty = Array.from(spend.values()).reduce((s, v) => s + v.qty, 0);
      const totalSpend = r2(Array.from(spend.values()).reduce((s, v) => s + v.total, 0));
      const totalPts = custs.reduce((s, c) => s + (c.loyaltyPoints ?? 0), 0);
      return {
        headers: ['Customer', 'Mobile', 'Visits (Period)', 'Pcs Bought', 'Avg Bill (₹)', 'Spend (₹)', 'Points', 'Udhaar Due (₹)'],
        rows: custs.map((c) => {
          const st = spend.get(c.id) || { bills: 0, qty: 0, total: 0 };
          return [
            c.name,
            c.phone || '-',
            st.bills,
            st.qty,
            r2(st.bills > 0 ? st.total / st.bills : 0),
            r2(st.total),
            c.loyaltyPoints ?? 0,
            r2(c.currentBalance),
          ];
        }),
        rightCols: [2, 3, 4, 5, 6, 7],
        currencyCols: [4, 5, 7],
        statusCols: [],
        kpis: [
          { label: 'Total Customers', value: String(custs.length) },
          { label: 'Period Visits', value: String(totalVisits), sub: `${totalQty} pcs bought` },
          { label: 'Period Spend', value: formatINR(totalSpend), tone: 'positive' },
          { label: 'Loyalty Points', value: String(totalPts) },
        ],
        dateDriven: true,
      };
    }

    // =========================================================================
    // 21. CUSTOMER UDHAAR / DUES
    // =========================================================================
    case 'customer_udhaar': {
      const udhaar = parties.filter((p) => p.partyType === 'CUSTOMER' && p.currentBalance > 0).sort((a, b) => b.currentBalance - a.currentBalance);
      const tDue = r2(udhaar.reduce((s, c) => s + c.currentBalance, 0));
      const avg = udhaar.length > 0 ? tDue / udhaar.length : 0;
      const highest = udhaar[0]?.currentBalance || 0;
      return {
        headers: ['Customer', 'Mobile', 'Address', 'Pending Due (₹)'],
        rows: udhaar.map((c) => [c.name, c.phone || '-', c.address || '-', r2(c.currentBalance)]),
        rightCols: [3],
        currencyCols: [3],
        statusCols: [],
        totals: ['TOTAL', `${udhaar.length} customers`, '', tDue],
        kpis: [
          { label: 'Customers with Due', value: String(udhaar.length) },
          { label: 'Total Udhaar', value: formatINR(tDue), tone: tDue > 0 ? 'danger' : 'positive' },
          { label: 'Highest Balance', value: formatINR(highest) },
          { label: 'Avg Due / Customer', value: formatINR(avg) },
        ],
        dateDriven: false,
      };
    }
  }
}
