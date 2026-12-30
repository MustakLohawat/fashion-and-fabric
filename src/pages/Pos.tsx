import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  Barcode,
  Cake,
  Clock,
  CreditCard,
  FileText,
  Gift,
  Heart,
  History,
  LayoutGrid,
  ListOrdered,
  Lock,
  Mail,
  Maximize2,
  MessageCircle,
  Minus,
  PauseCircle,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  Split,
  Tag,
  TicketPercent,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  deleteInvoiceWithAudit,
  modifyInvoiceTransaction,
  recordSalesReturn,
  saveInvoiceTransaction,
  saveParty,
  savePaymentAccount,
} from '../lib/erp-data';
import { daysUntilAnnualDate, formatDisplayDate, formatINR, todayISO } from '../lib/format';
import { sendAutoAdminAlert } from '../lib/email-api';
import ThermalReceiptModal from '../components/ThermalReceiptModal';
import OfferMessageModal from '../components/OfferMessageModal';
import UpiQrModal from '../components/UpiQrModal';
import AdminOtpModal from '../components/AdminOtpModal';
import BarcodeSvg from '../components/BarcodeSvg';
import type { Invoice, InvoiceItem, PaymentMode, Product, RefundMode, ReturnType } from '../types/erp';

interface ComputedOffer {
  id: string;
  title: string;
  discount: number;
}

const PRESET_COUPONS: { code: string; label: string; mode: 'PERCENT' | 'RUPEE'; value: number }[] = [
  { code: 'WELCOME10', label: 'New Customer 10% Off', mode: 'PERCENT', value: 10 },
  { code: 'BDAY15', label: 'Birthday Special 15% Off', mode: 'PERCENT', value: 15 },
  { code: 'ANNI15', label: 'Anniversary Special 15% Off', mode: 'PERCENT', value: 15 },
  { code: 'VIP500', label: 'VIP Flat ₹500 Off', mode: 'RUPEE', value: 500 },
];

const QUICK_CHARGES = [
  { label: 'Alteration / Tailoring', amount: 100 },
  { label: 'Carry Bag', amount: 20 },
  { label: 'Home Delivery', amount: 50 },
  { label: 'Gift Packing', amount: 40 },
];

