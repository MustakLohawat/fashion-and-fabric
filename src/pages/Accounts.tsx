import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, FileSpreadsheet, FileText, Printer, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { addLedgerEntry, deleteInvoiceWithAudit, saveDayClosing } from '../lib/erp-data';
import { exportRowsToExcel } from '../lib/excel';
import { exportReportToPdf } from '../lib/pdf';
import { formatDisplayDate, formatINR, todayISO } from '../lib/format';
import PaymentAccountsManager from '../components/PaymentAccountsManager';
import ThermalReceiptModal from '../components/ThermalReceiptModal';
import AdminOtpModal from '../components/AdminOtpModal';
import type { Invoice, LedgerCategory, LedgerDirection, LedgerMode } from '../types/erp';

type AccountsTab = 'REGISTER' | 'CASHBOOK' | 'DAY_CLOSE' | 'BANKS';

export default function Accounts() {
  const {
    user,
    settings,
    branches,
    ledger,
    invoices,
    returns,
    dayClosings,
    writeBranch,
    isManagerView,
    actorName,
    actorRole,
    notify,
  } = useErp();
  const [searchParams] = useSearchParams();
  const partyInputRef = useRef<HTMLInputElement | null>(null);
  const today = todayISO();
  const monthStart = `${today.slice(0, 7)}-01`;

  const [tab, setTab] = useState<AccountsTab>('REGISTER');
  const [category, setCategory] = useState<LedgerCategory>('EXPENSE');
  const [direction, setDirection] = useState<LedgerDirection>('OUT');
  const [paymentMode, setPaymentMode] = useState<LedgerMode>('CASH');
  const [partyName, setPartyName] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(0);
  const [saving, setSaving] = useState(false);

  // Sales Register filters
  const [regFrom, setRegFrom] = useState(monthStart);
  const [regTo, setRegTo] = useState(today);
  const [regBranch, setRegBranch] = useState(isManagerView ? writeBranch?.id || '' : '');
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [viewReceipt, setViewReceipt] = useState<Invoice | null>(null);
  const [otpDeleteInvoice, setOtpDeleteInvoice] = useState<Invoice | null>(null);

  // Day closing state
  const [openingCash, setOpeningCash] = useState(2000);
  const [countedCash, setCountedCash] = useState(0);
  const [closingNotes, setClosingNotes] = useState('');

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'banks') setTab('BANKS');
    else if (t === 'register') setTab('REGISTER');
    else if (t === 'close') setTab('DAY_CLOSE');
    else if (t === 'cashbook') setTab('CASHBOOK');
    if (searchParams.get('new') === 'expense') {
      setTab('CASHBOOK');
      setCategory('EXPENSE');
      setDirection('OUT');
      setTimeout(() => partyInputRef.current?.focus(), 60);
    }
  }, [searchParams]);

  useEffect(() => {
    if (isManagerView && writeBranch?.id) {
      setRegBranch(writeBranch.id);
    }
  }, [isManagerView, writeBranch?.id]);

  const totals = useMemo(() => {
    const totalIn = ledger.filter((e) => e.direction === 'IN').reduce((s, e) => s + e.amount, 0);
    const totalOut = ledger.filter((e) => e.direction === 'OUT').reduce((s, e) => s + e.amount, 0);
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [ledger]);

  const registerRows = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string;
        bills: Invoice[];
        qty: number;
        cash: number;
        upi: number;
        card: number;
        credit: number;
        returns: number;
        net: number;
        closed: boolean;
      }
    >();
    const matchRange = (d: string) => {
      if (regFrom && d < regFrom) return false;
      if (regTo && d > regTo) return false;
      return true;
    };
    const matchBranch = (bId?: string) => !regBranch || bId === regBranch;

    for (const inv of invoices) {
      if (inv.status === 'HELD') continue;
      if (!matchRange(inv.date) || !matchBranch(inv.branchId)) continue;
      const cur = map.get(inv.date) || {
        date: inv.date,
        bills: [],
        qty: 0,
        cash: 0,
        upi: 0,
        card: 0,
        credit: 0,
        returns: 0,
        net: 0,
        closed: false,
      };
      cur.bills.push(inv);
      cur.qty += inv.itemsCount || 0;
      if (inv.paymentMode === 'CASH') cur.cash += inv.totalAmount || 0;
      else if (inv.paymentMode === 'UPI') cur.upi += inv.totalAmount || 0;
      else if (inv.paymentMode === 'CARD') cur.card += inv.totalAmount || 0;
      else if (inv.paymentMode === 'CREDIT') cur.credit += inv.totalAmount || 0;
      else if (inv.paymentMode === 'MIXED') {
        cur.cash += inv.cashReceived || 0;
        cur.upi += inv.upiAmount || 0;
        cur.card += inv.cardAmount || 0;
      }
      cur.net += inv.totalAmount || 0;
      map.set(inv.date, cur);
    }

    for (const r of returns) {
      if (!matchRange(r.date) || !matchBranch(r.branchId)) continue;
      const cur = map.get(r.date) || {
        date: r.date,
        bills: [],
        qty: 0,
        cash: 0,
        upi: 0,
        card: 0,
        credit: 0,
        returns: 0,
        net: 0,
        closed: false,
      };
      cur.returns += r.amount || 0;
      map.set(r.date, cur);
    }

    const closedDates = new Set(
      dayClosings.filter((dc) => matchBranch(dc.branchId)).map((dc) => dc.date)
    );
    return Array.from(map.values())
      .map((row) => ({ ...row, closed: closedDates.has(row.date) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [invoices, returns, dayClosings, regFrom, regTo, regBranch]);

  const regTotals = useMemo(() => {
    return registerRows.reduce(
      (acc, r) => ({
        bills: acc.bills + r.bills.length,
        qty: acc.qty + r.qty,
        cash: acc.cash + r.cash,
        upi: acc.upi + r.upi,
        card: acc.card + r.card,
        credit: acc.credit + r.credit,
        returns: acc.returns + r.returns,
        net: acc.net + r.net,
      }),
      { bills: 0, qty: 0, cash: 0, upi: 0, card: 0, credit: 0, returns: 0, net: 0 }
    );
  }, [registerRows]);

  const todaySummary = useMemo(() => {
    const dayInv = invoices.filter((i) => i.status !== 'HELD' && i.date === today);
    const cashSales = dayInv.reduce(
      (s, i) => s + (i.paymentMode === 'CASH' ? i.totalAmount : i.paymentMode === 'MIXED' ? i.cashReceived || 0 : 0),
      0
    );
    const upiSales = dayInv.reduce(
      (s, i) => s + (i.paymentMode === 'UPI' ? i.totalAmount : i.paymentMode === 'MIXED' ? i.upiAmount || 0 : 0),
      0
    );
    const cardSales = dayInv.reduce(
      (s, i) => s + (i.paymentMode === 'CARD' ? i.totalAmount : i.paymentMode === 'MIXED' ? i.cardAmount || 0 : 0),
      0
    );
    const creditSales = dayInv.filter((i) => i.paymentMode === 'CREDIT').reduce((s, i) => s + i.totalAmount, 0);
    const expenses = ledger
      .filter((e) => e.date === today && e.category === 'EXPENSE' && e.paymentMode === 'CASH')
      .reduce((s, e) => s + e.amount, 0);
    const expectedCash = openingCash + cashSales - expenses;
    return { cashSales, upiSales, cardSales, creditSales, expenses, expectedCash };
  }, [invoices, ledger, today, openingCash]);

  const handleExportRegisterExcel = () => {
    const headers = ['Date', 'Bills', 'Qty', 'Cash (₹)', 'UPI (₹)', 'Card (₹)', 'Credit (₹)', 'Returns (₹)', 'Net Sale (₹)', 'Status'];
    const rows: (string | number)[][] = registerRows.map((r) => [
      formatDisplayDate(r.date),
      r.bills.length,
      r.qty,
      Number(r.cash.toFixed(2)),
      Number(r.upi.toFixed(2)),
      Number(r.card.toFixed(2)),
      Number(r.credit.toFixed(2)),
      Number(r.returns.toFixed(2)),
      Number(r.net.toFixed(2)),
      r.closed ? 'CLOSED' : 'OPEN',
    ]);
    rows.push(['TOTAL', regTotals.bills, regTotals.qty, Number(regTotals.cash.toFixed(2)), Number(regTotals.upi.toFixed(2)), Number(regTotals.card.toFixed(2)), Number(regTotals.credit.toFixed(2)), Number(regTotals.returns.toFixed(2)), Number(regTotals.net.toFixed(2)), '']);
    exportRowsToExcel(`FF_Sales_Register_${today}.xlsx`, 'Sales Register', headers, rows);
  };

  const handleExportRegisterPdf = () => {
    const headers = ['Date', 'Bills', 'Qty', 'Cash (₹)', 'UPI (₹)', 'Card (₹)', 'Credit (₹)', 'Returns (₹)', 'Net Sale (₹)', 'Status'];
    const rows: (string | number)[][] = registerRows.map((r) => [
      formatDisplayDate(r.date),
      r.bills.length,
      r.qty,
      Number(r.cash.toFixed(2)),
      Number(r.upi.toFixed(2)),
      Number(r.card.toFixed(2)),
      Number(r.credit.toFixed(2)),
      Number(r.returns.toFixed(2)),
      Number(r.net.toFixed(2)),
      r.closed ? 'CLOSED' : 'OPEN',
    ]);
    exportReportToPdf({
      filename: `FF_Sales_Register_${today}.pdf`,
      title: 'Date-wise Sales Register',
      subtitle: `${regFrom ? formatDisplayDate(regFrom) : 'Start'} to ${regTo ? formatDisplayDate(regTo) : 'Today'}`,
      companyName: settings?.companyName || 'FASHION & FABRIC',
      gstin: settings?.gstin,
      address: settings?.address,
      phone: settings?.phone,
      headers,
      rows,
      rightCols: [1, 2, 3, 4, 5, 6, 7, 8],
      totals: ['TOTAL', regTotals.bills, regTotals.qty, Number(regTotals.cash.toFixed(2)), Number(regTotals.upi.toFixed(2)), Number(regTotals.card.toFixed(2)), Number(regTotals.credit.toFixed(2)), Number(regTotals.returns.toFixed(2)), Number(regTotals.net.toFixed(2)), ''],
      kpis: [
        { label: 'Total Sales', value: formatINR(regTotals.net) },
        { label: 'Cash Sales', value: formatINR(regTotals.cash) },
        { label: 'UPI / PhonePe', value: formatINR(regTotals.upi) },
        { label: 'Bills / Card', value: `${regTotals.bills} / ${formatINR(regTotals.card)}` },
      ],
    });
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || amount <= 0) return;
    setSaving(true);
    try {
      await addLedgerEntry(user.uid, {
        entryNo: `${category.slice(0, 3)}-${100 + ledger.length + 1}`,
        date: today,
        branchId: writeBranch?.id || '',
        category,
        direction,
        paymentMode,
        partyName: partyName.trim() || 'Showroom',
        description: description.trim(),
        amount: Number(amount),
      });
      setPartyName('');
      setDescription('');
      setAmount(0);
      notify('Ledger entry recorded');
    } catch {
      notify('Could not save entry', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveDayClosing(
        user.uid,
        {
          date: today,
          branchId: writeBranch?.id || '',
          openingCash,
          cashSales: todaySummary.cashSales,
          upiSales: todaySummary.upiSales,
          cardSales: todaySummary.cardSales,
          expenses: todaySummary.expenses,
          expectedCash: todaySummary.expectedCash,
          countedCash,
          variance: countedCash - todaySummary.expectedCash,
          closedBy: actorName || user.displayName || user.email || 'Owner',
          notes: closingNotes.trim(),
        },
        writeBranch?.name
      );
      setClosingNotes('');
      notify('Day closing saved — today bills for this branch are now LOCKED');
    } catch {
      notify('Could not save day closing', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sortedLedger = useMemo(
    () => [...ledger].sort((a, b) => (b.date + b.entryNo).localeCompare(a.date + a.entryNo)),
    [ledger]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Cash / Bank In</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">{formatINR(totals.totalIn)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Expenses / Out</div>
          <div className="mt-1 text-2xl font-extrabold text-red-700 tabular-nums">{formatINR(totals.totalOut)}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Net Cashflow</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">{formatINR(totals.net)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(
          [
            ['REGISTER', 'Sales Register (Date-wise)'],
            ['CASHBOOK', 'Cashbook & Expenses'],
            ['DAY_CLOSE', 'Day Closing'],
            ['BANKS', 'Bank & UPI QR Setup'],
          ] as [AccountsTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'REGISTER' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={regBranch}
                disabled={isManagerView}
                onChange={(e) => setRegBranch(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
              >
                {!isManagerView && <option value="">All Branches</option>}
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <input type="date" value={regFrom} onChange={(e) => setRegFrom(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums" />
              <span className="text-slate-400">→</span>
              <input type="date" value={regTo} onChange={(e) => setRegTo(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums" />
              <button type="button" onClick={() => { setRegFrom(today); setRegTo(today); }} className="px-2.5 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 font-semibold cursor-pointer">Today</button>
              <button type="button" onClick={() => { setRegFrom(monthStart); setRegTo(today); }} className="px-2.5 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 font-semibold cursor-pointer">This Month</button>
              <button type="button" onClick={() => { setRegFrom(''); setRegTo(''); }} className="px-2.5 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 font-semibold cursor-pointer">All</button>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={handleExportRegisterExcel} className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer">
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
              </button>
              <button type="button" onClick={handleExportRegisterPdf} className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer">
                <FileText className="w-3.5 h-3.5" /> PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            {[
              ['Total Net Sales', formatINR(regTotals.net), 'text-[#0284C7]'],
              ['Total Bills', `${regTotals.bills} (${regTotals.qty} pcs)`, 'text-slate-900'],
              ['Cash Sales', formatINR(regTotals.cash), 'text-emerald-700'],
              ['UPI / PhonePe', formatINR(regTotals.upi), 'text-purple-700'],
              ['Card Sales', formatINR(regTotals.card), 'text-slate-800'],
              ['Credit / Returns', `${formatINR(regTotals.credit)} / ${formatINR(regTotals.returns)}`, 'text-amber-700'],
            ].map(([label, val, cls]) => (
              <div key={label} className="bg-white border border-slate-200 rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
                <div className={`text-sm font-extrabold tabular-nums mt-0.5 ${cls}`}>{val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-bold">Date</th>
                    <th className="px-2.5 py-2.5 text-right font-bold">Bills</th>
                    <th className="px-2.5 py-2.5 text-right font-bold">Qty</th>
                    <th className="px-2.5 py-2.5 text-right font-bold">Cash</th>
                    <th className="px-2.5 py-2.5 text-right font-bold">UPI</th>
                    <th className="px-2.5 py-2.5 text-right font-bold">Card</th>
                    <th className="px-2.5 py-2.5 text-right font-bold">Credit</th>
                    <th className="px-2.5 py-2.5 text-right font-bold">Returns</th>
                    <th className="px-3 py-2.5 text-right font-bold">Net Sale</th>
                    <th className="px-3 py-2.5 text-right font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {registerRows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-12 text-center text-slate-400 space-y-2">
                        <div>No sales found for selected date range.</div>
                        {(regFrom || regTo) && (
                          <button type="button" onClick={() => { setRegFrom(''); setRegTo(''); }} className="px-3 py-1 rounded bg-[#0284C7] text-white font-semibold cursor-pointer">
                            Show All Dates
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    registerRows.map((row) => {
                      const isExp = expandedDate === row.date;
                      return (
                        <Fragment key={row.date}>
                          <tr
                            onClick={() => setExpandedDate(isExp ? null : row.date)}
                            className="hover:bg-sky-50/50 cursor-pointer"
                          >
                            <td className="px-3 py-2.5 font-bold text-slate-900 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1">
                                {isExp ? <ChevronDown className="w-3.5 h-3.5 text-[#0284C7]" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                                {formatDisplayDate(row.date)}
                              </span>
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-semibold">{row.bills.length}</td>
                            <td className="px-2.5 py-2.5 text-right">{row.qty}</td>
                            <td className="px-2.5 py-2.5 text-right text-emerald-700 font-medium">{formatINR(row.cash)}</td>
                            <td className="px-2.5 py-2.5 text-right text-purple-700 font-medium">{formatINR(row.upi)}</td>
                            <td className="px-2.5 py-2.5 text-right">{formatINR(row.card)}</td>
                            <td className="px-2.5 py-2.5 text-right text-amber-700">{formatINR(row.credit)}</td>
                            <td className="px-2.5 py-2.5 text-right text-red-700">{formatINR(row.returns)}</td>
                            <td className="px-3 py-2.5 text-right font-extrabold text-slate-900">{formatINR(row.net)}</td>
                            <td className="px-3 py-2.5 text-right">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${row.closed ? 'bg-slate-800 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                                {row.closed ? 'CLOSED' : 'OPEN'}
                              </span>
                            </td>
                          </tr>
                          {isExp && row.bills.length > 0 && (
                            <tr key={`${row.date}-detail`} className="bg-slate-50/70">
                              <td colSpan={10} className="px-6 py-3">
                                <div className="space-y-1.5">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Bills on {formatDisplayDate(row.date)} ({row.bills.length})
                                  </div>
                                  {row.bills.map((b) => (
                                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
                                      <div className="flex items-center gap-2.5">
                                        <span className="font-mono font-bold text-[#0284C7]">{b.invoiceNo}</span>
                                        <span className="font-semibold text-slate-800">{b.customerName || 'Walk-in'}</span>
                                        {b.customerPhone && <span className="font-mono text-[10px] text-slate-400">{b.customerPhone}</span>}
                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-600">{b.paymentMode}</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="font-bold text-slate-900 mr-1">{formatINR(b.totalAmount)}</span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setViewReceipt(b);
                                          }}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0284C7] text-white text-[10px] font-semibold cursor-pointer"
                                        >
                                          <Printer className="w-3 h-3" /> Print
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setOtpDeleteInvoice(b);
                                          }}
                                          title="Delete bill (requires Admin OTP)"
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-red-200 text-red-600 hover:bg-red-50 text-[10px] font-semibold cursor-pointer"
                                        >
                                          <Trash2 className="w-3 h-3" /> Delete
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
                {registerRows.length > 0 && (
                  <tfoot className="bg-sky-50 border-t-2 border-sky-200 font-extrabold text-slate-900 tabular-nums">
                    <tr>
                      <td className="px-3 py-2.5">TOTAL</td>
                      <td className="px-2.5 py-2.5 text-right">{regTotals.bills}</td>
                      <td className="px-2.5 py-2.5 text-right">{regTotals.qty}</td>
                      <td className="px-2.5 py-2.5 text-right">{formatINR(regTotals.cash)}</td>
                      <td className="px-2.5 py-2.5 text-right">{formatINR(regTotals.upi)}</td>
                      <td className="px-2.5 py-2.5 text-right">{formatINR(regTotals.card)}</td>
                      <td className="px-2.5 py-2.5 text-right">{formatINR(regTotals.credit)}</td>
                      <td className="px-2.5 py-2.5 text-right">{formatINR(regTotals.returns)}</td>
                      <td className="px-3 py-2.5 text-right">{formatINR(regTotals.net)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'CASHBOOK' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleAddEntry} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Record Voucher / Expense</h2>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Category</span>
                <select
                  value={category}
                  onChange={(e) => {
                    const c = e.target.value as LedgerCategory;
                    setCategory(c);
                    setDirection(c === 'RECEIPT' || c === 'SALE' ? 'IN' : 'OUT');
                  }}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="EXPENSE">Expense</option>
                  <option value="RECEIPT">Receipt (In)</option>
                  <option value="PAYMENT">Payment (Out)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Mode</span>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as LedgerMode)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="BANK">Bank</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Party / Head</span>
              <input ref={partyInputRef} value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="e.g. Electricity bill, Staff tea" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Description</span>
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Amount (₹) *</span>
              <input type="number" required min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums text-sm" />
            </label>
            <button type="submit" disabled={saving} className="w-full py-2.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer">
              {saving ? 'Saving...' : 'Save Entry'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Voucher</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Particulars</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Mode</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Date</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedLedger.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">No cashbook entries yet.</td></tr>
                  ) : (
                    sortedLedger.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{e.entryNo}</td>
                        <td className="px-3 py-2.5">
                          <div className="text-xs font-semibold text-slate-900">{e.partyName}</div>
                          <div className="text-[11px] text-slate-500">{e.description || e.category}</div>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{e.paymentMode}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-500 tabular-nums">{formatDisplayDate(e.date)}</td>
                        <td className={`px-4 py-2.5 text-right font-bold tabular-nums ${e.direction === 'IN' ? 'text-emerald-700' : 'text-red-700'}`}>
                          {e.direction === 'IN' ? '+' : '-'}{formatINR(e.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'DAY_CLOSE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleCloseDay} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Close Drawer · {formatDisplayDate(today)}</h2>
            <div className="space-y-2 tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Opening Cash</span>
                <input type="number" value={openingCash} onChange={(e) => setOpeningCash(Number(e.target.value) || 0)} className="w-28 text-right px-2.5 py-1 border border-slate-300 rounded" />
              </div>
              <div className="flex justify-between text-slate-600"><span>Cash Sales Today</span><span>{formatINR(todaySummary.cashSales)}</span></div>
              <div className="flex justify-between text-purple-700"><span>UPI / PhonePe Today</span><span>{formatINR(todaySummary.upiSales)}</span></div>
              <div className="flex justify-between text-slate-600"><span>Card Sales Today</span><span>{formatINR(todaySummary.cardSales)}</span></div>
              <div className="flex justify-between text-amber-700"><span>Credit / Udhaar Today</span><span>{formatINR(todaySummary.creditSales)}</span></div>
              <div className="flex justify-between text-red-700"><span>Cash Expenses Today</span><span>-{formatINR(todaySummary.expenses)}</span></div>
              <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-200">
                <span>Expected Cash in Drawer</span>
                <span>{formatINR(todaySummary.expectedCash)}</span>
              </div>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Actual Counted Cash (₹)</span>
              <input type="number" required value={countedCash} onChange={(e) => setCountedCash(Number(e.target.value) || 0)} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums text-sm" />
            </label>
            <div className="flex justify-between text-xs font-semibold tabular-nums">
              <span>Variance</span>
              <span className={countedCash - todaySummary.expectedCash === 0 ? 'text-emerald-700' : 'text-amber-700'}>
                {formatINR(countedCash - todaySummary.expectedCash)}
              </span>
            </div>
            <input value={closingNotes} onChange={(e) => setClosingNotes(e.target.value)} placeholder="Closing notes" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            <button type="submit" disabled={saving} className="w-full py-2.5 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer">
              Save Day Closing
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">Closing History</h2>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Date</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Expected</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Counted</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dayClosings.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">No day closings recorded yet.</td></tr>
                ) : (
                  dayClosings.map((dc) => (
                    <tr key={dc.id}>
                      <td className="px-4 py-2.5 text-xs font-medium">{formatDisplayDate(dc.date)}</td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums">{formatINR(dc.expectedCash)}</td>
                      <td className="px-3 py-2.5 text-right text-xs font-semibold tabular-nums">{formatINR(dc.countedCash)}</td>
                      <td className={`px-4 py-2.5 text-right text-xs font-bold tabular-nums ${dc.variance === 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {formatINR(dc.variance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'BANKS' && <PaymentAccountsManager />}

      {viewReceipt && (
        <ThermalReceiptModal invoice={viewReceipt} settings={settings} onClose={() => setViewReceipt(null)} />
      )}

      {otpDeleteInvoice && (
        <AdminOtpModal
          targetType="BILL"
          refNo={otpDeleteInvoice.invoiceNo}
          targetLabel={`${otpDeleteInvoice.customerName || 'Walk-in'} · ${formatINR(otpDeleteInvoice.totalAmount)} · ${formatDisplayDate(otpDeleteInvoice.date)} (restocks sold items)`}
          onVerified={async () => {
            if (!user) return;
            await deleteInvoiceWithAudit(
              user.uid,
              otpDeleteInvoice,
              { name: actorName, role: actorRole },
              settings?.adminEmails || user.email || ''
            );
            notify(`Bill ${otpDeleteInvoice.invoiceNo} deleted & stock restored`, 'info');
          }}
          onClose={() => setOtpDeleteInvoice(null)}
        />
      )}
    </div>
  );
}
