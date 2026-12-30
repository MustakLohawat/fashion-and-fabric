import { useMemo, useState } from 'react';
import { Minus, Plus, Printer, Trash2, X } from 'lucide-react';
import BarcodeSvg from './BarcodeSvg';
import { formatINR } from '../lib/format';
import type { Product, WorkspaceSettings } from '../types/erp';

const LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-12-30_at_11.57.28_AM_2d9413e3.jpeg';

type LabelPreset = '50x25' | '38x25' | '60x40' | 'A4_24';

const PRESETS: Record<
  LabelPreset,
  {
    label: string;
    desc: string;
    gridClass: string;
    cardStyle: React.CSSProperties;
    barcodeHeight: number;
    barcodeWidth: number;
    logoHeight: string;
  }
> = {
  '50x25': {
    label: '50 × 25 mm',
    desc: 'Standard garment sticker',
    gridClass: 'grid-cols-2 sm:grid-cols-3 gap-2.5',
    cardStyle: { minHeight: '94px' },
    barcodeHeight: 26,
    barcodeWidth: 1.2,
    logoHeight: 'h-4',
  },
  '38x25': {
    label: '38 × 25 mm',
    desc: 'Compact barcode label',
    gridClass: 'grid-cols-3 sm:grid-cols-4 gap-2',
    cardStyle: { minHeight: '88px' },
    barcodeHeight: 22,
    barcodeWidth: 1.05,
    logoHeight: 'h-3.5',
  },
  '60x40': {
    label: '60 × 40 mm',
    desc: 'Showroom hang tag',
    gridClass: 'grid-cols-1 sm:grid-cols-2 gap-3',
    cardStyle: { minHeight: '142px' },
    barcodeHeight: 34,
    barcodeWidth: 1.4,
    logoHeight: 'h-6',
  },
  A4_24: {
    label: 'A4 Sheet (24-up)',
    desc: '3 × 8 printable sticker sheet',
    gridClass: 'grid-cols-3 gap-2',
    cardStyle: { minHeight: '104px' },
    barcodeHeight: 28,
    barcodeWidth: 1.25,
    logoHeight: 'h-5',
  },
};

interface Props {
  product?: Product;
  products?: Product[];
  settings: WorkspaceSettings | null;
  onClose: () => void;
}

interface LabelEntry {
  product: Product;
  copies: number;
}

