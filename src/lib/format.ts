import type { Invoice, WorkspaceSettings } from '../types/erp';

export function formatINR(value: number, showDecimals = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN').format(safe);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function stockDocId(branchId: string, productId: string): string {
  return `${branchId}__${productId}`;
}

export function generateBarcode(seq?: number): string {
  const base = seq ?? Math.floor(100000 + Math.random() * 899999);
  return `890${String(base).padStart(9, '0').slice(0, 9)}`;
}

export function formatDisplayDate(iso: string): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIndex = Number(parts[1]) - 1;
  return `${parts[2]} ${months[monthIndex] ?? parts[1]} ${parts[0]}`;
}

export function buildWhatsAppBillText(invoice: Invoice, settings: WorkspaceSettings | null): string {
  const company = settings?.companyName || 'FASHION & FABRIC';
  const tagline = settings?.tagline || 'Branded Showroom, Lohawat';
  const lines: string[] = [
    `*${company}*`,
    tagline,
    `Invoice: *${invoice.invoiceNo}*`,
    `Date: ${formatDisplayDate(invoice.date)}`,
    invoice.customerName ? `Customer: ${invoice.customerName}` : '',
    '------------------------',
    ...invoice.items.map(
      (item) => `${item.name} (${item.qty} ${item.unit}) — ${formatINR(item.amount)}`
    ),
    '------------------------',
    `Subtotal: ${formatINR(invoice.subtotal)}`,
    (invoice.discountAmount ?? 0) + (invoice.offerDiscount ?? 0) > 0
      ? `Discount: -${formatINR((invoice.discountAmount ?? 0) + (invoice.offerDiscount ?? 0))}`
      : '',
    (invoice.additionalCharges ?? 0) > 0
      ? `${invoice.additionalChargesLabel || 'Add. Charges'}: +${formatINR(invoice.additionalCharges ?? 0)}`
      : '',
    (invoice.couponDiscount ?? 0) > 0
      ? `Coupon (${invoice.couponCode || 'OFFER'}): -${formatINR(invoice.couponDiscount ?? 0)}`
      : '',
    (invoice.loyaltyDiscount ?? 0) > 0
      ? `Loyalty Redeemed (${invoice.loyaltyPointsUsed ?? 0} pts): -${formatINR(invoice.loyaltyDiscount ?? 0)}`
      : '',
    `GST Included: ${formatINR(invoice.gstAmount ?? 0, true)}`,
    `*Net Total: ${formatINR(invoice.totalAmount)}*`,
    `Payment Mode: ${invoice.paymentMode}`,
    (invoice.loyaltyPointsEarned ?? 0) > 0
      ? `Points Earned: +${invoice.loyaltyPointsEarned} pts`
      : '',
    '',
    settings?.thermalFooter || 'Thank you for shopping with us!',
  ].filter(Boolean);
  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function buildSmsUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  return `sms:${digits}?body=${encodeURIComponent(text)}`;
}

/** Returns days until next occurrence of an ISO YYYY-MM-DD annual date (0 = today), or null if invalid */
export function daysUntilAnnualDate(iso?: string): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [, mm, dd] = iso.split('-').map(Number);
  if (!mm || !dd) return null;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), mm - 1, dd);
  if (next.getTime() < todayMidnight.getTime()) {
    next = new Date(now.getFullYear() + 1, mm - 1, dd);
  }
  return Math.round((next.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatMonthDay(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
  const [, mm, dd] = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${dd} ${months[Number(mm) - 1] ?? mm}`;
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (cell: string | number) => {
    const s = String(cell ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}

function threeDigits(n: number): string {
  if (n < 100) return twoDigits(n);
  return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${twoDigits(n % 100)}` : ''}`;
}

export function amountInWordsINR(amount: number): string {
  let n = Math.round(Math.max(0, amount));
  if (n === 0) return 'Rupees Zero Only';
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  if (crore) {
    parts.push(`${threeDigits(crore)} Crore`);
    n %= 10000000;
  }
  const lakh = Math.floor(n / 100000);
  if (lakh) {
    parts.push(`${twoDigits(lakh)} Lakh`);
    n %= 100000;
  }
  const thousand = Math.floor(n / 1000);
  if (thousand) {
    parts.push(`${twoDigits(thousand)} Thousand`);
    n %= 1000;
  }
  if (n) {
    parts.push(threeDigits(n));
  }
  return `Rupees ${parts.join(' ')} Only`;
}

export function getBrandInitials(name: string): string {
  const words = name.replace(/[^a-zA-Z0-9\s]/g, '').trim().split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const BRAND_THEMES: Record<string, string> = {
  'allen solly': 'from-[#1B3A57] to-[#12263A]',
  "levi's": 'from-[#005B8F] to-[#004068]',
  'levis': 'from-[#005B8F] to-[#004068]',
  'lohawat handloom': 'from-[#BE123C] to-[#881337]',
  'manyavar': 'from-[#047857] to-[#065F46]',
  'peter england': 'from-[#C2410C] to-[#9A3412]',
  'u.s. polo assn.': 'from-[#6D28D9] to-[#4C1D95]',
  'van heusen': 'from-[#334155] to-[#1E293B]',
  'raymond': 'from-[#1E3A8A] to-[#0F172A]',
};

const FALLBACK_GRADIENTS = [
  'from-[#0284C7] to-[#0369A1]',
  'from-[#0F766E] to-[#115E59]',
  'from-[#B45309] to-[#92400E]',
  'from-[#4338CA] to-[#312E81]',
  'from-[#9D174D] to-[#831843]',
  'from-[#334155] to-[#0F172A]',
];

export function getBrandGradient(name: string): string {
  const key = name.trim().toLowerCase();
  if (BRAND_THEMES[key]) return BRAND_THEMES[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % FALLBACK_GRADIENTS.length;
  return FALLBACK_GRADIENTS[Math.abs(hash)];
}

