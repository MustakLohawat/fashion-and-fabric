import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Building2, CheckCircle2, Copy, Plus, QrCode, X } from 'lucide-react';
import { formatINR } from '../lib/format';
import type { PaymentAccount } from '../types/erp';

interface UpiQrModalProps {
  amount: number;
  invoiceNo: string;
  companyName: string;
  accounts: PaymentAccount[];
  onConfirm: (accountLabel: string, shouldPrint: boolean) => void;
  onQuickAddAccount?: (upiId: string, label: string, provider: string) => Promise<void>;
  defaultPrint?: boolean;
  onClose: () => void;
}

export function buildUpiUri(upiId: string, payeeName: string, amount: number, note: string) {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim() || 'Fashion and Fabric',
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note.trim(),
  });
  return `upi://pay?${params.toString()}`;
}

export default function UpiQrModal({
  amount,
  invoiceNo,
  companyName,
  accounts,
  onConfirm,
  onQuickAddAccount,
  defaultPrint = false,
  onClose,
}: UpiQrModalProps) {
  const upiAccounts = useMemo(
    () => accounts.filter((a) => a.isActive && a.upiId && a.upiId.trim().length > 0),
    [accounts]
  );
  const bankAccounts = useMemo(
    () => accounts.filter((a) => a.isActive && (a.kind === 'BANK' || a.accountNumber)),
    [accounts]
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    const def = upiAccounts.find((a) => a.isDefault) || upiAccounts[0];
    return def?.id || '';
  });
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Quick setup form when no UPI account exists
  const [quickUpi, setQuickUpi] = useState('');
  const [quickLabel, setQuickLabel] = useState('PhonePe Counter');
  const [quickProvider, setQuickProvider] = useState('PhonePe');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!selectedId && upiAccounts.length > 0) {
      const def = upiAccounts.find((a) => a.isDefault) || upiAccounts[0];
      setSelectedId(def.id);
    }
  }, [upiAccounts, selectedId]);

  const activeAccount = upiAccounts.find((a) => a.id === selectedId) || upiAccounts[0] || null;
  const activeUpiId = activeAccount?.upiId || '';
  const activeHolder = activeAccount?.accountHolder || companyName || 'FASHION & FABRIC';

  useEffect(() => {
    let cancelled = false;
    if (!activeUpiId) {
      setQrDataUrl('');
      return;
    }
    const uri = buildUpiUri(activeUpiId, activeHolder, amount, `Bill ${invoiceNo}`);
    QRCode.toDataURL(uri, {
      width: 240,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [activeUpiId, activeHolder, amount, invoiceNo]);

  const handleCopy = () => {
    if (!activeUpiId) return;
    navigator.clipboard?.writeText(activeUpiId).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQuickAddAccount || !quickUpi.trim() || !quickUpi.includes('@')) return;
    setAdding(true);
    try {
      await onQuickAddAccount(quickUpi.trim(), quickLabel.trim() || quickProvider, quickProvider);
      setQuickUpi('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#5F259F] to-[#0284C7] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5" />
            <div>
              <h3 className="text-sm font-extrabold leading-tight">Scan &amp; Pay via UPI</h3>
              <p className="text-[10px] text-white/85">PhonePe · GPay · Paytm · BHIM</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Amount banner */}
          <div className="text-center bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Bill {invoiceNo} · Amount Payable
            </div>
            <div className="text-3xl font-extrabold text-slate-900 tabular-nums">{formatINR(amount, true)}</div>
          </div>

          {upiAccounts.length > 0 ? (
            <>
              {/* Account Switcher */}
              {upiAccounts.length > 1 && (
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {upiAccounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setSelectedId(acc.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                        activeAccount?.id === acc.id
                          ? 'bg-[#5F259F] text-white border-[#5F259F]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {acc.label} {acc.provider ? `(${acc.provider})` : ''}
                    </button>
                  ))}
                </div>
              )}

              {/* QR Display */}
              <div className="flex flex-col items-center gap-2">
                <div className="p-3 bg-white border-2 border-slate-900 rounded-2xl shadow-sm">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt={`UPI QR ${activeUpiId}`} className="w-48 h-48 block" />
                  ) : (
                    <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                      Generating QR...
                    </div>
                  )}
                </div>
                <div className="text-center">
                  <div className="text-xs font-bold text-slate-900">
                    {activeAccount?.label} {activeAccount?.provider ? `· ${activeAccount.provider}` : ''}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 font-mono text-[11px] font-semibold text-slate-800 cursor-pointer"
                  >
                    <span>{activeUpiId}</span>
                    {copied ? <CheckCircle2 className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-slate-500" />}
                  </button>
                </div>
              </div>

              {/* Linked Bank Details if available */}
              {(activeAccount?.bankName || activeAccount?.accountNumber || bankAccounts[0]) && (
                <div className="rounded-lg bg-sky-50 border border-sky-100 px-3 py-2 text-[11px] text-slate-700 flex items-start gap-2">
                  <Building2 className="w-3.5 h-3.5 text-[#0284C7] mt-0.5 shrink-0" />
                  <div className="leading-snug">
                    {(() => {
                      const b = activeAccount?.accountNumber ? activeAccount : bankAccounts[0];
                      return (
                        <>
                          <div className="font-bold text-slate-900">{b.bankName || b.label}</div>
                          {b.accountNumber && <div className="font-mono">A/c: {b.accountNumber}</div>}
                          {b.ifsc && <div className="font-mono">IFSC: {b.ifsc}</div>}
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Confirm Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onConfirm(activeAccount?.label || 'UPI', false)}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                    !defaultPrint
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
                  }`}
                >
                  Received · Save
                </button>
                <button
                  type="button"
                  onClick={() => onConfirm(activeAccount?.label || 'UPI', true)}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                    defaultPrint
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                      : 'bg-[#0284C7] hover:bg-[#0369A1] text-white border-[#0284C7]'
                  }`}
                >
                  Received · Save &amp; Print
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>No UPI ID configured yet.</strong> Add your PhonePe / GPay / Paytm UPI ID below to show a live scannable QR code immediately (or configure in Accounts → Bank &amp; UPI).
              </div>
              {onQuickAddAccount && (
                <form onSubmit={handleQuickAdd} className="space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={quickProvider}
                      onChange={(e) => {
                        setQuickProvider(e.target.value);
                        setQuickLabel(`${e.target.value} Counter`);
                      }}
                      className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="PhonePe">PhonePe</option>
                      <option value="GPay">Google Pay</option>
                      <option value="Paytm">Paytm</option>
                      <option value="BHIM">BHIM / Other</option>
                    </select>
                    <input
                      value={quickLabel}
                      onChange={(e) => setQuickLabel(e.target.value)}
                      placeholder="Label"
                      className="px-2.5 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <input
                    required
                    value={quickUpi}
                    onChange={(e) => setQuickUpi(e.target.value)}
                    placeholder="e.g. 9414000001@ybl or fashionfabric@okaxis"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                  <button
                    type="submit"
                    disabled={adding || !quickUpi.includes('@')}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#5F259F] hover:bg-[#4c1d80] text-white font-bold disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {adding ? 'Saving...' : 'Save UPI ID & Generate QR'}
                  </button>
                </form>
              )}
              <button
                type="button"
                onClick={() => onConfirm('UPI', defaultPrint)}
                className="w-full py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Skip QR &amp; Mark Paid as UPI
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
