import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { bulkCommitExcelImport } from '../lib/erp-data';
import {
  analyzeExcelFile,
  downloadBugFile,
  downloadExcelTemplate,
  type ImportAnalysis,
  type ImportMode,
} from '../lib/excel';
import { formatINR } from '../lib/format';

interface Props {
  initialMode?: ImportMode;
  onClose: () => void;
}

export default function ExcelImportModal({ initialMode = 'PRODUCTS', onClose }: Props) {
  const { user, products, purchases, writeBranch, notify, actorName, actorRole } = useErp();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<ImportMode>(initialMode);
  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setFileName(file.name);
      const res = await analyzeExcelFile(
        file,
        mode,
        products,
        purchases.map((p) => p.billNo)
      );
      setAnalysis(res);
    } catch {
      notify('Could not read Excel file. Please use the sample .xlsx template.', 'error');
    }
    e.target.value = '';
  };

  const handleCommit = async () => {
    if (!user || !writeBranch || !analysis || !analysis.canImport) return;
    setImporting(true);
    try {
      const count = await bulkCommitExcelImport(
        user.uid,
        analysis,
        { id: writeBranch.id, name: writeBranch.name },
        { name: actorName, role: actorRole }
      );
      notify(`Imported ${count} rows successfully with stock ledger entries`);
      onClose();
    } catch {
      notify('Import rolled back — no partial data was saved.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#0284C7]" />
              Excel Bulk Upload (Zero Partial Failure)
            </h2>
            <p className="text-[11px] text-slate-500">
              Even 1 error or conflict blocks the entire upload and generates a downloadable .xlsx Bug File.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Template Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => { setMode('PRODUCTS'); setAnalysis(null); }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  mode === 'PRODUCTS' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Product Master Upload
              </button>
              <button
                type="button"
                onClick={() => { setMode('PURCHASE'); setAnalysis(null); }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  mode === 'PURCHASE' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Purchase / Stock Upload
              </button>
            </div>

            <button
              type="button"
              onClick={() => downloadExcelTemplate(mode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0284C7] border border-sky-200 bg-sky-50 hover:bg-sky-100 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download {mode === 'PRODUCTS' ? 'Product' : 'Purchase'} Template (.xlsx)
            </button>
          </div>

          {/* Dropzone */}
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50/70">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFile}
              className="hidden"
            />
            <Upload className="w-7 h-7 text-slate-400 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-800">
              {fileName ? `Selected: ${fileName}` : 'Choose your Excel (.xlsx) or CSV file'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Branch destination: <strong>{writeBranch?.name || 'No branch'}</strong> · Duplicate check: Product + Brand + Article + Size + Colour
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer"
            >
              Select Excel File
            </button>
          </div>

          {/* Analysis Preview */}
          {analysis && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-center tabular-nums">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-lg font-extrabold text-slate-900">{analysis.totalRows}</div>
                  <div className="text-[10px] font-semibold text-slate-500">Total Rows</div>
                </div>
                <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200">
                  <div className="text-lg font-extrabold text-[#0284C7]">{analysis.newCount}</div>
                  <div className="text-[10px] font-semibold text-sky-800">New</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-lg font-extrabold text-slate-700">{analysis.existingCount}</div>
                  <div className="text-[10px] font-semibold text-slate-500">Existing</div>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <div className="text-lg font-extrabold text-emerald-700">{analysis.qtyMergeCount}</div>
                  <div className="text-[10px] font-semibold text-emerald-800">Qty Merge</div>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                  <div className="text-lg font-extrabold text-amber-700">{analysis.conflictCount}</div>
                  <div className="text-[10px] font-semibold text-amber-800">Conflicts</div>
                </div>
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200">
                  <div className="text-lg font-extrabold text-red-700">{analysis.invalidCount}</div>
                  <div className="text-[10px] font-semibold text-red-800">Invalid Rows</div>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="text-sm font-extrabold text-slate-900 mt-1">{formatINR(analysis.purchaseValue)}</div>
                  <div className="text-[10px] font-semibold text-slate-500">Purchase Value</div>
                </div>
              </div>

              {!analysis.canImport ? (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    Import blocked (0 rows saved). Fix {analysis.invalidCount + analysis.conflictCount} error/conflict row(s) and re-upload.
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadBugFile(analysis)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Bug File (.xlsx)
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  All {analysis.totalRows} rows validated cleanly! Ready to commit atomically to {writeBranch?.name}.
                </div>
              )}

              <div className="border border-slate-200 rounded-lg overflow-auto max-h-64">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2 text-left">Row</th>
                      <th className="px-2.5 py-2 text-left">Status</th>
                      <th className="px-2.5 py-2 text-left">Barcode</th>
                      <th className="px-2.5 py-2 text-left">Product / Variant</th>
                      <th className="px-2.5 py-2 text-right">Qty</th>
                      <th className="px-2.5 py-2 text-right">MRP</th>
                      <th className="px-2.5 py-2 text-left">Error / Suggested Fix</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analysis.rows.map((r) => {
                      const isBad = r.action === 'ERROR' || r.action === 'CONFLICT';
                      return (
                        <tr key={r.rowNo} className={isBad ? 'bg-red-50/70' : r.action === 'QTY_MERGE' ? 'bg-emerald-50/40' : ''}>
                          <td className="px-2.5 py-1.5 font-mono text-slate-500">{r.rowNo}</td>
                          <td className="px-2.5 py-1.5 font-bold">
                            <span className={
                              isBad ? 'text-red-700' : r.action === 'QTY_MERGE' ? 'text-emerald-700' : 'text-[#0284C7]'
                            }>
                              {r.action}
                            </span>
                          </td>
                          <td className="px-2.5 py-1.5 font-mono">{r.barcode || '—'}</td>
                          <td className="px-2.5 py-1.5">
                            <div className="font-semibold text-slate-900">{r.name || '—'}</div>
                            <div className="text-[10px] text-slate-500">
                              {[r.brandName, r.size, r.color].filter(Boolean).join(' · ')}
                            </div>
                          </td>
                          <td className="px-2.5 py-1.5 text-right tabular-nums font-semibold">{r.qty}</td>
                          <td className="px-2.5 py-1.5 text-right tabular-nums">{formatINR(r.mrp)}</td>
                          <td className="px-2.5 py-1.5 text-[11px] text-red-700">
                            {r.errorReason ? (
                              <>
                                <div className="font-semibold">{r.errorReason}</div>
                                <div className="text-slate-600">{r.suggestedFix}</div>
                              </>
                            ) : (
                              <span className="text-emerald-700">OK</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0 bg-slate-50">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 bg-white rounded-lg hover:bg-slate-100 cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            disabled={!analysis?.canImport || importing}
            onClick={handleCommit}
            className="px-5 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-40 rounded-lg cursor-pointer"
          >
            {importing ? 'Importing...' : `Confirm Import (${analysis?.totalRows || 0} rows)`}
          </button>
        </div>
      </div>
    </div>
  );
}
