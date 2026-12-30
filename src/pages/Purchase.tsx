import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Lock, Plus, Search, Trash2, XCircle } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { cancelPurchaseBill, deletePurchaseWithAudit, savePurchaseBill } from '../lib/erp-data';
import { formatDisplayDate, formatINR, todayISO } from '../lib/format';
import ExcelImportModal from '../components/ExcelImportModal';
import AdminOtpModal from '../components/AdminOtpModal';
import type { Purchase, PurchaseItem, PurchasePaymentStatus } from '../types/erp';

export default function PurchasePage() {
  const { user, settings, parties, products, branches, writeBranch, purchases, isManagerView, activeManagerStaff, actorName, actorRole, notify } = useErp();
  const suppliers = useMemo(() => parties.filter((p) => p.partyType === 'SUPPLIER'), [parties]);
  const canPurchase = !isManagerView || activeManagerStaff?.canPurchase !== false;

  const [billNo, setBillNo] = useState(`PUR-${100 + purchases.length + 1}`);
  const [supplierId, setSupplierId] = useState('');
  const [branchId, setBranchId] = useState(writeBranch?.id || '');
  const [date, setDate] = useState(todayISO());
  const [paidAmount, setPaidAmount] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [barcodeScan, setBarcodeScan] = useState('');
  const [qty, setQty] = useState(10);
  const [rate, setRate] = useState(0);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [notes, setNotes] = useState('');
  const [excelOpen, setExcelOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [otpDeletePurchase, setOtpDeletePurchase] = useState<Purchase | null>(null);

  useEffect(() => {
    if (!branchId && (writeBranch?.id || branches[0]?.id)) {
      setBranchId(writeBranch?.id || branches[0]?.id || '');
    }
  }, [branchId, writeBranch, branches]);

  const selectedProduct = products.find((p) => p.id === selectedProductId);

  const handleAddLine = () => {
    if (!selectedProduct) return;
    const lineRate = rate > 0 ? rate : selectedProduct.purchaseRate;
    const amount = Math.round(qty * lineRate * 100) / 100;
    setItems((prev) => [
      ...prev,
      {
        productId: selectedProduct.id,
        barcode: selectedProduct.barcode,
        name: selectedProduct.name,
        qty,
        rate: lineRate,
        gstPercent: selectedProduct.gstPercent,
        amount,
      },
    ]);
    setSelectedProductId('');
    setQty(10);
    setRate(0);
  };

  const subtotal = items.reduce((s, i) => s + i.amount, 0);
  const gstAmount = Math.round(items.reduce((s, i) => s + (i.amount * i.gstPercent) / 100, 0) * 100) / 100;
  const totalAmount = Math.round(subtotal + gstAmount);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const branch = branches.find((b) => b.id === (branchId || writeBranch?.id));
    const supplier = suppliers.find((s) => s.id === supplierId);
    if (!branch) {
      notify('Select a destination branch', 'error');
      return;
    }
    if (!supplier) {
      notify('Select a supplier', 'error');
      return;
    }
    if (items.length === 0) {
      notify('Add at least one item to the purchase bill', 'error');
      return;
    }
    setSaving(true);
    try {
      const paid = Math.max(0, Math.min(totalAmount, Number(paidAmount) || 0));
      const paymentStatus: PurchasePaymentStatus =
        paid >= totalAmount ? 'PAID' : paid > 0 ? 'PARTIAL' : 'DUE';
      await savePurchaseBill(user.uid, {
        billNo: billNo.trim() || `PUR-${Date.now().toString().slice(-4)}`,
        supplierId: supplier.id,
        supplierName: supplier.name,
        branchId: branch.id,
        branchName: branch.name,
        date,
        itemsCount: items.reduce((s, i) => s + i.qty, 0),
        subtotal,
        gstAmount,
        totalAmount,
        paidAmount: paid,
        paymentStatus,
        items,
        notes: notes.trim(),
      });
      setItems([]);
      setPaidAmount(0);
      setNotes('');
      setBillNo(`PUR-${100 + purchases.length + 2}`);
      notify('Purchase bill saved & stock updated');
    } catch {
      notify('Could not save purchase bill', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelPurchase = async (p: Purchase) => {
    if (!user || p.paymentStatus === 'CANCELLED') return;
    try {
      await cancelPurchaseBill(user.uid, p, { name: actorName, role: actorRole });
      notify(`Purchase ${p.billNo} cancelled (stock reversed, record preserved)`, 'info');
    } catch {
      notify('Could not cancel purchase', 'error');
    }
  };

  if (!canPurchase) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <Lock className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">Purchase Entry Restricted</h2>
        <p className="text-xs text-slate-500">
          Admin has disabled purchase entry for {activeManagerStaff?.name || 'this Shop Manager'}. Switch to Admin or enable permission in Settings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">New Purchase Inward Bill</h2>
            <span className="text-xs text-slate-500">Auto-increments branch stock, stock_ledger &amp; supplier ledger. Finalized bills cannot be deleted.</span>
          </div>
          <button
            type="button"
            onClick={() => setExcelOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel Purchase Upload
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Bill No</span>
            <input value={billNo} onChange={(e) => setBillNo(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Supplier *</span>
            <select required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
              <option value="">Select supplier</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Inward Branch *</span>
            <select disabled={isManagerView} value={isManagerView && writeBranch ? writeBranch.id : branchId || writeBranch?.id || ''} onChange={(e) => setBranchId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Bill Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          </label>
        </div>

        {/* Add item row */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-end gap-3 text-xs">
          <label className="w-44 space-y-1">
            <span className="font-semibold text-slate-700">Scan Barcode</span>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={barcodeScan}
                onChange={(e) => setBarcodeScan(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && barcodeScan.trim()) {
                    e.preventDefault();
                    const q = barcodeScan.trim().toLowerCase();
                    const found = products.find((p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q || p.name.toLowerCase().includes(q));
                    if (found) {
                      setSelectedProductId(found.id);
                      setRate(found.purchaseRate);
                      setBarcodeScan('');
                    } else {
                      notify('Product not found', 'error');
                    }
                  }
                }}
                placeholder="Scan & Enter..."
                className="w-full pl-8 pr-2 py-2 border border-slate-300 rounded-lg bg-white font-mono"
              />
            </div>
          </label>
          <label className="flex-1 min-w-[200px] space-y-1">
            <span className="font-semibold text-slate-700">Product</span>
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                const p = products.find((x) => x.id === e.target.value);
                if (p) setRate(p.purchaseRate);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Choose product SKU</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.barcode})
                </option>
              ))}
            </select>
          </label>
          <label className="w-24 space-y-1">
            <span className="font-semibold text-slate-700">Qty</span>
            <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value) || 1)} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums bg-white" />
          </label>
          <label className="w-28 space-y-1">
            <span className="font-semibold text-slate-700">Rate (₹)</span>
            <input type="number" min={0} value={rate} onChange={(e) => setRate(Number(e.target.value) || 0)} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums bg-white" />
          </label>
          <button
            type="button"
            onClick={handleAddLine}
            disabled={!selectedProductId}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 disabled:opacity-40 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Line
          </button>
        </div>

        {items.length > 0 && (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Item</th>
                  <th className="px-3 py-2 text-right font-semibold">Qty</th>
                  <th className="px-3 py-2 text-right font-semibold">Rate</th>
                  <th className="px-3 py-2 text-right font-semibold">GST %</th>
                  <th className="px-3 py-2 text-right font-semibold">Taxable</th>
                  <th className="px-3 py-2 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2 font-medium text-slate-900">{item.name}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{item.qty}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(item.rate)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{item.gstPercent}%</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(item.amount)}</td>
                    <td className="px-3 py-2 text-right">
                      <button type="button" onClick={() => setItems((p) => p.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-red-600 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-end gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Paid Now (₹)</span>
              <input type="number" min={0} value={paidAmount} onChange={(e) => setPaidAmount(Number(e.target.value) || 0)} className="w-32 px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Notes</span>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Transport / LR no." className="w-56 px-3 py-2 border border-slate-300 rounded-lg" />
            </label>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right tabular-nums text-xs">
              <div className="text-slate-500">Taxable {formatINR(subtotal)} + GST {formatINR(gstAmount, true)}</div>
              <div className="text-lg font-extrabold text-slate-900">Total: {formatINR(totalAmount)}</div>
            </div>
            <button type="submit" disabled={saving || items.length === 0} className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-lg cursor-pointer">
              {saving ? 'Saving...' : 'Save Purchase Bill'}
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-900">Purchase History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left font-semibold">Bill No</th>
                <th className="px-3 py-2.5 text-left font-semibold">Supplier</th>
                <th className="px-3 py-2.5 text-left font-semibold">Branch</th>
                <th className="px-3 py-2.5 text-left font-semibold">Date</th>
                <th className="px-3 py-2.5 text-right font-semibold">Pcs</th>
                <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                <th className="px-3 py-2.5 text-right font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    No purchase bills recorded yet.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p.id} className={`hover:bg-slate-50 ${p.paymentStatus === 'CANCELLED' ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">{p.billNo}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-800">{p.supplierName}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">{p.branchName}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-500 tabular-nums">{formatDisplayDate(p.date)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-xs">{p.itemsCount}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums">{formatINR(p.totalAmount)}</td>
                    <td className={`px-3 py-2.5 text-right text-xs font-semibold ${p.paymentStatus === 'PAID' ? 'text-emerald-700' : p.paymentStatus === 'PARTIAL' ? 'text-amber-700' : p.paymentStatus === 'CANCELLED' ? 'text-slate-500 line-through' : 'text-red-700'}`}>
                      {p.paymentStatus}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs">
                      <div className="inline-flex items-center gap-1.5">
                        {p.paymentStatus !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => handleCancelPurchase(p)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-amber-700 hover:bg-amber-50 font-semibold cursor-pointer"
                            title="Cancel bill (reverses stock, keeps record)"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOtpDeletePurchase(p)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-red-700 hover:bg-red-50 font-semibold cursor-pointer"
                          title="Delete purchase bill (requires Admin OTP)"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {excelOpen && (
        <ExcelImportModal initialMode="PURCHASE" onClose={() => setExcelOpen(false)} />
      )}

      {otpDeletePurchase && (
        <AdminOtpModal
          targetType="PURCHASE"
          refNo={otpDeletePurchase.billNo}
          targetLabel={`${otpDeletePurchase.supplierName} · ${formatINR(otpDeletePurchase.totalAmount)} · ${otpDeletePurchase.itemsCount} pcs`}
          onVerified={async () => {
            if (!user) return;
            await deletePurchaseWithAudit(
              user.uid,
              otpDeletePurchase,
              { name: actorName, role: actorRole },
              settings?.adminEmails || user.email || ''
            );
            notify(`Purchase bill ${otpDeletePurchase.billNo} deleted & stock reversed`, 'info');
          }}
          onClose={() => setOtpDeletePurchase(null)}
        />
      )}
    </div>
  );
}
