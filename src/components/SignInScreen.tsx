import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';

export default function SignInScreen() {
  const { signInEmail, sendPasswordReset } = useErp();
  const [forgotMode, setForgotMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsConsoleEnable, setNeedsConsoleEnable] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNeedsConsoleEnable(false);
    setResetSent(false);

    if (!email.trim()) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }

    setBusy(true);
    try {
      if (forgotMode) {
        const res = await sendPasswordReset(email);
        if (res.ok) {
          setResetSent(true);
        } else {
          setErrorMsg(res.error || 'Could not send password reset link.');
          setNeedsConsoleEnable(Boolean(res.needsConsoleEnable));
        }
      } else {
        if (!password) {
          setErrorMsg('Please enter your password.');
          return;
        }
        const res = await signInEmail(email, password);
        if (!res.ok) {
          setErrorMsg(res.error || 'Incorrect email or password.');
          setNeedsConsoleEnable(Boolean(res.needsConsoleEnable));
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (toForgot: boolean) => {
    setForgotMode(toForgot);
    setErrorMsg('');
    setNeedsConsoleEnable(false);
    setResetSent(false);
  };

  return (
    <div className="min-h-screen bg-[#EEF2F6] flex flex-col items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Subtle architectural background accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-[#071525] to-[#0B1E36]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[286px] h-[2px] bg-gradient-to-r from-transparent via-[#D4A94B]/70 to-transparent"
      />

      <main className="relative z-10 w-full max-w-[1020px] bg-white rounded-2xl border border-slate-200/80 shadow-[0_24px_60px_-20px_rgba(7,21,37,0.32)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand Showcase Column */}
        <aside className="lg:col-span-6 relative min-h-[260px] lg:min-h-[600px] bg-[#071525] overflow-hidden flex flex-col justify-between">
          <img
            src="/src/assets/images/showroom_lohawat_hero_1798608057282.jpg"
            alt="Fashion & Fabric Showroom Interior"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-70 scale-[1.01]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#06111F] via-[#071525]/55 to-[#06111F]/70" />

          <div className="relative z-10 p-7 sm:p-9">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.22em] text-[#E6C36B] uppercase">
              <span className="h-[1px] w-6 bg-[#D4A94B]" />
              A Multi Brand Store
            </div>
          </div>

          <div className="relative z-10 p-7 sm:p-9 space-y-5">
            <div>
              <h2 className="font-display text-3xl sm:text-[34px] font-extrabold tracking-tight text-white leading-[1.12]">
                FASHION &amp; FABRIC
              </h2>
              <div className="mt-2.5 h-[2px] w-16 bg-gradient-to-r from-[#D4A94B] to-[#F3D785]" />
              <p className="mt-3 text-[13px] leading-relaxed text-slate-200/90 max-w-sm">
                Premium menswear, ethnic, and branded apparel retail — unified billing, inventory, and accounts across every branch.
              </p>
            </div>

            <div className="pt-4 border-t border-white/15 grid grid-cols-3 gap-4 text-[11px] text-slate-200">
              <div>
                <div className="font-semibold text-white">POS Billing</div>
                <div className="text-slate-300/80 mt-0.5">Barcode &amp; UPI</div>
              </div>
              <div>
                <div className="font-semibold text-white">Inventory</div>
                <div className="text-slate-300/80 mt-0.5">Multi-branch</div>
              </div>
              <div>
                <div className="font-semibold text-white">GST Ledger</div>
                <div className="text-slate-300/80 mt-0.5">Daily closing</div>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 tracking-wide">
              Main Bazar, Lohawat · Jodhpur, Rajasthan
            </p>
          </div>
        </aside>

        {/* Right Sign-In Panel */}
        <section className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-white">
          <div className="flex flex-col items-start">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-30_at_11.57.28_AM_2d9413e3.jpeg"
              alt="Fashion & Fabric"
              className="h-16 sm:h-[72px] w-auto object-contain mix-blend-multiply -ml-1"
            />
            <div className="mt-5 h-px w-full bg-gradient-to-r from-[#D4A94B]/60 via-slate-200 to-transparent" />
          </div>

          <div className="mt-6">
            <h1 className="font-display text-2xl font-extrabold text-[#0B1E36] tracking-tight">
              {forgotMode ? 'Reset your password' : 'Welcome back'}
            </h1>
            <p className="mt-1 text-[13px] text-slate-500">
              {forgotMode
                ? 'Enter your registered email address and we will send you a password reset link.'
                : 'Sign in to your Fashion & Fabric workspace with your authorised email and password.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="ff-login-email" className="block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ff-login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@fashionandfabric.in"
                  autoComplete="email"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-lg placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1E36]/15 focus:border-[#0B1E36] transition-colors"
                />
              </div>
            </div>

            {!forgotMode && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="ff-login-password" className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode(true)}
                    className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="ff-login-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-lg placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1E36]/15 focus:border-[#0B1E36] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
                <div className="flex items-start gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
                {needsConsoleEnable && (
                  <p className="text-[11px] text-red-700 pl-6 leading-relaxed">
                    Open <strong>Firebase Console → Authentication → Sign-in method</strong> and enable <strong>Email/Password</strong>, then add users under <strong>Authentication → Users</strong>.
                  </p>
                )}
              </div>
            )}

            {resetSent && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>
                  Reset link sent to <strong>{email.trim()}</strong>. Please check your inbox and spam folder.
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 bg-[#0B1E36] hover:bg-[#122D4F] disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              {busy
                ? 'Please wait...'
                : forgotMode
                ? 'Send Reset Link'
                : 'Sign In'}
            </button>

            {forgotMode && (
              <button
                type="button"
                onClick={() => switchMode(false)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-slate-600 hover:text-[#0B1E36] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            )}
          </form>

          <div className="mt-7 pt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0B1E36]/70 shrink-0" />
            <span>Authorised Admin &amp; Manager access only</span>
          </div>
        </section>
      </main>
    </div>
  );
}
