import { useMemo, useState } from 'react';
import { Barcode, Download, FileSpreadsheet, Lock, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { deleteProductWithAudit, saveProduct } from '../lib/erp-data';
import { downloadCSV, formatINR, generateBarcode } from '../lib/format';
import BarcodePrintModal from '../components/BarcodePrintModal';
import ExcelImportModal from '../components/ExcelImportModal';
import AdminOtpModal from '../components/AdminOtpModal';
import type { Product, ProductUnit } from '../types/erp';

const EMPTY_FORM = {
  sku: '',
  barcode: '',
  name: '',
  brandName: '',
  categoryName: '',
  hsn: '6205',
  size: '',
  color: '',
  unit: 'PCS' as ProductUnit,
  purchaseRate: 0,
  mrp: 0,
  salePrice: 0,
  gstPercent: 12,
  minStock: 4,
  totalStock: 0,
};

export default function Products() {
  const { user, settings, products, brands, writeBranch, isManagerView, actorName, actorRole, notify } = useErp();
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [excelOpen, setExcelOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [printProducts, setPrintProducts] = useState<Product[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [otpDeleteProduct, setOtpDeleteProduct] = useState<Product | null>(null);

  const brandList = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of brands) {
      if (b.kind === 'BRAND' && b.name.trim()) map.set(b.name.trim().toLowerCase(), b.name.trim());
    }
    for (const p of products) {
      const n = (p.brandName || '').trim();
      if (n && !map.has(n.toLowerCase())) map.set(n.toLowerCase(), n);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [brands, products]);

  const categoryList = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of brands) {
      if (b.kind === 'CATEGORY' && b.name.trim()) map.set(b.name.trim().toLowerCase(), b.name.trim());
    }
    for (const p of products) {
      const n = (p.categoryName || '').trim();
      if (n && !map.has(n.toLowerCase())) map.set(n.toLowerCase(), n);
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [brands, products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchBrand = !brandFilter || p.brandName === brandFilter;
      const matchCat = !categoryFilter || p.categoryName === categoryFilter;
      const matchText =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.brandName || '').toLowerCase().includes(q);
      return matchBrand && matchCat && matchText;
    });
  }, [products, search, brandFilter, categoryFilter]);

  const allFilteredSelected = filtered.length > 0 && filtered.every((p) => selectedIds.includes(p.id));
  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filtered.some((p) => p.id === id)));
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((p) => p.id)]);
      setSelectedIds(Array.from(merged));
    }
  };
  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const openBulkPrint = () => {
    const chosen = products.filter((p) => selectedIds.includes(p.id));
    if (chosen.length === 0) return;
    setPrintProducts(chosen);
  };

  const openNew = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      sku: `FF-${String(products.length + 101)}`,
      barcode: generateBarcode(100200300 + products.length + 1),
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      sku: p.sku,
      barcode: p.barcode,
      name: p.name,
      brandName: p.brandName || '',
      categoryName: p.categoryName || '',
      hsn: p.hsn || '',
      size: p.size || '',
      color: p.color || '',
      unit: p.unit,
      purchaseRate: p.purchaseRate,
      mrp: p.mrp,
      salePrice: p.salePrice,
      gstPercent: p.gstPercent,
      minStock: p.minStock,
      totalStock: p.totalStock,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.name.trim() || !form.barcode.trim()) {
      notify('Product name and barcode are required', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveProduct(
        user.uid,
        {
          sku: form.sku.trim() || form.barcode.trim(),
          barcode: editing ? editing.barcode : form.barcode.trim(),
          originalBarcode: editing ? (editing.originalBarcode || editing.barcode) : form.barcode.trim(),
          isInternalBarcode: editing ? Boolean(editing.isInternalBarcode) : form.barcode.trim().startsWith('FF'),
          name: form.name.trim(),
          brandName: form.brandName,
          categoryName: form.categoryName,
          hsn: form.hsn.trim(),
          size: form.size.trim(),
          color: form.color.trim(),
          unit: form.unit,
          purchaseRate: Number(form.purchaseRate) || 0,
          mrp: Number(form.mrp) || 0,
          salePrice: Number(form.salePrice) || 0,
          gstPercent: Number(form.gstPercent) || 0,
          minStock: Number(form.minStock) || 0,
          totalStock: Number(form.totalStock) || 0,
        },
        !editing && writeBranch ? { branchId: writeBranch.id, branchName: writeBranch.name } : undefined,
        editing?.id
      );
      notify(editing ? 'Product updated' : 'Product added with barcode');
      setModalOpen(false);
    } catch {
      notify('Could not save product', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (p: Product) => {
    setOtpDeleteProduct(p);
  };

  const handleExport = () => {
    downloadCSV(
      'products-catalog.csv',
      ['SKU', 'Barcode', 'Name', 'Brand', 'Category', 'Size', 'Unit', 'Purchase Rate', 'MRP', 'Sale Price', 'GST %', 'Stock'],
      filtered.map((p) => [
        p.sku, p.barcode, p.name, p.brandName || '', p.categoryName || '', p.size || '', p.unit,
        p.purchaseRate, p.mrp, p.salePrice, p.gstPercent, p.totalStock,
      ])
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, SKU, or barcode..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Brands</option>
            {brandList.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Categories</option>
            {categoryList.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={openBulkPrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0369A1] bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 cursor-pointer whitespace-nowrap"
            >
              <Barcode className="w-3.5 h-3.5" />
              Print Selected Labels ({selectedIds.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setExcelOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel Import
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Product
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="pl-4 pr-2 py-2.5 w-9">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all products"
                    className="rounded border-slate-300 cursor-pointer"
                  />
                </th>
                <th className="px-3 py-2.5 text-left font-semibold">Product</th>
                <th className="px-3 py-2.5 text-left font-semibold">Barcode / SKU</th>
                <th className="px-3 py-2.5 text-left font-semibold">Brand · Category</th>
                <th className="px-3 py-2.5 text-right font-semibold">MRP</th>
                <th className="px-3 py-2.5 text-right font-semibold">Sale Rate</th>
                <th className="px-3 py-2.5 text-right font-semibold">GST</th>
                <th className="px-3 py-2.5 text-right font-semibold">Stock</th>
                <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                    No products found. Click Add Product to create your first barcoded SKU.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className={`hover:bg-slate-50/70 ${selectedIds.includes(p.id) ? 'bg-sky-50/40' : ''}`}>
                    <td className="pl-4 pr-2 py-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelectOne(p.id)}
                        aria-label={`Select ${p.name}`}
                        className="rounded border-slate-300 cursor-pointer"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">
                        {p.size || 'Std'} · {p.color || '—'} · {p.unit}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                      <div>{p.barcode}</div>
                      <div className="text-[11px] text-slate-400">{p.sku}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      <div>{p.brandName || '—'}</div>
                      <div className="text-slate-400">{p.categoryName || '—'}</div>
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs text-slate-500 tabular-nums">
                      {formatINR(p.mrp)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                      {formatINR(p.salePrice)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs text-slate-600 tabular-nums">
                      {p.gstPercent}%
                    </td>
                    <td className={`px-3 py-2.5 text-right font-bold tabular-nums ${p.totalStock <= p.minStock ? 'text-amber-700' : 'text-slate-900'}`}>
                      {p.totalStock}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintProducts([p])}
                          title="Print Barcode Sticker"
                          className="p-1.5 rounded-md text-slate-600 hover:text-[#0284C7] hover:bg-sky-50 cursor-pointer"
                        >
                          <Barcode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          title="Edit Product"
                          className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          title="Delete Product (requires Admin OTP)"
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">{editing ? 'Edit Product' : 'Add Product'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 rounded hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label className="sm:col-span-2 lg:col-span-3 space-y-1">
                <span className="font-semibold text-slate-700">Product Name *</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="e.g. Raymond Linen Formal Shirt"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 flex items-center justify-between">
                  <span>Original Barcode *</span>
                  {editing && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                      <Lock className="w-2.5 h-2.5" /> Locked
                    </span>
                  )}
                </span>
                <div className="flex gap-1.5">
                  <input
                    required
                    readOnly={Boolean(editing)}
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-mono read-only:bg-slate-100 read-only:text-slate-600"
                  />
                  {!editing && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, barcode: generateBarcode(200000000 + Math.floor(Math.random() * 799999999)) })}
                      className="px-2 py-1 text-[10px] font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg cursor-pointer shrink-0"
                      title="Generate Internal Barcode"
                    >
                      Auto
                    </button>
                  )}
                </div>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">SKU Code</span>
                <input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">HSN Code</span>
                <input
                  value={form.hsn}
                  onChange={(e) => setForm({ ...form, hsn: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Brand</span>
                <input
                  list="brand-options"
                  value={form.brandName}
                  onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
                <datalist id="brand-options">
                  {brandList.map((name) => <option key={name} value={name} />)}
                </datalist>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Category</span>
                <input
                  list="cat-options"
                  value={form.categoryName}
                  onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
                <datalist id="cat-options">
                  {categoryList.map((name) => <option key={name} value={name} />)}
                </datalist>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Unit</span>
                <select
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value as ProductUnit })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="PCS">PCS</option>
                  <option value="MTR">MTR</option>
                  <option value="SET">SET</option>
                  <option value="BOX">BOX</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Size</span>
                <input
                  value={form.size}
                  onChange={(e) => setForm({ ...form, size: e.target.value })}
                  placeholder="40 / M / 32"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Color</span>
                <input
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  placeholder="Navy / Ivory"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">GST %</span>
                <select
                  value={form.gstPercent}
                  onChange={(e) => setForm({ ...form, gstPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white tabular-nums"
                >
                  <option value={0}>0%</option>
                  <option value={5}>5%</option>
                  <option value={12}>12%</option>
                  <option value={18}>18%</option>
                </select>
              </label>
              {!isManagerView && (
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Purchase Rate (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={form.purchaseRate}
                    onChange={(e) => setForm({ ...form, purchaseRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                  />
                </label>
              )}
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">MRP (₹)</span>
                <input
                  type="number"
                  min={0}
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Sale Price (₹)</span>
                <input
                  type="number"
                  min={0}
                  value={form.salePrice}
                  onChange={(e) => setForm({ ...form, salePrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Opening Stock</span>
                <input
                  type="number"
                  value={form.totalStock}
                  onChange={(e) => setForm({ ...form, totalStock: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Min Alert Stock</span>
                <input
                  type="number"
                  min={0}
                  value={form.minStock}
                  onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </label>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-lg cursor-pointer">
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {printProducts && (
        <BarcodePrintModal
          products={printProducts}
          settings={settings}
          onClose={() => setPrintProducts(null)}
        />
      )}

      {excelOpen && (
        <ExcelImportModal initialMode="PRODUCTS" onClose={() => setExcelOpen(false)} />
      )}

      {otpDeleteProduct && (
        <AdminOtpModal
          targetType="PRODUCT"
          refNo={otpDeleteProduct.barcode || otpDeleteProduct.sku}
          targetLabel={`${otpDeleteProduct.name} · Size ${otpDeleteProduct.size || 'Std'} · Stock ${otpDeleteProduct.totalStock} pcs`}
          onVerified={async () => {
            if (!user) return;
            await deleteProductWithAudit(
              user.uid,
              otpDeleteProduct,
              { name: actorName, role: actorRole },
              settings?.adminEmails || user.email || ''
            );
            notify(`Deleted "${otpDeleteProduct.name}" after Admin OTP verification`, 'info');
          }}
          onClose={() => setOtpDeleteProduct(null)}
        />
      )}
    </div>
  );
}
