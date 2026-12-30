import { useMemo, useState } from 'react';
import { Plus, Tag, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { removeDoc, saveBrand } from '../lib/erp-data';
import { formatINR, getBrandGradient, getBrandInitials, todayISO } from '../lib/format';

export default function Brands() {
  const { user, brands, products, offers, isManagerView, notify } = useErp();
  const today = todayISO();

  const [brandName, setBrandName] = useState('');
  const [catName, setCatName] = useState('');
  const [catHsn, setCatHsn] = useState('');
  const [catGst, setCatGst] = useState(5);
  const [savingBrand, setSavingBrand] = useState(false);
  const [savingCat, setSavingCat] = useState(false);

  const brandItems = useMemo(
    () => brands.filter((b) => b.kind === 'BRAND').sort((a, b) => a.name.localeCompare(b.name)),
    [brands]
  );

  const categoryItems = useMemo(
    () => brands.filter((b) => b.kind === 'CATEGORY').sort((a, b) => a.name.localeCompare(b.name)),
    [brands]
  );

  const liveOffers = useMemo(
    () => offers.filter((o) => o.isActive && (!o.validTo || o.validTo >= today)),
    [offers, today]
  );

  const handleAddBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !brandName.trim()) return;
    setSavingBrand(true);
    try {
      await saveBrand(user.uid, {
        name: brandName.trim(),
        kind: 'BRAND',
        defaultGstPercent: 5,
        hsn: '',
        description: '',
        isActive: true,
      });
      setBrandName('');
      notify('Brand added to showroom wall');
    } catch {
      notify('Could not add brand', 'error');
    } finally {
      setSavingBrand(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !catName.trim()) return;
    setSavingCat(true);
    try {
      await saveBrand(user.uid, {
        name: catName.trim(),
        kind: 'CATEGORY',
        defaultGstPercent: Number(catGst) || 5,
        hsn: catHsn.trim(),
        description: '',
        isActive: true,
      });
      setCatName('');
      setCatHsn('');
      notify('Category added');
    } catch {
      notify('Could not add category', 'error');
    } finally {
      setSavingCat(false);
    }
  };

  const getOfferBadge = (discountType: string, value: number) => {
    if (discountType === 'PERCENT') return `${value}% OFF`;
    if (discountType === 'B2G1') return 'BUY 2 GET 1 FREE';
    if (discountType === 'COMBO') return `ANY 2 @ RS ${value}`;
    return `RS ${value} OFF`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Brands &amp; Categories</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Your showroom&apos;s brand wall — stock, MRP value and live offers per brand. Category carries default HSN and GST %.
        </p>
      </div>

      {/* Color-Coded Brand Wall Grid (4 columns matching screenshot) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {brandItems.map((brand) => {
          const matching = products.filter(
            (p) => (p.brandName || '').toLowerCase() === brand.name.toLowerCase()
          );
          const totalPcs = matching.reduce((s, p) => s + Math.max(0, p.totalStock), 0);
          const mrpValue = matching.reduce((s, p) => s + Math.max(0, p.totalStock) * p.mrp, 0);
          const brandOffer = liveOffers.find(
            (o) => (o.brandName || '').toLowerCase() === brand.name.toLowerCase()
          );
          const gradient = getBrandGradient(brand.name);
          const initials = getBrandInitials(brand.name);

          return (
            <div
              key={brand.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className={`bg-gradient-to-br ${gradient} text-white px-4 py-4 relative h-24 flex flex-col justify-between overflow-hidden`}>
                <div className="flex items-start justify-between gap-2 z-10">
                  <div className="font-display font-extrabold text-sm tracking-wide uppercase truncate">
                    {brand.name}
                  </div>
                  {brandOffer ? (
                    <span className="text-[9px] font-bold bg-emerald-500 text-white px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                      {getOfferBadge(brandOffer.discountType, brandOffer.discountValue)}
                    </span>
                  ) : !isManagerView ? (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        await removeDoc(user.uid, 'brands', brand.id);
                        notify(`Removed ${brand.name}`, 'info');
                      }}
                      className="text-white/40 hover:text-white cursor-pointer"
                      title="Delete brand"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
                <div className="text-[11px] text-white/75 z-10 tabular-nums">
                  {matching.length} variants
                </div>
                <div className="pointer-events-none select-none absolute right-3 bottom-1 font-display font-black text-4xl text-white/20 tracking-tighter">
                  {initials}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div>
                    <div className="text-lg font-extrabold text-slate-900 tabular-nums">{totalPcs}</div>
                    <div className="text-[10px] font-semibold tracking-wider text-slate-400">PCS</div>
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-slate-900 tabular-nums">{formatINR(mrpValue)}</div>
                    <div className="text-[10px] font-semibold tracking-wider text-slate-400">MRP VALUE</div>
                  </div>
                </div>
                {brandOffer && (
                  <div className="pt-2 border-t border-slate-100 text-[11px] font-medium text-emerald-700 inline-flex items-center gap-1 truncate">
                    <Tag className="w-3 h-3 shrink-0" />
                    <span className="truncate">{brandOffer.title}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Inline Dashed Add Brand Card (Admin only) */}
        {!isManagerView && (
          <form
            onSubmit={handleAddBrand}
            className="border-2 border-dashed border-slate-300 bg-white/70 rounded-xl p-5 flex flex-col justify-center gap-2.5 min-h-[190px]"
          >
            <div className="text-xs font-bold text-slate-800">Add a brand</div>
            <input
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Brand name"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
            <button
              type="submit"
              disabled={savingBrand}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingBrand ? 'Adding...' : 'Add Brand'}
            </button>
          </form>
        )}
      </section>

      {/* Categories Section matching screenshot */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Categories ({categoryItems.length})</h2>
          {!isManagerView && (
            <form onSubmit={handleAddCategory} className="flex flex-wrap items-center gap-2 text-xs">
              <input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category"
                className="px-3 py-2 border border-slate-300 rounded-lg w-48 focus:outline-none focus:border-[#0284C7]"
              />
              <input
                value={catHsn}
                onChange={(e) => setCatHsn(e.target.value)}
                placeholder="HSN"
                className="px-3 py-2 border border-slate-300 rounded-lg w-28 font-mono focus:outline-none focus:border-[#0284C7]"
              />
              <input
                type="number"
                min={0}
                max={28}
                value={catGst}
                onChange={(e) => setCatGst(Number(e.target.value))}
                placeholder="GST %"
                className="px-3 py-2 border border-slate-300 rounded-lg w-20 tabular-nums focus:outline-none focus:border-[#0284C7]"
              />
              <button
                type="submit"
                disabled={savingCat}
                className="px-4 py-2 font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer"
              >
                Add
              </button>
            </form>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
              <tr>
                <th className="px-5 py-2.5 text-left font-semibold">CATEGORY</th>
                <th className="px-4 py-2.5 text-left font-semibold">HSN</th>
                <th className="px-4 py-2.5 text-left font-semibold">GST %</th>
                <th className="px-4 py-2.5 text-left font-semibold">VARIANTS</th>
                <th className="px-4 py-2.5 w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {categoryItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No categories added yet.
                  </td>
                </tr>
              ) : (
                categoryItems.map((cat) => {
                  const variantsCount = products.filter(
                    (p) => (p.categoryName || '').toLowerCase() === cat.name.toLowerCase()
                  ).length;
                  return (
                    <tr key={cat.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-semibold text-slate-900">{cat.name}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">{cat.hsn || '—'}</td>
                      <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">{cat.defaultGstPercent}%</td>
                      <td className="px-4 py-3 font-mono text-slate-700 tabular-nums">{variantsCount}</td>
                      <td className="px-4 py-3 text-right">
                        {!isManagerView && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!user) return;
                              await removeDoc(user.uid, 'brands', cat.id);
                              notify(`Deleted ${cat.name}`, 'info');
                            }}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
