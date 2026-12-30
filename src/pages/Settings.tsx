import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Download,
  Lock,
  Mail,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { PRIMARY_ADMIN_EMAILS, useErp } from '../context/ErpContext';
import {
  buildAdminMailtoUrl,
  clearDemoData,
  hasDemoDataLoaded,
  removeDoc,
  restoreWorkspaceFromBackup,
  saveBranch,
  saveStaff,
  saveWorkspaceSettings,
  type BackupPayload,
} from '../lib/erp-data';
import { formatDisplayDate, formatINR, todayISO } from '../lib/format';
import PaymentAccountsManager from '../components/PaymentAccountsManager';
import type { StaffMember, StaffRole } from '../types/erp';

type SettingsTab = 'PROFILE' | 'USERS' | 'BANKS' | 'BRANCHES' | 'BACKUP' | 'AUDIT';

export default function Settings() {
  const {
    user,
    settings,
    branches,
    staff,
    brands,
    offers,
    products,
    invoices,
    transfers,
    parties,
    stockLedger,
    auditLogs,
    isManagerView,
    actorName,
    actorRole,
    notify,
  } = useErp();

  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const demoActive = hasDemoDataLoaded(products, invoices, transfers, branches, staff);

  const [form, setForm] = useState({
    companyName: '',
    tagline: '',
    address: '',
    gstin: '',
    phone: '',
    email: '',
    adminEmails: PRIMARY_ADMIN_EMAILS.join(', '),
    thermalWidthMm: 58,
    thermalFooter: '',
    labelWidthMm: 50,
    labelHeightMm: 25,
    labelShowMrp: true,
    defaultMaxDiscountPercent: 10,
    offersCountInLimit: false,
    returnDays: 15,
    whatsappEnabled: true,
    invoicePrefix: 'FF',
    terms: '',
  });
  const [saving, setSaving] = useState(false);

  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchAddress, setBranchAddress] = useState('');

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<SettingsTab>('PROFILE');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'users') setActiveTab('USERS');
    else if (t === 'banks') setActiveTab('BANKS');
    else if (t === 'branches') setActiveTab('BRANCHES');
    else if (t === 'backup') setActiveTab('BACKUP');
    else if (t === 'audit') setActiveTab('AUDIT');
  }, [searchParams]);

  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('MANAGER');
  const [staffBranchId, setStaffBranchId] = useState('');
  const [staffMaxDisc, setStaffMaxDisc] = useState(10);
  const [staffCanPurchase, setStaffCanPurchase] = useState(true);
  const [staffCanReturn, setStaffCanReturn] = useState(true);
  const [staffCanReports, setStaffCanReports] = useState(true);

  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm({
        companyName: settings.companyName || 'FASHION & FABRIC',
        tagline: settings.tagline || '',
        address: settings.address || '',
        gstin: settings.gstin || '',
        phone: settings.phone || '',
        email: settings.email || '',
        adminEmails: settings.adminEmails || PRIMARY_ADMIN_EMAILS.join(', '),
        thermalWidthMm: settings.thermalWidthMm || 58,
        thermalFooter: settings.thermalFooter || '',
        labelWidthMm: settings.labelWidthMm || 50,
        labelHeightMm: settings.labelHeightMm || 25,
        labelShowMrp: settings.labelShowMrp ?? true,
        defaultMaxDiscountPercent: settings.defaultMaxDiscountPercent ?? 10,
        offersCountInLimit: settings.offersCountInLimit ?? false,
        returnDays: settings.returnDays ?? 15,
        whatsappEnabled: settings.whatsappEnabled ?? true,
        invoicePrefix: settings.invoicePrefix || 'FF',
        terms: settings.terms || '',
      });
    }
  }, [settings]);

  useEffect(() => {
    if (!staffBranchId && branches[0]?.id) {
      setStaffBranchId(branches[0].id);
    }
  }, [branches, staffBranchId]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isManagerView) return;
    setSaving(true);
    try {
      await saveWorkspaceSettings(user.uid, {
        ...form,
        thermalWidthMm: Number(form.thermalWidthMm) || 58,
        labelWidthMm: Number(form.labelWidthMm) || 50,
        labelHeightMm: Number(form.labelHeightMm) || 25,
        defaultMaxDiscountPercent: Number(form.defaultMaxDiscountPercent) || 0,
        returnDays: Number(form.returnDays) || 15,
      });
      notify('Showroom settings saved');
    } catch {
      notify('Could not save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isManagerView || !branchName.trim() || !branchCode.trim()) return;
    try {
      await saveBranch(user.uid, {
        name: branchName.trim(),
        code: branchCode.trim().toUpperCase(),
        address: branchAddress.trim(),
        phone: '',
        isActive: true,
      });
      setBranchName('');
      setBranchCode('');
      setBranchAddress('');
      notify('Branch added');
    } catch {
      notify('Could not add branch', 'error');
    }
  };

  const resetStaffForm = () => {
    setEditingStaffId(null);
    setStaffName('');
    setStaffPhone('');
    setStaffEmail('');
    setStaffRole('MANAGER');
    setStaffMaxDisc(10);
    setStaffCanPurchase(true);
    setStaffCanReturn(true);
    setStaffCanReports(true);
  };

  const handleEditStaff = (s: StaffMember) => {
    setEditingStaffId(s.id);
    setStaffName(s.name);
    setStaffPhone(s.phone || '');
    setStaffEmail(s.email || '');
    setStaffRole(s.role === 'ADMIN' ? 'MANAGER' : s.role);
    setStaffBranchId(s.branchId || branches[0]?.id || '');
    setStaffMaxDisc(s.maxDiscountPercent ?? 10);
    setStaffCanPurchase(s.canPurchase !== false);
    setStaffCanReturn(s.canReturn !== false);
    setStaffCanReports(s.canViewReports !== false);
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isManagerView || !staffName.trim()) return;
    try {
      await saveStaff(
        user.uid,
        {
          name: staffName.trim(),
          role: staffRole,
          branchId: staffBranchId || branches[0]?.id || '',
          phone: staffPhone.trim(),
          email: staffEmail.trim(),
          maxDiscountPercent: Number(staffMaxDisc) || 0,
          canPurchase: staffCanPurchase,
          canReturn: staffCanReturn,
          canViewReports: staffCanReports,
          isActive: true,
        },
        editingStaffId || undefined
      );
      notify(editingStaffId ? 'User updated' : 'User added successfully');
      resetStaffForm();
    } catch {
      notify('Could not save user', 'error');
    }
  };

  const updateManagerPerm = async (
    s: StaffMember,
    patch: Partial<Pick<StaffMember, 'branchId' | 'maxDiscountPercent' | 'canPurchase' | 'canReturn' | 'canViewReports' | 'isActive'>>
  ) => {
    if (!user || isManagerView) return;
    try {
      await saveStaff(
        user.uid,
        {
          name: s.name,
          role: s.role,
          branchId: patch.branchId ?? s.branchId ?? branches[0]?.id ?? '',
          phone: s.phone || '',
          email: s.email || '',
          maxDiscountPercent: patch.maxDiscountPercent ?? s.maxDiscountPercent ?? 10,
          canPurchase: patch.canPurchase ?? s.canPurchase ?? true,
          canReturn: patch.canReturn ?? s.canReturn ?? true,
          canViewReports: patch.canViewReports ?? s.canViewReports ?? true,
          isActive: patch.isActive ?? s.isActive,
        },
        s.id
      );
      notify(`Updated permissions for ${s.name}`);
    } catch {
      notify('Could not update permissions', 'error');
    }
  };

  const buildBackupJson = (): BackupPayload => ({
    exportedAt: new Date().toISOString(),
    companyName: settings?.companyName || 'FASHION & FABRIC',
    settings,
    branches,
    staff,
    brands,
    offers,
    products,
    parties,
    stockLedger,
  });

  const downloadBackup = (prefix = 'FF_ERP_Backup') => {
    const payload = buildBackupJson();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${prefix}_${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup JSON downloaded');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user || isManagerView) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || (!Array.isArray(parsed.products) && !Array.isArray(parsed.branches))) {
        notify('Invalid backup JSON file', 'error');
        return;
      }
      // Always save a safety snapshot before restoring
      downloadBackup('FF_ERP_PreRestore_Safety');
      await restoreWorkspaceFromBackup(user.uid, parsed, { name: actorName, role: actorRole });
      notify('Backup restored safely');
    } catch {
      notify('Failed to restore backup', 'error');
    } finally {
      setRestoring(false);
    }
  };

  if (isManagerView) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">Admin Only Module</h2>
        <p className="text-xs text-slate-500">
          Showroom settings, manager permissions, backups, and audit logs can only be edited by ADMIN. Switch operator in the top-right menu.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Settings Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {(
          [
            ['PROFILE', 'Showroom Profile'],
            ['USERS', `Users & Roles (${staff.length})`],
            ['BANKS', 'Bank & UPI QR'],
            ['BRANCHES', `Branches (${branches.length})`],
            ['BACKUP', 'Backup & Demo'],
            ['AUDIT', `Audit Logs (${auditLogs.length})`],
          ] as [SettingsTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
              activeTab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Showroom Profile, Alerts & Limits */}
      {activeTab === 'PROFILE' && (
      <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Showroom Profile, Printing &amp; Alerts</h2>
            <p className="text-xs text-slate-500">
              Used on GST invoices, 58mm/80mm thermal receipts, barcode tags, and bill-modification email alerts.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Company Name</span>
            <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Tagline</span>
            <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">GSTIN</span>
            <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-slate-700">Address</span>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Phone</span>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-slate-700">Admin Alert Email(s) — Bill Modify Notifications</span>
            <input
              value={form.adminEmails}
              onChange={(e) => setForm({ ...form, adminEmails: e.target.value })}
              placeholder="mustak2you@gmail.com, fashionandfabriclohawat@gmail.com"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Invoice Prefix</span>
            <input value={form.invoicePrefix} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Thermal Receipt Width</span>
            <select value={form.thermalWidthMm} onChange={(e) => setForm({ ...form, thermalWidthMm: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
              <option value={58}>58 mm</option>
              <option value={80}>80 mm</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Default Max Discount %</span>
            <input type="number" min={0} max={100} value={form.defaultMaxDiscountPercent} onChange={(e) => setForm({ ...form, defaultMaxDiscountPercent: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Exchange Window (days)</span>
            <input type="number" min={1} value={form.returnDays} onChange={(e) => setForm({ ...form, returnDays: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Barcode Width (mm)</span>
            <input type="number" value={form.labelWidthMm} onChange={(e) => setForm({ ...form, labelWidthMm: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Barcode Height (mm)</span>
            <input type="number" value={form.labelHeightMm} onChange={(e) => setForm({ ...form, labelHeightMm: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700">Thermal Footer Note</span>
            <input value={form.thermalFooter} onChange={(e) => setForm({ ...form, thermalFooter: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          </label>
          <label className="space-y-1 sm:col-span-3">
            <span className="font-semibold text-slate-700">Invoice Terms &amp; Conditions (one per line)</span>
            <textarea
              rows={3}
              value={form.terms}
              onChange={(e) => setForm({ ...form, terms: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.labelShowMrp} onChange={(e) => setForm({ ...form, labelShowMrp: e.target.checked })} className="accent-[#0284C7]" />
            <span className="font-medium text-slate-700">Show MRP on barcode tag</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer sm:col-span-2">
            <input type="checkbox" checked={form.offersCountInLimit} onChange={(e) => setForm({ ...form, offersCountInLimit: e.target.checked })} className="accent-[#0284C7]" />
            <span className="font-medium text-slate-700">Offers count toward Shop Manager discount limit</span>
          </label>
        </div>

        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-[11px] text-slate-600">
          <strong>Auto Email OTP &amp; Alerts:</strong> When <strong>GMAIL_USER</strong> &amp; <strong>GMAIL_APP_PASSWORD</strong> (or <strong>RESEND_API_KEY</strong>) are added in AI Studio Secrets, Delete OTPs and Bill Modified alerts are sent automatically to <span className="font-mono">{form.adminEmails}</span>.
        </div>
      </form>
      )}

      {/* Bank & UPI QR Setup */}
      {activeTab === 'BANKS' && <PaymentAccountsManager />}

      {/* Dedicated Branches Tab */}
      {activeTab === 'BRANCHES' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 max-w-2xl">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0284C7]" /> Showroom Branches
            </h2>
            <p className="text-[11px] text-slate-500">Create multiple showrooms or godowns for stock transfer and branch-locked manager access.</p>
          </div>
          <form onSubmit={handleAddBranch} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input required value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="Branch name" className="px-3 py-2 border border-slate-300 rounded-lg" />
            <input required value={branchCode} onChange={(e) => setBranchCode(e.target.value)} placeholder="Code (FFM)" className="px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            <input value={branchAddress} onChange={(e) => setBranchAddress(e.target.value)} placeholder="Address (opt.)" className="px-3 py-2 border border-slate-300 rounded-lg" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-2 font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              Add Branch
            </button>
          </form>
          <div className="divide-y divide-slate-100">
            {branches.map((b) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{b.name}</span>
                  <span className="ml-2 font-mono text-slate-400">{b.code}</span>
                  {b.address && <div className="text-[11px] text-slate-400">{b.address}</div>}
                </div>
                <button type="button" onClick={async () => user && removeDoc(user.uid, 'branches', b.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dedicated Users & Roles (Add User) Tab */}
      {activeTab === 'USERS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleAddStaff} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#0284C7]" />
                {editingStaffId ? 'Edit User' : 'Add New User / Staff'}
              </h2>
              {editingStaffId && (
                <button type="button" onClick={resetStaffForm} className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer">
                  Cancel
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Only the 2 fixed Admin accounts can add Shop Manager, Cashier, or Salesman accounts. Shop Managers appear in the Operator Switcher locked to their assigned branch.
            </p>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Full Name *</span>
              <input required value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="e.g. Ramesh Choudhary" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Mobile Number</span>
                <input type="tel" value={staffPhone} onChange={(e) => setStaffPhone(e.target.value)} placeholder="98290XXXXX" className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Role *</span>
                <select value={staffRole} onChange={(e) => setStaffRole(e.target.value as StaffRole)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="MANAGER">Shop Manager</option>
                  <option value="SALESMAN">Salesman</option>
                  <option value="CASHIER">Cashier</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Email (optional)</span>
                <input type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="staff@email.com" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Assigned Branch</span>
                <select value={staffBranchId} onChange={(e) => setStaffBranchId(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </label>
            </div>
            {staffRole === 'MANAGER' && (
              <div className="space-y-2 bg-sky-50/70 border border-sky-200 rounded-lg p-3">
                <div className="text-[11px] font-bold text-[#0369A1]">Manager Permissions</div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5">
                    <span className="text-slate-700 font-medium">Max Disc %</span>
                    <input type="number" min={0} max={100} value={staffMaxDisc} onChange={(e) => setStaffMaxDisc(Number(e.target.value))} className="w-16 px-2 py-1 border border-slate-300 rounded bg-white tabular-nums" />
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={staffCanPurchase} onChange={(e) => setStaffCanPurchase(e.target.checked)} className="accent-[#0284C7]" />
                    <span>Purchase</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={staffCanReturn} onChange={(e) => setStaffCanReturn(e.target.checked)} className="accent-[#0284C7]" />
                    <span>Returns</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={staffCanReports} onChange={(e) => setStaffCanReports(e.target.checked)} className="accent-[#0284C7]" />
                    <span>Reports</span>
                  </label>
                </div>
              </div>
            )}
            <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              {editingStaffId ? 'Update User' : 'Add User'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-700" />
                  Primary Admin Accounts (Fixed — 2)
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                  Locked
                </span>
              </div>
              <div className="space-y-1.5">
                {PRIMARY_ADMIN_EMAILS.map((email) => (
                  <div key={email} className="flex items-center justify-between gap-2 bg-white border border-amber-200/80 rounded-lg px-3 py-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 truncate">{email}</span>
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded shrink-0">
                      PERMANENT ADMIN
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-amber-900/80">
                Only these 2 email IDs have Admin privileges (delete OTP approval, refund approval, settings, and adding staff).
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Added Staff Users ({staff.length})</h2>
                  <p className="text-[11px] text-slate-500">Switch active role from the top-right Operator menu.</p>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
              {staff.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No users added yet. Use the form to add your first Shop Manager, Cashier, or Salesman.</div>
              ) : staff.map((s) => (
                <div key={s.id} className="p-4 space-y-2 text-xs hover:bg-slate-50/50">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{s.name}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          s.role === 'ADMIN' ? 'bg-amber-100 text-amber-800' :
                          s.role === 'MANAGER' ? 'bg-sky-100 text-[#0284C7]' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {s.role}
                        </span>
                        {!s.isActive && <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold">INACTIVE</span>}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {branches.find((b) => b.id === s.branchId)?.name || 'All Branches'}
                        {s.phone ? ` · ${s.phone}` : ''}
                        {s.email ? ` · ${s.email}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button type="button" onClick={() => handleEditStaff(s)} className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-[#0284C7] cursor-pointer" title="Edit user">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateManagerPerm(s, { isActive: !s.isActive })}
                        className="px-2 py-1 rounded border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        {s.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button type="button" onClick={async () => user && removeDoc(user.uid, 'staff', s.id)} className="p-1.5 rounded border border-slate-200 text-slate-400 hover:text-red-600 cursor-pointer" title="Delete user">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {s.role === 'MANAGER' && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] bg-sky-50/60 border border-sky-100 rounded-lg px-3 py-2">
                      <select
                        value={s.branchId || branches[0]?.id || ''}
                        onChange={(e) => updateManagerPerm(s, { branchId: e.target.value })}
                        className="px-2 py-1 border border-slate-300 rounded bg-white"
                      >
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1">
                        <span className="text-slate-600">Disc ≤</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          defaultValue={s.maxDiscountPercent ?? 10}
                          onBlur={(e) => updateManagerPerm(s, { maxDiscountPercent: Number(e.target.value) || 0 })}
                          className="w-14 px-1.5 py-0.5 border border-slate-300 rounded bg-white tabular-nums"
                        />
                        <span>%</span>
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input type="checkbox" checked={s.canPurchase !== false} onChange={(e) => updateManagerPerm(s, { canPurchase: e.target.checked })} className="accent-[#0284C7]" />
                        <span>Purchase</span>
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input type="checkbox" checked={s.canReturn !== false} onChange={(e) => updateManagerPerm(s, { canReturn: e.target.checked })} className="accent-[#0284C7]" />
                        <span>Return</span>
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input type="checkbox" checked={s.canViewReports !== false} onChange={(e) => updateManagerPerm(s, { canViewReports: e.target.checked })} className="accent-[#0284C7]" />
                        <span>Reports</span>
                      </label>
                    </div>
                  )}
                </div>
              ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Backup & Restore */}
      {activeTab === 'BACKUP' && (
      <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Backup &amp; Restore (.json)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Export showroom settings, branches, brands, offers, products, and parties. Restoring automatically downloads a safety snapshot first.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => downloadBackup()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Backup
          </button>
          <button
            type="button"
            disabled={restoring}
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {restoring ? 'Restoring...' : 'Restore JSON'}
          </button>
          <input ref={restoreInputRef} type="file" accept=".json,application/json" onChange={handleRestoreFile} className="hidden" />
        </div>
      </div>

      {/* Demo Data Cleanup (Go Live) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Live Data Status</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {demoActive
              ? 'Demo showroom records are still detected. Click Clear Demo Data to wipe all sample records (your real live bills and products stay untouched).'
              : 'No demo records detected — your workspace is running completely clean in Live Mode.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!demoActive ? (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Workspace Clean
            </div>
          ) : (
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Demo Data (Go Live)
            </button>
          )}
        </div>
      </div>

      {confirmClear && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Clear Demo Data &amp; Go Live?</h3>
            <p className="text-xs text-slate-600">
              Only demo-seeded records (branches, sample staff, products, offers, bills, purchase, transfer &amp; credit note)
              will be deleted. Your live bills, products, and audit logs remain safe.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmClear(false)} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={demoBusy}
                onClick={async () => {
                  if (!user) return;
                  setDemoBusy(true);
                  try {
                    await clearDemoData(user.uid);
                    setConfirmClear(false);
                    notify('Demo data cleared — ready to go live!');
                  } catch {
                    notify('Could not clear demo data', 'error');
                  } finally {
                    setDemoBusy(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {demoBusy ? 'Clearing...' : 'Yes, Remove Demo Data'}
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
      )}

      {/* Permanent Audit Logs */}
      {activeTab === 'AUDIT' && (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Security &amp; Audit Logs</h2>
            <p className="text-[11px] text-slate-500">
              Append-only log of bill modifications, day closings (bill locks), Excel imports, purchase cancels, and backup restores.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">{auditLogs.length} events</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 text-left font-semibold">Date</th>
                <th className="px-3 py-2.5 text-left font-semibold">Action</th>
                <th className="px-3 py-2.5 text-left font-semibold">Ref / Branch</th>
                <th className="px-3 py-2.5 text-left font-semibold">Actor</th>
                <th className="px-3 py-2.5 text-left font-semibold">Summary</th>
                <th className="px-4 py-2.5 text-right font-semibold">Alert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No audit events logged yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600 tabular-nums">{formatDisplayDate(log.date)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.action === 'BILL_MODIFIED'
                            ? 'bg-amber-100 text-amber-800'
                            : log.action === 'DAY_CLOSED'
                            ? 'bg-slate-800 text-white'
                            : log.action === 'PURCHASE_CANCELLED'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-sky-50 text-[#0284C7]'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">{log.refNo}</div>
                      <div className="text-[10px] text-slate-400">{log.branchName || '-'}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{log.actorName}</div>
                      <div className="text-[10px] text-slate-400">{log.actorRole}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 max-w-md">
                      {log.summary}
                      {log.beforeAmount != null && log.afterAmount != null && (
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                          {formatINR(log.beforeAmount)} → {formatINR(log.afterAmount)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {log.action === 'BILL_MODIFIED' ? (
                        <a
                          href={buildAdminMailtoUrl(
                            log.adminEmail || form.adminEmails,
                            `[ALERT] Bill ${log.refNo} Modified — ${settings?.companyName || 'FASHION & FABRIC'}`,
                            `${log.summary}\n\nBranch: ${log.branchName || '-'}\nActor: ${log.actorName} (${log.actorRole})\nDate: ${log.date}`
                          )}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 text-amber-800 font-semibold hover:bg-amber-100"
                        >
                          <Mail className="w-3 h-3" />
                          Email Admin
                        </a>
                      ) : (
                        <span className="text-[10px] text-slate-400">—</span>
                      )}
                    </td>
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
