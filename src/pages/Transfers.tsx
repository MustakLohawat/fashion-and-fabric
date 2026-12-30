import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  PackageCheck,
  Search,
  XCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { cancelTransfer, dispatchTransfer, receiveTransfer } from '../lib/erp-data';
import { formatDisplayDate, todayISO } from '../lib/format';
import type { StockTransfer } from '../types/erp';

export default function Transfers() {
  const { user, branches, products, transfers, stockLevels, writeBranch, isManagerView, notify } = useErp();
  const [fromBranchId, setFromBranchId] = useState(writeBranch?.id || branches[0]?.id || '');
  const [toBranchId, setToBranchId] = useState(branches[1]?.id || '');
  const [productQuery, setProductQuery] = useState('');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (branches.length === 0) return;
    const validFrom =
      isManagerView && writeBranch
        ? writeBranch.id
        : branches.some((b) => b.id === fromBranchId)
        ? fromBranchId
        : writeBranch?.id || branches[0].id;
    if (validFrom !== fromBranchId) setFromBranchId(validFrom);

    const hasDifferentTo = branches.some((b) => b.id === toBranchId && b.id !== validFrom);
    if (!hasDifferentTo) {
      const nextTo = branches.find((b) => b.id !== validFrom)?.id || '';
      if (nextTo !== toBranchId) setToBranchId(nextTo);
    }
  }, [branches, writeBranch, isManagerView, fromBranchId, toBranchId]);

  const effectiveFromId = isManagerView && writeBranch ? writeBranch.id : fromBranchId || branches[0]?.id || '';
  const selectedProd = products.find((p) => p.id === productId);

  const matches = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q || productId) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, productQuery, productId]);

  const branchQty = (bId: string, pId: string) =>
    stockLevels.find((s) => s.branchId === bId && s.productId === pId)?.qty ?? 0;

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const fromB = branches.find((b) => b.id === effectiveFromId);
    const toB = branches.find((b) => b.id === (toBranchId || branches.find((x) => x.id !== effectiveFromId)?.id));
    const prod = products.find((p) => p.id === productId);
    if (!fromB || !toB || fromB.id === toB.id) {
      notify('Choose two different branches for transfer', 'error');
      return;
    }
    if (!prod || qty <= 0) {
      notify('Select a product and valid quantity', 'error');
      return;
    }
    setSaving(true);
    try {
      await dispatchTransfer(user.uid, {
        transferNo: `TRF-${100 + transfers.length + 1}`,
        fromBranchId: fromB.id,
        fromBranchName: fromB.name,
        toBranchId: toB.id,
        toBranchName: toB.name,
        productId: prod.id,
        productName: prod.name,
        barcode: prod.barcode,
        qty: Number(qty),
        date: todayISO(),
        notes: notes.trim(),
      });
      setProductId('');
      setProductQuery('');
      setQty(1);
      setNotes('');
      notify(`Dispatched ${qty} of ${prod.name} (In-Transit to ${toB.name})`);
    } catch {
      notify('Transfer dispatch failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReceive = async (t: StockTransfer) => {
    if (!user) return;
    try {
      await receiveTransfer(user.uid, t);
      notify(`Received ${t.qty} of ${t.productName} at ${t.toBranchName}`);
    } catch {
      notify('Could not confirm receipt', 'error');
    }
  };

  const handleCancel = async (t: StockTransfer) => {
    if (!user) return;
    try {
      await cancelTransfer(user.uid, t);
      notify(`Cancelled ${t.transferNo} — stock returned to ${t.fromBranchName}`, 'info');
    } catch {
      notify('Could not cancel transfer', 'error');
    }
  };

  const sortedTransfers = useMemo(
    () => [...transfers].sort((a, b) => (b.date + b.transferNo).localeCompare(a.date + a.transferNo)),
    [transfers]
  );

  const inTransitCount = transfers.filter((t) => t.status === 'IN_TRANSIT').length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <form onSubmit={handleDispatch} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Dispatch Stock Transfer</h2>
          <p className="text-[11px] text-slate-500">Step 1 deducts source stock &amp; marks In-Transit. Destination confirms receipt in Step 2.</p>
        </div>

        <label className="block space-y-1">
          <span className="font-semibold text-slate-700">From Branch {isManagerView ? '(Locked)' : ''}</span>
          <select
            value={effectiveFromId}
            disabled={isManagerView}
            onChange={(e) => setFromBranchId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
          >
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="font-semibold text-slate-700">To Branch</span>
          <select
            value={toBranchId || branches.find((b) => b.id !== effectiveFromId)?.id || ''}
            onChange={(e) => setToBranchId(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
          >
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>

        <div className="space-y-1 relative">
          <span className="font-semibold text-slate-700 block">Product / Barcode Scan *</span>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={selectedProd ? `${selectedProd.name} (${selectedProd.barcode})` : productQuery}
              onChange={(e) => {
                setProductId('');
                setProductQuery(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && productQuery.trim()) {
                  e.preventDefault();
                  const q = productQuery.trim().toLowerCase();
                  const exact = products.find((p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q) || matches[0];
                  if (exact) {
                    setProductId(exact.id);
                    setProductQuery('');
                  } else {
                    notify('No matching product', 'error');
                  }
                }
              }}
              placeholder="Scan barcode or type name..."
              className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          {matches.length > 0 && (
            <div className="absolute left-0 right-0 top-[58px] z-30 bg-white border border-slate-200 rounded-lg shadow-lg divide-y divide-slate-100 max-h-52 overflow-y-auto">
              {matches.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => { setProductId(p.id); setProductQuery(''); }}
                  className="w-full px-3 py-2 text-left hover:bg-sky-50 flex justify-between cursor-pointer"
                >
                  <span className="font-semibold text-slate-900 truncate">{p.name} {p.size}</span>
                  <span className="font-mono text-slate-500 shrink-0 ml-2">stk {branchQty(effectiveFromId, p.id)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="block space-y-1">
          <span className="font-semibold text-slate-700">Quantity</span>
          <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value) || 1)} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
        </label>

        <label className="block space-y-1">
          <span className="font-semibold text-slate-700">Notes</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sent via courier / staff" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
        </label>

        <button
          type="submit"
          disabled={saving || branches.length < 2 || !productId}
          className="w-full py-2.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-lg cursor-pointer"
        >
          {saving ? 'Dispatching...' : 'Dispatch (In-Transit)'}
        </button>
      </form>

      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Transfer Log &amp; Confirmations</h2>
            <p className="text-[11px] text-slate-500">All dispatches &amp; receipts are logged to stock_ledger.</p>
          </div>
          {inTransitCount > 0 && (
            <span className="text-xs font-bold bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-1 rounded-full">
              {inTransitCount} In-Transit
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left font-semibold">Transfer No</th>
                <th className="px-3 py-2.5 text-left font-semibold">Item</th>
                <th className="px-3 py-2.5 text-left font-semibold">Route</th>
                <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                <th className="px-3 py-2.5 text-center font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedTransfers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    No stock transfers yet.
                  </td>
                </tr>
              ) : (
                sortedTransfers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">
                      <div>{t.transferNo}</div>
                      <div className="text-[10px] text-slate-400">{formatDisplayDate(t.date)}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs">
                      <div className="font-semibold text-slate-900">{t.productName}</div>
                      <div className="text-slate-400 font-mono">{t.barcode}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-1.5">
                        {t.fromBranchName}
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        {t.toBranchName}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums">{t.qty}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        t.status === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : t.status === 'IN_TRANSIT'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-500'
                      }`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs">
                      {t.status === 'IN_TRANSIT' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleReceive(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                          >
                            <PackageCheck className="w-3 h-3" /> Receive
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancel(t)}
                            className="p-1 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                            title="Cancel & restore source stock"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <CheckCircle2 className="w-3 h-3" /> Done
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
