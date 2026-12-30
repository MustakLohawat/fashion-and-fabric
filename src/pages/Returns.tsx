import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Barcode,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { approveOrRejectRefund, recordSalesReturn } from '../lib/erp-data';
import { formatDisplayDate, formatINR, todayISO } from '../lib/format';
import type { Product, RefundMode, ReturnType, SalesReturn } from '../types/erp';

export default function Returns() {
  const {
    user,
    settings,
    branches,
    invoices,
    products,
    returns,
    writeBranch,
    isManagerView,
    activeManagerStaff,
    actorName,
    actorRole,
    notify,
  } = useErp();

  const canReturn = !isManagerView || activeManagerStaff?.canReturn !== false;
  const returnDays = settings?.returnDays ?? 15;
  const today = todayISO();

  const [invoiceNo, setInvoiceNo] = useState('');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState(1);
  const [returnType, setReturnType] = useState<ReturnType>('EXCHANGE');
  const [refundMode, setRefundMode] = useState<RefundMode>('CASH');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [reason, setReason] = useState('Size exchange');
  const [saving, setSaving] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // Exchange barcode state (mandatory when returnType === 'EXCHANGE')
  const [exchangeBarcode, setExchangeBarcode] = useState('');
  const [exchangeProduct, setExchangeProduct] = useState<Product | null>(null);
  const [exchangeQty, setExchangeQty] = useState(1);

  const linkedInvoice = useMemo(
    () => invoices.find((i) => i.invoiceNo.toLowerCase() === invoiceNo.trim().toLowerCase()),
    [invoices, invoiceNo]
  );

  const daysSinceBill = useMemo(() => {
    if (!linkedInvoice?.date) return 0;
    const diffMs = new Date(today).getTime() - new Date(linkedInvoice.date).getTime();
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }, [linkedInvoice, today]);

  const isExpired = Boolean(linkedInvoice && daysSinceBill > returnDays);

  const selectedProduct = products.find((p) => p.id === productId);
  const matchedBillItem = linkedInvoice?.items.find((i) => i.productId === productId);
  const unitReturnRate = matchedBillItem
    ? matchedBillItem.qty > 0
      ? matchedBillItem.amount / matchedBillItem.qty
      : matchedBillItem.rate
    : selectedProduct?.salePrice || 0;
  const amount = Math.round(unitReturnRate * qty * 100) / 100;

  const exchangeRate = exchangeProduct ? (exchangeProduct.salePrice || exchangeProduct.mrp) : 0;
  const exchangeTotal = Math.round(exchangeRate * exchangeQty * 100) / 100;
  const exchangeShortfall = returnType === 'EXCHANGE' && exchangeProduct ? Math.max(0, Math.round((amount - exchangeTotal) * 100) / 100) : 0;
  const balancePayable = returnType === 'EXCHANGE' && exchangeProduct ? Math.max(0, Math.round((exchangeTotal - amount) * 100) / 100) : 0;
  const exchangeInvalid =
    returnType === 'EXCHANGE' && (!exchangeProduct || exchangeTotal < amount);

  const visibleReturns = useMemo(
    () =>
      returns
        .filter((r) => !isManagerView || !writeBranch || r.branchId === writeBranch.id)
        .sort((a, b) => {
          const ap = a.approvalStatus === 'PENDING_ADMIN' ? 0 : 1;
          const bp = b.approvalStatus === 'PENDING_ADMIN' ? 0 : 1;
          if (ap !== bp) return ap - bp;
          return (b.date + b.creditNoteNo).localeCompare(a.date + a.creditNoteNo);
        }),
    [returns, isManagerView, writeBranch]
  );

  const pendingRefundCount = useMemo(
    () => visibleReturns.filter((r) => r.approvalStatus === 'PENDING_ADMIN').length,
    [visibleReturns]
  );

  const recentInvoices = useMemo(
    () =>
      invoices
        .filter((i) => i.status !== 'HELD' && (!isManagerView || !writeBranch || i.branchId === writeBranch.id))
        .sort((a, b) => (b.date + b.invoiceNo).localeCompare(a.date + a.invoiceNo))
        .slice(0, 25),
    [invoices, isManagerView, writeBranch]
  );

  const applyInvoiceSelection = (invNo: string) => {
    setInvoiceNo(invNo);
    const inv = invoices.find((i) => i.invoiceNo.toLowerCase() === invNo.trim().toLowerCase());
    if (!inv) return;
    setCustomerName(inv.customerName || '');
    setCustomerPhone(inv.customerPhone || '');
    if (inv.items[0]) setProductId(inv.items[0].productId);
    const diffMs = new Date(today).getTime() - new Date(inv.date).getTime();
    const age = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (age > returnDays) {
      notify(`Return blocked: Invoice is ${age} days old (limit is ${returnDays} days).`, 'error');
    } else {
      notify(`Loaded ${inv.invoiceNo} (${age} days old)`);
    }
  };

  const handleFindInvoice = () => {
    if (!linkedInvoice) {
      notify('Invoice not found', 'error');
      return;
    }
    if (daysSinceBill > returnDays) {
      notify(`Return blocked: Invoice is ${daysSinceBill} days old (limit is ${returnDays} days).`, 'error');
    } else {
      notify(`Loaded ${linkedInvoice.invoiceNo} (${daysSinceBill} days old)`);
    }
    setCustomerName(linkedInvoice.customerName || '');
    setCustomerPhone(linkedInvoice.customerPhone || '');
    if (linkedInvoice.items[0]) setProductId(linkedInvoice.items[0].productId);
  };

  const lookupExchangeBarcode = (code: string) => {
    const q = code.trim().toLowerCase();
    if (!q) {
      setExchangeProduct(null);
      return;
    }
    const found = products.find(
      (p) =>
        p.barcode.toLowerCase() === q ||
        (p.originalBarcode || '').toLowerCase() === q ||
        p.sku.toLowerCase() === q
    );
    if (found) {
      setExchangeProduct(found);
      notify(`Exchange item loaded: ${found.name} (${formatINR(found.salePrice || found.mrp)})`);
    } else {
      setExchangeProduct(null);
      notify(`No product found with barcode "${code.trim()}"`, 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !writeBranch || !selectedProduct) {
      notify('Select a product and ensure a branch is configured', 'error');
      return;
    }
    if (isExpired) {
      notify(`Blocked: Bill exceeds ${returnDays}-day exchange policy.`, 'error');
      return;
    }
    if (returnType === 'EXCHANGE') {
      if (!exchangeProduct) {
        notify('Scan or enter the Exchange Item barcode first.', 'error');
        return;
      }
      if (exchangeTotal < amount) {
        notify(
          `Exchange item must be equal or higher value! Short by ${formatINR(exchangeShortfall)}.`,
          'error'
        );
        return;
      }
    }

    const isPendingApproval = returnType === 'REFUND' && isManagerView;

    setSaving(true);
    try {
      const creditNoteNo = `CN-${300 + returns.length + 1}`;
      await recordSalesReturn(
        user.uid,
        {
          creditNoteNo,
          invoiceNo: invoiceNo.trim().toUpperCase(),
          customerId: linkedInvoice?.customerId || '',
          customerName: customerName.trim() || 'Walk-in Customer',
          customerPhone: customerPhone.trim(),
          branchId: writeBranch.id,
          date: today,
          returnType,
          amount,
          redeemedAmount: isPendingApproval ? 0 : returnType === 'EXCHANGE' || returnType === 'REFUND' ? amount : 0,
          status: isPendingApproval ? 'ACTIVE' : returnType === 'CREDIT_NOTE' ? 'ACTIVE' : 'REDEEMED',
          approvalStatus: isPendingApproval ? 'PENDING_ADMIN' : 'APPROVED',
          ...(returnType === 'REFUND' ? { refundMode } : {}),
          ...(!isPendingApproval && returnType === 'REFUND' ? { approvedBy: actorName, approvedAt: new Date().toISOString() } : {}),
          ...(returnType === 'EXCHANGE' && exchangeProduct
            ? {
                exchangeItems: [
                  {
                    productId: exchangeProduct.id,
                    barcode: exchangeProduct.barcode,
                    name: exchangeProduct.name,
                    qty: exchangeQty,
                    rate: Math.round(exchangeRate * 100) / 100,
                    amount: exchangeTotal,
                  },
                ],
                exchangeAmount: exchangeTotal,
                balancePayable,
              }
            : {}),
          reason: reason.trim(),
          items: [
            {
              productId: selectedProduct.id,
              barcode: selectedProduct.barcode,
              name: selectedProduct.name,
              qty,
              rate: Math.round(unitReturnRate * 100) / 100,
              amount,
            },
          ],
        },
        writeBranch.name,
        linkedInvoice?.id
      );

      setInvoiceNo('');
      setProductId('');
      setQty(1);
      setExchangeBarcode('');
      setExchangeProduct(null);
      setExchangeQty(1);

      if (isPendingApproval) {
        notify(`Refund ${creditNoteNo} sent for Admin Approval (item restocks once approved).`, 'info');
      } else if (returnType === 'EXCHANGE') {
        notify(`Exchange ${creditNoteNo} complete! Old item restocked, new item deducted. Balance payable: ${formatINR(balancePayable)}`);
      } else if (returnType === 'REFUND') {
        notify(`Refund ${creditNoteNo} approved & item restocked (${formatINR(amount)} ${refundMode} out).`);
      } else {
        notify(`Credit Note ${creditNoteNo} issued & item restocked (${formatINR(amount)})`);
      }
    } catch {
      notify('Could not process return', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (ret: SalesReturn, approve: boolean) => {
    if (!user || isManagerView) return;
    setApprovingId(ret.id);
    try {
      const bName = branches.find((b) => b.id === ret.branchId)?.name || writeBranch?.name || 'Main Branch';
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
          ? `Refund ${ret.creditNoteNo} approved! Item restocked & ${formatINR(ret.amount)} recorded as ${ret.refundMode || 'CASH'} OUT.`
          : `Refund ${ret.creditNoteNo} rejected.`,
        approve ? 'success' : 'info'
      );
    } catch {
      notify('Could not update refund decision', 'error');
    } finally {
      setApprovingId(null);
    }
  };

  if (!canReturn) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <Lock className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">Returns / Exchange Restricted</h2>
        <p className="text-xs text-slate-500">
          Admin has disabled sales returns for {activeManagerStaff?.name || 'this Shop Manager'}. Switch to Admin or enable permission in Settings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Return Policy Banner */}
      <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-900">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
          <span className="font-semibold">
            Return Policy: Within <strong>{returnDays} days</strong> · Exchange requires scanning new barcode of <strong>equal or higher value</strong> · Every Return / Exchange / Approved Refund automatically <strong>restocks the item</strong> · Payment Refund requires <strong>Admin Approval</strong>.
          </span>
        </div>
        {pendingRefundCount > 0 && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold shrink-0">
            <Clock className="w-3.5 h-3.5" />
            {pendingRefundCount} Refund Pending Admin
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={handleSave} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-slate-900">Record Return / Exchange / Refund</h2>
          {recentInvoices.length > 0 && (
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Quick-Pick Recent Invoice</span>
              <select
                value={recentInvoices.some((i) => i.invoiceNo === invoiceNo) ? invoiceNo : ''}
                onChange={(e) => {
                  if (e.target.value) applyInvoiceSelection(e.target.value);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs"
              >
                <option value="">Choose recent bill...</option>
                {recentInvoices.map((inv) => (
                  <option key={inv.id} value={inv.invoiceNo}>
                    {inv.invoiceNo} · {inv.customerName || 'Walk-in'} · {formatINR(inv.totalAmount)} ({formatDisplayDate(inv.date)})
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="flex gap-2">
            <input
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
              placeholder="Or type Invoice No (e.g. FFM-00001)"
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
            <button type="button" onClick={handleFindInvoice} className="px-3 py-2 font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
              Find
            </button>
          </div>
          {isExpired && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Bill is {daysSinceBill} days old (exceeds {returnDays}-day limit).
            </div>
          )}

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">Returned Product (Restocks +Qty) *</span>
            <select required value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
              <option value="">Select item</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.size || 'Std'} · {formatINR(p.salePrice)})
                </option>
              ))}
            </select>
          </label>
          {matchedBillItem && (
            <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1.5">
              Using discounted net price paid on {linkedInvoice?.invoiceNo}: <strong>{formatINR(unitReturnRate, true)}</strong> / pc
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Return Qty</span>
              <input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Settlement</span>
              <select value={returnType} onChange={(e) => setReturnType(e.target.value as ReturnType)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                <option value="EXCHANGE">Direct Exchange (Scan)</option>
                <option value="CREDIT_NOTE">Credit Note</option>
                <option value="REFUND">Payment Refund (Admin)</option>
              </select>
            </label>
          </div>

          {/* Exchange barcode scanner section */}
          {returnType === 'EXCHANGE' && (
            <div className="p-3 rounded-lg bg-sky-50/70 border border-sky-200 space-y-2.5">
              <div className="flex items-center gap-1.5 font-bold text-sky-900">
                <Barcode className="w-4 h-4 text-[#0284C7]" />
                <span>Exchange Item Barcode *</span>
              </div>
              <div className="flex gap-1.5">
                <input
                  value={exchangeBarcode}
                  onChange={(e) => setExchangeBarcode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      lookupExchangeBarcode(exchangeBarcode);
                    }
                  }}
                  placeholder="Scan or type new item barcode..."
                  className="flex-1 px-2.5 py-2 border border-sky-300 rounded-lg font-mono bg-white"
                />
                <button
                  type="button"
                  onClick={() => lookupExchangeBarcode(exchangeBarcode)}
                  className="px-3 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold rounded-lg cursor-pointer"
                >
                  Scan
                </button>
              </div>
              <select
                value={exchangeProduct?.id || ''}
                onChange={(e) => {
                  const found = products.find((p) => p.id === e.target.value) || null;
                  setExchangeProduct(found);
                  setExchangeBarcode(found?.barcode || '');
                }}
                className="w-full px-2.5 py-1.5 border border-sky-200 rounded-lg bg-white text-[11px]"
              >
                <option value="">Or pick replacement item manually...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.barcode} · {p.name} ({p.size || 'Std'}) · {formatINR(p.salePrice || p.mrp)}
                  </option>
                ))}
              </select>

              {exchangeProduct && (
                <div className="bg-white border border-sky-200 rounded-lg p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{exchangeProduct.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {exchangeProduct.barcode} · Size {exchangeProduct.size || 'Std'} · {formatINR(exchangeRate)}/pc
                      </div>
                    </div>
                    <input
                      type="number"
                      min={1}
                      value={exchangeQty}
                      onChange={(e) => setExchangeQty(Math.max(1, Number(e.target.value) || 1))}
                      className="w-14 px-2 py-1 border border-slate-300 rounded text-center tabular-nums font-bold"
                    />
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-100 text-[11px]">
                    <span className="text-slate-600">New Item Value</span>
                    <span className="font-extrabold text-slate-900 tabular-nums">{formatINR(exchangeTotal)}</span>
                  </div>
                  {exchangeShortfall > 0 ? (
                    <div className="p-2 rounded bg-red-50 border border-red-200 text-red-700 font-bold text-[11px] flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      Blocked! New item must be equal or higher than {formatINR(amount)} (short by {formatINR(exchangeShortfall)}).
                    </div>
                  ) : (
                    <div className="flex justify-between text-[11px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                      <span>Balance Customer Pays</span>
                      <span className="tabular-nums">{formatINR(balancePayable)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Refund mode + Admin approval notice */}
          {returnType === 'REFUND' && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
              <label className="block space-y-1">
                <span className="font-semibold text-amber-900">Refund Payment Mode</span>
                <select
                  value={refundMode}
                  onChange={(e) => setRefundMode(e.target.value as RefundMode)}
                  className="w-full px-2.5 py-2 border border-amber-300 rounded-lg bg-white"
                >
                  <option value="CASH">Cash Refund</option>
                  <option value="UPI">UPI Refund</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </label>
              <p className="text-[11px] text-amber-900 font-medium">
                {isManagerView
                  ? 'Requires Admin approval before cash/UPI payout & stock return.'
                  : 'As Admin, this refund will be approved immediately, paid out in Accounts, and item restocked.'}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="px-3 py-2 border border-slate-300 rounded-lg" />
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Mobile" className="px-3 py-2 border border-slate-300 rounded-lg font-mono" />
          </div>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for return" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />

          <div className="flex justify-between items-center pt-2 border-t border-slate-100">
            <span className="font-semibold text-slate-600">
              {returnType === 'EXCHANGE' ? 'Return Credit Value' : returnType === 'REFUND' ? 'Refund Amount' : 'Credit Note Value'}
            </span>
            <span className="text-lg font-extrabold text-[#0284C7] tabular-nums">{formatINR(amount)}</span>
          </div>

          <button
            type="submit"
            disabled={saving || !productId || isExpired || exchangeInvalid}
            className="w-full py-2.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            {saving
              ? 'Processing...'
              : returnType === 'REFUND' && isManagerView
              ? 'Send Refund for Admin Approval'
              : returnType === 'REFUND'
              ? 'Approve Refund & Restock'
              : returnType === 'EXCHANGE'
              ? `Complete Exchange (Pay ${formatINR(balancePayable)})`
              : 'Issue Credit Note & Restock'}
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Returns, Exchanges &amp; Refund Approvals</h2>
            <span className="text-xs text-slate-500">{visibleReturns.length} records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Ref / Bill</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Customer &amp; Items</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Type</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Date</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleReturns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      No returns recorded yet. Active credit notes can be redeemed directly inside POS Billing.
                    </td>
                  </tr>
                ) : (
                  visibleReturns.map((r) => {
                    const isPending = r.approvalStatus === 'PENDING_ADMIN';
                    const isRejected = r.approvalStatus === 'REJECTED';
                    return (
                      <tr key={r.id} className={isPending ? 'bg-amber-50/50' : 'hover:bg-slate-50'}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#0284C7]">
                          {r.creditNoteNo}
                          {r.invoiceNo && <div className="text-[11px] text-slate-400">Bill: {r.invoiceNo}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-800">
                          <div className="font-semibold">{r.customerName || 'Walk-in'}</div>
                          <div className="text-[11px] text-slate-500">
                            In: {r.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}
                          </div>
                          {r.exchangeItems && r.exchangeItems.length > 0 && (
                            <div className="text-[11px] text-sky-700 font-medium">
                              Ex: {r.exchangeItems.map((it) => `${it.name} (${it.barcode})`).join(', ')} · Bal {formatINR(r.balancePayable || 0)}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                          <div>{r.returnType.replace('_', ' ')}</div>
                          {r.returnType === 'REFUND' && r.refundMode && (
                            <div className="text-[10px] font-bold text-slate-500">{r.refundMode}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">{formatDisplayDate(r.date)}</td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums">{formatINR(r.amount)}</td>
                        <td className="px-4 py-2.5 text-right text-xs">
                          {isPending ? (
                            !isManagerView ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={approvingId === r.id}
                                  onClick={() => handleDecision(r, true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={approvingId === r.id}
                                  onClick={() => handleDecision(r, false)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-red-200 text-red-700 hover:bg-red-50 font-bold cursor-pointer disabled:opacity-50"
                                >
                                  <XCircle className="w-3.5 h-3.5" /> Reject
                                </button>
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                                <Clock className="w-3 h-3" /> PENDING ADMIN
                              </span>
                            )
                          ) : isRejected ? (
                            <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold text-[10px]">
                              REJECTED
                            </span>
                          ) : (
                            <span className={`font-semibold ${r.status === 'ACTIVE' ? 'text-emerald-700' : 'text-slate-500'}`}>
                              {r.returnType === 'REFUND' ? 'REFUNDED' : r.status}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
