import { useMemo, useState } from 'react';
import { Calendar, Gift, IndianRupee, Layers, Pencil, Percent, Plus, Trash2, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { removeDoc, saveOffer } from '../lib/erp-data';
import { todayISO } from '../lib/format';
import type { BrandOffer, OfferDiscountType } from '../types/erp';

const SCHEME_STYLE: Record<
  OfferDiscountType,
  { label: string; gradient: string; icon: React.ComponentType<{ className?: string }> }
> = {
  FLAT: { label: 'BILL ₹ OFF', gradient: 'from-[#F59E0B] to-[#EA580C]', icon: IndianRupee },
  COMBO: { label: 'COMBO PRICE', gradient: 'from-[#7C3AED] to-[#9333EA]', icon: Layers },
  B2G1: { label: 'BUY X GET Y', gradient: 'from-[#E11D48] to-[#BE123C]', icon: Gift },
  PERCENT: { label: 'FLAT % OFF', gradient: 'from-[#0284C7] to-[#2563EB]', icon: Percent },
};

export default function Offers() {
  const { user, offers, brands, isManagerView, notify } = useErp();
  const today = todayISO();
  const nextMonth = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BrandOffer | null>(null);
  const [title, setTitle] = useState('');
  const [brandName, setBrandName] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [discountType, setDiscountType] = useState<OfferDiscountType>('PERCENT');
  const [discountValue, setDiscountValue] = useState(20);
  const [minAmount, setMinAmount] = useState(0);
  const [validFrom, setValidFrom] = useState(today);
  const [validTo, setValidTo] = useState(nextMonth);
  const [saving, setSaving] = useState(false);

  const brandNames = useMemo(() => brands.filter((b) => b.kind === 'BRAND'), [brands]);
  const catNames = useMemo(() => brands.filter((b) => b.kind === 'CATEGORY'), [brands]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setBrandName('');
    setCategoryName('');
    setDiscountType('PERCENT');
    setDiscountValue(20);
    setMinAmount(0);
    setValidFrom(today);
    setValidTo(nextMonth);
    setModalOpen(true);
  };

  const openEdit = (o: BrandOffer) => {
    setEditing(o);
    setTitle(o.title);
    setBrandName(o.brandName || '');
    setCategoryName(o.categoryName || '');
    setDiscountType(o.discountType);
    setDiscountValue(o.discountValue);
    setMinAmount(o.minAmount);
    setValidFrom(o.validFrom);
    setValidTo(o.validTo);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    try {
      await saveOffer(
        user.uid,
        {
          title: title.trim(),
          brandName,
          categoryName,
          discountType,
          discountValue: Number(discountValue) || 0,
          minAmount: Number(minAmount) || 0,
          validFrom,
          validTo,
          isActive: editing ? editing.isActive : true,
        },
        editing?.id
      );
      setModalOpen(false);
      notify(editing ? 'Offer updated' : 'New offer published');
    } catch {
      notify('Could not save offer', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (o: BrandOffer) => {
    if (!user) return;
    await saveOffer(
      user.uid,
      {
        title: o.title,
        brandName: o.brandName || '',
        categoryName: o.categoryName || '',
        discountType: o.discountType,
        discountValue: o.discountValue,
        minAmount: o.minAmount,
        validFrom: o.validFrom,
        validTo: o.validTo,
        isActive: !o.isActive,
      },
      o.id
    );
  };

  const heroHeadline = (o: BrandOffer) => {
    if (o.discountType === 'FLAT') return `Rs ${o.discountValue} off above Rs ${o.minAmount}`;
    if (o.discountType === 'COMBO') return `Any ${Math.max(2, o.minAmount || 2)} @ Rs ${o.discountValue}`;
    if (o.discountType === 'B2G1') return 'Buy 2 Get 1 Free';
    return `${o.discountValue}% OFF`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Brand Offers &amp; Schemes</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live offers apply automatically at POS when a matching brand/category item is scanned. Cashier can remove an offer from the bill.
          </p>
        </div>
        {!isManagerView ? (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Offer
          </button>
        ) : (
          <span className="text-[11px] font-semibold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
            View Only (Admin manages offers)
          </span>
        )}
      </div>

      {offers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-sm text-slate-500">No offers created yet.</p>
          <button type="button" onClick={openNew} className="px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg cursor-pointer">
            Create First Offer
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {offers.map((o) => {
            const style = SCHEME_STYLE[o.discountType] || SCHEME_STYLE.PERCENT;
            const Icon = style.icon;
            const isLive = o.isActive && (!o.validTo || o.validTo >= today);

            return (
              <div key={o.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className={`bg-gradient-to-br ${style.gradient} text-white px-5 py-4 relative`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-bold tracking-widest uppercase text-white/85">
                      {style.label}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isLive ? 'bg-white text-emerald-700' : 'bg-white/25 text-white'}`}>
                      {isLive ? 'LIVE' : 'PAUSED'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <h2 className="font-display text-2xl font-extrabold tracking-tight leading-tight">
                      {heroHeadline(o)}
                    </h2>
                    <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-white/90" />
                    </div>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="text-sm font-bold text-slate-900">{o.title}</div>
                    <div>
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white px-2 py-0.5 rounded">
                        {o.brandName || 'ALL BRANDS'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {o.validFrom === today ? 'Now' : o.validFrom} → {o.validTo || 'No end'} · All branches
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <label className={`inline-flex items-center gap-2 font-medium text-slate-700 ${isManagerView ? 'opacity-60' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        disabled={isManagerView}
                        checked={o.isActive}
                        onChange={() => !isManagerView && toggleActive(o)}
                        className="accent-[#0284C7] w-3.5 h-3.5"
                      />
                      Active
                    </label>
                    {!isManagerView && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(o)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!user) return;
                            await removeDoc(user.uid, 'offers', o.id);
                            notify('Offer deleted', 'info');
                          }}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Delete offer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{editing ? 'Edit Offer' : 'New Offer Scheme'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Offer Title *</span>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Levi's Flat 20% Off" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Scheme Type</span>
                  <select value={discountType} onChange={(e) => setDiscountType(e.target.value as OfferDiscountType)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                    <option value="PERCENT">Flat % Off</option>
                    <option value="FLAT">Bill ₹ Off</option>
                    <option value="B2G1">Buy 2 Get 1 Free</option>
                    <option value="COMBO">Combo Price</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">
                    {discountType === 'PERCENT' ? 'Percent %' : discountType === 'COMBO' ? 'Combo Price ₹' : 'Value'}
                  </span>
                  <input type="number" min={0} value={discountValue} onChange={(e) => setDiscountValue(Number(e.target.value))} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Brand</span>
                  <select value={brandName} onChange={(e) => setBrandName(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                    <option value="">All Brands</option>
                    {brandNames.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Category</span>
                  <select value={categoryName} onChange={(e) => setCategoryName(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                    <option value="">All Categories</option>
                    {catNames.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">
                  {discountType === 'COMBO' ? 'Combo Qty (e.g. 2)' : 'Minimum Amount (₹)'}
                </span>
                <input type="number" min={0} value={minAmount} onChange={(e) => setMinAmount(Number(e.target.value))} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Valid From</span>
                  <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Valid To</span>
                  <input type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg" />
                </label>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg cursor-pointer">
                {saving ? 'Saving...' : 'Save Offer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
