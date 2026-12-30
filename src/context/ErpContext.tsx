import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  resetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
} from '../lib/firebase';
import { ensureWorkspace, wsCol } from '../lib/erp-data';
import type {
  AuditLogEntry,
  Branch,
  BrandOffer,
  BrandOrCategory,
  DayClosing,
  Invoice,
  LedgerEntry,
  Party,
  PaymentAccount,
  Product,
  Purchase,
  SalesReturn,
  StaffMember,
  StockLedgerEntry,
  StockLevel,
  StockTransfer,
  WorkspaceSettings,
} from '../types/erp';

export const PRIMARY_ADMIN_EMAILS = [
  'mustak2you@gmail.com',
  'fashionandfabriclohawat@gmail.com',
] as const;

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export interface PendingOtpRequest {
  id: string;
  targetType: 'BILL' | 'PRODUCT' | 'PURCHASE';
  refNo: string;
  targetLabel: string;
  requestedBy: string;
  requestedRole: string;
  createdAt: number;
  expiresAt: number;
  otpHash: string;
  /** Kept strictly in memory for Admin dashboard view only — never persisted */
  adminCode: string;
}

export async function hashOtpCode(code: string): Promise<string> {
  const bytes = new TextEncoder().encode(code.trim());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface ErpContextValue {
  user: User | null;
  authReady: boolean;
  dataLoading: boolean;
  settings: WorkspaceSettings | null;
  branches: Branch[];
  activeBranchId: string;
  setActiveBranchId: (id: string) => void;
  writeBranch: Branch | null;
  staff: StaffMember[];
  brands: BrandOrCategory[];
  offers: BrandOffer[];
  products: Product[];
  stockLevels: StockLevel[];
  invoices: Invoice[];
  purchases: Purchase[];
  transfers: StockTransfer[];
  returns: SalesReturn[];
  parties: Party[];
  ledger: LedgerEntry[];
  dayClosings: DayClosing[];
  stockLedger: StockLedgerEntry[];
  auditLogs: AuditLogEntry[];
  paymentAccounts: PaymentAccount[];
  activeOperatorId: string;
  switchOperator: (staffIdOrAdmin: string) => void;
  activeManagerStaff: StaffMember | null;
  isPrimaryAdmin: boolean;
  isManagerView: boolean;
  actorName: string;
  actorRole: string;
  effectiveMaxDiscount: number;
  isDateLocked: (branchId: string, date: string) => boolean;
  pendingOtpRequests: PendingOtpRequest[];
  registerOtpRequest: (req: PendingOtpRequest) => void;
  resolveOtpRequest: (id: string) => void;
  signIn: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string; needsConsoleEnable?: boolean }>;
  signUpEmail: (email: string, password: string, name?: string) => Promise<{ ok: boolean; error?: string; needsConsoleEnable?: boolean }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string; needsConsoleEnable?: boolean }>;
  signOut: () => Promise<void>;
  notify: (message: string, tone?: ToastItem['tone']) => void;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);

  const [settings, setSettings] = useState<WorkspaceSettings | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeBranchId, setActiveBranchIdState] = useState<string>(
    () => localStorage.getItem('ff_active_branch') || ''
  );
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [brands, setBrands] = useState<BrandOrCategory[]>([]);
  const [offers, setOffers] = useState<BrandOffer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stockLevels, setStockLevels] = useState<StockLevel[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [returns, setReturns] = useState<SalesReturn[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [dayClosings, setDayClosings] = useState<DayClosing[]>([]);
  const [stockLedger, setStockLedger] = useState<StockLedgerEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccount[]>([]);
  const [activeOperatorId, setActiveOperatorIdState] = useState<string>(
    () => localStorage.getItem('ff_operator_id') || 'ADMIN'
  );
  const [pendingOtpRequests, setPendingOtpRequests] = useState<PendingOtpRequest[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const registerOtpRequest = useCallback((req: PendingOtpRequest) => {
    setPendingOtpRequests((prev) => [req, ...prev.filter((r) => r.expiresAt > Date.now() && r.refNo !== req.refNo)].slice(0, 8));
  }, []);

  const resolveOtpRequest = useCallback((id: string) => {
    setPendingOtpRequests((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setActiveBranchId = useCallback((id: string) => {
    localStorage.setItem('ff_active_branch', id);
    setActiveBranchIdState(id);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setSettings(null);
        setBranches([]);
        setStaff([]);
        setBrands([]);
        setOffers([]);
        setProducts([]);
        setStockLevels([]);
        setInvoices([]);
        setPurchases([]);
        setTransfers([]);
        setReturns([]);
        setParties([]);
        setLedger([]);
        setDayClosings([]);
        setStockLedger([]);
        setAuditLogs([]);
        setPaymentAccounts([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) return;

    let cancelled = false;
    setDataLoading(true);
    const unsubscribers: (() => void)[] = [];

    ensureWorkspace(uid, user.email)
      .then((ws) => {
        if (cancelled) return;
        setSettings(ws);

        const subscribeCol = <T extends { id: string }>(
          name: string,
          maxDocs: number,
          setter: React.Dispatch<React.SetStateAction<T[]>>,
          onFirstLoad?: () => void
        ) => {
          const path = `workspaces/${uid}/${name}`;
          const q = query(wsCol(uid, name), where('ownerId', '==', uid), limit(maxDocs));
          let loaded = false;
          const u = onSnapshot(
            q,
            (snap) => {
              const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
              setter(items);
              if (!loaded) {
                loaded = true;
                onFirstLoad?.();
              }
            },
            (err) => {
              handleFirestoreError(err, OperationType.LIST, path);
            }
          );
          unsubscribers.push(u);
        };

        unsubscribers.push(
          onSnapshot(
            doc(db, 'workspaces', uid),
            (snap) => {
              if (snap.exists()) setSettings(snap.data() as WorkspaceSettings);
            },
            (err) => handleFirestoreError(err, OperationType.GET, `workspaces/${uid}`)
          )
        );

        subscribeCol<Branch>('branches', 25, setBranches);
        subscribeCol<StaffMember>('staff', 50, setStaff);
        subscribeCol<BrandOrCategory>('brands', 120, setBrands);
        subscribeCol<BrandOffer>('offers', 60, setOffers);
        subscribeCol<Product>('products', 300, setProducts, () => {
          if (!cancelled) setDataLoading(false);
        });
        subscribeCol<StockLevel>('stock', 500, setStockLevels);
        subscribeCol<Invoice>('invoices', 200, setInvoices);
        subscribeCol<Purchase>('purchases', 150, setPurchases);
        subscribeCol<StockTransfer>('transfers', 150, setTransfers);
        subscribeCol<SalesReturn>('returns', 150, setReturns);
        subscribeCol<Party>('parties', 250, setParties);
        subscribeCol<LedgerEntry>('ledger', 250, setLedger);
        subscribeCol<DayClosing>('dayClosings', 90, setDayClosings);
        subscribeCol<StockLedgerEntry>('stockLedger', 300, setStockLedger);
        subscribeCol<AuditLogEntry>('auditLogs', 150, setAuditLogs);
        subscribeCol<PaymentAccount>('paymentAccounts', 25, setPaymentAccounts);
      })
      .catch((err) => {
        if (!cancelled) {
          setDataLoading(false);
          notify(err instanceof Error ? err.message : 'Unable to connect to workspace', 'error');
        }
      });

    return () => {
      cancelled = true;
      unsubscribers.forEach((u) => u());
    };
  }, [authReady, user?.uid, user?.email, notify]);

  const userEmailLower = (user?.email || '').trim().toLowerCase();
  const isPrimaryAdmin = PRIMARY_ADMIN_EMAILS.includes(
    userEmailLower as (typeof PRIMARY_ADMIN_EMAILS)[number]
  );

  const activeManagerStaff = useMemo(() => {
    if (!activeOperatorId || activeOperatorId === 'ADMIN') {
      // Non-admin email logins are automatically treated as Manager/Staff view
      if (user && !isPrimaryAdmin) {
        return (
          staff.find(
            (s) => s.isActive && (s.email || '').trim().toLowerCase() === userEmailLower
          ) || null
        );
      }
      return null;
    }
    return staff.find((s) => s.id === activeOperatorId && s.role === 'MANAGER') || null;
  }, [activeOperatorId, staff, user, isPrimaryAdmin, userEmailLower]);

  const isManagerView = Boolean(activeManagerStaff) || Boolean(user && !isPrimaryAdmin);

  const switchOperator = useCallback(
    (staffIdOrAdmin: string) => {
      localStorage.setItem('ff_operator_id', staffIdOrAdmin);
      setActiveOperatorIdState(staffIdOrAdmin);
      if (staffIdOrAdmin !== 'ADMIN') {
        const mgr = staff.find((s) => s.id === staffIdOrAdmin && s.role === 'MANAGER');
        if (mgr?.branchId) {
          setActiveBranchId(mgr.branchId);
        }
      }
    },
    [staff, setActiveBranchId]
  );

  const actorName = activeManagerStaff?.name || user?.displayName || user?.email || 'Mahendra Bhansali';
  const actorRole = activeManagerStaff ? 'SHOP_MANAGER' : 'ADMIN';
  const effectiveMaxDiscount = activeManagerStaff
    ? activeManagerStaff.maxDiscountPercent ?? settings?.defaultMaxDiscountPercent ?? 10
    : 100;

  const isDateLocked = useCallback(
    (branchId: string, date: string) =>
      dayClosings.some((dc) => dc.date === date && (!dc.branchId || dc.branchId === branchId)),
    [dayClosings]
  );

  const writeBranch = useMemo(() => {
    if (activeManagerStaff?.branchId) {
      const locked = branches.find((b) => b.id === activeManagerStaff.branchId);
      if (locked) return locked;
    }
    if (activeBranchId) {
      const found = branches.find((b) => b.id === activeBranchId);
      if (found) return found;
    }
    return branches[0] ?? null;
  }, [activeManagerStaff, activeBranchId, branches]);

  const mapAuthError = (err: unknown): { error: string; needsConsoleEnable?: boolean } => {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : String(err);
    if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
      return {
        error: 'Email/Password login is disabled in Firebase Console. Enable it under Authentication → Sign-in method → Email/Password.',
        needsConsoleEnable: true,
      };
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return { error: 'Incorrect email or password. Please check and try again.' };
    }
    if (code === 'auth/email-already-in-use') {
      return { error: 'This email is already registered. Please sign in instead.' };
    }
    if (code === 'auth/weak-password') {
      return { error: 'Password must be at least 6 characters.' };
    }
    if (code === 'auth/invalid-email') {
      return { error: 'Please enter a valid email address.' };
    }
    if (code === 'auth/too-many-requests') {
      return { error: 'Too many attempts. Please wait a minute and try again.' };
    }
    return { error: 'Authentication failed. Please retry.' };
  };

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed';
      if (!msg.includes('popup-closed-by-user')) {
        notify('Google sign-in could not complete. Please allow popups and retry.', 'error');
      }
    }
  }, [notify]);

  const signInEmail = useCallback(async (email: string, password: string) => {
    try {
      await signInWithEmail(email, password);
      notify('Signed in with email & password');
      return { ok: true };
    } catch (err) {
      return { ok: false, ...mapAuthError(err) };
    }
  }, [notify]);

  const signUpEmail = useCallback(async (email: string, password: string, name?: string) => {
    try {
      await signUpWithEmail(email, password, name);
      notify('Account created & signed in');
      return { ok: true };
    } catch (err) {
      return { ok: false, ...mapAuthError(err) };
    }
  }, [notify]);

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await resetPasswordEmail(email);
      notify(`Password reset email sent to ${email.trim()}`, 'info');
      return { ok: true };
    } catch (err) {
      return { ok: false, ...mapAuthError(err) };
    }
  }, [notify]);

  const signOut = useCallback(async () => {
    setPendingOtpRequests([]);
    await signOutUser();
    notify('Signed out', 'info');
  }, [notify]);

  const value = useMemo<ErpContextValue>(
    () => ({
      user,
      authReady,
      dataLoading,
      settings,
      branches,
      activeBranchId,
      setActiveBranchId,
      writeBranch,
      staff,
      brands,
      offers,
      products,
      stockLevels,
      invoices,
      purchases,
      transfers,
      returns,
      parties,
      ledger,
      dayClosings,
      stockLedger,
      auditLogs,
      paymentAccounts,
      activeOperatorId,
      switchOperator,
      activeManagerStaff,
      isPrimaryAdmin,
      isManagerView,
      actorName,
      actorRole,
      effectiveMaxDiscount,
      isDateLocked,
      pendingOtpRequests,
      registerOtpRequest,
      resolveOtpRequest,
      signIn,
      signInEmail,
      signUpEmail,
      sendPasswordReset,
      signOut,
      notify,
      toasts,
      dismissToast,
    }),
    [
      user,
      authReady,
      dataLoading,
      settings,
      branches,
      activeBranchId,
      setActiveBranchId,
      writeBranch,
      staff,
      brands,
      offers,
      products,
      stockLevels,
      invoices,
      purchases,
      transfers,
      returns,
      parties,
      ledger,
      dayClosings,
      stockLedger,
      auditLogs,
      paymentAccounts,
      activeOperatorId,
      switchOperator,
      activeManagerStaff,
      isPrimaryAdmin,
      isManagerView,
      actorName,
      actorRole,
      effectiveMaxDiscount,
      isDateLocked,
      pendingOtpRequests,
      registerOtpRequest,
      resolveOtpRequest,
      signIn,
      signInEmail,
      signUpEmail,
      sendPasswordReset,
      signOut,
      notify,
      toasts,
      dismissToast,
    ]
  );

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
