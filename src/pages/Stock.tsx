import { useEffect, useMemo, useState } from 'react';
import { Download, Printer, RotateCcw, Search } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { adjustBranchStock } from '../lib/erp-data';
import { exportRowsToExcel } from '../lib/excel';
import { formatDisplayDate, formatINR } from '../lib/format';

type StockStatusFilter = 'ALL' | 'IN_STOCK' | 'LOW' | 'OUT';

const DEFAULT_MOVE_TYPES = [
  'SALE',
  'BILL_MODIFY',
  'PURCHASE',
  'PURCHASE_CANCEL',
  'RETURN',
  'ADJUST',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'TRANSFER_CANCEL',
  'IMPORT',
];

export default function Stock() {
  const { user, branches, brands, activeBranchId, products, stockLevels, stockLedger, isManagerView, notify } = useErp();
  const [tab, setTab] = useState<'STOCK' | 'LEDGER'>('STOCK');
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState(activeBranchId || '');
  const [brandFilter, setBrandFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>('ALL');
  const [moveTypeFilter, setMoveTypeFilter] = useState('ALL');
  const [adjustingKey, setAdjustingKey] = useState<string | null>(null);
  const [draftQty, setDraftQty] = useState<number>(0);

  useEffect(() => {
    if (isManagerView) {
      setBranchFilter(activeBranchId || branches[0]?.id || '');
    } else {
      setBranchFilter(activeBranchId || '');
    }
  }, [isManagerView, activeBranchId, branches]);

  const effectiveBranchId = isManagerView
    ? (activeBranchId || branches[0]?.id || '')
    : branchFilter;

  const selectedBranch = useMemo(
    () => (effectiveBranchId ? branches.find((b) => b.id === effectiveBranchId) || null : null),
    [branches, effectiveBranchId]
  );

  // Combine master brands + any custom brandName used on products so dropdown never misses options
  const brandOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of brands) {
      if (b.kind === 'BRAND' && b.name.trim()) {
        map.set(b.name.trim().toLowerCase(), b.name.trim());
      }
    }
    for (const p of products) {
      const name = (p.brandName || '').trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [brands, products]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of brands) {
      if (b.kind === 'CATEGORY' && b.name.trim()) {
        map.set(b.name.trim().toLowerCase(), b.name.trim());
      }
    }
    for (const p of products) {
      const name = (p.categoryName || '').trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), name);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [brands, products]);

  const moveTypeOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_MOVE_TYPES);
    for (const entry of stockLedger) {
      if (entry.moveType) set.add(entry.moveType);
    }
    return Array.from(set).sort();
  }, [stockLedger]);

  const stockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of stockLevels) {
      map.set(`${s.branchId}__${s.productId}`, s.qty);
    }
    return map;
  }, [stockLevels]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .map((p) => {
        const effectiveQty = selectedBranch
          ? (stockMap.get(`${selectedBranch.id}__${p.id}`) ?? 0)
          : p.totalStock;
        return {
          product: p,
          effectiveQty,
          stockValue: effectiveQty * p.purchaseRate,
          mrpValue: effectiveQty * p.mrp,
        };
      })
      .filter(({ product: p, effectiveQty }) => {
        if (brandFilter && (p.brandName || '').toLowerCase() !== brandFilter.toLowerCase()) return false;
        if (categoryFilter && (p.categoryName || '').toLowerCase() !== categoryFilter.toLowerCase()) return false;
        if (statusFilter === 'IN_STOCK' && effectiveQty <= p.minStock) return false;
        if (statusFilter === 'LOW' && !(effectiveQty > 0 && effectiveQty <= p.minStock)) return false;
        if (statusFilter === 'OUT' && effectiveQty > 0) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.brandName || '').toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q) ||
          (p.size || '').toLowerCase().includes(q) ||
          (p.color || '').toLowerCase().includes(q)
        );
      });
  }, [products, search, brandFilter, categoryFilter, statusFilter, selectedBranch, stockMap]);

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...stockLedger]
      .filter((e) => {
        if (selectedBranch && e.branchId !== selectedBranch.id) return false;
        if (moveTypeFilter !== 'ALL' && e.moveType !== moveTypeFilter) return false;
        if (brandFilter || categoryFilter) {
          const prod = products.find((p) => p.id === e.productId);
          if (brandFilter && (prod?.brandName || '').toLowerCase() !== brandFilter.toLowerCase()) return false;
          if (categoryFilter && (prod?.categoryName || '').toLowerCase() !== categoryFilter.toLowerCase()) return false;
        }
        if (!q) return true;
        return (
          e.productName.toLowerCase().includes(q) ||
          (e.barcode || '').toLowerCase().includes(q) ||
          e.refNo.toLowerCase().includes(q) ||
          e.moveType.toLowerCase().includes(q) ||
          (e.notes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.date + b.refNo).localeCompare(a.date + a.refNo));
  }, [stockLedger, search, brandFilter, categoryFilter, moveTypeFilter, selectedBranch, products]);

  const totalPcs = rows.reduce((s, r) => s + r.effectiveQty, 0);
  const totalCostValue = rows.reduce((s, r) => s + r.stockValue, 0);
  const totalMrpValue = rows.reduce((s, r) => s + r.mrpValue, 0);

  const visibleBranches = selectedBranch ? [selectedBranch] : branches;
  const hasActiveFilters = Boolean(
    search.trim() ||
      brandFilter ||
      categoryFilter ||
      statusFilter !== 'ALL' ||
      moveTypeFilter !== 'ALL' ||
      (!isManagerView && branchFilter !== (activeBranchId || ''))
  );

  const handleResetFilters = () => {
    setSearch('');
    setBrandFilter('');
    setCategoryFilter('');
    setStatusFilter('ALL');
    setMoveTypeFilter('ALL');
    if (!isManagerView) setBranchFilter(activeBranchId || '');
  };

  const handleSaveAdjust = async (productId: string, currentQty: number) => {
    if (!user || !selectedBranch) {
      notify('Select a specific branch to adjust stock', 'error');
      return;
    }
    const cleanQty = Math.max(0, Math.round(Number(draftQty) || 0));
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    try {
      await adjustBranchStock(
        user.uid,
        { id: selectedBranch.id, name: selectedBranch.name },
        { id: prod.id, name: prod.name, barcode: prod.barcode, minStock: prod.minStock },
        cleanQty,
        cleanQty - currentQty
      );
      setAdjustingKey(null);
      notify(`Updated ${prod.name} (${selectedBranch.name}) stock to ${cleanQty} & logged`);
    } catch {
      notify('Could not adjust stock', 'error');
    }
  };

  const handleExportExcel = () => {
    if (tab === 'STOCK') {
      const headers = [
        'Product',
        'Brand',
        'Category',
        'Size',
        'Colour',
        'Barcode',
        ...visibleBranches.map((b) => b.name),
        selectedBranch ? `${selectedBranch.name} Qty` : 'Total Qty',
        'MRP Value',
        ...(isManagerView ? [] : ['Cost Value']),
      ];
      const dataRows = rows.map(({ product: p, effectiveQty, stockValue, mrpValue }) => [
        p.name,
        p.brandName || '',
        p.categoryName || '',
        p.size || '',
        p.color || '',
        p.barcode,
        ...visibleBranches.map((b) => stockMap.get(`${b.id}__${p.id}`) ?? 0),
        effectiveQty,
        mrpValue,
        ...(isManagerView ? [] : [stockValue]),
      ]);
      dataRows.push([
        'TOTAL',
        brandFilter || 'All Brands',
        categoryFilter || 'All Categories',
        '',
        '',
        '',
        ...visibleBranches.map((b) => rows.reduce((s, r) => s + (stockMap.get(`${b.id}__${r.product.id}`) ?? 0), 0)),
        totalPcs,
        totalMrpValue,
        ...(isManagerView ? [] : [totalCostValue]),
      ]);
      exportRowsToExcel('FF_Stock_List.xlsx', 'Stock_List', headers, dataRows);
    } else {
      const headers = ['Date', 'Ref No', 'Type', 'Branch', 'Product', 'Barcode', 'Qty Delta', 'Notes'];
      const dataRows = filteredLedger.map((e) => [
        e.date,
        e.refNo,
        e.moveType,
        e.branchName || '',
        e.productName,
        e.barcode || '',
        e.qtyDelta,
        e.notes || '',
      ]);
      const netDelta = filteredLedger.reduce((s, e) => s + e.qtyDelta, 0);
      dataRows.push(['TOTAL', '', '', '', `${filteredLedger.length} entries`, '', netDelta, '']);
      exportRowsToExcel('FF_Stock_Ledger.xlsx', 'Stock_Ledger', headers, dataRows);
    }
    notify('Exported Excel (.xlsx) with TOTAL row');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('STOCK')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'STOCK' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Stock List ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('LEDGER')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === 'LEDGER' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            Stock Ledger ({filteredLedger.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'STOCK' ? 'Search SKU, barcode, size, color...' : 'Search ref no, product, notes...'}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <select
            aria-label="Filter by branch"
            value={effectiveBranchId}
            disabled={isManagerView}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setAdjustingKey(null);
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-600 focus:outline-none focus:border-[#0284C7]"
          >
            {!isManagerView && <option value="">All Branches</option>}
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}{isManagerView ? ' (Locked)' : ''}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0284C7]"
          >
            <option value="">All Brands ({brandOptions.length})</option>
            {brandOptions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0284C7]"
          >
            <option value="">All Categories ({categoryOptions.length})</option>
            {categoryOptions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>

          {tab === 'STOCK' ? (
            <select
              aria-label="Filter by stock status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StockStatusFilter)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0284C7]"
            >
              <option value="ALL">All Status</option>
              <option value="IN_STOCK">In Stock (Healthy)</option>
              <option value="LOW">Low Stock</option>
              <option value="OUT">Out of Stock</option>
            </select>
          ) : (
            <select
              aria-label="Filter by move type"
              value={moveTypeFilter}
              onChange={(e) => setMoveTypeFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0284C7]"
            >
              <option value="ALL">All Move Types</option>
              {moveTypeOptions.map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
          <span>
            Showing: <strong className="text-slate-900">{selectedBranch ? selectedBranch.name : 'All Branches'}</strong>
            {tab === 'STOCK' && !selectedBranch && (
              <span className="ml-2 text-slate-400">· Select a specific branch to adjust stock</span>
            )}
          </span>
          <div>
            {tab === 'STOCK' ? (
              <>
                <strong className="text-slate-900">{totalPcs}</strong> pcs · MRP <strong className="text-slate-900">{formatINR(totalMrpValue)}</strong>
                {!isManagerView && (
                  <> · Cost <strong className="text-slate-900">{formatINR(totalCostValue)}</strong></>
                )}
              </>
            ) : (
              <>{filteredLedger.length} ledger movement(s)</>
            )}
          </div>
        </div>
      </div>

      {tab === 'STOCK' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Product / Barcode</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Brand · Category</th>
                  {!selectedBranch &&
                    visibleBranches.map((b) => (
                      <th key={b.id} className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                        {b.name}
                      </th>
                    ))}
                  <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                    {selectedBranch ? `${selectedBranch.name} Qty` : 'Total'}
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">Status</th>
                  {!isManagerView && <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">Cost Value</th>}
                  <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                    Adjust {selectedBranch ? `(${selectedBranch.code})` : ''}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5 + (!selectedBranch ? visibleBranches.length : 0) + (isManagerView ? 0 : 1)}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      No matching stock records. Try changing filters or clicking Reset.
                    </td>
                  </tr>
                ) : (
                  rows.map(({ product: p, effectiveQty, stockValue }) => {
                    const selQty = selectedBranch
                      ? (stockMap.get(`${selectedBranch.id}__${p.id}`) ?? 0)
                      : effectiveQty;
                    const isEditing = adjustingKey === p.id;
                    const statusBadge =
                      effectiveQty <= 0
                        ? { label: 'OUT', cls: 'bg-red-50 text-red-700 border-red-200' }
                        : effectiveQty <= p.minStock
                        ? { label: 'LOW', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
                        : { label: 'OK', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {p.barcode} · {p.size || 'Std'} / {p.color || '—'} · Min {p.minStock}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          <div className="font-medium text-slate-800">{p.brandName || '—'}</div>
                          <div className="text-[11px] text-slate-400">{p.categoryName || '—'}</div>
                        </td>
                        {!selectedBranch &&
                          visibleBranches.map((b) => {
                            const q = stockMap.get(`${b.id}__${p.id}`) ?? 0;
                            return (
                              <td
                                key={b.id}
                                className={`px-3 py-2.5 text-right text-xs tabular-nums ${
                                  q <= 0 ? 'text-red-600 font-semibold' : q <= p.minStock ? 'text-amber-700 font-semibold' : 'text-slate-700'
                                }`}
                              >
                                {q}
                              </td>
                            );
                          })}
                        <td
                          className={`px-3 py-2.5 text-right font-bold tabular-nums ${
                            effectiveQty <= 0 ? 'text-red-600' : effectiveQty <= p.minStock ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {effectiveQty}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`inline-block px-2 py-0.5 text-[10px] font-bold border rounded-full ${statusBadge.cls}`}>
                            {statusBadge.label}
                          </span>
                        </td>
                        {!isManagerView && (
                          <td className="px-3 py-2.5 text-right text-xs text-slate-600 tabular-nums">
                            {formatINR(stockValue)}
                          </td>
                        )}
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          {selectedBranch ? (
                            isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={draftQty}
                                  onChange={(e) => setDraftQty(Math.max(0, Number(e.target.value) || 0))}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveAdjust(p.id, selQty);
                                    if (e.key === 'Escape') setAdjustingKey(null);
                                  }}
                                  autoFocus
                                  className="w-16 px-2 py-1 border border-slate-300 rounded text-xs text-right tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveAdjust(p.id, selQty)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAdjustingKey(null)}
                                  className="px-2 py-1 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustingKey(p.id);
                                  setDraftQty(selQty);
                                }}
                                className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] cursor-pointer"
                              >
                                Set qty
                              </button>
                            )
                          ) : (
                            <span className="text-[11px] text-slate-400">Pick branch</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {rows.length > 0 && (
                <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-xs font-bold tabular-nums">
                  <tr>
                    <td className="px-4 py-2.5" colSpan={2}>TOTAL ({rows.length} variants)</td>
                    {!selectedBranch &&
                      visibleBranches.map((b) => (
                        <td key={b.id} className="px-3 py-2.5 text-right">
                          {rows.reduce((s, r) => s + (stockMap.get(`${b.id}__${r.product.id}`) ?? 0), 0)}
                        </td>
                      ))}
                    <td className="px-3 py-2.5 text-right">{totalPcs}</td>
                    <td />
                    {!isManagerView && <td className="px-3 py-2.5 text-right">{formatINR(totalCostValue)}</td>}
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Date</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Ref No</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Move Type</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Branch</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Product</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Qty Delta</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      No stock ledger movements match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 tabular-nums text-slate-600">{formatDisplayDate(e.date)}</td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-[#0284C7]">{e.refNo}</td>
                      <td className="px-3 py-2.5">
                        <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                          {e.moveType}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{e.branchName || '—'}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{e.productName}</div>
                        <div className="font-mono text-[10px] text-slate-400">{e.barcode}</div>
                      </td>
                      <td className={`px-3 py-2.5 text-right font-bold tabular-nums ${e.qtyDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                        {e.qtyDelta >= 0 ? `+${e.qtyDelta}` : e.qtyDelta}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">{e.notes || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
