import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Cake,
  Download,
  Gift,
  Heart,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { addLedgerEntry, removeDoc, saveParty } from '../lib/erp-data';
import { daysUntilAnnualDate, downloadCSV, formatINR, formatMonthDay, todayISO } from '../lib/format';
import OfferMessageModal from '../components/OfferMessageModal';
import type { LedgerMode, Party, PartyType } from '../types/erp';

type CustomerSegment = 'ALL' | 'BIRTHDAYS' | 'ANNIVERSARIES' | 'DUES' | 'LOYALTY';

export default function Parties({ kind }: { kind: PartyType }) {
  const { user, settings, offers, parties, writeBranch, notify } = useErp();
  const [searchParams] = useSearchParams();
  const nameRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<CustomerSegment>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [anniversaryDate, setAnniversaryDate] = useState('');
  const [preferredSize, setPreferredSize] = useState('');
  const [loyaltyPoints, setLoyaltyPoints] = useState(0);
  const [offerOptIn, setOfferOptIn] = useState(true);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [saving, setSaving] = useState(false);

  const [settleParty, setSettleParty] = useState<Party | null>(null);
  const [settleAmount, setSettleAmount] = useState(0);
  const [settleMode, setSettleMode] = useState<LedgerMode>('CASH');

  const [offerTarget, setOfferTarget] = useState<{
    mode: 'SINGLE' | 'BROADCAST';
    customer?: Party;
    template?: 'NEW_OFFER' | 'BIRTHDAY' | 'ANNIVERSARY' | 'LOYALTY' | 'CUSTOM';
  } | null>(null);

  const label = kind === 'CUSTOMER' ? 'Customer' : 'Supplier';

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setTimeout(() => nameRef.current?.focus(), 60);
    }
  }, [searchParams]);

  const allOfKind = useMemo(() => parties.filter((p) => p.partyType === kind), [parties, kind]);

  const upcomingBirthdays = useMemo(
    () =>
      kind === 'CUSTOMER'
        ? allOfKind.filter((p) => {
            const d = daysUntilAnnualDate(p.dateOfBirth);
            return d !== null && d <= 30;
          })
        : [],
    [allOfKind, kind]
  );

  const upcomingAnniversaries = useMemo(
    () =>
      kind === 'CUSTOMER'
        ? allOfKind.filter((p) => {
            const d = daysUntilAnnualDate(p.anniversaryDate);
            return d !== null && d <= 30;
          })
        : [],
    [allOfKind, kind]
  );

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allOfKind.filter((p) => {
      if (kind === 'CUSTOMER') {
        if (segment === 'BIRTHDAYS') {
          const d = daysUntilAnnualDate(p.dateOfBirth);
          if (d === null || d > 30) return false;
        } else if (segment === 'ANNIVERSARIES') {
          const d = daysUntilAnnualDate(p.anniversaryDate);
          if (d === null || d > 30) return false;
        } else if (segment === 'DUES' && p.currentBalance <= 0) {
          return false;
        } else if (segment === 'LOYALTY' && (p.loyaltyPoints ?? 0) <= 0) {
          return false;
        }
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.phone || '').includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.preferredSize || '').toLowerCase().includes(q)
      );
    });
  }, [allOfKind, kind, search, segment]);

  const totalBalance = list.reduce((s, p) => s + (p.currentBalance || 0), 0);
  const totalPoints = list.reduce((s, p) => s + (p.loyaltyPoints || 0), 0);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setEmail('');
    setGstin('');
    setAddress('');
    setDateOfBirth('');
    setAnniversaryDate('');
    setPreferredSize('');
    setLoyaltyPoints(0);
    setOfferOptIn(true);
    setOpeningBalance(0);
  };

  const startEdit = (p: Party) => {
    setEditingId(p.id);
    setName(p.name);
    setPhone(p.phone || '');
    setEmail(p.email || '');
    setGstin(p.gstin || '');
    setAddress(p.address || '');
    setDateOfBirth(p.dateOfBirth || '');
    setAnniversaryDate(p.anniversaryDate || '');
    setPreferredSize(p.preferredSize || '');
    setLoyaltyPoints(p.loyaltyPoints ?? 0);
    setOfferOptIn(p.offerOptIn !== false);
    setOpeningBalance(p.currentBalance || 0);
    setTimeout(() => nameRef.current?.focus(), 60);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true);
    try {
      const existing = editingId ? parties.find((p) => p.id === editingId) : undefined;
      await saveParty(
        user.uid,
        {
          partyType: kind,
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          gstin: gstin.trim(),
          openingBalance: existing ? existing.openingBalance ?? 0 : Number(openingBalance) || 0,
          currentBalance: existing ? existing.currentBalance : Number(openingBalance) || 0,
          loyaltyPoints: kind === 'CUSTOMER' ? Math.max(0, Number(loyaltyPoints) || 0) : 0,
          ...(kind === 'CUSTOMER'
            ? {
                dateOfBirth,
                anniversaryDate,
                preferredSize: preferredSize.trim(),
                offerOptIn,
              }
            : {}),
          notes: existing?.notes || '',
        },
        editingId || undefined
      );
      notify(editingId ? `${label} profile updated` : `${label} added`);
      resetForm();
    } catch {
      notify(`Could not save ${label.toLowerCase()}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSettle = async () => {
    if (!user || !settleParty || settleAmount <= 0) return;
    try {
      await addLedgerEntry(
        user.uid,
        {
          entryNo: `${kind === 'CUSTOMER' ? 'RCP' : 'PAY'}-${Date.now().toString().slice(-4)}`,
          date: todayISO(),
          branchId: writeBranch?.id || '',
          category: kind === 'CUSTOMER' ? 'RECEIPT' : 'PAYMENT',
          direction: kind === 'CUSTOMER' ? 'IN' : 'OUT',
          paymentMode: settleMode,
          partyName: settleParty.name,
          description: `${kind === 'CUSTOMER' ? 'Payment received from' : 'Paid to'} ${settleParty.name}`,
          amount: Number(settleAmount),
        },
        { id: settleParty.id, balanceDelta: -Number(settleAmount) }
      );
      setSettleParty(null);
      setSettleAmount(0);
      notify(kind === 'CUSTOMER' ? 'Receipt recorded' : 'Payment recorded');
    } catch {
      notify('Could not record settlement', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Upcoming Birthdays / Anniversaries Banner for Showroom Customers */}
      {kind === 'CUSTOMER' && (upcomingBirthdays.length > 0 || upcomingAnniversaries.length > 0) && (
        <div className="bg-gradient-to-r from-amber-50 via-rose-50 to-sky-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            {upcomingBirthdays.length > 0 && (
              <button
                type="button"
                onClick={() => setSegment('BIRTHDAYS')}
                className="inline-flex items-center gap-1.5 font-semibold text-amber-900 hover:underline cursor-pointer"
              >
                <Cake className="w-4 h-4 text-amber-600" />
                {upcomingBirthdays.length} Upcoming Birthday(s) (next 30 days)
              </button>
            )}
            {upcomingAnniversaries.length > 0 && (
              <button
                type="button"
                onClick={() => setSegment('ANNIVERSARIES')}
                className="inline-flex items-center gap-1.5 font-semibold text-rose-900 hover:underline cursor-pointer"
              >
                <Heart className="w-4 h-4 text-rose-500" />
                {upcomingAnniversaries.length} Upcoming Anniversary(ies)
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              setOfferTarget({
                mode: 'BROADCAST',
                template: upcomingBirthdays.length > 0 ? 'BIRTHDAY' : 'ANNIVERSARY',
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Send Special Offer Wishes
          </button>
        </div>
      )}

      {/* Search + Broadcast + Export Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${label.toLowerCase()} name, phone, size...`}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="text-slate-600 tabular-nums">
              {kind === 'CUSTOMER' ? (
                <>
                  Points: <strong className="text-[#0284C7]">{totalPoints}</strong> · Udhaar:{' '}
                  <strong className="text-slate-900">{formatINR(totalBalance)}</strong>
                </>
              ) : (
                <>
                  Total Payable: <strong className="text-slate-900">{formatINR(totalBalance)}</strong>
                </>
              )}
            </span>
            {kind === 'CUSTOMER' && (
              <button
                type="button"
                onClick={() => setOfferTarget({ mode: 'BROADCAST', template: 'NEW_OFFER' })}
                className="inline-flex items-center gap-1.5 px-3 py-2 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Send New Offer
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  `${label.toLowerCase()}s.csv`,
                  kind === 'CUSTOMER'
                    ? ['Name', 'Phone', 'Email', 'DOB', 'Anniversary', 'Preferred Size', 'Offer Opt-In', 'Balance', 'Loyalty Points']
                    : ['Name', 'Phone', 'Address', 'GSTIN', 'Balance'],
                  list.map((p) =>
                    kind === 'CUSTOMER'
                      ? [
                          p.name,
                          p.phone || '',
                          p.email || '',
                          p.dateOfBirth || '',
                          p.anniversaryDate || '',
                          p.preferredSize || '',
                          p.offerOptIn === false ? 'NO' : 'YES',
                          p.currentBalance,
                          p.loyaltyPoints ?? 0,
                        ]
                      : [p.name, p.phone || '', p.address || '', p.gstin || '', p.currentBalance]
                  )
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {kind === 'CUSTOMER' && (
          <div className="flex flex-wrap gap-1.5 text-[11px] pt-1">
            {(
              [
                ['ALL', `All (${allOfKind.length})`],
                ['BIRTHDAYS', `Birthdays (${upcomingBirthdays.length})`],
                ['ANNIVERSARIES', `Anniversaries (${upcomingAnniversaries.length})`],
                ['LOYALTY', `With Points (${allOfKind.filter((p) => (p.loyaltyPoints ?? 0) > 0).length})`],
                ['DUES', `Udhaar Dues (${allOfKind.filter((p) => p.currentBalance > 0).length})`],
              ] as [CustomerSegment, string][]
            ).map(([key, txt]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSegment(key)}
                className={`px-2.5 py-1 rounded-md border font-semibold cursor-pointer ${
                  segment === key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {txt}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Add / Edit Form */}
        <form onSubmit={handleSave} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              {editingId ? `Edit ${label}` : `Add ${label}`}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">{label} Name *</span>
            <input ref={nameRef} required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" placeholder={kind === 'CUSTOMER' ? 'Full name' : 'Distributor name'} />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">Mobile Number {kind === 'CUSTOMER' ? '(for Offers & WhatsApp)' : ''}</span>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98290XXXXX" className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
          </label>

          {kind === 'CUSTOMER' ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                    <Cake className="w-3 h-3 text-amber-500" /> Date of Birth
                  </span>
                  <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                    <Heart className="w-3 h-3 text-rose-500" /> Anniversary
                  </span>
                  <input type="date" value={anniversaryDate} onChange={(e) => setAnniversaryDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Preferred Size</span>
                  <input value={preferredSize} onChange={(e) => setPreferredSize(e.target.value)} placeholder="M / 40 / 32" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                    <Gift className="w-3 h-3 text-[#0284C7]" /> Loyalty Points
                  </span>
                  <input type="number" min={0} value={loyaltyPoints} onChange={(e) => setLoyaltyPoints(Number(e.target.value) || 0)} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Email (optional)</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="customer@email.com" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </label>
            </>
          ) : (
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">GSTIN</span>
              <input value={gstin} onChange={(e) => setGstin(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono" />
            </label>
          )}

          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">Address</span>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          </label>

          {!editingId && (
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Opening Balance (₹)</span>
              <input type="number" value={openingBalance} onChange={(e) => setOpeningBalance(Number(e.target.value) || 0)} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
            </label>
          )}

          {kind === 'CUSTOMER' && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={offerOptIn}
                onChange={(e) => setOfferOptIn(e.target.checked)}
                className="rounded border-slate-300"
              />
              Opt-in for WhatsApp / SMS new offer messages
            </label>
          )}

          <button type="submit" disabled={saving} className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-lg cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : editingId ? `Update ${label}` : `Save ${label}`}
          </button>
        </form>

        {/* Directory Table */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">{label}</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Mobile</th>
                  {kind === 'CUSTOMER' && <th className="px-3 py-2.5 text-left font-semibold">DOB / Anniversary</th>}
                  {kind === 'CUSTOMER' && <th className="px-3 py-2.5 text-right font-semibold">Points</th>}
                  <th className="px-3 py-2.5 text-right font-semibold">Balance</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.length === 0 ? (
                  <tr>
                    <td colSpan={kind === 'CUSTOMER' ? 6 : 4} className="px-4 py-10 text-center text-sm text-slate-500">
                      No matching {label.toLowerCase()}s found.
                    </td>
                  </tr>
                ) : (
                  list.map((p) => {
                    const bdayDays = daysUntilAnnualDate(p.dateOfBirth);
                    const anniDays = daysUntilAnnualDate(p.anniversaryDate);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
                            <span>{p.name}</span>
                            {p.preferredSize && (
                              <span className="text-[9px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                {p.preferredSize}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{p.address || p.gstin || p.email || '—'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-xs font-mono text-slate-600">{p.phone || '—'}</td>
                        {kind === 'CUSTOMER' && (
                          <td className="px-3 py-2.5 text-[11px] space-y-0.5">
                            {p.dateOfBirth ? (
                              <div className={`inline-flex items-center gap-1 mr-2 ${bdayDays !== null && bdayDays <= 7 ? 'font-bold text-amber-700' : 'text-slate-600'}`}>
                                <Cake className="w-3 h-3 text-amber-500" />
                                {formatMonthDay(p.dateOfBirth)}
                                {bdayDays === 0 ? ' (Today!)' : bdayDays !== null && bdayDays <= 7 ? ` (${bdayDays}d)` : ''}
                              </div>
                            ) : null}
                            {p.anniversaryDate ? (
                              <div className={`inline-flex items-center gap-1 ${anniDays !== null && anniDays <= 7 ? 'font-bold text-rose-700' : 'text-slate-600'}`}>
                                <Heart className="w-3 h-3 text-rose-500" />
                                {formatMonthDay(p.anniversaryDate)}
                                {anniDays === 0 ? ' (Today!)' : anniDays !== null && anniDays <= 7 ? ` (${anniDays}d)` : ''}
                              </div>
                            ) : null}
                            {!p.dateOfBirth && !p.anniversaryDate && <span className="text-slate-400">—</span>}
                          </td>
                        )}
                        {kind === 'CUSTOMER' && (
                          <td className="px-3 py-2.5 text-right text-xs font-bold text-[#0284C7] tabular-nums">
                            {p.loyaltyPoints ?? 0}
                          </td>
                        )}
                        <td className={`px-3 py-2.5 text-right font-bold tabular-nums ${p.currentBalance > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
                          {formatINR(p.currentBalance)}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {kind === 'CUSTOMER' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setOfferTarget({
                                    mode: 'SINGLE',
                                    customer: p,
                                    template:
                                      bdayDays !== null && bdayDays <= 7
                                        ? 'BIRTHDAY'
                                        : anniDays !== null && anniDays <= 7
                                        ? 'ANNIVERSARY'
                                        : 'NEW_OFFER',
                                  })
                                }
                                title="Send WhatsApp/SMS offer"
                                className="p-1.5 rounded text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEdit(p)}
                              title={`Edit ${label}`}
                              className="p-1.5 rounded text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSettleParty(p);
                                setSettleAmount(Math.max(0, p.currentBalance));
                              }}
                              className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] cursor-pointer px-1"
                            >
                              {kind === 'CUSTOMER' ? 'Receive' : 'Pay'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!user) return;
                                await removeDoc(user.uid, 'parties', p.id);
                                notify(`${label} deleted`, 'info');
                              }}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {settleParty && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {kind === 'CUSTOMER' ? 'Receive Payment' : 'Pay Supplier'} · {settleParty.name}
            </h3>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Amount (₹)</span>
                <input
                  type="number"
                  min={1}
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Mode</span>
                <select value={settleMode} onChange={(e) => setSettleMode(e.target.value as LedgerMode)} className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSettleParty(null)} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleSettle} className="px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg cursor-pointer">
                Save Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {offerTarget && (
        <OfferMessageModal
          customer={offerTarget.mode === 'SINGLE' ? offerTarget.customer : null}
          customers={allOfKind}
          offers={offers}
          settings={settings}
          initialTemplate={offerTarget.template || 'NEW_OFFER'}
          onNotify={notify}
          onClose={() => setOfferTarget(null)}
        />
      )}
    </div>
  );
}