export default function Pos() {
  const navigate = useNavigate();
  const {
    user,
    settings,
    branches,
    activeBranchId,
    setActiveBranchId,
    writeBranch,
    products,
    stockLevels,
    parties,
    staff,
    offers,
    invoices,
    returns,
    paymentAccounts,
    isManagerView,
    actorName,
    actorRole,
    effectiveMaxDiscount,
    isDateLocked,
    notify,
  } = useErp();

  const scanRef = useRef<HTMLInputElement | null>(null);
  const mobileRef = useRef<HTMLInputElement | null>(null);
  const today = todayISO();

  const [orderType, setOrderType] = useState<'WALK_IN' | 'DELIVERY'>('WALK_IN');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [scanQuery, setScanQuery] = useState('');
  const [returnScanQuery, setReturnScanQuery] = useState('');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [cart, setCart] = useState<InvoiceItem[]>([]);
  const [removedOfferIds, setRemovedOfferIds] = useState<string[]>([]);
  const [flatDiscMode, setFlatDiscMode] = useState<'PERCENT' | 'RUPEE'>('PERCENT');
  const [flatDiscValue, setFlatDiscValue] = useState<number>(0);
  const [manualRoundOff, setManualRoundOff] = useState<string>('');
  const [remarks, setRemarks] = useState('');

  // Showroom extras: Additional Charges, Coupon, Loyalty Redemption
  const [additionalCharges, setAdditionalCharges] = useState<number>(0);
  const [additionalChargesLabel, setAdditionalChargesLabel] = useState<string>('');
  const [couponCode, setCouponCode] = useState<string>('');
  const [couponMode, setCouponMode] = useState<'PERCENT' | 'RUPEE'>('PERCENT');
  const [couponValue, setCouponValue] = useState<number>(0);
  const [loyaltyPointsToUse, setLoyaltyPointsToUse] = useState<number>(0);

  // Customer state (with DOB, Anniversary, Size, Opt-in)
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [custDob, setCustDob] = useState('');
  const [custAnni, setCustAnni] = useState('');
  const [custSize, setCustSize] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custOptIn, setCustOptIn] = useState(true);
  const [showAddCustomer, setShowAddCustomer] = useState(false);

  const [salesmanName, setSalesmanName] = useState('');
  const [cashReceived, setCashReceived] = useState<number>(0);
  const [creditNoteNo, setCreditNoteNo] = useState('');
  const [appliedCreditNote, setAppliedCreditNote] = useState<{ id: string; code: string; amount: number } | null>(null);
  const [activeHeldId, setActiveHeldId] = useState<string | undefined>(undefined);
  const [modifyingInvoice, setModifyingInvoice] = useState<Invoice | null>(null);
  const [variantChoices, setVariantChoices] = useState<Product[] | null>(null);
  const [adminAlert, setAdminAlert] = useState<{ invoiceNo: string; summary: string; mailtoUrl: string } | null>(null);
  const [showOfferModal, setShowOfferModal] = useState(false);

  const [modal, setModal] = useState<
    null | 'HELD' | 'CREDIT_NOTES' | 'ORDERS' | 'CASH_CONTROL' | 'MULTI_PAY' | 'REDEEM' | 'ADD_CHARGES' | 'COUPON' | 'LOYALTY' | 'RETURN_ITEM'
  >(null);
  const [upiQrState, setUpiQrState] = useState<{ open: boolean; amount: number; shouldPrint: boolean; split?: { cash: number; upi: number; card: number } } | null>(null);
  const [scannedInvoiceChoice, setScannedInvoiceChoice] = useState<Invoice | null>(null);

  // Inline POS Return / Exchange / Refund state
  const [retInvoiceNo, setRetInvoiceNo] = useState('');
  const [retProductId, setRetProductId] = useState('');
  const [retQty, setRetQty] = useState(1);
  const [retType, setRetType] = useState<ReturnType>('EXCHANGE');
  const [retRefundMode, setRetRefundMode] = useState<RefundMode>('CASH');
  const [retReason, setRetReason] = useState('Size exchange');
  const [retSaving, setRetSaving] = useState(false);
  const [retExBarcode, setRetExBarcode] = useState('');
  const [retExProduct, setRetExProduct] = useState<Product | null>(null);
  const [retExQty, setRetExQty] = useState(1);
  const [otpDeleteInvoice, setOtpDeleteInvoice] = useState<Invoice | null>(null);

  const [multiCash, setMultiCash] = useState(0);
  const [multiUpi, setMultiUpi] = useState(0);
  const [multiCard, setMultiCard] = useState(0);
  const [saving, setSaving] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<Invoice | null>(null);

  const customers = useMemo(() => parties.filter((p) => p.partyType === 'CUSTOMER'), [parties]);
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const heldBills = useMemo(
    () => invoices.filter((i) => i.status === 'HELD' && (!isManagerView || !writeBranch || i.branchId === writeBranch.id)),
    [invoices, isManagerView, writeBranch]
  );
  const paidBills = useMemo(
    () =>
      invoices
        .filter((i) => i.status !== 'HELD' && (!isManagerView || !writeBranch || i.branchId === writeBranch.id))
        .sort((a, b) => (b.date + b.invoiceNo).localeCompare(a.date + a.invoiceNo)),
    [invoices, isManagerView, writeBranch]
  );
  const filteredOrders = useMemo(() => {
    const q = orderSearchQuery.trim().toLowerCase();
    if (!q) return paidBills.slice(0, 40);
    return paidBills
      .filter(
        (b) =>
          b.invoiceNo.toLowerCase().includes(q) ||
          (b.customerName || '').toLowerCase().includes(q) ||
          (b.customerPhone || '').includes(q)
      )
      .slice(0, 40);
  }, [paidBills, orderSearchQuery]);

  const todayBills = useMemo(() => paidBills.filter((i) => i.date === today), [paidBills, today]);
  const lastBill = paidBills[0] ?? null;
  const openCreditNotes = useMemo(
    () => returns.filter((r) => r.status === 'ACTIVE' && (!isManagerView || !writeBranch || r.branchId === writeBranch.id)),
    [returns, isManagerView, writeBranch]
  );

  const branchStockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of stockLevels) {
      if (!writeBranch || s.branchId === writeBranch.id) {
        map.set(s.productId, s.qty);
      }
    }
    return map;
  }, [stockLevels, writeBranch]);

  const getProductStock = (p: Product) => branchStockMap.get(p.id) ?? p.totalStock;

  const activeOffers = useMemo(
    () => offers.filter((o) => o.isActive && (!o.validTo || o.validTo >= today)),
    [offers, today]
  );

  const searchMatches = useMemo(() => {
    const q = scanQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.barcode.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.brandName || '').toLowerCase().includes(q) ||
          (p.size || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [products, scanQuery]);

  const customerMatches = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return [];
    return customers
      .filter((c) => c.name.toLowerCase().includes(q) || (c.phone || '').includes(q))
      .slice(0, 6);
  }, [customers, customerSearch]);

  const customerStats = useMemo(() => {
    const custBills = selectedCustomerId
      ? paidBills.filter((b) => b.customerId === selectedCustomerId)
      : [];
    const totalPurchase = custBills.reduce((s, b) => s + b.totalAmount, 0);
    const last = custBills[0];
    const openCN = selectedCustomerId
      ? openCreditNotes.filter((c) => c.customerId === selectedCustomerId).length
      : 0;
    // Compute actual most purchased item from history
    const itemCount = new Map<string, number>();
    for (const b of custBills) {
      for (const it of b.items) {
        const key = it.brandName || it.name.split(' ')[0];
        itemCount.set(key, (itemCount.get(key) || 0) + it.qty);
      }
    }
    let topItem = '—';
    let topQty = 0;
    itemCount.forEach((cnt, key) => {
      if (cnt > topQty) {
        topQty = cnt;
        topItem = `${key} (${cnt})`;
      }
    });
    const bdayDays = daysUntilAnnualDate(selectedCustomer?.dateOfBirth);
    const anniDays = daysUntilAnnualDate(selectedCustomer?.anniversaryDate);
    return {
      lastVisited: last ? formatDisplayDate(last.date) : '-',
      lastBillAmount: last ? last.totalAmount : 0,
      topItem,
      paymentMode: last ? last.paymentMode : '-',
      duePayment: selectedCustomer?.currentBalance ?? 0,
      totalPurchase,
      loyaltyPoints: selectedCustomer?.loyaltyPoints ?? 0,
      visits: custBills.length,
      openCN,
      bdayDays,
      anniDays,
    };
  }, [selectedCustomer, selectedCustomerId, paidBills, openCreditNotes]);

  const cashInDrawer = useMemo(
    () => todayBills.filter((b) => b.paymentMode === 'CASH').reduce((s, b) => s + b.totalAmount, 0),
    [todayBills]
  );

  // Smart offer + coupon + loyalty + charges pricing engine
  const pricing = useMemo(() => {
    const lineOffers = cart.map(() => ({ label: '', amount: 0 }));
    const appliedOffers: ComputedOffer[] = [];
    let totalOfferDisc = 0;

    // 1. Item / Brand / Category offers first
    const itemEligibleOffers = activeOffers.filter(
      (o) => !removedOfferIds.includes(o.id) && (o.brandName || o.categoryName)
    );

    for (const offer of itemEligibleOffers) {
      const matchingIdxs = cart
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => {
          const brandOk = !offer.brandName || (item.brandName || '').toLowerCase() === offer.brandName.toLowerCase();
          const catOk = !offer.categoryName || (item.categoryName || '').toLowerCase() === offer.categoryName.toLowerCase();
          return brandOk && catOk;
        });
      if (matchingIdxs.length === 0) continue;

      let offerAmt = 0;
      if (offer.discountType === 'PERCENT') {
        for (const { item, idx } of matchingIdxs) {
          const disc = Math.round(item.mrp * item.qty * (offer.discountValue / 100) * 100) / 100;
          offerAmt += disc;
          lineOffers[idx] = {
            label: `${offer.title} -₹${disc}`,
            amount: lineOffers[idx].amount + disc,
          };
        }
      } else if (offer.discountType === 'B2G1') {
        const unitPrices: { price: number; idx: number }[] = [];
        for (const { item, idx } of matchingIdxs) {
          for (let q = 0; q < Math.floor(item.qty); q++) {
            unitPrices.push({ price: item.mrp, idx });
          }
        }
        const freeCount = Math.floor(unitPrices.length / 3);
        if (freeCount > 0) {
          unitPrices.sort((a, b) => a.price - b.price);
          for (let f = 0; f < freeCount; f++) {
            const p = unitPrices[f];
            offerAmt += p.price;
            lineOffers[p.idx] = {
              label: `${offer.title} -₹${offerAmt.toLocaleString('en-IN')}`,
              amount: lineOffers[p.idx].amount + p.price,
            };
          }
        }
      } else if (offer.discountType === 'COMBO') {
        const totalQty = matchingIdxs.reduce((s, x) => s + x.item.qty, 0);
        const comboQty = Math.max(2, Math.floor(offer.minAmount || 2));
        const sets = Math.floor(totalQty / comboQty);
        if (sets > 0) {
          const eligibleMrp = matchingIdxs.reduce((s, x) => s + x.item.mrp * x.item.qty, 0);
          const avgUnit = eligibleMrp / totalQty;
          const fullSetPrice = avgUnit * comboQty;
          offerAmt = Math.max(0, Math.round((fullSetPrice - offer.discountValue) * sets * 100) / 100);
          if (offerAmt > 0) {
            lineOffers[matchingIdxs[0].idx] = {
              label: `${offer.title} -₹${offerAmt}`,
              amount: lineOffers[matchingIdxs[0].idx].amount + offerAmt,
            };
          }
        }
      }

      if (offerAmt > 0) {
        appliedOffers.push({ id: offer.id, title: offer.title, discount: Math.round(offerAmt * 100) / 100 });
        totalOfferDisc += offerAmt;
      }
    }

    const totalMrp = cart.reduce((s, i) => s + i.mrp * i.qty, 0);
    const totalQty = cart.reduce((s, i) => s + i.qty, 0);

    // Line-level manual discounts
    const lineManualDisc = cart.reduce((s, i) => {
      const pctDisc = (i.mrp * i.qty * i.discountPercent) / 100;
      const rsDisc = i.addDiscRs || 0;
      return s + pctDisc + rsDisc;
    }, 0);

    const runningAfterItemDisc = Math.max(0, totalMrp - totalOfferDisc - lineManualDisc);

    // 2. Bill-level flat offers
    const billOffers = activeOffers.filter(
      (o) => !removedOfferIds.includes(o.id) && !o.brandName && !o.categoryName && o.discountType === 'FLAT'
    );
    for (const offer of billOffers) {
      if (runningAfterItemDisc >= offer.minAmount && offer.minAmount > 0) {
        appliedOffers.push({ id: offer.id, title: offer.title, discount: offer.discountValue });
        totalOfferDisc += offer.discountValue;
      }
    }

    const afterOffers = Math.max(0, totalMrp - totalOfferDisc - lineManualDisc);
    const flatDiscRs =
      flatDiscMode === 'PERCENT'
        ? Math.round(((afterOffers * Math.max(0, flatDiscValue)) / 100) * 100) / 100
        : Math.max(0, flatDiscValue);
    const totalManualDisc = Math.round((lineManualDisc + flatDiscRs) * 100) / 100;

    // 3. Coupon discount
    const afterFlat = Math.max(0, afterOffers - flatDiscRs);
    const couponDiscount =
      couponCode && couponValue > 0
        ? couponMode === 'PERCENT'
          ? Math.round(((afterFlat * Math.min(100, couponValue)) / 100) * 100) / 100
          : Math.min(afterFlat, couponValue)
        : 0;

    // 4. Loyalty points redemption (1 pt = ₹1)
    const afterCoupon = Math.max(0, afterFlat - couponDiscount);
    const maxAvailPts = selectedCustomer ? Math.max(0, selectedCustomer.loyaltyPoints ?? 0) : 0;
    const loyaltyUsed = Math.min(Math.max(0, Math.floor(loyaltyPointsToUse)), maxAvailPts, Math.floor(afterCoupon));
    const loyaltyDiscount = loyaltyUsed;

    // 5. Credit note + Additional charges + Round Off
    const afterLoyalty = Math.max(0, afterCoupon - loyaltyDiscount);
    const creditNoteUsed = Math.min(appliedCreditNote?.amount || 0, afterLoyalty);
    const netItemsBeforeCharges = Math.max(0, afterLoyalty - creditNoteUsed);
    const netBeforeRound = netItemsBeforeCharges + Math.max(0, additionalCharges);

    const parsedManualRound = manualRoundOff.trim() === '' ? null : Number(manualRoundOff);
    const netAmount =
      parsedManualRound !== null && Number.isFinite(parsedManualRound)
        ? Math.max(0, Math.round((netBeforeRound + parsedManualRound) * 100) / 100)
        : Math.round(netBeforeRound);
    const roundOff = Math.round((netAmount - netBeforeRound) * 100) / 100;

    // Distribute netItemsBeforeCharges proportionally for GST & line net amounts
    const lineNets = cart.map((item, idx) => {
      const baseGross =
        item.mrp * item.qty -
        lineOffers[idx].amount -
        (item.mrp * item.qty * item.discountPercent) / 100 -
        (item.addDiscRs || 0);
      const safeBase = Math.max(0, baseGross);
      if (afterOffers <= 0) return safeBase;
      const denom = Math.max(
        1,
        cart.reduce((sum, ci, cIdx) => {
          const g =
            ci.mrp * ci.qty -
            lineOffers[cIdx].amount -
            (ci.mrp * ci.qty * ci.discountPercent) / 100 -
            (ci.addDiscRs || 0);
          return sum + Math.max(0, g);
        }, 0)
      );
      return Math.round(Math.max(0, netItemsBeforeCharges * (safeBase / denom)) * 100) / 100;
    });

    const taxAmount = cart.reduce((sum, item, idx) => {
      const net = lineNets[idx];
      const gst = net - net / (1 + item.gstPercent / 100);
      return sum + gst;
    }, 0);

    const pointsEarned = selectedCustomerId ? Math.floor(netAmount / 100) : 0;

    return {
      totalQty,
      totalMrp: Math.round(totalMrp * 100) / 100,
      totalOfferDisc: Math.round(totalOfferDisc * 100) / 100,
      totalManualDisc,
      couponDiscount: Math.round(couponDiscount * 100) / 100,
      loyaltyUsed,
      loyaltyDiscount,
      creditNoteUsed,
      additionalCharges: Math.max(0, additionalCharges),
      taxAmount: Math.round(taxAmount * 100) / 100,
      roundOff,
      netAmount,
      pointsEarned,
      totalAllDiscounts: Math.round((totalOfferDisc + totalManualDisc + couponDiscount + loyaltyDiscount) * 100) / 100,
      lineOffers,
      lineNets,
      appliedOffers,
    };
  }, [
    cart,
    activeOffers,
    removedOfferIds,
    flatDiscMode,
    flatDiscValue,
    couponCode,
    couponMode,
    couponValue,
    selectedCustomer,
    selectedCustomerId,
    loyaltyPointsToUse,
    appliedCreditNote,
    additionalCharges,
    manualRoundOff,
  ]);

  const branchCode = writeBranch?.code || settings?.invoicePrefix || 'FFM';
  const nextInvoiceNo = `${branchCode}-${String(invoices.length + 1).padStart(5, '0')}`;
  const returnChange = cashReceived > 0 ? cashReceived - pricing.netAmount : 0;

  const addProduct = (product: Product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      const displayName = [product.name, product.size, product.color].filter(Boolean).join(' ');
      return [
        ...prev,
        {
          productId: product.id,
          barcode: product.barcode,
          name: displayName,
          brandName: product.brandName || '',
          categoryName: product.categoryName || '',
          hsn: product.hsn || '',
          size: product.size || '',
          color: product.color || '',
          unit: product.unit,
          qty: 1,
          mrp: product.mrp,
          rate: product.salePrice,
          discountPercent: 0,
          addDiscRs: 0,
          gstPercent: product.gstPercent,
          amount: product.salePrice,
        },
      ];
    });
    setScanQuery('');
    scanRef.current?.focus();
  };

  const handleScanEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && scanQuery.trim()) {
      e.preventDefault();
      const q = scanQuery.trim().toLowerCase();
      const exactMatches = products.filter(
        (p) =>
          p.barcode.toLowerCase() === q ||
          (p.originalBarcode || '').toLowerCase() === q ||
          p.sku.toLowerCase() === q
      );
      if (exactMatches.length > 1) {
        setVariantChoices(exactMatches);
        setScanQuery('');
        return;
      }
      const target = exactMatches[0] || searchMatches[0];
      if (target) addProduct(target);
      else notify('No matching barcode or product found', 'error');
    }
  };

  const handleReturnScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && returnScanQuery.trim()) {
      e.preventDefault();
      const found = invoices.find(
        (i) => i.status !== 'HELD' && i.invoiceNo.toLowerCase() === returnScanQuery.trim().toLowerCase()
      );
      if (!found) {
        notify('Invoice not found', 'error');
      } else {
        setScannedInvoiceChoice(found);
      }
      setReturnScanQuery('');
    }
  };

  const openPosReturn = (inv?: Invoice) => {
    if (inv) {
      setRetInvoiceNo(inv.invoiceNo);
      setRetProductId(inv.items[0]?.productId || '');
      if (inv.customerId) setSelectedCustomerId(inv.customerId);
      if (inv.customerName && inv.customerName !== 'Walk-in Customer') setCustomerName(inv.customerName);
      if (inv.customerPhone) setCustomerPhone(inv.customerPhone);
    } else {
      setRetInvoiceNo('');
      setRetProductId('');
    }
    setRetQty(1);
    setRetReason('Size exchange');
    setRetType('EXCHANGE');
    setRetRefundMode('CASH');
    setRetExBarcode('');
    setRetExProduct(null);
    setRetExQty(1);
    setScannedInvoiceChoice(null);
    setModal('RETURN_ITEM');
  };

  const handleMobileInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 10);
    setCustomerPhone(digits);
    if (digits.length < 10) {
      if (selectedCustomerId) {
        setSelectedCustomerId('');
        setCustomerName('');
        setLoyaltyPointsToUse(0);
      }
      return;
    }
    // 10 digits reached — auto-lookup customer or prompt for details
    const found = customers.find((c) => (c.phone || '').replace(/\D/g, '').slice(-10) === digits);
    if (found) {
      setSelectedCustomerId(found.id);
      setCustomerName(found.name);
      setCustomerPhone(found.phone || digits);
      setCustomerSearch('');
      notify(`Customer loaded: ${found.name}${(found.loyaltyPoints ?? 0) > 0 ? ` (${found.loyaltyPoints} pts)` : ''}`);
    } else {
      setSelectedCustomerId('');
      setCustomerName('');
      setCustDob('');
      setCustAnni('');
      setCustSize('');
      setCustAddress('');
      setCustOptIn(true);
      setShowAddCustomer(true);
      notify('New mobile number! Enter customer name (DOB & Anniversary optional).', 'info');
    }
  };

  const retLinkedInvoice = useMemo(
    () => paidBills.find((i) => i.invoiceNo.toLowerCase() === retInvoiceNo.trim().toLowerCase()) || null,
    [paidBills, retInvoiceNo]
  );
  const retDaysOld = useMemo(() => {
    if (!retLinkedInvoice?.date) return 0;
    return Math.floor((new Date(today).getTime() - new Date(retLinkedInvoice.date).getTime()) / (1000 * 60 * 60 * 24));
  }, [retLinkedInvoice, today]);
  const retLimitDays = settings?.returnDays ?? 15;
  const retExpired = Boolean(retLinkedInvoice && retDaysOld > retLimitDays);
  const retProduct = products.find((p) => p.id === retProductId) || null;
  const retMatchedItem = retLinkedInvoice?.items.find((i) => i.productId === retProductId) || null;
  const retUnitRate = retMatchedItem
    ? retMatchedItem.qty > 0
      ? retMatchedItem.amount / retMatchedItem.qty
      : retMatchedItem.rate
    : retProduct?.salePrice || 0;
  const retAmount = Math.round(retUnitRate * retQty * 100) / 100;
  const retExRate = retExProduct ? (retExProduct.salePrice || retExProduct.mrp) : 0;
  const retExTotal = Math.round(retExRate * retExQty * 100) / 100;
  const retExShortfall = retType === 'EXCHANGE' && retExProduct ? Math.max(0, Math.round((retAmount - retExTotal) * 100) / 100) : 0;
  const retExBalance = retType === 'EXCHANGE' && retExProduct ? Math.max(0, Math.round((retExTotal - retAmount) * 100) / 100) : 0;
  const retExInvalid = retType === 'EXCHANGE' && (!retExProduct || retExTotal < retAmount);

  const lookupPosExchangeBarcode = (code: string) => {
    const q = code.trim().toLowerCase();
    if (!q) {
      setRetExProduct(null);
      return;
    }
    const found = products.find(
      (p) =>
        p.barcode.toLowerCase() === q ||
        (p.originalBarcode || '').toLowerCase() === q ||
        p.sku.toLowerCase() === q
    );
    if (found) {
      setRetExProduct(found);
      notify(`Exchange item loaded: ${found.name} (${formatINR(found.salePrice || found.mrp)})`);
    } else {
      setRetExProduct(null);
      notify(`Barcode "${code.trim()}" not found`, 'error');
    }
  };

  const handlePosReturnSubmit = async (applyToBill: boolean) => {
    if (!user || !writeBranch || !retProduct) {
      notify('Select an item to return', 'error');
      return;
    }
    if (retExpired) {
      notify(`Return blocked: Invoice is ${retDaysOld} days old (limit ${retLimitDays} days).`, 'error');
      return;
    }
    if (retType === 'EXCHANGE') {
      if (!retExProduct) {
        notify('Scan or enter the Exchange Item barcode first.', 'error');
        return;
      }
      if (retExTotal < retAmount) {
        notify(`Exchange item must be equal or higher than ${formatINR(retAmount)} (short by ${formatINR(retExShortfall)}).`, 'error');
        return;
      }
    }
    const isPendingApproval = retType === 'REFUND' && isManagerView;
    setRetSaving(true);
    try {
      const creditNoteNo = `CN-${300 + returns.length + 1}`;
      const newId = await recordSalesReturn(
        user.uid,
        {
          creditNoteNo,
          invoiceNo: retInvoiceNo.trim().toUpperCase(),
          customerId: retLinkedInvoice?.customerId || selectedCustomerId || '',
          customerName: retLinkedInvoice?.customerName || customerName.trim() || 'Walk-in Customer',
          customerPhone: retLinkedInvoice?.customerPhone || customerPhone.trim(),
          branchId: writeBranch.id,
          date: today,
          returnType: retType,
          amount: retAmount,
          redeemedAmount: isPendingApproval ? 0 : retType === 'CREDIT_NOTE' ? 0 : retAmount,
          status: isPendingApproval ? 'ACTIVE' : retType === 'CREDIT_NOTE' ? 'ACTIVE' : 'REDEEMED',
          approvalStatus: isPendingApproval ? 'PENDING_ADMIN' : 'APPROVED',
          ...(retType === 'REFUND' ? { refundMode: retRefundMode } : {}),
          ...(!isPendingApproval && retType === 'REFUND' ? { approvedBy: actorName, approvedAt: new Date().toISOString() } : {}),
          ...(retType === 'EXCHANGE' && retExProduct
            ? {
                exchangeItems: [
                  {
                    productId: retExProduct.id,
                    barcode: retExProduct.barcode,
                    name: retExProduct.name,
                    qty: retExQty,
                    rate: Math.round(retExRate * 100) / 100,
                    amount: retExTotal,
                  },
                ],
                exchangeAmount: retExTotal,
                balancePayable: retExBalance,
              }
            : {}),
          reason: retReason.trim(),
          items: [
            {
              productId: retProduct.id,
              barcode: retProduct.barcode,
              name: retProduct.name,
              qty: retQty,
              rate: Math.round(retUnitRate * 100) / 100,
              amount: retAmount,
            },
          ],
        },
        writeBranch.name,
        retLinkedInvoice?.id
      );
      if (applyToBill && retType === 'CREDIT_NOTE' && newId) {
        setAppliedCreditNote({ id: newId, code: creditNoteNo, amount: retAmount });
      }
      setModal(null);
      if (isPendingApproval) {
        notify(`Refund ${creditNoteNo} sent for Admin approval (restocks once approved).`, 'info');
      } else if (retType === 'EXCHANGE') {
        notify(`Exchange ${creditNoteNo} complete! Old item restocked, new item deducted. Balance: ${formatINR(retExBalance)}`);
      } else if (retType === 'REFUND') {
        notify(`Refund ${creditNoteNo} approved & item restocked (${formatINR(retAmount)} ${retRefundMode}).`);
      } else {
        notify(`Return saved · Credit Note ${creditNoteNo} (${formatINR(retAmount)})${applyToBill ? ' applied to bill!' : ''}`);
      }
    } catch {
      notify('Could not process item return', 'error');
    } finally {
      setRetSaving(false);
    }
  };

  const updateLine = (idx: number, patch: Partial<InvoiceItem>) => {
    setCart((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const resetCart = () => {
    setCart([]);
    setRemovedOfferIds([]);
    setFlatDiscValue(0);
    setFlatDiscMode('PERCENT');
    setManualRoundOff('');
    setRemarks('');
    setOrderType('WALK_IN');
    setDeliveryAddress('');
    setAdditionalCharges(0);
    setAdditionalChargesLabel('');
    setCouponCode('');
    setCouponValue(0);
    setLoyaltyPointsToUse(0);
    setSelectedCustomerId('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerSearch('');
    setCashReceived(0);
    setCreditNoteNo('');
    setAppliedCreditNote(null);
    setActiveHeldId(undefined);
    setModifyingInvoice(null);
    scanRef.current?.focus();
  };

  const openCustomerModal = () => {
    if (selectedCustomer) {
      setCustomerName(selectedCustomer.name);
      setCustomerPhone(selectedCustomer.phone || '');
      setCustDob(selectedCustomer.dateOfBirth || '');
      setCustAnni(selectedCustomer.anniversaryDate || '');
      setCustSize(selectedCustomer.preferredSize || '');
      setCustAddress(selectedCustomer.address || '');
      setCustOptIn(selectedCustomer.offerOptIn !== false);
    } else {
      setCustDob('');
      setCustAnni('');
      setCustSize('');
      setCustAddress('');
      setCustOptIn(true);
    }
    setShowAddCustomer(true);
  };

  const handleSaveCustomerModal = async () => {
    const cleanPhone = customerPhone.replace(/\D/g, '').slice(0, 10);
    if (!user || cleanPhone.length !== 10) {
      notify('Valid 10-digit mobile number mandatory hai', 'error');
      return;
    }
    if (!customerName.trim()) {
      notify('Customer Name mandatory hai', 'error');
      return;
    }
    try {
      const id = await saveParty(
        user.uid,
        {
          partyType: 'CUSTOMER',
          name: customerName.trim(),
          phone: cleanPhone,
          email: selectedCustomer?.email || '',
          address: custAddress.trim(),
          gstin: selectedCustomer?.gstin || '',
          openingBalance: selectedCustomer?.openingBalance ?? 0,
          currentBalance: selectedCustomer?.currentBalance ?? 0,
          loyaltyPoints: selectedCustomer?.loyaltyPoints ?? 0,
          dateOfBirth: custDob,
          anniversaryDate: custAnni,
          preferredSize: custSize.trim(),
          offerOptIn: custOptIn,
          notes: selectedCustomer?.notes || '',
        },
        selectedCustomer?.id
      );
      setCustomerPhone(cleanPhone);
      if (id) setSelectedCustomerId(id);
      setShowAddCustomer(false);
      notify(selectedCustomer ? 'Customer profile updated' : 'Customer saved!');
    } catch {
      notify('Could not save customer', 'error');
    }
  };

  const handleCheckout = async (
    mode: PaymentMode,
    status: 'PAID' | 'HELD',
    shouldPrint: boolean,
    split?: { cash: number; upi: number; card: number },
    skipQr = false
  ) => {
    if (!user) return;
    if (!writeBranch) {
      notify('Please configure a showroom branch first', 'error');
      return;
    }
    if (cart.length === 0) {
      notify('Scan a barcode or type a product name to start billing (F2)', 'error');
      return;
    }

    if (modifyingInvoice && isDateLocked(modifyingInvoice.branchId, modifyingInvoice.date)) {
      notify('Counter is CLOSED for this date. Bill modification is locked.', 'error');
      return;
    }

    // Strict mandatory 10-digit mobile number for finalizing any bill
    if (status === 'PAID') {
      const cleanPhone = (customerPhone || selectedCustomer?.phone || '').replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        notify('Customer Mobile Number (10 digits) mandatory hai bill banane ke liye!', 'error');
        mobileRef.current?.focus();
        setShowAddCustomer(true);
        return;
      }
      if (!customerName.trim() && !selectedCustomer?.name) {
        notify('Customer Name dalein (DOB & Anniversary optional hai).', 'error');
        setShowAddCustomer(true);
        return;
      }
    }

    if (status === 'PAID' && appliedCreditNote) {
      const billBeforeCN = Math.max(
        0,
        pricing.totalMrp - pricing.totalOfferDisc - pricing.totalManualDisc - pricing.couponDiscount - pricing.loyaltyDiscount
      );
      if (billBeforeCN < appliedCreditNote.amount) {
        notify(`Exchange rule: Bill value (₹${Math.round(billBeforeCN)}) must be ≥ Credit Note (₹${appliedCreditNote.amount})`, 'error');
        return;
      }
    }

    if (status === 'PAID' && isManagerView && pricing.totalMrp > 0) {
      const countedDisc = settings?.offersCountInLimit
        ? pricing.totalAllDiscounts
        : pricing.totalManualDisc + pricing.couponDiscount;
      const pct = (countedDisc / pricing.totalMrp) * 100;
      if (pct > effectiveMaxDiscount + 0.01) {
        notify(
          `Blocked: Discount ${pct.toFixed(1)}% exceeds manager limit (${effectiveMaxDiscount}%).${settings?.offersCountInLimit ? ' (Offers included)' : ''}`,
          'error'
        );
        return;
      }
    }

    if (status === 'PAID' && mode === 'CASH' && !split && cashReceived > 0 && cashReceived < pricing.netAmount) {
      notify(`Cash received (₹${cashReceived}) is less than bill amount (₹${pricing.netAmount}). Use Multiple Pay or Pay Later.`, 'error');
      return;
    }

    if (status === 'PAID' && mode === 'MIXED' && split) {
      const splitTotal = split.cash + split.upi + split.card;
      if (Math.abs(splitTotal - pricing.netAmount) > 0.5) {
        notify(`Split total (₹${splitTotal}) must equal bill amount (₹${pricing.netAmount}).`, 'error');
        return;
      }
    }

    // Intercept UPI payment to show live scannable PhonePe / GPay / Paytm QR code
    if (status === 'PAID' && mode === 'UPI' && !split && !skipQr) {
      setUpiQrState({ open: true, amount: pricing.netAmount, shouldPrint });
      return;
    }

    setSaving(true);
    try {
      const finalizedItems: InvoiceItem[] = cart.map((item, idx) => ({
        ...item,
        rate: item.qty > 0 ? Math.round((pricing.lineNets[idx] / item.qty) * 100) / 100 : item.rate,
        amount: pricing.lineNets[idx],
        offerLabel: pricing.lineOffers[idx]?.label?.split(' -₹')[0] || '',
        offerDiscount: pricing.lineOffers[idx]?.amount || 0,
      }));
      const offerSummary = pricing.appliedOffers.map((o) => o.title).join(', ');
      const payload = {
        invoiceNo: modifyingInvoice ? modifyingInvoice.invoiceNo : nextInvoiceNo,
        date: modifyingInvoice ? modifyingInvoice.date : today,
        branchId: modifyingInvoice ? modifyingInvoice.branchId : writeBranch.id,
        branchName: modifyingInvoice ? modifyingInvoice.branchName : writeBranch.name,
        customerId: selectedCustomerId,
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
        salesmanName: salesmanName || staff[0]?.name || '',
        itemsCount: pricing.totalQty,
        subtotal: pricing.totalMrp,
        discountAmount: pricing.totalManualDisc,
        offerDiscount: pricing.totalOfferDisc,
        taxableAmount: Math.round((pricing.netAmount - pricing.taxAmount - pricing.additionalCharges) * 100) / 100,
        gstAmount: pricing.taxAmount,
        roundOff: pricing.roundOff,
        totalAmount: pricing.netAmount,
        paymentMode: mode,
        cashReceived: split ? split.cash : mode === 'CASH' ? cashReceived || pricing.netAmount : 0,
        upiAmount: split ? split.upi : mode === 'UPI' ? pricing.netAmount : 0,
        cardAmount: split ? split.card : mode === 'CARD' ? pricing.netAmount : 0,
        creditNoteUsed: pricing.creditNoteUsed,
        status,
        items: finalizedItems,
        notes: [offerSummary ? `Offers: ${offerSummary}` : '', remarks.trim()].filter(Boolean).join(' · '),
        orderType,
        deliveryAddress: orderType === 'DELIVERY' ? deliveryAddress.trim() : '',
        flatDiscMode,
        flatDiscValue,
        removedOfferIds,
        remarks: remarks.trim(),
        additionalCharges: pricing.additionalCharges,
        additionalChargesLabel: pricing.additionalCharges > 0 ? (additionalChargesLabel.trim() || 'Add. Charges') : '',
        couponCode: pricing.couponDiscount > 0 ? couponCode.trim().toUpperCase() : '',
        couponDiscount: pricing.couponDiscount,
        loyaltyPointsUsed: pricing.loyaltyUsed,
        loyaltyDiscount: pricing.loyaltyDiscount,
        loyaltyPointsEarned: status === 'PAID' ? pricing.pointsEarned : 0,
      };

      if (modifyingInvoice && status === 'PAID') {
        const res = await modifyInvoiceTransaction(
          user.uid,
          modifyingInvoice,
          payload,
          { name: actorName, role: actorRole },
          settings?.adminEmails || 'fashionandfabriclohawat@gmail.com'
        );
        const adminTo = settings?.adminEmails || user.email || 'fashionandfabriclohawat@gmail.com';
        setAdminAlert({
          invoiceNo: modifyingInvoice.invoiceNo,
          summary: res.summary,
          mailtoUrl: res.mailtoUrl,
        });
        void sendAutoAdminAlert({
          to: adminTo,
          subject: `Bill Modified — ${modifyingInvoice.invoiceNo}`,
          refNo: modifyingInvoice.invoiceNo,
          summary: res.summary,
          actor: `${actorName} (${actorRole})`,
        }).then((mailRes) => {
          if (mailRes.ok) {
            notify(`Modified ${modifyingInvoice.invoiceNo} · Auto email sent to Admin!`);
          } else {
            notify(`Modified ${modifyingInvoice.invoiceNo} · Audit log saved`);
          }
        });
        if (shouldPrint) {
          setLastReceipt({
            id: modifyingInvoice.id,
            ownerId: user.uid,
            ...payload,
            modifiedCount: (modifyingInvoice.modifiedCount || 0) + 1,
            lastModifiedBy: actorName,
          });
        }
        resetCart();
        setModal(null);
        return;
      }

      const savedId = await saveInvoiceTransaction(
        user.uid,
        payload,
        activeHeldId,
        status === 'PAID' && appliedCreditNote
          ? {
              id: appliedCreditNote.id,
              amount: pricing.creditNoteUsed,
              totalAmount: appliedCreditNote.amount,
            }
          : undefined
      );

      notify(status === 'HELD' ? `Held bill ${nextInvoiceNo}` : `Bill saved (${nextInvoiceNo})`);
      if (shouldPrint) {
        setLastReceipt({ id: savedId, ownerId: user.uid, ...payload });
      }
      resetCart();
      setModal(null);
    } catch {
      notify('Could not save bill', 'error');
    } finally {
      setSaving(false);
    }
  };

  const applyCreditNote = () => {
    const code = creditNoteNo.trim().toUpperCase();
    const found = openCreditNotes.find((r) => r.creditNoteNo.toUpperCase() === code);
    if (!found) {
      notify('Active credit note not found', 'error');
      return;
    }
    setAppliedCreditNote({
      id: found.id,
      code: found.creditNoteNo,
      amount: Math.max(0, found.amount - found.redeemedAmount),
    });
    setModal(null);
    notify(`Applied ${found.creditNoteNo}`);
  };

  const recallHeld = (inv: Invoice) => {
    setCart(inv.items);
    setSelectedCustomerId(inv.customerId || '');
    setCustomerName(inv.customerName || '');
    setCustomerPhone(inv.customerPhone || '');
    setOrderType(inv.orderType || 'WALK_IN');
    setDeliveryAddress(inv.deliveryAddress || '');
    setFlatDiscMode(inv.flatDiscMode || 'PERCENT');
    setFlatDiscValue(inv.flatDiscValue || 0);
    setRemovedOfferIds(inv.removedOfferIds || []);
    setRemarks(inv.remarks || '');
    setAdditionalCharges(inv.additionalCharges || 0);
    setAdditionalChargesLabel(inv.additionalChargesLabel || '');
    setCouponCode(inv.couponCode || '');
    setCouponMode('RUPEE');
    setCouponValue(inv.couponDiscount || 0);
    setLoyaltyPointsToUse(inv.loyaltyPointsUsed || 0);
    setManualRoundOff('');
    setActiveHeldId(inv.id);
    setModifyingInvoice(null);
    setModal(null);
    notify(`Recalled ${inv.invoiceNo}`, 'info');
  };

  const startModifyBill = (inv: Invoice) => {
    if (isDateLocked(inv.branchId, inv.date)) {
      notify(`Bill ${inv.invoiceNo} is LOCKED because day closing is completed for ${formatDisplayDate(inv.date)}.`, 'error');
      return;
    }
    setCart(inv.items);
    setSelectedCustomerId(inv.customerId || '');
    setCustomerName(inv.customerName === 'Walk-in Customer' ? '' : inv.customerName || '');
    setCustomerPhone(inv.customerPhone || '');
    setOrderType(inv.orderType || 'WALK_IN');
    setDeliveryAddress(inv.deliveryAddress || '');
    setFlatDiscMode(inv.flatDiscMode || 'PERCENT');
    setFlatDiscValue(inv.flatDiscValue || 0);
    setRemovedOfferIds(inv.removedOfferIds || []);
    setRemarks(inv.remarks || '');
    setSalesmanName(inv.salesmanName || '');
    setAdditionalCharges(inv.additionalCharges || 0);
    setAdditionalChargesLabel(inv.additionalChargesLabel || '');
    setCouponCode(inv.couponCode || '');
    setCouponMode('RUPEE');
    setCouponValue(inv.couponDiscount || 0);
    setLoyaltyPointsToUse(inv.loyaltyPointsUsed || 0);
    setManualRoundOff('');
    setActiveHeldId(undefined);
    setModifyingInvoice(inv);
    setModal(null);
    notify(`Loaded ${inv.invoiceNo} for modification — Admin email alert will be logged on save.`, 'info');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') { e.preventDefault(); scanRef.current?.focus(); }
      else if (e.key === 'F3') { e.preventDefault(); void handleCheckout('CARD', 'PAID', false); }
      else if (e.key === 'F4') { e.preventDefault(); void handleCheckout('CASH', 'PAID', false); }
      else if (e.key === 'F5') { e.preventDefault(); void handleCheckout('UPI', 'PAID', false); }
      else if (e.key === 'F6') { e.preventDefault(); void handleCheckout('CASH', 'HELD', false); }
      else if (e.key === 'F7') { e.preventDefault(); void handleCheckout('CASH', 'HELD', true); }
      else if (e.key === 'F8') { e.preventDefault(); void handleCheckout('CASH', 'PAID', true); }
      else if (e.key === 'F9') { e.preventDefault(); void handleCheckout('CARD', 'PAID', true); }
      else if (e.key === 'F10') { e.preventDefault(); void handleCheckout('UPI', 'PAID', true); }
      else if (e.key === 'F11') { e.preventDefault(); void handleCheckout('CREDIT', 'PAID', false); }
      else if (e.key === 'F12') { e.preventDefault(); setModal('MULTI_PAY'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#EEF6FB]">
      {/* VasyERP-style Slim Top Bar */}
      <header className="h-12 bg-white border-b border-slate-200 px-3 lg:px-4 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-30_at_11.57.28_AM_2d9413e3.jpeg"
              alt="Fashion & Fabric"
              className="h-7 w-auto object-contain mix-blend-multiply"
            />
            <span className="text-[#0284C7] text-[10px] font-extrabold tracking-wider bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
              POS
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2.5 text-xs font-medium text-slate-700">
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="radio"
                checked={orderType === 'WALK_IN'}
                onChange={() => setOrderType('WALK_IN')}
                className="accent-[#0284C7]"
              />
              Walk In
            </label>
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <input
                type="radio"
                checked={orderType === 'DELIVERY'}
                onChange={() => setOrderType('DELIVERY')}
                className="accent-[#0284C7]"
              />
              Delivery
            </label>
          </div>

          <div className="hidden md:flex items-center gap-1.5 text-xs">
            <span className="text-slate-500">Salesman:</span>
            <select
              value={salesmanName}
              onChange={(e) => setSalesmanName(e.target.value)}
              className="px-2 py-1 border border-slate-200 rounded bg-white text-xs text-slate-800"
            >
              <option value="">Select salesman</option>
              {staff.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>

          <select
            value={activeBranchId || writeBranch?.id || ''}
            disabled={isManagerView}
            onChange={(e) => setActiveBranchId(e.target.value)}
            className="hidden sm:block px-2 py-1 border border-slate-200 rounded bg-white text-xs font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-600"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}{isManagerView ? ' (Locked)' : ''}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setModal('ORDERS')}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded cursor-pointer shrink-0"
            title="Search & modify an existing bill"
          >
            <Pencil className="w-3 h-3" />
            Modify Bill
          </button>
          <button
            type="button"
            onClick={() => openPosReturn()}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-rose-800 bg-rose-50 border border-rose-300 hover:bg-rose-100 rounded cursor-pointer shrink-0"
            title="Return an item & issue credit note / exchange"
          >
            <RotateCcw className="w-3 h-3" />
            Return Item
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden xl:inline text-xs font-medium text-slate-600">
            {actorName} · {isManagerView ? 'MANAGER' : 'ADMIN'}
          </span>
          <button type="button" onClick={() => setShowOfferModal(true)} className="p-1.5 rounded hover:bg-emerald-50 text-emerald-700 cursor-pointer" title="Send New Offer Message">
            <MessageCircle className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => lastBill && setLastReceipt(lastBill)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer" title="Print last bill">
            <Printer className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
            className="hidden sm:inline-flex p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
            title="Toggle fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={resetCart} className="p-1.5 rounded hover:bg-red-50 text-slate-500 hover:text-red-600 cursor-pointer" title="Clear cart">
            <Trash2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => navigate('/')} className="p-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer" title="Back to Dashboard">
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => navigate('/')} className="p-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer" title="Close POS">
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Active Bill Modify Mode Banner */}
      {modifyingInvoice && (
        <div className="bg-amber-50 border-b border-amber-300 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 shrink-0">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              MODIFYING BILL <strong className="font-mono">{modifyingInvoice.invoiceNo}</strong> · Old Total{' '}
              <strong className="tabular-nums">{formatINR(modifyingInvoice.totalAmount)}</strong> → New Total{' '}
              <strong className="tabular-nums text-[#0284C7]">{formatINR(pricing.netAmount)}</strong> (Before day close · Admin alert logged on save)
            </span>
          </div>
          <button type="button" onClick={resetCart} className="px-2.5 py-0.5 rounded border border-amber-400 bg-white text-amber-900 font-bold hover:bg-amber-100 cursor-pointer">
            Cancel Edit
          </button>
        </div>
      )}

      {adminAlert && (
        <div className="bg-sky-50 border-b border-sky-200 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900 shrink-0">
          <span className="font-semibold flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-[#0284C7]" />
            Bill {adminAlert.invoiceNo} modified — Audit log saved! Send email notification to admin ({settings?.adminEmails || 'fashionandfabriclohawat@gmail.com'}).
          </span>
          <div className="flex items-center gap-2">
            <a href={adminAlert.mailtoUrl} className="px-2.5 py-1 rounded bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold">
              Open Admin Email Alert
            </a>
            <button type="button" onClick={() => setAdminAlert(null)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Billing Area */}
        <div className="flex-1 min-w-0 flex flex-col p-2.5 gap-2 overflow-hidden">
          {/* VasyERP 3-Box Scan / Customer / Sales Invoice Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2 shrink-0">
            <div className="md:col-span-4 relative">
              <input
                ref={scanRef}
                autoFocus
                value={scanQuery}
                onChange={(e) => setScanQuery(e.target.value)}
                onKeyDown={handleScanEnter}
                placeholder="Scan Barcode/Enter Product Name"
                className="w-full px-3 py-2 text-xs bg-white border-2 border-[#0284C7] rounded-md focus:outline-none font-medium"
              />
              {searchMatches.length > 0 && (
                <div className="absolute left-0 right-0 top-[40px] z-30 bg-white border border-slate-200 rounded-lg shadow-xl divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {searchMatches.map((p) => {
                    const stk = getProductStock(p);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addProduct(p)}
                        className="w-full px-3 py-2 text-left hover:bg-sky-50 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                          {p.brandName && (
                            <span className="text-[9px] font-bold uppercase tracking-wider bg-slate-900 text-white px-1.5 py-0.5 rounded-sm shrink-0">
                              {p.brandName}
                            </span>
                          )}
                          <span className="text-xs font-semibold text-slate-900">
                            {p.name} {p.size} {p.color ? `· ${p.color}` : ''}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">{p.barcode}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-xs tabular-nums">
                          <span className="text-[11px] font-semibold text-emerald-700">stk {stk}</span>
                          <span className="font-bold text-slate-900">{formatINR(p.mrp)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="md:col-span-5 flex gap-1.5 relative">
              <div className="relative w-36 shrink-0">
                <input
                  ref={mobileRef}
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={customerPhone}
                  onChange={(e) => handleMobileInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && customerPhone.length === 10 && !selectedCustomerId) {
                      e.preventDefault();
                      openCustomerModal();
                    }
                  }}
                  placeholder="Mobile No. *"
                  className={`w-full px-2.5 py-2 text-xs bg-white border-2 rounded-md font-mono font-semibold focus:outline-none ${
                    customerPhone.length === 10 ? 'border-emerald-500 text-emerald-900' : 'border-amber-400 focus:border-[#0284C7]'
                  }`}
                  title="Customer Mobile Number (Mandatory 10 digits)"
                />
              </div>
              <div className="relative flex-1 min-w-0">
                <input
                  value={customerName || customerSearch}
                  onChange={(e) => {
                    setCustomerName('');
                    setSelectedCustomerId('');
                    setLoyaltyPointsToUse(0);
                    setCustomerSearch(e.target.value);
                  }}
                  placeholder="Customer Name *"
                  className="w-full pl-2.5 pr-7 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                />
                {(customerName || customerSearch || selectedCustomerId || customerPhone) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomerId('');
                      setCustomerName('');
                      setCustomerPhone('');
                      setCustomerSearch('');
                      setLoyaltyPointsToUse(0);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="Clear Customer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {customerMatches.length > 0 && !selectedCustomerId && (
                <div className="absolute left-0 right-10 top-[40px] z-30 bg-white border border-slate-200 rounded-lg shadow-lg divide-y divide-slate-100">
                  {customerMatches.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCustomerId(c.id);
                        setCustomerName(c.name);
                        setCustomerPhone(c.phone || '');
                        setCustomerSearch('');
                      }}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-sky-50 flex justify-between items-center cursor-pointer"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{c.name}</span>
                        {(c.loyaltyPoints ?? 0) > 0 && (
                          <span className="ml-1.5 text-[10px] font-bold text-[#0284C7]">{c.loyaltyPoints} pts</span>
                        )}
                      </div>
                      <span className="font-mono text-slate-500">{c.phone}</span>
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={openCustomerModal}
                className="w-9 rounded-md bg-slate-700 hover:bg-slate-900 text-white flex items-center justify-center shrink-0 cursor-pointer"
                title={selectedCustomer ? 'Edit Customer (DOB / Anniversary / Size)' : 'Add Customer (Name, Mobile, DOB, Anniversary)'}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="md:col-span-3">
              <input
                value={returnScanQuery}
                onChange={(e) => setReturnScanQuery(e.target.value)}
                onKeyDown={handleReturnScan}
                placeholder="Scan Bill (Modify / Return)"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>

          {/* Cart Table */}
          <div className="flex-1 min-h-0 bg-white border border-slate-200 rounded-md overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 z-10">
                <tr>
                  <th className="px-2.5 py-2 text-left w-8">#</th>
                  <th className="px-2.5 py-2 text-left font-semibold">Itemcode</th>
                  <th className="px-2.5 py-2 text-left font-semibold">Product</th>
                  <th className="px-2.5 py-2 text-center font-semibold">Qty</th>
                  <th className="px-2.5 py-2 text-right font-semibold">MRP</th>
                  <th className="px-2 py-2 text-left font-semibold">Unit</th>
                  <th className="px-2 py-2 text-center font-semibold">Discount</th>
                  <th className="px-2 py-2 text-center font-semibold">Add Disc</th>
                  <th className="px-2.5 py-2 text-right font-semibold">Unit Cost</th>
                  <th className="px-2.5 py-2 text-right font-semibold">Net Amount</th>
                  <th className="px-2 py-2 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cart.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-20 text-center text-sm text-slate-400">
                      Scan a barcode or type a product name to start billing (F2)
                    </td>
                  </tr>
                ) : (
                  cart.map((item, idx) => {
                    const lineOffer = pricing.lineOffers[idx];
                    const netAmt = pricing.lineNets[idx];
                    const effectiveRate = item.qty > 0 ? netAmt / item.qty : item.mrp;
                    const prod = products.find((p) => p.id === item.productId);
                    const stk = prod ? getProductStock(prod) : 0;
                    return (
                      <tr key={`${item.productId}-${idx}`} className="align-middle hover:bg-slate-50/60">
                        <td className="px-2.5 py-2 text-slate-400 font-mono">{idx + 1}</td>
                        <td className="px-2.5 py-2 font-mono text-[11px] text-slate-700">{item.barcode}</td>
                        <td className="px-2.5 py-2">
                          <div className="font-semibold text-slate-900">{item.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {item.size ? `${item.size} / ` : ''}{item.color || ''} · stk {stk} · GST {item.gstPercent}%
                          </div>
                          {lineOffer?.amount > 0 && (
                            <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                              <Tag className="w-2.5 h-2.5" />
                              {lineOffer.label}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-center">
                          <div className="inline-flex items-center border border-slate-300 rounded overflow-hidden">
                            <button type="button" onClick={() => updateLine(idx, { qty: Math.max(1, item.qty - 1) })} className="px-1.5 py-1 hover:bg-slate-100 cursor-pointer">
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              value={item.qty}
                              onChange={(e) => updateLine(idx, { qty: Math.max(1, Number(e.target.value) || 1) })}
                              className="w-9 text-center font-bold tabular-nums focus:outline-none"
                            />
                            <button type="button" onClick={() => updateLine(idx, { qty: item.qty + 1 })} className="px-1.5 py-1 hover:bg-slate-100 cursor-pointer">
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">{item.mrp.toFixed(2)}</td>
                        <td className="px-2 py-2 text-slate-600">{item.unit}</td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={item.discountPercent}
                            onChange={(e) => updateLine(idx, { discountPercent: Number(e.target.value) || 0 })}
                            className="w-14 text-center border border-slate-300 rounded py-1 tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            value={item.addDiscRs || 0}
                            onChange={(e) => updateLine(idx, { addDiscRs: Number(e.target.value) || 0 })}
                            className="w-14 text-center border border-slate-300 rounded py-1 tabular-nums"
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono tabular-nums">{effectiveRate.toFixed(2)}</td>
                        <td className="px-2.5 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">{netAmt.toFixed(2)}</td>
                        <td className="px-2 py-2 text-right">
                          <button type="button" onClick={() => setCart((p) => p.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Active Offers / Coupon / Loyalty Chips */}
          {(pricing.appliedOffers.length > 0 || removedOfferIds.length > 0 || couponCode || pricing.loyaltyUsed > 0 || appliedCreditNote) && (
            <div className="shrink-0 bg-white border border-slate-200 rounded-md px-3 py-1.5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold text-slate-500">ACTIVE:</span>
              {pricing.appliedOffers.map((o) => (
                <span key={o.id} className="inline-flex items-center gap-1 font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <Tag className="w-2.5 h-2.5" />
                  {o.title} -₹{o.discount.toLocaleString('en-IN')}
                  <button type="button" onClick={() => setRemovedOfferIds((prev) => [...prev, o.id])} className="ml-0.5 hover:text-red-600 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {couponCode && pricing.couponDiscount > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-purple-800 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full">
                  <TicketPercent className="w-2.5 h-2.5" />
                  {couponCode} -₹{pricing.couponDiscount}
                  <button type="button" onClick={() => { setCouponCode(''); setCouponValue(0); }} className="ml-0.5 hover:text-red-600 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {pricing.loyaltyUsed > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                  <Gift className="w-2.5 h-2.5" />
                  Loyalty {pricing.loyaltyUsed} pts -₹{pricing.loyaltyDiscount}
                  <button type="button" onClick={() => setLoyaltyPointsToUse(0)} className="ml-0.5 hover:text-red-600 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {appliedCreditNote && (
                <span className="inline-flex items-center gap-1 font-semibold text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full">
                  CN {appliedCreditNote.code} -₹{pricing.creditNoteUsed}
                  <button type="button" onClick={() => setAppliedCreditNote(null)} className="ml-0.5 hover:text-red-600 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {removedOfferIds.length > 0 && (
                <button type="button" onClick={() => setRemovedOfferIds([])} className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0284C7] hover:underline cursor-pointer">
                  <RotateCcw className="w-3 h-3" /> Restore ({removedOfferIds.length})
                </button>
              )}
            </div>
          )}

          {/* Remarks + Delivery Address */}
          <div className="shrink-0 flex flex-col sm:flex-row gap-2">
            {orderType === 'DELIVERY' && (
              <input
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Delivery Address (required for home delivery)"
                className="sm:w-1/2 px-3 py-1.5 text-xs bg-white border border-amber-400 rounded-md focus:outline-none"
              />
            )}
            <input
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Remarks"
              className="flex-1 px-3 py-1.5 text-xs bg-white border-2 border-[#0284C7] rounded-md focus:outline-none"
            />
          </div>
        </div>

        {/* VasyERP Right Utility Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 bg-white border-l border-slate-200 flex-col p-3 gap-3 overflow-y-auto">
          {/* 3x3 Action Icon Grid */}
          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-semibold text-slate-700">
            <button type="button" onClick={() => handleCheckout('CASH', 'HELD', false)} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-slate-200 hover:bg-sky-50 hover:border-[#0284C7] cursor-pointer">
              <PauseCircle className="w-4 h-4 text-slate-700" />
              <span>Hold Bill</span>
            </button>
            <button type="button" onClick={() => setModal('ORDERS')} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-slate-200 hover:bg-amber-50 hover:border-amber-400 cursor-pointer">
              <ListOrdered className="w-4 h-4 text-slate-700" />
              <span>Bills / Modify</span>
            </button>
            <button type="button" onClick={() => setModal('LOYALTY')} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-slate-200 hover:bg-amber-50 hover:border-amber-400 cursor-pointer">
              <Gift className="w-4 h-4 text-amber-600" />
              <span>Redeem Loyalty</span>
            </button>
            <button type="button" onClick={() => openPosReturn()} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-rose-200 bg-rose-50/50 hover:bg-rose-100 cursor-pointer text-rose-900">
              <RotateCcw className="w-4 h-4 text-rose-600" />
              <span>Return Item</span>
            </button>
            <button type="button" onClick={() => setModal('CREDIT_NOTES')} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-slate-200 hover:bg-sky-50 hover:border-[#0284C7] cursor-pointer">
              <FileText className="w-4 h-4 text-slate-700" />
              <span>Credit Notes</span>
            </button>
            <button type="button" onClick={() => setModal('HELD')} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-slate-200 hover:bg-sky-50 hover:border-[#0284C7] cursor-pointer">
              <History className="w-4 h-4 text-slate-700" />
              <span>Held ({heldBills.length})</span>
            </button>
            <button type="button" onClick={() => setModal('CASH_CONTROL')} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-slate-200 hover:bg-sky-50 hover:border-[#0284C7] cursor-pointer">
              <Banknote className="w-4 h-4 text-slate-700" />
              <span>Cash Control</span>
            </button>
            <button type="button" onClick={() => setShowOfferModal(true)} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100 cursor-pointer text-emerald-900">
              <MessageCircle className="w-4 h-4 text-emerald-700" />
              <span>Send Offer</span>
            </button>
            <button type="button" onClick={() => setModal('COUPON')} className="flex flex-col items-center justify-center gap-1 py-2.5 rounded border border-slate-200 hover:bg-purple-50 hover:border-purple-300 cursor-pointer">
              <TicketPercent className="w-4 h-4 text-purple-600" />
              <span>Coupon</span>
            </button>
          </div>

          {/* Customer Details Card */}
          <div className="border-t border-slate-200 pt-3 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-slate-900 text-xs">Customer Details</span>
              {selectedCustomer && (
                <button type="button" onClick={openCustomerModal} className="text-[10px] font-semibold text-[#0284C7] hover:underline cursor-pointer">
                  Edit
                </button>
              )}
            </div>
            <div className="flex justify-between"><span className="text-slate-500">Last Visited:</span><span className="font-medium tabular-nums">{customerStats.lastVisited}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Last Bill Amount:</span><span className="font-semibold tabular-nums">{formatINR(customerStats.lastBillAmount)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Most Purchased:</span><span className="font-medium truncate max-w-[110px]" title={customerStats.topItem}>{customerStats.topItem}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Payment Mode:</span><span className="font-medium">{customerStats.paymentMode}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Due Payment:</span><span className="font-semibold tabular-nums">{formatINR(customerStats.duePayment)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Total Purchase:</span><span className="font-semibold tabular-nums">{formatINR(customerStats.totalPurchase)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Loyalty Points:</span><span className="font-extrabold text-[#0284C7] tabular-nums">{customerStats.loyaltyPoints} pts</span></div>

            {selectedCustomer && (customerStats.bdayDays !== null && customerStats.bdayDays <= 15) && (
              <button
                type="button"
                onClick={() => setShowOfferModal(true)}
                className="w-full mt-1 px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-900 font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Cake className="w-3 h-3 text-amber-600" />
                {customerStats.bdayDays === 0 ? 'Birthday Today! Send Offer' : `Birthday in ${customerStats.bdayDays}d · Wish`}
              </button>
            )}
            {selectedCustomer && (customerStats.anniDays !== null && customerStats.anniDays <= 15) && (
              <button
                type="button"
                onClick={() => setShowOfferModal(true)}
                className="w-full mt-1 px-2 py-1 rounded bg-rose-50 border border-rose-200 text-rose-900 font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Heart className="w-3 h-3 text-rose-500" />
                {customerStats.anniDays === 0 ? 'Anniversary Today! Send Offer' : `Anniversary in ${customerStats.anniDays}d · Wish`}
              </button>
            )}
          </div>

          {/* Cash Received quick calc */}
          <div className="border-t border-slate-200 pt-2.5 text-[11px] space-y-1">
            <div className="flex justify-between text-slate-500">
              <span>Cash Received</span>
              {returnChange > 0 && <span className="font-bold text-emerald-700">Change {formatINR(returnChange)}</span>}
            </div>
            <input
              type="number"
              value={cashReceived || ''}
              onChange={(e) => setCashReceived(Number(e.target.value) || 0)}
              placeholder="Enter cash given..."
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono tabular-nums text-xs"
            />
          </div>

          {/* Last Bill & Print */}
          <div className="mt-auto border-t border-slate-200 pt-3 space-y-2 text-[11px]">
            <div className="flex justify-between"><span className="text-slate-500">Last Bill No.:</span><span className="font-mono font-bold text-slate-900">{lastBill?.invoiceNo || '-'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Last Bill Amount:</span><span className="font-bold tabular-nums">{lastBill ? formatINR(lastBill.totalAmount) : '₹0'}</span></div>
            <button
              type="button"
              disabled={!lastBill}
              onClick={() => lastBill && setLastReceipt(lastBill)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 rounded-md cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Last Bill Print
            </button>
            <div className="pt-1 flex justify-between"><span className="text-slate-500">Cash in drawer</span><span className="font-bold tabular-nums">{formatINR(cashInDrawer)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Bills today</span><span className="font-bold tabular-nums">{todayBills.length}</span></div>
          </div>
        </aside>
      </div>

      {/* VasyERP Bottom KPI Strip + 2x6 Dark Shortcut Footer */}
      <footer className="bg-white border-t border-slate-200 px-3 py-2 shrink-0 space-y-2">
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-8 gap-2 items-center text-center tabular-nums">
          <div>
            <div className="text-sm font-bold text-slate-900">{pricing.totalQty}</div>
            <div className="text-[10px] text-slate-500">Quantity</div>
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">{pricing.totalMrp.toFixed(0)}</div>
            <div className="text-[10px] text-slate-500">MRP</div>
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">{pricing.taxAmount.toFixed(2)}</div>
            <div className="text-[10px] text-slate-500">Tax Amount</div>
          </div>
          <div className="flex flex-col items-center">
            <div className="text-sm font-bold text-slate-900">{pricing.additionalCharges.toFixed(0)}</div>
            <button
              type="button"
              onClick={() => setModal('ADD_CHARGES')}
              className="mt-0.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-slate-900 hover:bg-black text-white text-[10px] font-bold cursor-pointer"
            >
              Add.Charges +
            </button>
          </div>
          <div>
            <div className="text-sm font-bold text-emerald-700">{pricing.totalAllDiscounts.toFixed(0)}</div>
            <div className="text-[10px] text-slate-500">Discount</div>
          </div>
          <div className="flex flex-col items-center">
            <div className="inline-flex rounded border border-slate-300 overflow-hidden bg-white">
              <button
                type="button"
                onClick={() => setFlatDiscMode((m) => (m === 'PERCENT' ? 'RUPEE' : 'PERCENT'))}
                className="px-2 py-0.5 text-xs font-bold bg-[#1E293B] text-white cursor-pointer"
                title="Toggle flat discount % or ₹"
              >
                {flatDiscMode === 'PERCENT' ? '%' : '₹'}
              </button>
              <input
                type="number"
                min={0}
                value={flatDiscValue}
                onChange={(e) => setFlatDiscValue(Number(e.target.value) || 0)}
                className="w-16 text-center text-xs font-semibold tabular-nums focus:outline-none"
              />
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Flat Discount</div>
          </div>
          <div className="hidden lg:flex flex-col items-center">
            <input
              type="number"
              step="0.01"
              value={manualRoundOff}
              onChange={(e) => setManualRoundOff(e.target.value)}
              placeholder={pricing.roundOff.toFixed(2)}
              className="w-20 px-2 py-0.5 text-center text-xs font-semibold border border-slate-300 rounded tabular-nums focus:outline-none focus:border-[#0284C7]"
            />
            <div className="text-[10px] text-slate-500 mt-0.5">Round OFF</div>
          </div>
          <div className="text-right pr-1">
            <div className="text-2xl font-extrabold text-[#0284C7] leading-none">
              {formatINR(pricing.netAmount)}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              {pricing.pointsEarned > 0 ? `+${pricing.pointsEarned} pts` : 'Amount'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 text-[11px] font-semibold">
          <button type="button" onClick={() => setModal('MULTI_PAY')} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <Split className="w-3.5 h-3.5" /> Multiple Pay (F12)
          </button>
          <button type="button" onClick={() => setModal('REDEEM')} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <FileText className="w-3.5 h-3.5" /> Redeem Credit
          </button>
          <button type="button" onClick={() => handleCheckout('CASH', 'HELD', false)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <PauseCircle className="w-3.5 h-3.5" /> Hold (F6)
          </button>
          <button type="button" onClick={() => handleCheckout('UPI', 'PAID', false)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <QrCode className="w-3.5 h-3.5" /> UPI (F5)
          </button>
          <button type="button" onClick={() => handleCheckout('CARD', 'PAID', false)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <CreditCard className="w-3.5 h-3.5" /> Card (F3)
          </button>
          <button type="button" onClick={() => handleCheckout('CASH', 'PAID', false)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <Banknote className="w-3.5 h-3.5" /> Cash (F4)
          </button>

          <button type="button" onClick={() => setModal('COUPON')} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <TicketPercent className="w-3.5 h-3.5" /> Apply Coupon
          </button>
          <button type="button" onClick={() => handleCheckout('CREDIT', 'PAID', false)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <Wallet className="w-3.5 h-3.5" /> Pay Later (F11)
          </button>
          <button type="button" onClick={() => handleCheckout('CASH', 'HELD', true)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <Clock className="w-3.5 h-3.5" /> Hold &amp; Print (F7)
          </button>
          <button type="button" onClick={() => handleCheckout('UPI', 'PAID', true)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <QrCode className="w-3.5 h-3.5" /> UPI &amp; Print (F10)
          </button>
          <button type="button" onClick={() => handleCheckout('CARD', 'PAID', true)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#2A2D34] hover:bg-black text-white cursor-pointer">
            <CreditCard className="w-3.5 h-3.5" /> Card &amp; Print (F9)
          </button>
          <button type="button" onClick={() => handleCheckout('CASH', 'PAID', true)} disabled={saving} className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#0F172A] hover:bg-black text-white cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> Cash &amp; Print (F8)
          </button>
        </div>
      </footer>

      {/* Quick Add / Edit Customer Modal (with DOB, Anniversary, Size & Offer Opt-in) */}
      {showAddCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#0284C7]" />
                {selectedCustomer ? 'Edit Customer Profile' : 'Add New Customer'}
              </h3>
              <button type="button" onClick={() => setShowAddCustomer(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Customer Name *</span>
              <input autoFocus value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Full Name (Mandatory)" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Mobile Number *</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit Mobile"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-semibold"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Preferred Size (opt.)</span>
                <input value={custSize} onChange={(e) => setCustSize(e.target.value)} placeholder="M / 40 / 32" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                  <Cake className="w-3 h-3 text-amber-500" /> DOB (optional)
                </span>
                <input type="date" value={custDob} onChange={(e) => setCustDob(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg" />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                  <Heart className="w-3 h-3 text-rose-500" /> Anniversary (opt.)
                </span>
                <input type="date" value={custAnni} onChange={(e) => setCustAnni(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg" />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Address (optional)</span>
              <input value={custAddress} onChange={(e) => setCustAddress(e.target.value)} placeholder="Lohawat / Village" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </label>
            <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
              <input type="checkbox" checked={custOptIn} onChange={(e) => setCustOptIn(e.target.checked)} className="rounded border-slate-300" />
              Send WhatsApp / SMS offers, birthday &amp; points alerts
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setShowAddCustomer(false)} className="px-3 py-1.5 border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
              <button type="button" onClick={handleSaveCustomerModal} className="px-4 py-1.5 font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer">
                {selectedCustomer ? 'Update Customer' : 'Save Customer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Additional Charges Modal */}
      {modal === 'ADD_CHARGES' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-3 border border-slate-200 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">Additional Charges</h3>
              <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_CHARGES.map((qc) => (
                <button
                  key={qc.label}
                  type="button"
                  onClick={() => {
                    setAdditionalChargesLabel(qc.label);
                    setAdditionalCharges(qc.amount);
                  }}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 hover:bg-sky-50 hover:border-[#0284C7] text-left cursor-pointer"
                >
                  <div className="font-semibold text-slate-900">{qc.label}</div>
                  <div className="text-[11px] font-bold text-[#0284C7]">₹{qc.amount}</div>
                </button>
              ))}
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Charge Label</span>
              <input value={additionalChargesLabel} onChange={(e) => setAdditionalChargesLabel(e.target.value)} placeholder="e.g. Alteration / Carry Bag" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Amount (₹)</span>
              <input type="number" min={0} value={additionalCharges} onChange={(e) => setAdditionalCharges(Math.max(0, Number(e.target.value) || 0))} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums font-bold" />
            </label>
            <div className="flex justify-between pt-1">
              <button type="button" onClick={() => { setAdditionalCharges(0); setAdditionalChargesLabel(''); setModal(null); }} className="px-3 py-1.5 text-red-600 font-semibold cursor-pointer">
                Clear
              </button>
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 font-semibold text-white bg-[#0284C7] rounded-lg cursor-pointer">
                Apply Charge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Apply Coupon Modal */}
      {modal === 'COUPON' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-5 space-y-3 border border-slate-200 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <TicketPercent className="w-4 h-4 text-purple-600" /> Apply Showroom Coupon
              </h3>
              <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_COUPONS.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setCouponCode(c.code);
                    setCouponMode(c.mode);
                    setCouponValue(c.value);
                    notify(`Coupon ${c.code} applied`);
                    setModal(null);
                  }}
                  className="p-2.5 rounded-lg border border-dashed border-purple-300 bg-purple-50/50 hover:bg-purple-50 text-left cursor-pointer"
                >
                  <div className="font-mono font-extrabold text-purple-800">{c.code}</div>
                  <div className="text-[10px] text-slate-600 mt-0.5">{c.label}</div>
                </button>
              ))}
            </div>
            <div className="border-t border-slate-200 pt-3 grid grid-cols-3 gap-2">
              <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="CODE" className="px-2.5 py-2 border border-slate-300 rounded-lg font-mono uppercase" />
              <select value={couponMode} onChange={(e) => setCouponMode(e.target.value as 'PERCENT' | 'RUPEE')} className="px-2 py-2 border border-slate-300 rounded-lg bg-white">
                <option value="PERCENT">% Off</option>
                <option value="RUPEE">₹ Flat</option>
              </select>
              <input type="number" min={0} value={couponValue} onChange={(e) => setCouponValue(Math.max(0, Number(e.target.value) || 0))} placeholder="Value" className="px-2.5 py-2 border border-slate-300 rounded-lg tabular-nums" />
            </div>
            <div className="flex justify-between">
              <button type="button" onClick={() => { setCouponCode(''); setCouponValue(0); setModal(null); }} className="text-red-600 font-semibold cursor-pointer">
                Remove Coupon
              </button>
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg cursor-pointer">
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Redeem Loyalty Points Modal */}
      {modal === 'LOYALTY' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-3 border border-slate-200 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-amber-600" /> Redeem Loyalty Points
              </h3>
              <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {!selectedCustomer ? (
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                Select a registered customer first to view and redeem Loyalty Points (1 pt = ₹1).
              </div>
            ) : (
              <>
                <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-900">{selectedCustomer.name}</div>
                    <div className="text-[11px] text-slate-500">1 Point = ₹1 discount on bill</div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-[#0284C7] tabular-nums">{selectedCustomer.loyaltyPoints ?? 0}</div>
                    <div className="text-[10px] text-slate-500">available pts</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={selectedCustomer.loyaltyPoints ?? 0}
                    value={loyaltyPointsToUse}
                    onChange={(e) => setLoyaltyPointsToUse(Math.max(0, Math.min(selectedCustomer.loyaltyPoints ?? 0, Number(e.target.value) || 0)))}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-bold tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setLoyaltyPointsToUse(selectedCustomer.loyaltyPoints ?? 0)}
                    className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer"
                  >
                    Use Max
                  </button>
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => { setLoyaltyPointsToUse(0); setModal(null); }} className="px-3 py-1.5 border border-slate-300 rounded-lg cursor-pointer">
                    Clear
                  </button>
                  <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer">
                    Apply Discount
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Held Bills */}
      {modal === 'HELD' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-sm font-bold">Held Bills ({heldBills.length})</h3>
              <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {heldBills.length === 0 ? <div className="p-8 text-center text-xs text-slate-500">No held bills</div> : heldBills.map((b) => (
                <div key={b.id} className="p-4 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-mono font-bold">{b.invoiceNo}</div>
                    <div className="text-slate-500">{b.customerName} · {b.itemsCount} pcs · {formatINR(b.totalAmount)}</div>
                  </div>
                  <button type="button" onClick={() => recallHeld(b)} className="px-3 py-1.5 font-semibold text-white bg-[#0284C7] rounded cursor-pointer">Recall</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Orders / Search & Modify Bill */}
      {modal === 'ORDERS' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-200 space-y-2.5">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-bold">Bills &amp; Modify Bill ({paidBills.length})</h3>
                  <p className="text-[11px] text-slate-500">Modify allowed only BEFORE Day Closing. Every modification logs an Admin Email Alert.</p>
                </div>
                <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  placeholder="Search invoice no, customer name or mobile..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
                />
              </div>
            </div>
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto text-xs">
              {filteredOrders.length === 0 ? <div className="p-8 text-center text-slate-500">No matching bills</div> : filteredOrders.map((b) => {
                const locked = isDateLocked(b.branchId, b.date);
                return (
                  <div key={b.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-sky-50/50">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#0284C7]">{b.invoiceNo}</span>
                        <span className="text-[10px] text-slate-400">{formatDisplayDate(b.date)}</span>
                        {b.modifiedCount ? (
                          <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                            MODIFIED ×{b.modifiedCount}
                          </span>
                        ) : null}
                        {locked && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">
                            <Lock className="w-2.5 h-2.5" /> LOCKED
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600">{b.customerName} · {b.paymentMode}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold tabular-nums mr-1">{formatINR(b.totalAmount)}</span>
                      <button
                        type="button"
                        onClick={() => openPosReturn(b)}
                        className="px-2.5 py-1 rounded border border-rose-300 bg-rose-50 text-rose-800 font-semibold hover:bg-rose-100 cursor-pointer"
                      >
                        Return
                      </button>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => startModifyBill(b)}
                        title={locked ? 'Counter closed — bill is locked' : 'Load into POS to modify'}
                        className="px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 font-semibold hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Modify
                      </button>
                      <button
                        type="button"
                        onClick={() => { setModal(null); setLastReceipt(b); }}
                        className="px-2.5 py-1 rounded bg-[#0284C7] text-white font-semibold hover:bg-[#0369A1] cursor-pointer"
                      >
                        Print
                      </button>
                      <button
                        type="button"
                        onClick={() => setOtpDeleteInvoice(b)}
                        title="Delete bill (requires Admin OTP)"
                        className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {(modal === 'CREDIT_NOTES' || modal === 'REDEEM') && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-3 border border-slate-200">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">Redeem Credit Note</h3>
              <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex gap-2">
              <input value={creditNoteNo} onChange={(e) => setCreditNoteNo(e.target.value)} placeholder="CN-301" className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg" />
              <button type="button" onClick={applyCreditNote} className="px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] rounded-lg cursor-pointer">Apply</button>
            </div>
            <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto text-xs">
              {openCreditNotes.length === 0 ? <div className="py-4 text-center text-slate-400">No open credit notes</div> : openCreditNotes.map((cn) => (
                <button key={cn.id} type="button" onClick={() => { setCreditNoteNo(cn.creditNoteNo); }} className="w-full py-2 flex justify-between hover:bg-sky-50 px-1 cursor-pointer">
                  <span className="font-mono font-semibold">{cn.creditNoteNo}</span>
                  <span className="tabular-nums font-bold">{formatINR(cn.amount - cn.redeemedAmount)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {modal === 'CASH_CONTROL' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-3 border border-slate-200 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">Cash Control</h3>
              <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2 tabular-nums">
              <div className="flex justify-between"><span className="text-slate-500">Cash sales today</span><span className="font-bold">{formatINR(cashInDrawer)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Bills today</span><span className="font-bold">{todayBills.length}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Last bill barcode</span><span className="font-mono">{lastBill?.invoiceNo || '-'}</span></div>
            </div>
            {lastBill && <div className="flex justify-center pt-1"><BarcodeSvg value={lastBill.invoiceNo} height={30} width={1.2} /></div>}
            <p className="text-[11px] text-slate-500">Close the day from Accounts → Day closing.</p>
          </div>
        </div>
      )}

      {modal === 'MULTI_PAY' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-5 space-y-3 border border-slate-200 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">Multiple Pay · {formatINR(pricing.netAmount)}</h3>
              <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="block space-y-1"><span>Cash ₹</span><input type="number" value={multiCash} onChange={(e) => setMultiCash(Number(e.target.value) || 0)} className="w-full px-3 py-1.5 border border-slate-300 rounded tabular-nums" /></label>
            <label className="block space-y-1"><span>UPI ₹</span><input type="number" value={multiUpi} onChange={(e) => setMultiUpi(Number(e.target.value) || 0)} className="w-full px-3 py-1.5 border border-slate-300 rounded tabular-nums" /></label>
            <label className="block space-y-1"><span>Card ₹</span><input type="number" value={multiCard} onChange={(e) => setMultiCard(Number(e.target.value) || 0)} className="w-full px-3 py-1.5 border border-slate-300 rounded tabular-nums" /></label>
            <div className="flex justify-between font-bold pt-1">
              <span>Split Total</span>
              <span className={Math.abs(multiCash + multiUpi + multiCard - pricing.netAmount) <= 0.5 ? 'text-emerald-700' : 'text-amber-700'}>
                {formatINR(multiCash + multiUpi + multiCard)}
              </span>
            </div>
            {multiUpi > 0 && (
              <button
                type="button"
                onClick={() => setUpiQrState({ open: true, amount: multiUpi, shouldPrint: true, split: { cash: multiCash, upi: multiUpi, card: multiCard } })}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-[#5F259F] bg-purple-50 border border-purple-200 hover:bg-purple-100 font-bold rounded-lg cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" /> Show PhonePe / UPI QR for ₹{multiUpi}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleCheckout('MIXED', 'PAID', true, { cash: multiCash, upi: multiUpi, card: multiCard })}
              className="w-full py-2 text-white font-semibold bg-[#0284C7] rounded-lg cursor-pointer"
            >
              Save &amp; Print Split Bill
            </button>
          </div>
        </div>
      )}

      {variantChoices && (
        <div className="fixed inset-0 z-[75] bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Select Variant</h3>
                <p className="text-[11px] text-slate-500">Multiple items share this barcode — choose Size &amp; Colour.</p>
              </div>
              <button type="button" onClick={() => setVariantChoices(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {variantChoices.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    addProduct(v);
                    setVariantChoices(null);
                  }}
                  className="w-full px-4 py-3 text-left hover:bg-sky-50 flex items-center justify-between cursor-pointer text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{v.name}</div>
                    <div className="text-slate-500">
                      Size: <strong>{v.size || 'Std'}</strong> · Colour: <strong>{v.color || '—'}</strong> · stk {getProductStock(v)}
                    </div>
                  </div>
                  <div className="font-bold text-[#0284C7] tabular-nums">{formatINR(v.mrp)}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Inline Scanned Invoice Choice: Modify / Return / Print */}
      {scannedInvoiceChoice && (
        <div className="fixed inset-0 z-[75] bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-sm p-5 space-y-3 text-xs shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-mono">{scannedInvoiceChoice.invoiceNo}</h3>
                <p className="text-[11px] text-slate-500">
                  {scannedInvoiceChoice.customerName} · {formatINR(scannedInvoiceChoice.totalAmount)} · {formatDisplayDate(scannedInvoiceChoice.date)}
                </p>
              </div>
              <button type="button" onClick={() => setScannedInvoiceChoice(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => openPosReturn(scannedInvoiceChoice)}
                className="w-full py-2.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Return Item(s) &amp; Issue Credit Note
              </button>
              <button
                type="button"
                disabled={isDateLocked(scannedInvoiceChoice.branchId, scannedInvoiceChoice.date)}
                onClick={() => {
                  const inv = scannedInvoiceChoice;
                  setScannedInvoiceChoice(null);
                  startModifyBill(inv);
                }}
                className="w-full py-2.5 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                {isDateLocked(scannedInvoiceChoice.branchId, scannedInvoiceChoice.date) ? 'Modify Locked (Day Closed)' : 'Modify Bill in POS'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLastReceipt(scannedInvoiceChoice);
                  setScannedInvoiceChoice(null);
                }}
                className="w-full py-2 px-3 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> View / Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline POS Return / Exchange / Refund Modal */}
      {modal === 'RETURN_ITEM' && (
        <div className="fixed inset-0 z-[75] bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-5 space-y-3 text-xs shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4 text-rose-600" /> Return / Exchange / Refund
                </h3>
                <p className="text-[10px] text-slate-500">Within {retLimitDays} days · Exchange requires barcode &amp; ≥ return price</p>
              </div>
              <button type="button" onClick={() => setModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Select Original Bill (optional)</span>
              <select
                value={retInvoiceNo}
                onChange={(e) => {
                  const no = e.target.value;
                  setRetInvoiceNo(no);
                  const found = paidBills.find((b) => b.invoiceNo === no);
                  if (found?.items[0]) setRetProductId(found.items[0].productId);
                }}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Direct item return / pick bill --</option>
                {paidBills.slice(0, 30).map((b) => (
                  <option key={b.id} value={b.invoiceNo}>
                    {b.invoiceNo} · {b.customerName} · {formatINR(b.totalAmount)} ({formatDisplayDate(b.date)})
                  </option>
                ))}
              </select>
            </label>
            {retExpired && (
              <div className="p-2 rounded bg-red-50 border border-red-200 text-red-800 font-semibold">
                Bill is {retDaysOld} days old (exceeds {retLimitDays}-day limit).
              </div>
            )}
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Returned Item (Restocks +Qty) *</span>
              <select required value={retProductId} onChange={(e) => setRetProductId(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                <option value="">Select product...</option>
                {(retLinkedInvoice?.items.length
                  ? retLinkedInvoice.items.map((it) => ({
                      id: it.productId,
                      label: `${it.name} (${it.size || 'Std'}) · Qty ${it.qty} · Paid ${formatINR(it.qty > 0 ? it.amount / it.qty : it.rate)}`,
                    }))
                  : products.map((p) => ({
                      id: p.id,
                      label: `${p.name} (${p.size || 'Std'}) · ${formatINR(p.salePrice)}`,
                    }))
                ).map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Qty</span>
                <input type="number" min={1} max={retMatchedItem?.qty || 99} value={retQty} onChange={(e) => setRetQty(Math.max(1, Number(e.target.value) || 1))} className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Settlement</span>
                <select value={retType} onChange={(e) => setRetType(e.target.value as ReturnType)} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white">
                  <option value="EXCHANGE">Direct Exchange</option>
                  <option value="CREDIT_NOTE">Credit Note</option>
                  <option value="REFUND">Refund (Admin)</option>
                </select>
              </label>
            </div>

            {retType === 'EXCHANGE' && (
              <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-sky-900">
                  <Barcode className="w-3.5 h-3.5 text-[#0284C7]" /> Scan Exchange Item Barcode *
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={retExBarcode}
                    onChange={(e) => setRetExBarcode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        lookupPosExchangeBarcode(retExBarcode);
                      }
                    }}
                    placeholder="Scan replacement barcode..."
                    className="flex-1 px-2.5 py-1.5 border border-sky-300 rounded bg-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => lookupPosExchangeBarcode(retExBarcode)}
                    className="px-2.5 py-1.5 bg-[#0284C7] text-white font-semibold rounded cursor-pointer"
                  >
                    Find
                  </button>
                </div>
                <select
                  value={retExProduct?.id || ''}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value) || null;
                    setRetExProduct(p);
                    setRetExBarcode(p?.barcode || '');
                  }}
                  className="w-full px-2 py-1.5 border border-sky-200 rounded bg-white text-[11px]"
                >
                  <option value="">Or pick replacement item...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.barcode} · {p.name} · {formatINR(p.salePrice || p.mrp)}</option>
                  ))}
                </select>
                {retExProduct && (
                  <div className="bg-white border border-sky-200 rounded p-2 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 truncate">{retExProduct.name} ({formatINR(retExRate)})</span>
                      <input type="number" min={1} value={retExQty} onChange={(e) => setRetExQty(Math.max(1, Number(e.target.value) || 1))} className="w-12 px-1.5 py-0.5 border border-slate-300 rounded text-center font-bold tabular-nums" />
                    </div>
                    {retExShortfall > 0 ? (
                      <div className="text-red-700 font-bold text-[11px] bg-red-50 border border-red-200 rounded px-2 py-1">
                        Blocked: Short by {formatINR(retExShortfall)} (must be ≥ {formatINR(retAmount)})
                      </div>
                    ) : (
                      <div className="flex justify-between text-emerald-700 font-bold text-[11px]">
                        <span>Balance Payable</span>
                        <span>{formatINR(retExBalance)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {retType === 'REFUND' && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5">
                <select value={retRefundMode} onChange={(e) => setRetRefundMode(e.target.value as RefundMode)} className="w-full px-2.5 py-1.5 border border-amber-300 rounded bg-white">
                  <option value="CASH">Cash Refund</option>
                  <option value="UPI">UPI Refund</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
                <p className="text-[10px] text-amber-900 font-semibold">
                  {isManagerView ? 'Needs Admin approval before payout & restock.' : 'Admin direct approval: pays out & restocks immediately.'}
                </p>
              </div>
            )}

            <input value={retReason} onChange={(e) => setRetReason(e.target.value)} placeholder="Reason (e.g. Size exchange, Defective)" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="font-semibold text-slate-600">
                {retType === 'EXCHANGE' ? 'Return Credit Value' : retType === 'REFUND' ? 'Refund Value' : 'Credit Note Value'}
              </span>
              <span className="text-lg font-extrabold text-rose-700 tabular-nums">{formatINR(retAmount)}</span>
            </div>
            {retType === 'CREDIT_NOTE' ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={retSaving || !retProductId || retExpired}
                  onClick={() => handlePosReturnSubmit(false)}
                  className="py-2 rounded-lg border border-slate-300 text-slate-800 font-bold hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  {retSaving ? 'Saving...' : 'Issue Credit Note'}
                </button>
                <button
                  type="button"
                  disabled={retSaving || !retProductId || retExpired}
                  onClick={() => handlePosReturnSubmit(true)}
                  className="py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-40 cursor-pointer"
                >
                  {retSaving ? 'Saving...' : 'Issue & Apply to Bill'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={retSaving || !retProductId || retExpired || retExInvalid}
                onClick={() => handlePosReturnSubmit(false)}
                className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-40 cursor-pointer"
              >
                {retSaving
                  ? 'Saving...'
                  : retType === 'REFUND' && isManagerView
                  ? 'Send Refund for Admin Approval'
                  : retType === 'REFUND'
                  ? 'Approve Refund & Restock'
                  : `Complete Exchange (Pay ${formatINR(retExBalance)})`}
              </button>
            )}
          </div>
        </div>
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

      {/* Dynamic PhonePe / UPI QR Code Payment Modal */}
      {upiQrState?.open && (
        <UpiQrModal
          amount={upiQrState.amount}
          invoiceNo={modifyingInvoice ? modifyingInvoice.invoiceNo : nextInvoiceNo}
          companyName={settings?.companyName || 'FASHION & FABRIC'}
          accounts={paymentAccounts}
          defaultPrint={upiQrState.shouldPrint}
          onQuickAddAccount={async (upiId, label, provider) => {
            if (!user) return;
            await savePaymentAccount(user.uid, {
              label,
              kind: 'UPI',
              provider,
              upiId,
              accountHolder: settings?.companyName || 'FASHION & FABRIC',
              isDefault: true,
              isActive: true,
            });
            notify(`Saved ${provider} UPI ID — QR ready!`);
          }}
          onConfirm={async (accountLabel, shouldPrint) => {
            const splitPayload = upiQrState.split;
            setUpiQrState(null);
            notify(`Payment confirmed via ${accountLabel}`, 'success');
            if (splitPayload) {
              await handleCheckout('MIXED', 'PAID', shouldPrint, splitPayload, true);
            } else {
              await handleCheckout('UPI', 'PAID', shouldPrint, undefined, true);
            }
          }}
          onClose={() => setUpiQrState(null)}
        />
      )}

      {showOfferModal && (
        <OfferMessageModal
          customer={selectedCustomer}
          customers={customers}
          offers={offers}
          settings={settings}
          initialTemplate={
            selectedCustomer && customerStats.bdayDays !== null && customerStats.bdayDays <= 7
              ? 'BIRTHDAY'
              : selectedCustomer && customerStats.anniDays !== null && customerStats.anniDays <= 7
              ? 'ANNIVERSARY'
              : 'NEW_OFFER'
          }
          onNotify={notify}
          onClose={() => setShowOfferModal(false)}
        />
      )}

      {lastReceipt && (
        <ThermalReceiptModal
          invoice={lastReceipt}
          settings={settings}
          onClose={() => setLastReceipt(null)}
        />
      )}
    </div>
  );
}
