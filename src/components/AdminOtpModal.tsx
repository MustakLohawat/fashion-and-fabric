import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { hashOtpCode, useErp } from '../context/ErpContext';
import { requestAutoEmailOtp, verifyAutoEmailOtp } from '../lib/email-api';

interface AdminOtpModalProps {
  targetType: 'BILL' | 'PRODUCT' | 'PURCHASE';
  refNo: string;
  targetLabel: string;
  onVerified: () => Promise<void> | void;
  onClose: () => void;
}

function generateLocalOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

function buildSafeMailto(rawEmails: string, subject: string, body: string): string {
  const list = rawEmails
    .split(/[,;\s]+/)
    .map((e) => e.trim())
    .filter(Boolean)
    .join(',');
  return `mailto:${list}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function AdminOtpModal({
  targetType,
  refNo,
  targetLabel,
  onVerified,
  onClose,
}: AdminOtpModalProps) {
  const {
    settings,
    user,
    isManagerView,
    actorName,
    actorRole,
    registerOtpRequest,
    resolveOtpRequest,
    notify,
  } = useErp();

  const [otpInput, setOtpInput] = useState('');
  const [mode, setMode] = useState<'SENDING' | 'AUTO_EMAIL' | 'FALLBACK_LOCAL'>('SENDING');
  const [serverReqId, setServerReqId] = useState('');
  const [sentToList, setSentToList] = useState<string[]>([]);
  const [providerLabel, setProviderLabel] = useState('');
  const [serverError, setServerError] = useState('');
  const [notConfigured, setNotConfigured] = useState(false);

  // Fallback in-memory OTP state (only used when SMTP/Resend secrets are not set yet)
  const [localReqId, setLocalReqId] = useState('');
  const [localOtpHash, setLocalOtpHash] = useState('');
  const [localAdminCode, setLocalAdminCode] = useState('');

  const [expiresAt, setExpiresAt] = useState(0);
  const [remainingSec, setRemainingSec] = useState(300);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const adminEmail =
    settings?.adminEmails?.trim() ||
    user?.email ||
    'fashionandfabriclohawat@gmail.com';

  const startLocalFallback = async (reasonMsg: string, missingSecrets: boolean) => {
    const code = generateLocalOtp();
    const hash = await hashOtpCode(code);
    const id = `otp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const expiry = Date.now() + 5 * 60 * 1000;
    setLocalReqId(id);
    setLocalOtpHash(hash);
    setLocalAdminCode(code);
    setExpiresAt(expiry);
    setRemainingSec(300);
    setServerError(reasonMsg);
    setNotConfigured(missingSecrets);
    setMode('FALLBACK_LOCAL');
    registerOtpRequest({
      id,
      targetType,
      refNo,
      targetLabel,
      requestedBy: actorName,
      requestedRole: actorRole,
      createdAt: Date.now(),
      expiresAt: expiry,
      otpHash: hash,
      adminCode: code,
    });
  };

  const sendOtp = async () => {
    setMode('SENDING');
    setError('');
    setOtpInput('');
    setServerError('');
    setNotConfigured(false);

    const res = await requestAutoEmailOtp({
      to: adminEmail,
      targetType,
      refNo,
      targetLabel,
      requestedBy: actorName,
      requestedRole: actorRole,
    });

    if (res.ok && res.requestId && res.expiresAt) {
      setServerReqId(res.requestId);
      setSentToList(res.sentTo || [adminEmail]);
      setProviderLabel(res.provider === 'gmail' ? 'Gmail' : res.provider === 'resend' ? 'Resend' : 'Email');
      setExpiresAt(res.expiresAt);
      setRemainingSec(Math.max(0, Math.floor((res.expiresAt - Date.now()) / 1000)));
      setMode('AUTO_EMAIL');
      notify(`OTP sent to ${(res.sentTo || [adminEmail]).join(', ')}`);
      return;
    }

    await startLocalFallback(
      res.error || 'Auto email service is unavailable right now.',
      res.configured === false
    );
  };

  useEffect(() => {
    sendOtp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refNo, targetType]);

  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setRemainingSec(left);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  const mailtoHref = buildSafeMailto(
    adminEmail,
    `[OTP ${localAdminCode}] Delete Authorization — ${targetType} ${refNo}`,
    `FASHION & FABRIC\n\nDelete OTP Request\n------------------\nAction: Permanently Delete ${targetType}\nReference: ${refNo}\nDetails: ${targetLabel}\nRequested By: ${actorName} (${actorRole})\n\n6-Digit Admin OTP: ${localAdminCode}\nValid for: 5 minutes`
  );

  const handleClose = () => {
    if (localReqId) resolveOtpRequest(localReqId);
    onClose();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (Date.now() > expiresAt) {
      setError('OTP expired. Click "Resend OTP" to get a fresh code.');
      return;
    }
    const clean = otpInput.replace(/\D/g, '');
    if (clean.length !== 6) {
      setError('Enter the 6-digit Admin OTP.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'AUTO_EMAIL') {
        const res = await verifyAutoEmailOtp(serverReqId, clean);
        if (!res.ok) {
          setError(res.error || 'Invalid OTP. Please check the email inbox.');
          setBusy(false);
          return;
        }
      } else {
        const enteredHash = await hashOtpCode(clean);
        if (enteredHash !== localOtpHash) {
          setError('Invalid OTP. Check the Admin Dashboard notification bar or email.');
          setBusy(false);
          return;
        }
      }

      await onVerified();
      if (localReqId) resolveOtpRequest(localReqId);
      onClose();
    } catch {
      setError('Could not complete deletion. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-[90] bg-slate-900/60 flex items-center justify-center p-4">
      <form
        onSubmit={handleVerify}
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 bg-red-50 border-b border-red-200 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-red-900">
                Admin OTP Required to Delete {targetType}
              </h3>
              <p className="text-[11px] text-red-700 mt-0.5 font-mono">{refNo}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-red-400 hover:text-red-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
            <div className="font-bold text-slate-900">{targetLabel}</div>
            <div className="text-[11px] text-slate-500">
              Requested by: <strong>{actorName}</strong> ({actorRole}) · Saved permanently in Audit Logs.
            </div>
          </div>

          {mode === 'SENDING' && (
            <div className="p-4 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center gap-2 text-sky-900 font-semibold">
              <Loader2 className="w-4 h-4 animate-spin text-[#0284C7]" />
              Sending 6-digit OTP to {adminEmail}...
            </div>
          )}

          {mode === 'AUTO_EMAIL' && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>OTP sent automatically via {providerLabel}!</span>
              </div>
              <p className="text-[11px] text-emerald-800 pl-6">
                Check inbox (and spam folder) of <strong>{sentToList.join(', ')}</strong>. Valid for 5 minutes.
              </p>
            </div>
          )}

          {mode === 'FALLBACK_LOCAL' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 space-y-1.5">
                <div className="flex items-start gap-2 font-bold">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{serverError}</span>
                </div>
                {notConfigured && (
                  <p className="text-[11px] text-amber-900 pl-6 leading-relaxed">
                    Add <strong>GMAIL_USER</strong> &amp; <strong>GMAIL_APP_PASSWORD</strong> (or <strong>RESEND_API_KEY</strong>) in <strong>AI Studio Secrets</strong> to turn on automatic inbox delivery.
                  </p>
                )}
              </div>

              {!isManagerView ? (
                <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Temporary Admin Fallback OTP
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Only shown to Admin until auto email is configured.
                    </div>
                  </div>
                  <div className="font-mono text-2xl font-black tracking-[0.2em] text-[#0B1E36] bg-white border border-slate-300 px-3 py-1 rounded-lg select-all">
                    {localAdminCode || '------'}
                  </div>
                </div>
              ) : (
                <div className="bg-sky-50 border border-sky-200 rounded-lg p-3 text-sky-900">
                  Ask the Admin to read the 6-digit OTP from the <strong>Admin Dashboard Notification Bar</strong>, or open the email draft below.
                </div>
              )}

              <a
                href={mailtoHref}
                onClick={() => notify(`Opened email draft to ${adminEmail}`, 'info')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold"
              >
                <Mail className="w-3.5 h-3.5" />
                Open Email Draft (Fallback)
              </a>
            </div>
          )}

          {mode !== 'SENDING' && (
            <>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 font-mono">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {remainingSec > 0 ? `${mins}:${secs}` : 'Expired'}
                </span>
                <button
                  type="button"
                  onClick={sendOtp}
                  className="inline-flex items-center gap-1 text-[#0284C7] font-sans font-semibold hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Resend OTP
                </button>
              </div>

              <label className="block space-y-1.5">
                <span className="font-semibold text-slate-700">Enter 6-Digit Admin OTP *</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full text-center font-mono text-xl font-bold tracking-[0.35em] px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-red-500"
                />
              </label>
            </>
          )}

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 font-semibold">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mode === 'SENDING' || busy || remainingSec === 0 || otpInput.length !== 6}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-bold cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {busy ? 'Verifying...' : 'Verify OTP & Delete'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