export default function BarcodePrintModal({ product, products, settings, onClose }: Props) {
  const initialEntries = useMemo<LabelEntry[]>(() => {
    const list = products && products.length > 0 ? products : product ? [product] : [];
    const defaultCopies = list.length === 1 ? 4 : 1;
    return list.map((p) => ({ product: p, copies: defaultCopies }));
  }, [product, products]);

  const [entries, setEntries] = useState<LabelEntry[]>(initialEntries);
  const [preset, setPreset] = useState<LabelPreset>(() => {
    if (settings?.labelWidthMm === 38) return '38x25';
    if (settings?.labelWidthMm === 60) return '60x40';
    return '50x25';
  });
  const [showLogo, setShowLogo] = useState(true);
  const [showBrand, setShowBrand] = useState(true);
  const [showVariant, setShowVariant] = useState(true);
  const [showMrp, setShowMrp] = useState(settings?.labelShowMrp ?? true);
  const [showSaleRate, setShowSaleRate] = useState(true);
  const [showTaxNote, setShowTaxNote] = useState(true);
  const [bulkCopies, setBulkCopies] = useState(2);

  const activePreset = PRESETS[preset];

  const expandedLabels = useMemo(() => {
    const out: { key: string; product: Product }[] = [];
    for (const entry of entries) {
      for (let i = 0; i < entry.copies; i += 1) {
        out.push({ key: `${entry.product.id}-${i}`, product: entry.product });
      }
    }
    return out;
  }, [entries]);

  const updateCopies = (id: string, next: number) => {
    const safe = Math.max(1, Math.min(60, Math.round(next) || 1));
    setEntries((prev) => prev.map((e) => (e.product.id === id ? { ...e, copies: safe } : e)));
  };

  const applyAllCopies = (val: number) => {
    const safe = Math.max(1, Math.min(60, Math.round(val) || 1));
    setBulkCopies(safe);
    setEntries((prev) => prev.map((e) => ({ ...e, copies: safe })));
  };

  const removeEntry = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.product.id !== id));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0 print:hidden">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Showroom Barcode Label Printer</h2>
            <p className="text-xs text-slate-500">
              {entries.length} product(s) · {expandedLabels.length} total labels · {activePreset.label} ({activePreset.desc})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close barcode dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 print:hidden">
            <div className="lg:col-span-5 space-y-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Label Size Preset
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(PRESETS) as LabelPreset[]).map((key) => {
                    const p = PRESETS[key];
                    const active = preset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPreset(key)}
                        className={`px-2.5 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-sky-50 border-[#0284C7] text-[#0369A1]'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">{p.label}</div>
                        <div className="text-[10px] opacity-75">{p.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Label Fields
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} className="rounded border-slate-300" />
                    Show Logo
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showBrand} onChange={(e) => setShowBrand(e.target.checked)} className="rounded border-slate-300" />
                    Show Brand
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showVariant} onChange={(e) => setShowVariant(e.target.checked)} className="rounded border-slate-300" />
                    Size / Colour
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showMrp} onChange={(e) => setShowMrp(e.target.checked)} className="rounded border-slate-300" />
                    Show MRP
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showSaleRate} onChange={(e) => setShowSaleRate(e.target.checked)} className="rounded border-slate-300" />
                    Show Sale Rate
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={showTaxNote} onChange={(e) => setShowTaxNote(e.target.checked)} className="rounded border-slate-300" />
                    Incl. of taxes
                  </label>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Label Queue ({entries.length})
                </span>
                {entries.length > 1 && (
                  <div className="inline-flex items-center gap-1.5 text-[11px]">
                    <span className="text-slate-500">Set all:</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={bulkCopies}
                      onChange={(e) => setBulkCopies(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                      className="w-12 px-1.5 py-0.5 bg-white border border-slate-300 rounded text-center tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => applyAllCopies(bulkCopies)}
                      className="px-2 py-0.5 font-semibold text-[#0284C7] hover:bg-sky-100 rounded cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>

              <div className="max-h-40 overflow-y-auto divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg">
                {entries.map((entry) => (
                  <div key={entry.product.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-900 truncate">{entry.product.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono truncate">
                        {entry.product.barcode} · {entry.product.size || 'Std'} · MRP {formatINR(entry.product.mrp)}
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCopies(entry.product.id, entry.copies - 1)}
                        className="p-1 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                        aria-label="Decrease copies"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={entry.copies}
                        onChange={(e) => updateCopies(entry.product.id, Number(e.target.value))}
                        className="w-11 px-1 py-0.5 border border-slate-300 rounded text-center tabular-nums font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => updateCopies(entry.product.id, entry.copies + 1)}
                        className="p-1 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
                        aria-label="Increase copies"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      {entries.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeEntry(entry.product.id)}
                          className="p-1 ml-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                          title="Remove from queue"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Printable Preview Grid */}
          <div className="bg-slate-100 border border-slate-200 rounded-xl p-4">
            <div id="print-area" className={`grid ${activePreset.gridClass}`}>
              {expandedLabels.map(({ key, product: p }) => (
                <div
                  key={key}
                  style={activePreset.cardStyle}
                  className="bg-white border border-dashed border-slate-300 rounded px-2 py-1.5 flex flex-col items-center justify-between text-center break-inside-avoid"
                >
                  <div className="w-full flex flex-col items-center">
                    {showLogo ? (
                      <img
                        src={LOGO_URL}
                        alt={settings?.companyName || 'FASHION & FABRIC'}
                        className={`${activePreset.logoHeight} w-auto object-contain mix-blend-multiply`}
                        style={{ filter: 'grayscale(1) contrast(1.45)' }}
                      />
                    ) : (
                      <div className="text-[10px] font-black tracking-wide text-slate-900 truncate w-full uppercase">
                        {settings?.companyName || 'FASHION & FABRIC'}
                      </div>
                    )}
                    {showBrand && p.brandName && (
                      <div className="text-[9px] font-extrabold tracking-wider text-slate-800 uppercase truncate w-full mt-0.5">
                        {p.brandName}
                      </div>
                    )}
                    <div className="text-[9px] font-medium text-slate-700 truncate w-full leading-tight">
                      {p.name}
                    </div>
                    {showVariant && (p.size || p.color) && (
                      <div className="text-[8px] font-semibold text-slate-600 truncate w-full">
                        {[p.size ? `Sz: ${p.size}` : '', p.color || ''].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>

                  <BarcodeSvg
                    value={p.barcode}
                    height={activePreset.barcodeHeight}
                    width={activePreset.barcodeWidth}
                    className="max-w-full my-0.5"
                  />

                  <div className="w-full leading-tight">
                    <div className="text-[10px] font-extrabold text-slate-900 tabular-nums">
                      {showMrp ? `MRP ${formatINR(p.mrp)}` : ''}
                      {showMrp && showSaleRate ? ' · ' : ''}
                      {showSaleRate ? `Rate ${formatINR(p.salePrice)}` : ''}
                    </div>
                    {showTaxNote && (showMrp || showSaleRate) && (
                      <div className="text-[7px] text-slate-500">Incl. of all taxes</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0 print:hidden">
          <span className="text-[11px] text-slate-500">
            Tip: Set browser print margins to Minimum / None for exact sticker alignment.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={expandedLabels.length === 0}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print {expandedLabels.length} Labels
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
