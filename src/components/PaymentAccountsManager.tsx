import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Building2, CheckCircle2, Pencil, Plus, QrCode, Star, Trash2, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { removeDoc, savePaymentAccount } from '../lib/erp-data';
import { buildUpiUri } from './UpiQrModal';
import type { PaymentAccount, PaymentAccountKind } from '../types/erp';

const PROVIDERS = ['PhonePe', 'GPay', 'Paytm', 'BHIM', 'Amazon Pay', 'Bank UPI'];

export default function PaymentAccountsManager() {
  const { user, settings, paymentAccounts, isManagerView, notify } = useErp();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<PaymentAccountKind>('UPI');
  const [label, setLabel] = useState('');
  const [provider, setProvider] = useState('PhonePe');
  const [upiId, setUpiId] = useState('');
  const [accountHolder, setAccountHolder] = useState(settings?.companyName || 'FASHION & FABRIC');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);

  const [previewAcc, setPreviewAcc] = useState<PaymentAccount | null>(null);
  const [previewQrUrl, setPreviewQrUrl] = useState('');

  useEffect(() => {
    if (!previewAcc?.upiId) {
      setPreviewQrUrl('');
      return;
    }
    let cancelled = false;
    const uri = buildUpiUri(
      previewAcc.upiId,
      previewAcc.accountHolder || settings?.companyName || 'FASHION & FABRIC',
      0,
      'Showroom Payment'
    ).replace('am=0.00&', '');
    QRCode.toDataURL(uri, { width: 220, margin: 2 })
      .then((url) => {
        if (!cancelled) setPreviewQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [previewAcc, settings?.companyName]);

  const resetForm = () => {
    setEditingId(null);
    setKind('UPI');
    setLabel('');
    setProvider('PhonePe');
    setUpiId('');
    setAccountHolder(settings?.companyName || 'FASHION & FABRIC');
    setBankName('');
    setAccountNumber('');
    setIfsc('');
    setIsDefault(paymentAccounts.length === 0);
  };

  const handleEdit = (acc: PaymentAccount) => {
    setEditingId(acc.id);
    setKind(acc.kind);
    setLabel(acc.label);
    setProvider(acc.provider || 'PhonePe');
    setUpiId(acc.upiId || '');
    setAccountHolder(acc.accountHolder || settings?.companyName || 'FASHION & FABRIC');
    setBankName(acc.bankName || '');
    setAccountNumber(acc.accountNumber || '');
    setIfsc(acc.ifsc || '');
    setIsDefault(Boolean(acc.isDefault));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isManagerView || !label.trim()) return;
    if (kind === 'UPI' && (!upiId.trim() || !upiId.includes('@'))) {
      notify('Enter a valid UPI ID (e.g. name@ybl or number@paytm)', 'error');
      return;
    }
    setSaving(true);
    try {
      await savePaymentAccount(
        user.uid,
        {
          label: label.trim(),
          kind,
          provider: kind === 'UPI' ? provider : bankName.trim() || 'Bank',
          upiId: upiId.trim(),
          accountHolder: accountHolder.trim() || settings?.companyName || 'FASHION & FABRIC',
          bankName: bankName.trim(),
          accountNumber: accountNumber.trim(),
          ifsc: ifsc.trim().toUpperCase(),
          isDefault,
          isActive: true,
        },
        editingId || undefined
      );
      if (isDefault) {
        // Clear default flag from other accounts
        const others = paymentAccounts.filter((a) => a.id !== editingId && a.isDefault);
        for (const o of others) {
          await savePaymentAccount(
            user.uid,
            {
              label: o.label,
              kind: o.kind,
              provider: o.provider || '',
              upiId: o.upiId || '',
              accountHolder: o.accountHolder || '',
              bankName: o.bankName || '',
              accountNumber: o.accountNumber || '',
              ifsc: o.ifsc || '',
              isDefault: false,
              isActive: o.isActive,
            },
            o.id
          );
        }
      }
      notify(editingId ? 'Payment account updated' : 'Payment account saved — ready for POS QR!');
      resetForm();
    } catch {
      notify('Could not save payment account', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (acc: PaymentAccount) => {
    if (!user || isManagerView) return;
    try {
      for (const a of paymentAccounts) {
        if (a.id === acc.id || a.isDefault) {
          await savePaymentAccount(
            user.uid,
            {
              label: a.label,
              kind: a.kind,
              provider: a.provider || '',
              upiId: a.upiId || '',
              accountHolder: a.accountHolder || '',
              bankName: a.bankName || '',
              accountNumber: a.accountNumber || '',
              ifsc: a.ifsc || '',
              isDefault: a.id === acc.id,
              isActive: a.isActive,
            },
            a.id
          );
        }
      }
      notify(`${acc.label} set as default POS QR account`);
    } catch {
      notify('Could not update default account', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {!isManagerView && (
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Payment Account' : 'Add Bank / UPI Payment Method'}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer">
                Cancel
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Save PhonePe, GPay, Paytm UPI IDs or Bank Account details. POS Billing automatically generates a live scannable QR code for the exact bill amount.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setKind('UPI')}
              className={`py-2 px-3 rounded-lg border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                kind === 'UPI' ? 'bg-[#5F259F] text-white border-[#5F259F]' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" /> UPI / QR (PhonePe)
            </button>
            <button
              type="button"
              onClick={() => setKind('BANK')}
              className={`py-2 px-3 rounded-lg border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                kind === 'BANK' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Bank Account
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Display Label *</span>
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={kind === 'UPI' ? 'PhonePe Counter 1' : 'HDFC Current A/c'}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </label>
            {kind === 'UPI' ? (
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">App / Provider</span>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {PROVIDERS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Bank Name</span>
                <input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. HDFC / SBI / ICICI"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
            )}
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">Account Holder / Payee Name</span>
            <input
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="FASHION & FABRIC"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">
              UPI ID {kind === 'UPI' ? '*' : '(optional — enables QR)'}
            </span>
            <input
              required={kind === 'UPI'}
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g. 9414000001@ybl or fashionfabric@okaxis"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">Bank Account No {kind === 'BANK' ? '*' : '(opt.)'}</span>
              <input
                required={kind === 'BANK'}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="502000XXXXXXXX"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700">IFSC Code</span>
              <input
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                placeholder="HDFC0001234"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="accent-[#0284C7]"
            />
            Set as Default QR Account for POS Billing
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : editingId ? 'Update Payment Account' : 'Save Payment Account'}
          </button>
        </form>
      )}

      <div className={`${isManagerView ? 'lg:col-span-12' : 'lg:col-span-7'} bg-white border border-slate-200 rounded-xl overflow-hidden`}>
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Saved Bank Accounts &amp; UPI QR Methods</h2>
            <p className="text-[11px] text-slate-500">Shown automatically in POS when customer pays via UPI / PhonePe.</p>
          </div>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">{paymentAccounts.length} saved</span>
        </div>

        <div className="divide-y divide-slate-100">
          {paymentAccounts.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 space-y-1">
              <QrCode className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="font-semibold text-slate-700">No Bank or UPI accounts added yet</div>
              <div>Add your PhonePe / GPay UPI ID or Bank Account to show live QR codes during POS checkout.</div>
            </div>
          ) : (
            paymentAccounts.map((acc) => (
              <div key={acc.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{acc.label}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${acc.kind === 'UPI' ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-700'}`}>
                      {acc.provider || acc.kind}
                    </span>
                    {acc.isDefault && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Default QR
                      </span>
                    )}
                  </div>
                  {acc.upiId && (
                    <div className="font-mono text-[#5F259F] font-semibold">UPI: {acc.upiId}</div>
                  )}
                  {(acc.bankName || acc.accountNumber) && (
                    <div className="text-slate-600 font-mono text-[11px]">
                      {acc.bankName ? `${acc.bankName} · ` : ''}
                      {acc.accountNumber ? `A/c ${acc.accountNumber}` : ''}
                      {acc.ifsc ? ` · IFSC ${acc.ifsc}` : ''}
                    </div>
                  )}
                  {acc.accountHolder && <div className="text-[11px] text-slate-400">{acc.accountHolder}</div>}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {acc.upiId && (
                    <button
                      type="button"
                      onClick={() => setPreviewAcc(acc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-purple-200 bg-purple-50 text-purple-800 font-bold hover:bg-purple-100 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" /> View QR
                    </button>
                  )}
                  {!isManagerView && !acc.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(acc)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"
                      title="Set as Default"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {!isManagerView && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleEdit(acc)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 cursor-pointer"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await removeDoc(user.uid, 'paymentAccounts', acc.id);
                          notify('Payment account deleted');
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {previewAcc && (
        <div className="fixed inset-0 z-[75] bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xs p-5 text-center space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{previewAcc.label}</h3>
              <button type="button" onClick={() => setPreviewAcc(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-white border-2 border-slate-900 rounded-xl inline-block">
              {previewQrUrl ? (
                <img src={previewQrUrl} alt={previewAcc.upiId} className="w-48 h-48 block" />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">Loading QR...</div>
              )}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">{previewAcc.accountHolder || settings?.companyName}</div>
              <div className="font-mono text-xs text-[#5F259F] font-semibold mt-0.5">{previewAcc.upiId}</div>
              <div className="text-[10px] text-slate-400 mt-1">Scan with PhonePe · GPay · Paytm · BHIM</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
