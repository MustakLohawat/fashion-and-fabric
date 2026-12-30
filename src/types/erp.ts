import type { Timestamp } from 'firebase/firestore';

export type StaffRole = 'ADMIN' | 'MANAGER' | 'CASHIER' | 'SALESMAN';
export type BrandKind = 'BRAND' | 'CATEGORY';
export type OfferDiscountType = 'PERCENT' | 'FLAT' | 'B2G1' | 'COMBO';
export type ProductUnit = 'PCS' | 'MTR' | 'SET' | 'BOX';
export type PaymentMode = 'CASH' | 'UPI' | 'CARD' | 'MIXED' | 'CREDIT';
export type InvoiceStatus = 'PAID' | 'HELD' | 'RETURNED' | 'PARTIAL_RETURN';
export type PurchasePaymentStatus = 'PAID' | 'PARTIAL' | 'DUE' | 'CANCELLED';
export type StockMoveType = 'SALE' | 'BILL_MODIFY' | 'PURCHASE' | 'RETURN' | 'ADJUST' | 'TRANSFER_OUT' | 'TRANSFER_IN' | 'TRANSFER_CANCEL' | 'IMPORT' | 'PURCHASE_CANCEL';
export type TransferStatus = 'COMPLETED' | 'IN_TRANSIT' | 'CANCELLED';
export type ReturnType = 'CREDIT_NOTE' | 'EXCHANGE' | 'REFUND';
export type ReturnStatus = 'ACTIVE' | 'REDEEMED';
export type RefundApprovalStatus = 'APPROVED' | 'PENDING_ADMIN' | 'REJECTED';
export type RefundMode = 'CASH' | 'UPI' | 'BANK';
export type PartyType = 'CUSTOMER' | 'SUPPLIER';
export type LedgerCategory = 'SALE' | 'PURCHASE' | 'EXPENSE' | 'RECEIPT' | 'PAYMENT' | 'DAY_CLOSE';
export type LedgerDirection = 'IN' | 'OUT';
export type LedgerMode = 'CASH' | 'UPI' | 'CARD' | 'BANK';
export type PaymentAccountKind = 'UPI' | 'BANK';

export interface WorkspaceSettings {
  ownerId: string;
  companyName: string;
  tagline?: string;
  address?: string;
  gstin?: string;
  phone?: string;
  email?: string;
  thermalWidthMm: number;
  thermalFooter?: string;
  labelWidthMm: number;
  labelHeightMm: number;
  labelShowMrp?: boolean;
  defaultMaxDiscountPercent?: number;
  returnDays?: number;
  whatsappEnabled?: boolean;
  offersCountInLimit?: boolean;
  adminEmails?: string;
  terms?: string;
  invoicePrefix?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Branch {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StaffMember {
  id: string;
  ownerId: string;
  name: string;
  role: StaffRole;
  branchId?: string;
  phone?: string;
  email?: string;
  maxDiscountPercent?: number;
  canPurchase?: boolean;
  canReturn?: boolean;
  canViewReports?: boolean;
  isActive: boolean;
  createdAt?: Timestamp | null;
}

export interface PaymentAccount {
  id: string;
  ownerId: string;
  label: string;
  kind: PaymentAccountKind;
  provider?: string;
  upiId?: string;
  accountHolder?: string;
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
  isDefault?: boolean;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BrandOrCategory {
  id: string;
  ownerId: string;
  name: string;
  kind: BrandKind;
  defaultGstPercent: number;
  hsn?: string;
  description?: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
}

export interface BrandOffer {
  id: string;
  ownerId: string;
  title: string;
  brandName?: string;
  categoryName?: string;
  discountType: OfferDiscountType;
  discountValue: number;
  minAmount: number;
  validFrom: string;
  validTo: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
}

export interface Product {
  id: string;
  ownerId: string;
  sku: string;
  barcode: string;
  originalBarcode?: string;
  isInternalBarcode?: boolean;
  articleNo?: string;
  name: string;
  brandName?: string;
  categoryName?: string;
  hsn?: string;
  size?: string;
  color?: string;
  unit: ProductUnit;
  purchaseRate: number;
  mrp: number;
  salePrice: number;
  gstPercent: number;
  minStock: number;
  totalStock: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StockLevel {
  id: string;
  ownerId: string;
  branchId: string;
  branchName?: string;
  productId: string;
  productName?: string;
  barcode?: string;
  qty: number;
  minStock?: number;
  updatedAt?: Timestamp | null;
}

export interface InvoiceItem {
  productId: string;
  barcode: string;
  name: string;
  brandName?: string;
  categoryName?: string;
  hsn?: string;
  size?: string;
  color?: string;
  unit: ProductUnit;
  qty: number;
  mrp: number;
  rate: number;
  discountPercent: number;
  addDiscRs?: number;
  offerLabel?: string;
  offerDiscount?: number;
  gstPercent: number;
  amount: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNo: string;
  date: string;
  branchId: string;
  branchName?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  salesmanName?: string;
  itemsCount: number;
  subtotal: number;
  discountAmount?: number;
  offerDiscount?: number;
  taxableAmount?: number;
  gstAmount?: number;
  roundOff?: number;
  totalAmount: number;
  paymentMode: PaymentMode;
  cashReceived?: number;
  upiAmount?: number;
  cardAmount?: number;
  creditNoteUsed?: number;
  status: InvoiceStatus;
  items: InvoiceItem[];
  notes?: string;
  orderType?: 'WALK_IN' | 'DELIVERY';
  deliveryAddress?: string;
  flatDiscMode?: 'PERCENT' | 'RUPEE';
  flatDiscValue?: number;
  removedOfferIds?: string[];
  remarks?: string;
  modifiedCount?: number;
  lastModifiedBy?: string;
  lastModifiedAt?: string;
  additionalCharges?: number;
  additionalChargesLabel?: string;
  couponCode?: string;
  couponDiscount?: number;
  loyaltyPointsUsed?: number;
  loyaltyDiscount?: number;
  loyaltyPointsEarned?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PurchaseItem {
  productId: string;
  barcode: string;
  name: string;
  qty: number;
  rate: number;
  gstPercent: number;
  amount: number;
}

export interface Purchase {
  id: string;
  ownerId: string;
  billNo: string;
  supplierId?: string;
  supplierName: string;
  branchId: string;
  branchName?: string;
  date: string;
  itemsCount: number;
  subtotal?: number;
  gstAmount?: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: PurchasePaymentStatus;
  items: PurchaseItem[];
  notes?: string;
  createdAt?: Timestamp | null;
}

export interface StockTransfer {
  id: string;
  ownerId: string;
  transferNo: string;
  fromBranchId: string;
  fromBranchName?: string;
  toBranchId: string;
  toBranchName?: string;
  productId: string;
  productName?: string;
  barcode?: string;
  qty: number;
  date: string;
  status: TransferStatus;
  notes?: string;
  createdAt?: Timestamp | null;
}

export interface ReturnItem {
  productId: string;
  barcode: string;
  name: string;
  qty: number;
  rate: number;
  amount: number;
}

export interface SalesReturn {
  id: string;
  ownerId: string;
  creditNoteNo: string;
  invoiceNo?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  branchId: string;
  date: string;
  returnType: ReturnType;
  amount: number;
  redeemedAmount: number;
  status: ReturnStatus;
  approvalStatus?: RefundApprovalStatus;
  refundMode?: RefundMode;
  approvedBy?: string;
  approvedAt?: string;
  exchangeItems?: ReturnItem[];
  exchangeAmount?: number;
  balancePayable?: number;
  reason?: string;
  items: ReturnItem[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Party {
  id: string;
  ownerId: string;
  partyType: PartyType;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  gstin?: string;
  openingBalance?: number;
  currentBalance: number;
  loyaltyPoints?: number;
  dateOfBirth?: string;
  anniversaryDate?: string;
  preferredSize?: string;
  offerOptIn?: boolean;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LedgerEntry {
  id: string;
  ownerId: string;
  entryNo: string;
  date: string;
  branchId?: string;
  category: LedgerCategory;
  direction: LedgerDirection;
  paymentMode: LedgerMode;
  partyName?: string;
  description?: string;
  amount: number;
  createdAt?: Timestamp | null;
}

export interface DayClosing {
  id: string;
  ownerId: string;
  date: string;
  branchId?: string;
  openingCash: number;
  cashSales?: number;
  upiSales?: number;
  cardSales?: number;
  expenses?: number;
  expectedCash: number;
  countedCash: number;
  variance: number;
  closedBy?: string;
  notes?: string;
  createdAt?: Timestamp | null;
}

export interface StockLedgerEntry {
  id: string;
  ownerId: string;
  date: string;
  branchId: string;
  branchName?: string;
  productId: string;
  productName: string;
  barcode?: string;
  moveType: StockMoveType;
  refNo: string;
  qtyDelta: number;
  balanceAfter?: number;
  unitRate?: number;
  notes?: string;
  createdAt?: Timestamp | null;
}

export interface AuditLogEntry {
  id: string;
  ownerId: string;
  date: string;
  action:
    | 'BILL_MODIFIED'
    | 'BILL_MODIFIED_BLOCKED'
    | 'BILL_DELETED'
    | 'PRODUCT_DELETED'
    | 'PURCHASE_DELETED'
    | 'PURCHASE_CANCELLED'
    | 'REFUND_APPROVED'
    | 'REFUND_REJECTED'
    | 'EXCEL_IMPORT'
    | 'DAY_CLOSED'
    | 'BACKUP_RESTORED';
  refNo: string;
  branchName?: string;
  actorName: string;
  actorRole: string;
  beforeAmount?: number;
  afterAmount?: number;
  summary: string;
  adminEmail?: string;
  emailStatus?: 'SENT' | 'QUEUED_MAILTO' | 'NOT_REQUIRED';
  createdAt?: Timestamp | null;
}

