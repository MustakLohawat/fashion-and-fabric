import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { makeId, stockDocId, todayISO } from './format';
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
  StockTransfer,
  WorkspaceSettings,
} from '../types/erp';
import type { ImportAnalysis } from './excel';

function wsCol(uid: string, name: string) {
  return collection(db, 'workspaces', uid, name);
}

function wsDoc(uid: string, name: string, id: string) {
  return doc(db, 'workspaces', uid, name, id);
}

export async function ensureWorkspace(uid: string, email: string | null): Promise<WorkspaceSettings> {
  const ref = doc(db, 'workspaces', uid);
  let exists = false;
  let existingData: WorkspaceSettings | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      exists = true;
      existingData = snap.data() as WorkspaceSettings;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `workspaces/${uid}`);
  }
  if (exists && existingData) {
    return existingData;
  }
  const defaults: Omit<WorkspaceSettings, 'createdAt' | 'updatedAt'> = {
    ownerId: uid,
    companyName: 'FASHION & FABRIC',
    tagline: 'Branded Showroom, Lohawat',
    address: 'Main Bazar, Lohawat, Jodhpur, Rajasthan',
    gstin: '08ABCDE1234F1Z5',
    phone: '9414000001',
    email: email || 'fashionandfabriclohawat@gmail.com',
    thermalWidthMm: 58,
    thermalFooter: 'Thank you for shopping with us',
    labelWidthMm: 50,
    labelHeightMm: 25,
    labelShowMrp: true,
    defaultMaxDiscountPercent: 10,
    returnDays: 15,
    whatsappEnabled: true,
    offersCountInLimit: false,
    adminEmails: 'mustak2you@gmail.com, fashionandfabriclohawat@gmail.com',
    terms: 'Exchange within 15 days with original bill & tags.\nNo cash refund. Exchange only.\nExchange item must be of equal or higher value.',
    invoicePrefix: 'FF',
  };
  try {
    await setDoc(ref, {
      ...defaults,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `workspaces/${uid}`);
  }
}

export async function saveWorkspaceSettings(
  uid: string,
  patch: Partial<Omit<WorkspaceSettings, 'ownerId' | 'createdAt' | 'updatedAt'>>
) {
  const path = `workspaces/${uid}`;
  try {
    await updateDoc(doc(db, 'workspaces', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveBranch(
  uid: string,
  data: Omit<Branch, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  id?: string
) {
  const targetId = id || makeId('br');
  const path = `workspaces/${uid}/branches/${targetId}`;
  try {
    if (id) {
      await updateDoc(wsDoc(uid, 'branches', id), { ...data, updatedAt: serverTimestamp() });
    } else {
      await setDoc(wsDoc(uid, 'branches', targetId), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return targetId;
  } catch (err) {
    handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeDoc(uid: string, colName: string, id: string) {
  const path = `workspaces/${uid}/${colName}/${id}`;
  try {
    await deleteDoc(wsDoc(uid, colName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveStaff(
  uid: string,
  data: Omit<StaffMember, 'id' | 'ownerId' | 'createdAt'>,
  id?: string
) {
  const targetId = id || makeId('stf');
  const path = `workspaces/${uid}/staff/${targetId}`;
  try {
    if (id) {
      await updateDoc(wsDoc(uid, 'staff', id), data);
    } else {
      await setDoc(wsDoc(uid, 'staff', targetId), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return targetId;
  } catch (err) {
    handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function savePaymentAccount(
  uid: string,
  data: Omit<PaymentAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  id?: string
) {
  const targetId = id || makeId('pay');
  const path = `workspaces/${uid}/paymentAccounts/${targetId}`;
  try {
    if (id) {
      await updateDoc(wsDoc(uid, 'paymentAccounts', id), {
        ...data,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(wsDoc(uid, 'paymentAccounts', targetId), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return targetId;
  } catch (err) {
    handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveBrand(
  uid: string,
  data: Omit<BrandOrCategory, 'id' | 'ownerId' | 'createdAt'>,
  id?: string
) {
  const targetId = id || makeId('brn');
  const path = `workspaces/${uid}/brands/${targetId}`;
  try {
    if (id) {
      await updateDoc(wsDoc(uid, 'brands', id), data);
    } else {
      await setDoc(wsDoc(uid, 'brands', targetId), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return targetId;
  } catch (err) {
    handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveOffer(
  uid: string,
  data: Omit<BrandOffer, 'id' | 'ownerId' | 'createdAt'>,
  id?: string
) {
  const targetId = id || makeId('off');
  const path = `workspaces/${uid}/offers/${targetId}`;
  try {
    if (id) {
      await updateDoc(wsDoc(uid, 'offers', id), data);
    } else {
      await setDoc(wsDoc(uid, 'offers', targetId), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return targetId;
  } catch (err) {
    handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveProduct(
  uid: string,
  data: Omit<Product, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  openingBranch?: { branchId: string; branchName: string },
  id?: string
) {
  const targetId = id || makeId('prd');
  const path = `workspaces/${uid}/products/${targetId}`;
  try {
    if (id) {
      await updateDoc(wsDoc(uid, 'products', id), {
        ...data,
        updatedAt: serverTimestamp(),
      });
    } else {
      const batch = writeBatch(db);
      batch.set(wsDoc(uid, 'products', targetId), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (openingBranch) {
        const sId = stockDocId(openingBranch.branchId, targetId);
        batch.set(wsDoc(uid, 'stock', sId), {
          ownerId: uid,
          branchId: openingBranch.branchId,
          branchName: openingBranch.branchName,
          productId: targetId,
          productName: data.name,
          barcode: data.barcode,
          qty: data.totalStock,
          minStock: data.minStock,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return targetId;
  } catch (err) {
    handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function adjustBranchStock(
  uid: string,
  branch: { id: string; name: string },
  product: { id: string; name: string; barcode: string; minStock: number },
  newQty: number,
  delta: number
) {
  const sId = stockDocId(branch.id, product.id);
  const path = `workspaces/${uid}/stock/${sId}`;
  try {
    const batch = writeBatch(db);
    const stockRef = wsDoc(uid, 'stock', sId);
    const snap = await getDoc(stockRef);
    if (snap.exists()) {
      batch.update(stockRef, {
        qty: newQty,
        branchName: branch.name,
        productName: product.name,
        barcode: product.barcode,
        minStock: product.minStock,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(stockRef, {
        ownerId: uid,
        branchId: branch.id,
        branchName: branch.name,
        productId: product.id,
        productName: product.name,
        barcode: product.barcode,
        qty: newQty,
        minStock: product.minStock,
        updatedAt: serverTimestamp(),
      });
    }
    if (delta !== 0) {
      batch.update(wsDoc(uid, 'products', product.id), {
        totalStock: increment(delta),
        updatedAt: serverTimestamp(),
      });
      batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
        ownerId: uid,
        date: todayISO(),
        branchId: branch.id,
        branchName: branch.name,
        productId: product.id,
        productName: product.name,
        barcode: product.barcode,
        moveType: 'ADJUST',
        refNo: `ADJ-${todayISO().replace(/-/g, '').slice(2)}`,
        qtyDelta: delta,
        balanceAfter: newQty,
        notes: `Manual stock adjustment to ${newQty}`,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveInvoiceTransaction(
  uid: string,
  invoiceData: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingHeldId?: string,
  redeemReturn?: { id: string; amount: number; totalAmount: number }
) {
  const targetId = existingHeldId || makeId('inv');
  const path = `workspaces/${uid}/invoices/${targetId}`;
  try {
    const batch = writeBatch(db);
    const invRef = wsDoc(uid, 'invoices', targetId);
    if (existingHeldId) {
      batch.update(invRef, {
        invoiceNo: invoiceData.invoiceNo,
        customerId: invoiceData.customerId || '',
        customerName: invoiceData.customerName || '',
        customerPhone: invoiceData.customerPhone || '',
        salesmanName: invoiceData.salesmanName || '',
        itemsCount: invoiceData.itemsCount,
        subtotal: invoiceData.subtotal,
        discountAmount: invoiceData.discountAmount ?? 0,
        offerDiscount: invoiceData.offerDiscount ?? 0,
        taxableAmount: invoiceData.taxableAmount ?? 0,
        gstAmount: invoiceData.gstAmount ?? 0,
        roundOff: invoiceData.roundOff ?? 0,
        totalAmount: invoiceData.totalAmount,
        paymentMode: invoiceData.paymentMode,
        cashReceived: invoiceData.cashReceived ?? 0,
        upiAmount: invoiceData.upiAmount ?? 0,
        cardAmount: invoiceData.cardAmount ?? 0,
        creditNoteUsed: invoiceData.creditNoteUsed ?? 0,
        status: invoiceData.status,
        items: invoiceData.items,
        notes: invoiceData.notes || '',
        orderType: invoiceData.orderType || 'WALK_IN',
        deliveryAddress: invoiceData.deliveryAddress || '',
        flatDiscMode: invoiceData.flatDiscMode || 'RUPEE',
        flatDiscValue: invoiceData.flatDiscValue ?? 0,
        removedOfferIds: invoiceData.removedOfferIds || [],
        remarks: invoiceData.remarks || '',
        additionalCharges: invoiceData.additionalCharges ?? 0,
        additionalChargesLabel: invoiceData.additionalChargesLabel || '',
        couponCode: invoiceData.couponCode || '',
        couponDiscount: invoiceData.couponDiscount ?? 0,
        loyaltyPointsUsed: invoiceData.loyaltyPointsUsed ?? 0,
        loyaltyDiscount: invoiceData.loyaltyDiscount ?? 0,
        loyaltyPointsEarned: invoiceData.loyaltyPointsEarned ?? 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(invRef, {
        ...invoiceData,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Decrement stock & create ledger entry only for PAID bills
    if (invoiceData.status === 'PAID') {
      for (const item of invoiceData.items) {
        if (!item.productId) continue;
        batch.update(wsDoc(uid, 'products', item.productId), {
          totalStock: increment(-item.qty),
          updatedAt: serverTimestamp(),
        });
        const sId = stockDocId(invoiceData.branchId, item.productId);
        const stockRef = wsDoc(uid, 'stock', sId);
        const stockSnap = await getDoc(stockRef);
        if (stockSnap.exists()) {
          batch.update(stockRef, {
            qty: increment(-item.qty),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(stockRef, {
            ownerId: uid,
            branchId: invoiceData.branchId,
            branchName: invoiceData.branchName || '',
            productId: item.productId,
            productName: item.name,
            barcode: item.barcode,
            qty: -item.qty,
            minStock: 2,
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
          ownerId: uid,
          date: invoiceData.date,
          branchId: invoiceData.branchId,
          branchName: invoiceData.branchName || '',
          productId: item.productId,
          productName: item.name,
          barcode: item.barcode,
          moveType: 'SALE',
          refNo: invoiceData.invoiceNo,
          qtyDelta: -item.qty,
          unitRate: item.rate,
          notes: `POS Sale (${invoiceData.paymentMode})`,
          createdAt: serverTimestamp(),
        });
      }

      const ledgerMode =
        invoiceData.paymentMode === 'UPI'
          ? 'UPI'
          : invoiceData.paymentMode === 'CARD'
          ? 'CARD'
          : invoiceData.paymentMode === 'CREDIT'
          ? 'BANK'
          : 'CASH';
      const entryId = makeId('ldg');
      batch.set(wsDoc(uid, 'ledger', entryId), {
        ownerId: uid,
        entryNo: `SAL-${invoiceData.invoiceNo}`,
        date: invoiceData.date,
        branchId: invoiceData.branchId,
        category: 'SALE',
        direction: 'IN',
        paymentMode: ledgerMode,
        partyName: invoiceData.customerName || 'Walk-in Customer',
        description: `POS Bill ${invoiceData.invoiceNo} (${invoiceData.itemsCount} pcs)`,
        amount: invoiceData.totalAmount,
        createdAt: serverTimestamp(),
      });

      // Update customer credit balance or loyalty points if customer linked
      if (invoiceData.customerId) {
        const balanceDelta = invoiceData.paymentMode === 'CREDIT' ? invoiceData.totalAmount : 0;
        const pointsEarned = invoiceData.loyaltyPointsEarned ?? Math.floor(invoiceData.totalAmount / 100);
        const pointsUsed = invoiceData.loyaltyPointsUsed ?? 0;
        batch.update(wsDoc(uid, 'parties', invoiceData.customerId), {
          currentBalance: increment(balanceDelta),
          loyaltyPoints: increment(pointsEarned - pointsUsed),
          updatedAt: serverTimestamp(),
        });
      }

      if (redeemReturn) {
        batch.update(wsDoc(uid, 'returns', redeemReturn.id), {
          redeemedAmount: redeemReturn.totalAmount,
          status: 'REDEEMED',
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return targetId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function savePurchaseBill(
  uid: string,
  purchaseData: Omit<Purchase, 'id' | 'ownerId' | 'createdAt'>
) {
  const targetId = makeId('pur');
  const path = `workspaces/${uid}/purchases/${targetId}`;
  try {
    const batch = writeBatch(db);
    batch.set(wsDoc(uid, 'purchases', targetId), {
      ...purchaseData,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });

    for (const item of purchaseData.items) {
      if (!item.productId) continue;
      batch.update(wsDoc(uid, 'products', item.productId), {
        totalStock: increment(item.qty),
        purchaseRate: item.rate,
        updatedAt: serverTimestamp(),
      });
      const sId = stockDocId(purchaseData.branchId, item.productId);
      const stockRef = wsDoc(uid, 'stock', sId);
      const stockSnap = await getDoc(stockRef);
      if (stockSnap.exists()) {
        batch.update(stockRef, {
          qty: increment(item.qty),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(stockRef, {
          ownerId: uid,
          branchId: purchaseData.branchId,
          branchName: purchaseData.branchName || '',
          productId: item.productId,
          productName: item.name,
          barcode: item.barcode,
          qty: item.qty,
          minStock: 2,
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
        ownerId: uid,
        date: purchaseData.date,
        branchId: purchaseData.branchId,
        branchName: purchaseData.branchName || '',
        productId: item.productId,
        productName: item.name,
        barcode: item.barcode,
        moveType: 'PURCHASE',
        refNo: purchaseData.billNo,
        qtyDelta: item.qty,
        unitRate: item.rate,
        notes: `Purchase from ${purchaseData.supplierName}`,
        createdAt: serverTimestamp(),
      });
    }

    if (purchaseData.paidAmount > 0) {
      batch.set(wsDoc(uid, 'ledger', makeId('ldg')), {
        ownerId: uid,
        entryNo: `PUR-${purchaseData.billNo}`,
        date: purchaseData.date,
        branchId: purchaseData.branchId,
        category: 'PURCHASE',
        direction: 'OUT',
        paymentMode: 'BANK',
        partyName: purchaseData.supplierName,
        description: `Purchase Bill ${purchaseData.billNo}`,
        amount: purchaseData.paidAmount,
        createdAt: serverTimestamp(),
      });
    }

    const due = purchaseData.totalAmount - purchaseData.paidAmount;
    if (purchaseData.supplierId && due > 0) {
      batch.update(wsDoc(uid, 'parties', purchaseData.supplierId), {
        currentBalance: increment(due),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return targetId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function recordTransfer(
  uid: string,
  transfer: Omit<StockTransfer, 'id' | 'ownerId' | 'createdAt'>
) {
  const targetId = makeId('trf');
  const path = `workspaces/${uid}/transfers/${targetId}`;
  try {
    const batch = writeBatch(db);
    batch.set(wsDoc(uid, 'transfers', targetId), {
      ...transfer,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });

    const fromId = stockDocId(transfer.fromBranchId, transfer.productId);
    const toId = stockDocId(transfer.toBranchId, transfer.productId);
    const fromSnap = await getDoc(wsDoc(uid, 'stock', fromId));
    const toSnap = await getDoc(wsDoc(uid, 'stock', toId));

    if (fromSnap.exists()) {
      batch.update(wsDoc(uid, 'stock', fromId), {
        qty: increment(-transfer.qty),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(wsDoc(uid, 'stock', fromId), {
        ownerId: uid,
        branchId: transfer.fromBranchId,
        branchName: transfer.fromBranchName || '',
        productId: transfer.productId,
        productName: transfer.productName || '',
        barcode: transfer.barcode || '',
        qty: -transfer.qty,
        minStock: 2,
        updatedAt: serverTimestamp(),
      });
    }

    if (toSnap.exists()) {
      batch.update(wsDoc(uid, 'stock', toId), {
        qty: increment(transfer.qty),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(wsDoc(uid, 'stock', toId), {
        ownerId: uid,
        branchId: transfer.toBranchId,
        branchName: transfer.toBranchName || '',
        productId: transfer.productId,
        productName: transfer.productName || '',
        barcode: transfer.barcode || '',
        qty: transfer.qty,
        minStock: 2,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return targetId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function recordSalesReturn(
  uid: string,
  data: Omit<SalesReturn, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  branchName: string,
  linkedInvoiceId?: string
) {
  const targetId = makeId('ret');
  const path = `workspaces/${uid}/returns/${targetId}`;
  const isPendingRefund = data.returnType === 'REFUND' && data.approvalStatus === 'PENDING_ADMIN';
  try {
    const batch = writeBatch(db);
    batch.set(wsDoc(uid, 'returns', targetId), {
      ...data,
      approvalStatus: data.approvalStatus || 'APPROVED',
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Only restock immediately if NOT waiting for Admin refund approval
    if (!isPendingRefund) {
      for (const item of data.items) {
        if (!item.productId) continue;
        batch.update(wsDoc(uid, 'products', item.productId), {
          totalStock: increment(item.qty),
          updatedAt: serverTimestamp(),
        });
        const sId = stockDocId(data.branchId, item.productId);
        const sSnap = await getDoc(wsDoc(uid, 'stock', sId));
        if (sSnap.exists()) {
          batch.update(wsDoc(uid, 'stock', sId), {
            qty: increment(item.qty),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(wsDoc(uid, 'stock', sId), {
            ownerId: uid,
            branchId: data.branchId,
            branchName,
            productId: item.productId,
            productName: item.name,
            barcode: item.barcode,
            qty: item.qty,
            minStock: 2,
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
          ownerId: uid,
          date: data.date,
          branchId: data.branchId,
          branchName,
          productId: item.productId,
          productName: item.name,
          barcode: item.barcode,
          moveType: 'RETURN',
          refNo: data.creditNoteNo,
          qtyDelta: item.qty,
          unitRate: item.rate,
          notes: data.reason || 'Sales return restock',
          createdAt: serverTimestamp(),
        });
      }

      // If direct EXCHANGE, deduct the new exchanged item(s) from branch stock
      if (data.returnType === 'EXCHANGE' && data.exchangeItems?.length) {
        for (const ex of data.exchangeItems) {
          if (!ex.productId) continue;
          batch.update(wsDoc(uid, 'products', ex.productId), {
            totalStock: increment(-ex.qty),
            updatedAt: serverTimestamp(),
          });
          const exStockId = stockDocId(data.branchId, ex.productId);
          const exSnap = await getDoc(wsDoc(uid, 'stock', exStockId));
          if (exSnap.exists()) {
            batch.update(wsDoc(uid, 'stock', exStockId), {
              qty: increment(-ex.qty),
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(wsDoc(uid, 'stock', exStockId), {
              ownerId: uid,
              branchId: data.branchId,
              branchName,
              productId: ex.productId,
              productName: ex.name,
              barcode: ex.barcode,
              qty: 0,
              minStock: 2,
              updatedAt: serverTimestamp(),
            });
          }
          batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
            ownerId: uid,
            date: data.date,
            branchId: data.branchId,
            branchName,
            productId: ex.productId,
            productName: ex.name,
            barcode: ex.barcode,
            moveType: 'SALE',
            refNo: data.creditNoteNo,
            qtyDelta: -ex.qty,
            unitRate: ex.rate,
            notes: `Exchange out against ${data.creditNoteNo}`,
            createdAt: serverTimestamp(),
          });
        }
      }

      if (linkedInvoiceId) {
        batch.update(wsDoc(uid, 'invoices', linkedInvoiceId), {
          status: 'PARTIAL_RETURN',
          updatedAt: serverTimestamp(),
        });
      }

      if (data.returnType === 'REFUND') {
        const mode = data.refundMode || 'CASH';
        batch.set(wsDoc(uid, 'ledger', makeId('ldg')), {
          ownerId: uid,
          entryNo: `REF-${data.creditNoteNo}`,
          date: data.date,
          branchId: data.branchId,
          category: 'PAYMENT',
          direction: 'OUT',
          paymentMode: mode,
          partyName: data.customerName || 'Walk-in Customer',
          description: `Approved Refund (${data.creditNoteNo}) · ${mode}`,
          amount: data.amount,
          createdAt: serverTimestamp(),
        });
        batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
          ownerId: uid,
          date: data.date,
          action: 'REFUND_APPROVED',
          refNo: data.creditNoteNo,
          branchName,
          actorName: data.approvedBy || 'Admin',
          actorRole: 'ADMIN',
          afterAmount: data.amount,
          summary: `Refund ${data.creditNoteNo} (${mode}) approved directly by Admin; item restocked.`,
          emailStatus: 'NOT_REQUIRED',
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return targetId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function approveOrRejectRefund(
  uid: string,
  ret: SalesReturn,
  approve: boolean,
  actor: { name: string; role: string },
  branchName: string,
  linkedInvoiceId?: string
) {
  const path = `workspaces/${uid}/returns/${ret.id}`;
  try {
    const batch = writeBatch(db);
    const nowIso = new Date().toISOString();
    batch.update(wsDoc(uid, 'returns', ret.id), {
      approvalStatus: approve ? 'APPROVED' : 'REJECTED',
      approvedBy: actor.name,
      approvedAt: nowIso,
      status: approve ? 'REDEEMED' : 'ACTIVE',
      redeemedAmount: approve ? ret.amount : ret.redeemedAmount,
      updatedAt: serverTimestamp(),
    });

    if (approve) {
      // Restock every returned item back to the branch
      for (const item of ret.items) {
        if (!item.productId) continue;
        batch.update(wsDoc(uid, 'products', item.productId), {
          totalStock: increment(item.qty),
          updatedAt: serverTimestamp(),
        });
        const sId = stockDocId(ret.branchId, item.productId);
        const sSnap = await getDoc(wsDoc(uid, 'stock', sId));
        if (sSnap.exists()) {
          batch.update(wsDoc(uid, 'stock', sId), {
            qty: increment(item.qty),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(wsDoc(uid, 'stock', sId), {
            ownerId: uid,
            branchId: ret.branchId,
            branchName,
            productId: item.productId,
            productName: item.name,
            barcode: item.barcode,
            qty: item.qty,
            minStock: 2,
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
          ownerId: uid,
          date: ret.date,
          branchId: ret.branchId,
          branchName,
          productId: item.productId,
          productName: item.name,
          barcode: item.barcode,
          moveType: 'RETURN',
          refNo: ret.creditNoteNo,
          qtyDelta: item.qty,
          unitRate: item.rate,
          notes: `Admin approved refund restock (${ret.creditNoteNo})`,
          createdAt: serverTimestamp(),
        });
      }

      if (linkedInvoiceId) {
        batch.update(wsDoc(uid, 'invoices', linkedInvoiceId), {
          status: 'PARTIAL_RETURN',
          updatedAt: serverTimestamp(),
        });
      }

      const mode = ret.refundMode || 'CASH';
      batch.set(wsDoc(uid, 'ledger', makeId('ldg')), {
        ownerId: uid,
        entryNo: `REF-${ret.creditNoteNo}`,
        date: ret.date,
        branchId: ret.branchId,
        category: 'PAYMENT',
        direction: 'OUT',
        paymentMode: mode,
        partyName: ret.customerName || 'Walk-in Customer',
        description: `Admin-Approved Refund (${ret.creditNoteNo}) · ${mode}`,
        amount: ret.amount,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
      ownerId: uid,
      date: ret.date,
      action: approve ? 'REFUND_APPROVED' : 'REFUND_REJECTED',
      refNo: ret.creditNoteNo,
      branchName,
      actorName: actor.name,
      actorRole: actor.role,
      afterAmount: ret.amount,
      summary: approve
        ? `Refund ${ret.creditNoteNo} approved by ${actor.name} · ₹${ret.amount} (${ret.refundMode || 'CASH'}) paid & items restocked.`
        : `Refund request ${ret.creditNoteNo} rejected by ${actor.name}.`,
      emailStatus: 'NOT_REQUIRED',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteInvoiceWithAudit(
  uid: string,
  inv: Invoice,
  actor: { name: string; role: string },
  adminEmail?: string
) {
  const path = `workspaces/${uid}/invoices/${inv.id}`;
  try {
    const batch = writeBatch(db);
    // Restore sold stock back to branch when a finalized bill is deleted
    if (inv.status !== 'HELD') {
      for (const item of inv.items) {
        if (!item.productId) continue;
        batch.update(wsDoc(uid, 'products', item.productId), {
          totalStock: increment(item.qty),
          updatedAt: serverTimestamp(),
        });
        const sId = stockDocId(inv.branchId, item.productId);
        const sSnap = await getDoc(wsDoc(uid, 'stock', sId));
        if (sSnap.exists()) {
          batch.update(wsDoc(uid, 'stock', sId), {
            qty: increment(item.qty),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
          ownerId: uid,
          date: inv.date,
          branchId: inv.branchId,
          branchName: inv.branchName || '',
          productId: item.productId,
          productName: item.name,
          barcode: item.barcode,
          moveType: 'RETURN',
          refNo: `DEL-${inv.invoiceNo}`,
          qtyDelta: item.qty,
          unitRate: item.rate,
          notes: `Bill deleted with Admin OTP by ${actor.name}`,
          createdAt: serverTimestamp(),
        });
      }
    }
    batch.delete(wsDoc(uid, 'invoices', inv.id));
    batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
      ownerId: uid,
      date: new Date().toISOString().slice(0, 10),
      action: 'BILL_DELETED',
      refNo: inv.invoiceNo,
      branchName: inv.branchName || '',
      actorName: actor.name,
      actorRole: actor.role,
      beforeAmount: inv.totalAmount,
      afterAmount: 0,
      summary: `Bill ${inv.invoiceNo} (${inv.customerName || 'Walk-in'}, ₹${inv.totalAmount}) permanently deleted after Admin OTP verification.`,
      adminEmail: adminEmail || '',
      emailStatus: adminEmail ? 'QUEUED_MAILTO' : 'NOT_REQUIRED',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteProductWithAudit(
  uid: string,
  prod: Product,
  actor: { name: string; role: string },
  adminEmail?: string
) {
  const path = `workspaces/${uid}/products/${prod.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(wsDoc(uid, 'products', prod.id));
    batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
      ownerId: uid,
      date: new Date().toISOString().slice(0, 10),
      action: 'PRODUCT_DELETED',
      refNo: prod.barcode || prod.sku,
      actorName: actor.name,
      actorRole: actor.role,
      beforeAmount: prod.mrp * Math.max(0, prod.totalStock),
      afterAmount: 0,
      summary: `Product "${prod.name}" (${prod.barcode}, stk ${prod.totalStock}) deleted after Admin OTP verification.`,
      adminEmail: adminEmail || '',
      emailStatus: adminEmail ? 'QUEUED_MAILTO' : 'NOT_REQUIRED',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deletePurchaseWithAudit(
  uid: string,
  pur: Purchase,
  actor: { name: string; role: string },
  adminEmail?: string
) {
  const path = `workspaces/${uid}/purchases/${pur.id}`;
  try {
    const batch = writeBatch(db);
    // Reverse stock if the purchase bill was NOT already cancelled
    if (pur.paymentStatus !== 'CANCELLED') {
      for (const item of pur.items) {
        if (!item.productId) continue;
        batch.update(wsDoc(uid, 'products', item.productId), {
          totalStock: increment(-item.qty),
          updatedAt: serverTimestamp(),
        });
        const sId = stockDocId(pur.branchId, item.productId);
        const sSnap = await getDoc(wsDoc(uid, 'stock', sId));
        if (sSnap.exists()) {
          batch.update(wsDoc(uid, 'stock', sId), {
            qty: increment(-item.qty),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
          ownerId: uid,
          date: pur.date,
          branchId: pur.branchId,
          branchName: pur.branchName || '',
          productId: item.productId,
          productName: item.name,
          barcode: item.barcode,
          moveType: 'PURCHASE_CANCEL',
          refNo: `DEL-${pur.billNo}`,
          qtyDelta: -item.qty,
          unitRate: item.rate,
          notes: `Purchase bill deleted with Admin OTP by ${actor.name}`,
          createdAt: serverTimestamp(),
        });
      }
    }
    batch.delete(wsDoc(uid, 'purchases', pur.id));
    batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
      ownerId: uid,
      date: new Date().toISOString().slice(0, 10),
      action: 'PURCHASE_DELETED',
      refNo: pur.billNo,
      branchName: pur.branchName || '',
      actorName: actor.name,
      actorRole: actor.role,
      beforeAmount: pur.totalAmount,
      afterAmount: 0,
      summary: `Purchase bill ${pur.billNo} (${pur.supplierName}, ₹${pur.totalAmount}) deleted after Admin OTP verification.`,
      adminEmail: adminEmail || '',
      emailStatus: adminEmail ? 'QUEUED_MAILTO' : 'NOT_REQUIRED',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveParty(
  uid: string,
  data: Omit<Party, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  id?: string
) {
  const targetId = id || makeId(data.partyType === 'CUSTOMER' ? 'cus' : 'sup');
  const path = `workspaces/${uid}/parties/${targetId}`;
  try {
    if (id) {
      await updateDoc(wsDoc(uid, 'parties', id), {
        name: data.name,
        phone: data.phone || '',
        email: data.email || '',
        address: data.address || '',
        gstin: data.gstin || '',
        openingBalance: data.openingBalance ?? 0,
        currentBalance: data.currentBalance,
        loyaltyPoints: data.loyaltyPoints ?? 0,
        dateOfBirth: data.dateOfBirth || '',
        anniversaryDate: data.anniversaryDate || '',
        preferredSize: data.preferredSize || '',
        offerOptIn: data.offerOptIn ?? true,
        notes: data.notes || '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(wsDoc(uid, 'parties', targetId), {
        ...data,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return targetId;
  } catch (err) {
    handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function addLedgerEntry(
  uid: string,
  data: Omit<LedgerEntry, 'id' | 'ownerId' | 'createdAt'>,
  adjustParty?: { id: string; balanceDelta: number }
) {
  const targetId = makeId('ldg');
  const path = `workspaces/${uid}/ledger/${targetId}`;
  try {
    const batch = writeBatch(db);
    batch.set(wsDoc(uid, 'ledger', targetId), {
      ...data,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    if (adjustParty) {
      batch.update(wsDoc(uid, 'parties', adjustParty.id), {
        currentBalance: increment(adjustParty.balanceDelta),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return targetId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveDayClosing(
  uid: string,
  data: Omit<DayClosing, 'id' | 'ownerId' | 'createdAt'>,
  branchName?: string
) {
  const targetId = makeId('dc');
  const path = `workspaces/${uid}/dayClosings/${targetId}`;
  try {
    const batch = writeBatch(db);
    batch.set(wsDoc(uid, 'dayClosings', targetId), {
      ...data,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
      ownerId: uid,
      date: data.date,
      action: 'DAY_CLOSED',
      refNo: `DC-${data.date}`,
      branchName: branchName || '',
      actorName: data.closedBy || 'Owner',
      actorRole: 'COUNTER',
      afterAmount: data.countedCash,
      summary: `Counter closed for ${branchName || 'branch'} on ${data.date}. Counted ₹${data.countedCash}, Expected ₹${data.expectedCash}, Variance ₹${data.variance}. Bills are now LOCKED.`,
      emailStatus: 'NOT_REQUIRED',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return targetId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function buildAdminMailtoUrl(
  adminEmails: string,
  subject: string,
  body: string
): string {
  const cleanEmail = (adminEmails || 'fashionandfabriclohawat@gmail.com')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean)
    .join(',');
  return `mailto:${cleanEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Modify an existing PAID bill BEFORE day close — atomic stock/ledger diff + Admin Audit Log */
export async function modifyInvoiceTransaction(
  uid: string,
  oldInvoice: Invoice,
  updatedData: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  actor: { name: string; role: string },
  adminEmails: string
) {
  const path = `workspaces/${uid}/invoices/${oldInvoice.id}`;
  try {
    const batch = writeBatch(db);
    const nextModifiedCount = (oldInvoice.modifiedCount || 0) + 1;
    const nowIso = new Date().toISOString();

    batch.update(wsDoc(uid, 'invoices', oldInvoice.id), {
      customerId: updatedData.customerId || '',
      customerName: updatedData.customerName || 'Walk-in Customer',
      customerPhone: updatedData.customerPhone || '',
      salesmanName: updatedData.salesmanName || '',
      itemsCount: updatedData.itemsCount,
      subtotal: updatedData.subtotal,
      discountAmount: updatedData.discountAmount ?? 0,
      offerDiscount: updatedData.offerDiscount ?? 0,
      taxableAmount: updatedData.taxableAmount ?? 0,
      gstAmount: updatedData.gstAmount ?? 0,
      roundOff: updatedData.roundOff ?? 0,
      totalAmount: updatedData.totalAmount,
      paymentMode: updatedData.paymentMode,
      cashReceived: updatedData.cashReceived ?? 0,
      upiAmount: updatedData.upiAmount ?? 0,
      cardAmount: updatedData.cardAmount ?? 0,
      creditNoteUsed: updatedData.creditNoteUsed ?? 0,
      status: updatedData.status,
      items: updatedData.items,
      notes: updatedData.notes || '',
      orderType: updatedData.orderType || 'WALK_IN',
      deliveryAddress: updatedData.deliveryAddress || '',
      flatDiscMode: updatedData.flatDiscMode || 'RUPEE',
      flatDiscValue: updatedData.flatDiscValue ?? 0,
      removedOfferIds: updatedData.removedOfferIds || [],
      remarks: updatedData.remarks || '',
      additionalCharges: updatedData.additionalCharges ?? 0,
      additionalChargesLabel: updatedData.additionalChargesLabel || '',
      couponCode: updatedData.couponCode || '',
      couponDiscount: updatedData.couponDiscount ?? 0,
      loyaltyPointsUsed: updatedData.loyaltyPointsUsed ?? 0,
      loyaltyDiscount: updatedData.loyaltyDiscount ?? 0,
      loyaltyPointsEarned: updatedData.loyaltyPointsEarned ?? 0,
      modifiedCount: nextModifiedCount,
      lastModifiedBy: actor.name,
      lastModifiedAt: nowIso,
      updatedAt: serverTimestamp(),
    });

    // Compute per-product net qty delta (oldQty - newQty => positive means stock returns to shelf)
    const oldMap = new Map<string, { qty: number; name: string; barcode: string }>();
    for (const i of oldInvoice.items) {
      if (!i.productId) continue;
      const prev = oldMap.get(i.productId) || { qty: 0, name: i.name, barcode: i.barcode };
      oldMap.set(i.productId, { ...prev, qty: prev.qty + i.qty });
    }
    const newMap = new Map<string, { qty: number; name: string; barcode: string }>();
    for (const i of updatedData.items) {
      if (!i.productId) continue;
      const prev = newMap.get(i.productId) || { qty: 0, name: i.name, barcode: i.barcode };
      newMap.set(i.productId, { ...prev, qty: prev.qty + i.qty });
    }
    const allProductIds = new Set([...oldMap.keys(), ...newMap.keys()]);
    for (const pid of allProductIds) {
      const oldQty = oldMap.get(pid)?.qty || 0;
      const newQty = newMap.get(pid)?.qty || 0;
      const stockDelta = oldQty - newQty;
      if (stockDelta === 0) continue;
      const meta = newMap.get(pid) || oldMap.get(pid)!;
      batch.update(wsDoc(uid, 'products', pid), {
        totalStock: increment(stockDelta),
        updatedAt: serverTimestamp(),
      });
      const sId = stockDocId(oldInvoice.branchId, pid);
      const sSnap = await getDoc(wsDoc(uid, 'stock', sId));
      if (sSnap.exists()) {
        batch.update(wsDoc(uid, 'stock', sId), {
          qty: increment(stockDelta),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
        ownerId: uid,
        date: todayISO(),
        branchId: oldInvoice.branchId,
        branchName: oldInvoice.branchName || '',
        productId: pid,
        productName: meta.name,
        barcode: meta.barcode,
        moveType: 'BILL_MODIFY',
        refNo: oldInvoice.invoiceNo,
        qtyDelta: stockDelta,
        notes: `Bill modified by ${actor.name} (${oldQty}→${newQty})`,
        createdAt: serverTimestamp(),
      });
    }

    // Record ledger adjustment if total changed
    const amtDiff = updatedData.totalAmount - oldInvoice.totalAmount;
    if (amtDiff !== 0) {
      batch.set(wsDoc(uid, 'ledger', makeId('ldg')), {
        ownerId: uid,
        entryNo: `MOD-${oldInvoice.invoiceNo}-${nextModifiedCount}`,
        date: oldInvoice.date,
        branchId: oldInvoice.branchId,
        category: 'SALE',
        direction: amtDiff > 0 ? 'IN' : 'OUT',
        paymentMode: updatedData.paymentMode === 'UPI' ? 'UPI' : updatedData.paymentMode === 'CARD' ? 'CARD' : updatedData.paymentMode === 'CREDIT' ? 'BANK' : 'CASH',
        partyName: updatedData.customerName || 'Walk-in Customer',
        description: `Bill ${oldInvoice.invoiceNo} modified (${oldInvoice.totalAmount}→${updatedData.totalAmount})`,
        amount: Math.abs(amtDiff),
        createdAt: serverTimestamp(),
      });
    }

    const summary = `Bill ${oldInvoice.invoiceNo} modified before closing by ${actor.name} (${actor.role}). Amount: ₹${oldInvoice.totalAmount} → ₹${updatedData.totalAmount}. Items: ${oldInvoice.itemsCount} → ${updatedData.itemsCount}. Mode: ${oldInvoice.paymentMode} → ${updatedData.paymentMode}.`;
    const auditId = makeId('aud');
    batch.set(wsDoc(uid, 'auditLogs', auditId), {
      ownerId: uid,
      date: todayISO(),
      action: 'BILL_MODIFIED',
      refNo: oldInvoice.invoiceNo,
      branchName: oldInvoice.branchName || '',
      actorName: actor.name,
      actorRole: actor.role,
      beforeAmount: oldInvoice.totalAmount,
      afterAmount: updatedData.totalAmount,
      summary,
      adminEmail: adminEmails || 'fashionandfabriclohawat@gmail.com',
      emailStatus: 'QUEUED_MAILTO',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      auditId,
      summary,
      mailtoUrl: buildAdminMailtoUrl(
        adminEmails || 'fashionandfabriclohawat@gmail.com',
        `[ALERT] Bill ${oldInvoice.invoiceNo} Modified — FASHION & FABRIC`,
        `${summary}\n\nBranch: ${oldInvoice.branchName || ''}\nModified At: ${new Date().toLocaleString('en-IN')}\n\n— Fashion & Fabric Lohawat ERP`
      ),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/** 2-Step Stock Transfer: Dispatch (IN_TRANSIT) -> Receive (COMPLETED) or Cancel */
export async function dispatchTransfer(
  uid: string,
  transfer: Omit<StockTransfer, 'id' | 'ownerId' | 'createdAt' | 'status'>
) {
  const targetId = makeId('trf');
  const path = `workspaces/${uid}/transfers/${targetId}`;
  try {
    const batch = writeBatch(db);
    batch.set(wsDoc(uid, 'transfers', targetId), {
      ...transfer,
      status: 'IN_TRANSIT',
      ownerId: uid,
      createdAt: serverTimestamp(),
    });

    const fromId = stockDocId(transfer.fromBranchId, transfer.productId);
    const fromSnap = await getDoc(wsDoc(uid, 'stock', fromId));
    if (fromSnap.exists()) {
      batch.update(wsDoc(uid, 'stock', fromId), {
        qty: increment(-transfer.qty),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(wsDoc(uid, 'stock', fromId), {
        ownerId: uid,
        branchId: transfer.fromBranchId,
        branchName: transfer.fromBranchName || '',
        productId: transfer.productId,
        productName: transfer.productName || '',
        barcode: transfer.barcode || '',
        qty: -transfer.qty,
        minStock: 2,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
      ownerId: uid,
      date: transfer.date,
      branchId: transfer.fromBranchId,
      branchName: transfer.fromBranchName || '',
      productId: transfer.productId,
      productName: transfer.productName || '',
      barcode: transfer.barcode || '',
      moveType: 'TRANSFER_OUT',
      refNo: transfer.transferNo,
      qtyDelta: -transfer.qty,
      notes: `Dispatched to ${transfer.toBranchName || 'branch'} (In-Transit)`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return targetId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function receiveTransfer(uid: string, transfer: StockTransfer) {
  const path = `workspaces/${uid}/transfers/${transfer.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(wsDoc(uid, 'transfers', transfer.id), {
      status: 'COMPLETED',
      notes: [transfer.notes, `Received ${todayISO()}`].filter(Boolean).join(' · '),
    });
    const toId = stockDocId(transfer.toBranchId, transfer.productId);
    const toSnap = await getDoc(wsDoc(uid, 'stock', toId));
    if (toSnap.exists()) {
      batch.update(wsDoc(uid, 'stock', toId), {
        qty: increment(transfer.qty),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(wsDoc(uid, 'stock', toId), {
        ownerId: uid,
        branchId: transfer.toBranchId,
        branchName: transfer.toBranchName || '',
        productId: transfer.productId,
        productName: transfer.productName || '',
        barcode: transfer.barcode || '',
        qty: transfer.qty,
        minStock: 2,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
      ownerId: uid,
      date: todayISO(),
      branchId: transfer.toBranchId,
      branchName: transfer.toBranchName || '',
      productId: transfer.productId,
      productName: transfer.productName || '',
      barcode: transfer.barcode || '',
      moveType: 'TRANSFER_IN',
      refNo: transfer.transferNo,
      qtyDelta: transfer.qty,
      notes: `Received from ${transfer.fromBranchName || 'branch'}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cancelTransfer(uid: string, transfer: StockTransfer) {
  const path = `workspaces/${uid}/transfers/${transfer.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(wsDoc(uid, 'transfers', transfer.id), {
      status: 'CANCELLED',
      notes: [transfer.notes, `Cancelled ${todayISO()}`].filter(Boolean).join(' · '),
    });
    const fromId = stockDocId(transfer.fromBranchId, transfer.productId);
    const fromSnap = await getDoc(wsDoc(uid, 'stock', fromId));
    if (fromSnap.exists()) {
      batch.update(wsDoc(uid, 'stock', fromId), {
        qty: increment(transfer.qty),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
      ownerId: uid,
      date: todayISO(),
      branchId: transfer.fromBranchId,
      branchName: transfer.fromBranchName || '',
      productId: transfer.productId,
      productName: transfer.productName || '',
      barcode: transfer.barcode || '',
      moveType: 'TRANSFER_CANCEL',
      refNo: transfer.transferNo,
      qtyDelta: transfer.qty,
      notes: 'Cancelled in-transit transfer (stock restored)',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cancelPurchaseBill(
  uid: string,
  purchase: Purchase,
  actor: { name: string; role: string }
) {
  const path = `workspaces/${uid}/purchases/${purchase.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(wsDoc(uid, 'purchases', purchase.id), {
      paymentStatus: 'CANCELLED',
      notes: [purchase.notes, `Cancelled by ${actor.name} on ${todayISO()}`].filter(Boolean).join(' · '),
    });
    for (const item of purchase.items) {
      if (!item.productId) continue;
      batch.update(wsDoc(uid, 'products', item.productId), {
        totalStock: increment(-item.qty),
        updatedAt: serverTimestamp(),
      });
      const sId = stockDocId(purchase.branchId, item.productId);
      const sSnap = await getDoc(wsDoc(uid, 'stock', sId));
      if (sSnap.exists()) {
        batch.update(wsDoc(uid, 'stock', sId), {
          qty: increment(-item.qty),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
        ownerId: uid,
        date: todayISO(),
        branchId: purchase.branchId,
        branchName: purchase.branchName || '',
        productId: item.productId,
        productName: item.name,
        barcode: item.barcode,
        moveType: 'PURCHASE_CANCEL',
        refNo: purchase.billNo,
        qtyDelta: -item.qty,
        unitRate: item.rate,
        notes: 'Purchase cancelled (stock reversed, bill record kept)',
        createdAt: serverTimestamp(),
      });
    }
    const due = purchase.totalAmount - purchase.paidAmount;
    if (purchase.supplierId && due > 0) {
      batch.update(wsDoc(uid, 'parties', purchase.supplierId), {
        currentBalance: increment(-due),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
      ownerId: uid,
      date: todayISO(),
      action: 'PURCHASE_CANCELLED',
      refNo: purchase.billNo,
      branchName: purchase.branchName || '',
      actorName: actor.name,
      actorRole: actor.role,
      beforeAmount: purchase.totalAmount,
      afterAmount: 0,
      summary: `Purchase bill ${purchase.billNo} (${purchase.supplierName}) marked CANCELLED. Stock reversed cleanly.`,
      emailStatus: 'NOT_REQUIRED',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function bulkCommitExcelImport(
  uid: string,
  analysis: ImportAnalysis,
  branch: { id: string; name: string },
  actor: { name: string; role: string }
): Promise<number> {
  if (!analysis.canImport) {
    throw new Error('Cannot import file with errors');
  }
  const today = todayISO();
  const path = `workspaces/${uid}/products`;
  try {
    const batch = writeBatch(db);
    let processed = 0;

    for (const r of analysis.rows) {
      if (r.action === 'NEW') {
        const pid = makeId('prd');
        batch.set(wsDoc(uid, 'products', pid), {
          ownerId: uid,
          sku: r.articleNo || r.barcode,
          barcode: r.barcode,
          originalBarcode: r.barcode,
          isInternalBarcode: false,
          articleNo: r.articleNo || r.barcode,
          name: r.name,
          brandName: r.brandName,
          categoryName: r.categoryName,
          hsn: r.hsn || '6205',
          size: r.size,
          color: r.color,
          unit: r.unit,
          purchaseRate: r.purchaseRate,
          mrp: r.mrp,
          salePrice: r.salePrice,
          gstPercent: r.gstPercent,
          minStock: r.minStock,
          totalStock: r.qty,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(wsDoc(uid, 'stock', stockDocId(branch.id, pid)), {
          ownerId: uid,
          branchId: branch.id,
          branchName: branch.name,
          productId: pid,
          productName: r.name,
          barcode: r.barcode,
          qty: r.qty,
          minStock: r.minStock,
          updatedAt: serverTimestamp(),
        });
        if (r.qty > 0) {
          batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
            ownerId: uid,
            date: today,
            branchId: branch.id,
            branchName: branch.name,
            productId: pid,
            productName: r.name,
            barcode: r.barcode,
            moveType: analysis.mode === 'PURCHASE' ? 'PURCHASE' : 'IMPORT',
            refNo: r.invoiceNo || `XLS-${today.replace(/-/g, '').slice(2)}`,
            qtyDelta: r.qty,
            unitRate: r.purchaseRate,
            notes: `Excel ${analysis.mode} import`,
            createdAt: serverTimestamp(),
          });
        }
        processed++;
      } else if (r.action === 'QTY_MERGE' && r.productId && r.qty > 0) {
        batch.update(wsDoc(uid, 'products', r.productId), {
          totalStock: increment(r.qty),
          purchaseRate: r.purchaseRate,
          updatedAt: serverTimestamp(),
        });
        const sId = stockDocId(branch.id, r.productId);
        const sSnap = await getDoc(wsDoc(uid, 'stock', sId));
        if (sSnap.exists()) {
          batch.update(wsDoc(uid, 'stock', sId), {
            qty: increment(r.qty),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(wsDoc(uid, 'stock', sId), {
            ownerId: uid,
            branchId: branch.id,
            branchName: branch.name,
            productId: r.productId,
            productName: r.name,
            barcode: r.barcode,
            qty: r.qty,
            minStock: r.minStock,
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(wsDoc(uid, 'stockLedger', makeId('stl')), {
          ownerId: uid,
          date: today,
          branchId: branch.id,
          branchName: branch.name,
          productId: r.productId,
          productName: r.name,
          barcode: r.barcode,
          moveType: analysis.mode === 'PURCHASE' ? 'PURCHASE' : 'IMPORT',
          refNo: r.invoiceNo || `XLS-${today.replace(/-/g, '').slice(2)}`,
          qtyDelta: r.qty,
          unitRate: r.purchaseRate,
          notes: 'Excel qty merge (original barcode preserved)',
          createdAt: serverTimestamp(),
        });
        processed++;
      }
    }

    batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
      ownerId: uid,
      date: today,
      action: 'EXCEL_IMPORT',
      refNo: `XLS-${analysis.mode}`,
      branchName: branch.name,
      actorName: actor.name,
      actorRole: actor.role,
      afterAmount: analysis.purchaseValue,
      summary: `Excel ${analysis.mode} import succeeded: ${processed} rows (${analysis.newCount} new, ${analysis.qtyMergeCount} merged) at ${branch.name}.`,
      emailStatus: 'NOT_REQUIRED',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return processed;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveAuditLog(
  uid: string,
  entry: Omit<AuditLogEntry, 'id' | 'ownerId' | 'createdAt'>
) {
  const id = makeId('aud');
  try {
    await setDoc(wsDoc(uid, 'auditLogs', id), {
      ...entry,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `workspaces/${uid}/auditLogs/${id}`);
  }
}

export type BackupPayload = {
  exportedAt: string;
  companyName: string;
  settings: WorkspaceSettings | null;
  branches: Branch[];
  staff: StaffMember[];
  brands: BrandOrCategory[];
  offers: BrandOffer[];
  products: Product[];
  parties: Party[];
  stockLedger?: StockLedgerEntry[];
};

export async function restoreWorkspaceFromBackup(
  uid: string,
  backup: BackupPayload,
  actor: { name: string; role: string }
) {
  const batch = writeBatch(db);
  if (backup.branches?.length) {
    for (const b of backup.branches.slice(0, 20)) {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = b;
      batch.set(wsDoc(uid, 'branches', id), { ...rest, ownerId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
  }
  if (backup.brands?.length) {
    for (const b of backup.brands.slice(0, 60)) {
      const { id, createdAt: _c, ...rest } = b;
      batch.set(wsDoc(uid, 'brands', id), { ...rest, ownerId: uid, createdAt: serverTimestamp() });
    }
  }
  if (backup.offers?.length) {
    for (const o of backup.offers.slice(0, 40)) {
      const { id, createdAt: _c, ...rest } = o;
      batch.set(wsDoc(uid, 'offers', id), { ...rest, ownerId: uid, createdAt: serverTimestamp() });
    }
  }
  if (backup.products?.length) {
    for (const p of backup.products.slice(0, 120)) {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = p;
      batch.set(wsDoc(uid, 'products', id), { ...rest, ownerId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
  }
  if (backup.parties?.length) {
    for (const pt of backup.parties.slice(0, 80)) {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = pt;
      batch.set(wsDoc(uid, 'parties', id), { ...rest, ownerId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
  }
  batch.set(wsDoc(uid, 'auditLogs', makeId('aud')), {
    ownerId: uid,
    date: todayISO(),
    action: 'BACKUP_RESTORED',
    refNo: `RST-${todayISO()}`,
    actorName: actor.name,
    actorRole: actor.role,
    summary: `Workspace backup restored (${backup.products?.length || 0} products, ${backup.offers?.length || 0} offers, ${backup.branches?.length || 0} branches).`,
    emailStatus: 'NOT_REQUIRED',
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Explicit user-triggered sample data loader for Fashion & Fabric Lohawat ERP */
export async function loadShowroomSampleData(uid: string) {
  const today = todayISO();
  const nextMonth = new Date();
  nextMonth.setDate(nextMonth.getDate() + 45);
  const validTo = nextMonth.toISOString().slice(0, 10);

  try {
    const batch = writeBatch(db);

    // 2 Showrooms
    const brMain = 'br-lohawat-main';
    const brGodown = 'br-lohawat-station';
    batch.set(wsDoc(uid, 'branches', brMain), {
      ownerId: uid,
      name: 'Lohawat Main',
      code: 'FFM',
      address: 'Main Bazar, Lohawat, Jodhpur 342302',
      phone: '9414000001',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(wsDoc(uid, 'branches', brGodown), {
      ownerId: uid,
      name: 'Station Road Outlet',
      code: 'FFS',
      address: 'Near Bus Stand, Lohawat',
      phone: '9414000002',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Staff / Managers / Salesmen
    const staffList = [
      { id: 'stf-1', name: 'Mahendra Bhansali', role: 'ADMIN', branchId: brMain, phone: '9414000001', maxDiscountPercent: 100, canPurchase: true, canReturn: true, canViewReports: true },
      { id: 'stf-mgr-1', name: 'Suresh Mali', role: 'MANAGER', branchId: brMain, phone: '9829001111', maxDiscountPercent: 10, canPurchase: true, canReturn: true, canViewReports: true },
      { id: 'stf-mgr-2', name: 'Ramesh Choudhary', role: 'MANAGER', branchId: brGodown, phone: '9829002222', maxDiscountPercent: 10, canPurchase: true, canReturn: true, canViewReports: true },
      { id: 'stf-2', name: 'Vikram Bishnoi', role: 'SALESMAN', branchId: brMain, phone: '9829001102', maxDiscountPercent: 5, canPurchase: false, canReturn: false, canViewReports: false },
      { id: 'stf-3', name: 'Sunil Mali', role: 'SALESMAN', branchId: brGodown, phone: '9829001103', maxDiscountPercent: 5, canPurchase: false, canReturn: false, canViewReports: false },
    ];
    for (const s of staffList) {
      batch.set(wsDoc(uid, 'staff', s.id), {
        ownerId: uid,
        name: s.name,
        role: s.role,
        branchId: s.branchId,
        phone: s.phone,
        maxDiscountPercent: s.maxDiscountPercent,
        canPurchase: s.canPurchase,
        canReturn: s.canReturn,
        canViewReports: s.canViewReports,
        isActive: true,
        createdAt: serverTimestamp(),
      });
    }

    // Brands & Categories matching screenshot Brand Wall
    const brands = [
      { id: 'brn-allen', name: 'Allen Solly', kind: 'BRAND', defaultGstPercent: 5, hsn: '', description: 'Smart casuals & shirts' },
      { id: 'brn-levis', name: "Levi's", kind: 'BRAND', defaultGstPercent: 18, hsn: '', description: 'Iconic denim & slim jeans' },
      { id: 'brn-handloom', name: 'Lohawat Handloom', kind: 'BRAND', defaultGstPercent: 5, hsn: '', description: 'Local handloom sarees & fabrics' },
      { id: 'brn-manyavar', name: 'Manyavar', kind: 'BRAND', defaultGstPercent: 18, hsn: '', description: 'Wedding kurtas & ethnic sets' },
      { id: 'brn-peter', name: 'Peter England', kind: 'BRAND', defaultGstPercent: 5, hsn: '', description: 'Formal shirts & trousers' },
      { id: 'brn-uspolo', name: 'U.S. Polo Assn.', kind: 'BRAND', defaultGstPercent: 5, hsn: '', description: 'Polos & casual T-shirts' },
      { id: 'brn-vanheusen', name: 'Van Heusen', kind: 'BRAND', defaultGstPercent: 5, hsn: '', description: 'Premium formalwear' },
      { id: 'cat-ethnic', name: 'Ethnic Wear', kind: 'CATEGORY', defaultGstPercent: 18, hsn: '6211', description: 'Kurtas, pajama sets, sherwanis' },
      { id: 'cat-jeans', name: 'Jeans', kind: 'CATEGORY', defaultGstPercent: 18, hsn: '6203', description: 'Slim & regular fit denim' },
      { id: 'cat-sarees', name: 'Sarees', kind: 'CATEGORY', defaultGstPercent: 5, hsn: '5407', description: 'Handloom & festive sarees' },
      { id: 'cat-shirts', name: 'Shirts', kind: 'CATEGORY', defaultGstPercent: 5, hsn: '6205', description: 'Formal & casual shirts' },
      { id: 'cat-tshirts', name: 'T-Shirts', kind: 'CATEGORY', defaultGstPercent: 5, hsn: '6109', description: 'Polo & crew neck tees' },
    ];
    for (const b of brands) {
      const { id, ...brandData } = b;
      batch.set(wsDoc(uid, 'brands', id), {
        ownerId: uid,
        ...brandData,
        isActive: true,
        createdAt: serverTimestamp(),
      });
    }

    // 4 Live Offers matching Brand Offers screenshot
    const sampleOffers = [
      { id: 'off-bill500', title: 'Shop 5000 Get 500 Off', brandName: '', categoryName: '', discountType: 'FLAT', discountValue: 500, minAmount: 5000 },
      { id: 'off-combo-polo', title: 'Any 2 Polo T-Shirts @1999', brandName: 'U.S. Polo Assn.', categoryName: 'T-Shirts', discountType: 'COMBO', discountValue: 1999, minAmount: 2 },
      { id: 'off-pe-b2g1', title: 'Peter England Buy 2 Get 1', brandName: 'Peter England', categoryName: '', discountType: 'B2G1', discountValue: 1, minAmount: 3 },
      { id: 'off-levis-20', title: "Levi's Flat 20% Off", brandName: "Levi's", categoryName: '', discountType: 'PERCENT', discountValue: 20, minAmount: 0 },
    ];
    for (const o of sampleOffers) {
      const { id, ...offerData } = o;
      batch.set(wsDoc(uid, 'offers', id), {
        ownerId: uid,
        ...offerData,
        validFrom: today,
        validTo,
        isActive: true,
        createdAt: serverTimestamp(),
      });
    }

    // Products + Stock Levels matching screenshots
    const products = [
      {
        id: 'prd-levis-30', sku: 'LV-511-30', barcode: '5400599111111', name: "Levi's 511 Slim Jeans",
        brandName: "Levi's", categoryName: 'Jeans', hsn: '6203', size: '30', color: 'Indigo',
        unit: 'PCS', purchaseRate: 1950, mrp: 3299, salePrice: 3299, gstPercent: 18, minStock: 3, mainQty: 7, godownQty: 3,
      },
      {
        id: 'prd-levis-32', sku: 'LV-511-32', barcode: '5400599111128', name: "Levi's 511 Slim Jeans",
        brandName: "Levi's", categoryName: 'Jeans', hsn: '6203', size: '32', color: 'Indigo',
        unit: 'PCS', purchaseRate: 1950, mrp: 3299, salePrice: 3299, gstPercent: 18, minStock: 3, mainQty: 5, godownQty: 0,
      },
      {
        id: 'prd-levis-34', sku: 'LV-511-34', barcode: '5400599111135', name: "Levi's 511 Slim Jeans",
        brandName: "Levi's", categoryName: 'Jeans', hsn: '6203', size: '34', color: 'Indigo',
        unit: 'PCS', purchaseRate: 1950, mrp: 3299, salePrice: 3299, gstPercent: 18, minStock: 3, mainQty: 8, godownQty: 0,
      },
      {
        id: 'prd-pe-shirt-m', sku: 'PE-SF-M', barcode: '8907001100011', name: 'Peter England Slim Fit Formal Shirt',
        brandName: 'Peter England', categoryName: 'Shirts', hsn: '6205', size: 'M', color: 'White',
        unit: 'PCS', purchaseRate: 920, mrp: 1699, salePrice: 1699, gstPercent: 5, minStock: 3, mainQty: 6, godownQty: 4,
      },
      {
        id: 'prd-pe-shirt-l', sku: 'PE-SF-L', barcode: '8907001100028', name: 'Peter England Slim Fit Formal Shirt',
        brandName: 'Peter England', categoryName: 'Shirts', hsn: '6205', size: 'L', color: 'Sky Blue',
        unit: 'PCS', purchaseRate: 920, mrp: 1699, salePrice: 1699, gstPercent: 5, minStock: 3, mainQty: 8, godownQty: 7,
      },
      {
        id: 'prd-uspolo-m', sku: 'USP-PL-M', barcode: '8907002200011', name: 'U.S. Polo Assn. Classic Polo T-Shirt',
        brandName: 'U.S. Polo Assn.', categoryName: 'T-Shirts', hsn: '6109', size: 'M', color: 'Navy',
        unit: 'PCS', purchaseRate: 780, mrp: 1321, salePrice: 1321, gstPercent: 5, minStock: 4, mainQty: 12, godownQty: 6,
      },
      {
        id: 'prd-as-shirt', sku: 'AS-CH-40', barcode: '8907003300011', name: 'Allen Solly Checkered Casual Shirt',
        brandName: 'Allen Solly', categoryName: 'Shirts', hsn: '6205', size: '40', color: 'Olive',
        unit: 'PCS', purchaseRate: 1120, mrp: 1999, salePrice: 1999, gstPercent: 5, minStock: 4, mainQty: 12, godownQty: 8,
      },
      {
        id: 'prd-mnv-kurta', sku: 'MNV-KR-L', barcode: '8907004400011', name: 'Manyavar Silk Kurta Pajama Set',
        brandName: 'Manyavar', categoryName: 'Ethnic Wear', hsn: '6211', size: 'L', color: 'Ivory Gold',
        unit: 'SET', purchaseRate: 1750, mrp: 2799, salePrice: 2799, gstPercent: 18, minStock: 3, mainQty: 8, godownQty: 6,
      },
      {
        id: 'prd-lh-saree', sku: 'LH-SR-01', barcode: '8907005500011', name: 'Lohawat Handloom Cotton Silk Saree',
        brandName: 'Lohawat Handloom', categoryName: 'Sarees', hsn: '5407', size: 'FS', color: 'Maroon',
        unit: 'PCS', purchaseRate: 1450, mrp: 2450, salePrice: 2450, gstPercent: 5, minStock: 2, mainQty: 6, godownQty: 0,
      },
      {
        id: 'prd-vh-shirt', sku: 'VH-FM-40', barcode: '8907006600011', name: 'Van Heusen Wrinkle-Free Shirt',
        brandName: 'Van Heusen', categoryName: 'Shirts', hsn: '6205', size: '40', color: 'White',
        unit: 'PCS', purchaseRate: 1280, mrp: 2199, salePrice: 2199, gstPercent: 5, minStock: 3, mainQty: 9, godownQty: 0,
      },
    ];

    for (const p of products) {
      const { id, mainQty, godownQty, ...prodData } = p;
      batch.set(wsDoc(uid, 'products', id), {
        ...prodData,
        ownerId: uid,
        totalStock: mainQty + godownQty,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(wsDoc(uid, 'stock', stockDocId(brMain, p.id)), {
        ownerId: uid,
        branchId: brMain,
        branchName: 'Lohawat Main',
        productId: p.id,
        productName: p.name,
        barcode: p.barcode,
        qty: mainQty,
        minStock: p.minStock,
        updatedAt: serverTimestamp(),
      });
      if (godownQty > 0) {
        batch.set(wsDoc(uid, 'stock', stockDocId(brGodown, p.id)), {
          ownerId: uid,
          branchId: brGodown,
          branchName: 'Station Road Outlet',
          productId: p.id,
          productName: p.name,
          barcode: p.barcode,
          qty: godownQty,
          minStock: p.minStock,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Customers & Suppliers
    const parties = [
      { id: 'cus-1', partyType: 'CUSTOMER', name: 'Mahendra Singh Bhati', phone: '9829112233', address: 'Lohawat Station Road', gstin: '', openingBalance: 0, currentBalance: 0, loyaltyPoints: 145 },
      { id: 'cus-2', partyType: 'CUSTOMER', name: 'Kailash Jain', phone: '9414223344', address: 'Main Bazar, Lohawat', gstin: '', openingBalance: 0, currentBalance: 1699, loyaltyPoints: 82 },
      { id: 'sup-1', partyType: 'SUPPLIER', name: 'Jodhpur Textile Distributors', phone: '9829556677', address: 'Tripolia Bazar, Jodhpur', gstin: '08AABCU9603R1ZM', openingBalance: 0, currentBalance: 24500, loyaltyPoints: 0 },
      { id: 'sup-2', partyType: 'SUPPLIER', name: 'Marwar Garment Agency', phone: '9414667788', address: 'Sojati Gate, Jodhpur', gstin: '08BBCDE4512F1Z2', openingBalance: 0, currentBalance: 0, loyaltyPoints: 0 },
    ];
    for (const pt of parties) {
      const { id, ...partyData } = pt;
      batch.set(wsDoc(uid, 'parties', id), {
        ...partyData,
        ownerId: uid,
        email: '',
        notes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Sample Invoice matching Thermal Receipt screenshot
    batch.set(wsDoc(uid, 'invoices', 'inv-sample-1'), {
      ownerId: uid,
      invoiceNo: 'FFM-00006',
      date: today,
      branchId: brMain,
      branchName: 'Lohawat Main',
      customerId: '',
      customerName: 'Walk-in Customer',
      customerPhone: '',
      salesmanName: 'Vikram Bishnoi',
      itemsCount: 4,
      subtotal: 8396,
      discountAmount: 100,
      offerDiscount: 2858.8,
      taxableAmount: 4928.89,
      gstAmount: 508.31,
      roundOff: -0.2,
      totalAmount: 5437,
      paymentMode: 'CASH',
      cashReceived: 5437,
      upiAmount: 0,
      cardAmount: 0,
      creditNoteUsed: 0,
      status: 'PAID',
      items: [
        {
          productId: 'prd-levis-30', barcode: '5400599111111', name: "Levi's 511 Slim Jeans 30 Indigo",
          brandName: "Levi's", categoryName: 'Jeans', hsn: '6203', size: '30', color: 'Indigo',
          unit: 'PCS', qty: 1, mrp: 3299, rate: 2376.91, discountPercent: 0, gstPercent: 18,
          offerLabel: "Levi's Flat 20% Off", offerDiscount: 659.8, amount: 2376.91,
        },
        {
          productId: 'prd-pe-shirt-m', barcode: '8907001100011', name: 'Peter England Slim Fit Formal Shirt M White',
          brandName: 'Peter England', categoryName: 'Shirts', hsn: '6205', size: 'M', color: 'White',
          unit: 'PCS', qty: 3, mrp: 1699, rate: 1020.1, discountPercent: 0, gstPercent: 5,
          offerLabel: 'Peter England Buy 2 Get 1', offerDiscount: 1699, amount: 3060.29,
        },
      ],
      notes: "Offers: Levi's Flat 20% Off, Peter England Buy 2 Get 1, Shop 5000 Get 500 Off",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(wsDoc(uid, 'invoices', 'inv-sample-2'), {
      ownerId: uid,
      invoiceNo: 'FFM-00005',
      date: today,
      branchId: brMain,
      branchName: 'Lohawat Main',
      customerId: 'cus-1',
      customerName: 'Mahendra Singh Bhati',
      customerPhone: '9829112233',
      salesmanName: 'Mahendra Bhansali',
      itemsCount: 2,
      subtotal: 5298,
      discountAmount: 550,
      offerDiscount: 0,
      taxableAmount: 4282.12,
      gstAmount: 465.88,
      roundOff: 0,
      totalAmount: 4748,
      paymentMode: 'UPI',
      cashReceived: 0,
      upiAmount: 4748,
      cardAmount: 0,
      creditNoteUsed: 0,
      status: 'PAID',
      items: [
        {
          productId: 'prd-mnv-kurta', barcode: '8907004400011', name: 'Manyavar Silk Kurta Pajama Set L Ivory Gold',
          brandName: 'Manyavar', categoryName: 'Ethnic Wear', hsn: '6211', size: 'L', color: 'Ivory Gold',
          unit: 'SET', qty: 1, mrp: 2799, rate: 2799, discountPercent: 0, gstPercent: 18, amount: 2799,
        },
        {
          productId: 'prd-as-shirt', barcode: '8907003300011', name: 'Allen Solly Checkered Casual Shirt 40 Olive',
          brandName: 'Allen Solly', categoryName: 'Shirts', hsn: '6205', size: '40', color: 'Olive',
          unit: 'PCS', qty: 1, mrp: 1999, rate: 1949, discountPercent: 0, gstPercent: 5, amount: 1949,
        },
      ],
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Cashbook Entries
    batch.set(wsDoc(uid, 'ledger', 'ldg-s1'), {
      ownerId: uid,
      entryNo: 'SAL-FFM-00006',
      date: today,
      branchId: brMain,
      category: 'SALE',
      direction: 'IN',
      paymentMode: 'CASH',
      partyName: 'Walk-in Customer',
      description: 'POS Bill FFM-00006 (4 pcs)',
      amount: 5437,
      createdAt: serverTimestamp(),
    });
    batch.set(wsDoc(uid, 'ledger', 'ldg-s2'), {
      ownerId: uid,
      entryNo: 'SAL-FFM-00005',
      date: today,
      branchId: brMain,
      category: 'SALE',
      direction: 'IN',
      paymentMode: 'UPI',
      partyName: 'Mahendra Singh Bhati',
      description: 'POS Bill FFM-00005 (2 pcs)',
      amount: 4748,
      createdAt: serverTimestamp(),
    });
    batch.set(wsDoc(uid, 'ledger', 'ldg-exp1'), {
      ownerId: uid,
      entryNo: 'EXP-101',
      date: today,
      branchId: brMain,
      category: 'EXPENSE',
      direction: 'OUT',
      paymentMode: 'CASH',
      partyName: 'Showroom Maintenance',
      description: 'Tea, snacks & carry bags',
      amount: 350,
      createdAt: serverTimestamp(),
    });

    // Sample Purchase Bill (Demo)
    batch.set(wsDoc(uid, 'purchases', 'pur-demo-1'), {
      ownerId: uid,
      billNo: 'JTD-2026-88',
      supplierId: 'sup-1',
      supplierName: 'Jodhpur Textile Distributors',
      branchId: brMain,
      branchName: 'Lohawat Main',
      date: today,
      itemsCount: 15,
      subtotal: 24500,
      gstAmount: 0,
      totalAmount: 24500,
      paidAmount: 0,
      paymentStatus: 'DUE',
      items: [
        {
          productId: 'prd-levis-30',
          barcode: '5400599111111',
          name: "Levi's 511 Slim Jeans",
          qty: 7,
          rate: 1950,
          gstPercent: 18,
          amount: 13650,
        },
        {
          productId: 'prd-mnv-kurta',
          barcode: '8907004400011',
          name: 'Manyavar Silk Kurta Pajama Set',
          qty: 6,
          rate: 1750,
          gstPercent: 18,
          amount: 10500,
        },
      ],
      notes: 'DEMO sample purchase inward',
      createdAt: serverTimestamp(),
    });

    // Sample In-Transit Stock Transfer (Demo)
    batch.set(wsDoc(uid, 'transfers', 'trf-demo-1'), {
      ownerId: uid,
      transferNo: 'TRF-101',
      fromBranchId: brMain,
      fromBranchName: 'Lohawat Main',
      toBranchId: brGodown,
      toBranchName: 'Station Road Outlet',
      productId: 'prd-pe-shirt-m',
      productName: 'Peter England Slim Fit Formal Shirt',
      barcode: '8907001100011',
      qty: 2,
      date: today,
      status: 'IN_TRANSIT',
      notes: 'DEMO transfer — click Receive to confirm',
      createdAt: serverTimestamp(),
    });

    // Sample Credit Note / Exchange Return (Demo)
    batch.set(wsDoc(uid, 'returns', 'ret-demo-1'), {
      ownerId: uid,
      creditNoteNo: 'CN-301',
      invoiceNo: 'FFM-00005',
      customerId: 'cus-1',
      customerName: 'Mahendra Singh Bhati',
      customerPhone: '9829112233',
      branchId: brMain,
      date: today,
      returnType: 'CREDIT_NOTE',
      amount: 1949,
      redeemedAmount: 0,
      status: 'ACTIVE',
      reason: 'DEMO size exchange credit note',
      items: [
        {
          productId: 'prd-as-shirt',
          barcode: '8907003300011',
          name: 'Allen Solly Checkered Casual Shirt',
          qty: 1,
          rate: 1949,
          amount: 1949,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Sample Stock Ledger Entries (Demo)
    const demoMoves = [
      { id: 'stl-demo-1', branchId: brMain, branchName: 'Lohawat Main', productId: 'prd-levis-30', productName: "Levi's 511 Slim Jeans", barcode: '5400599111111', moveType: 'PURCHASE', refNo: 'JTD-2026-88', qtyDelta: 7, unitRate: 1950, notes: 'Opening demo purchase' },
      { id: 'stl-demo-2', branchId: brMain, branchName: 'Lohawat Main', productId: 'prd-levis-30', productName: "Levi's 511 Slim Jeans", barcode: '5400599111111', moveType: 'SALE', refNo: 'FFM-00006', qtyDelta: -1, unitRate: 2376.91, notes: 'Demo POS bill' },
      { id: 'stl-demo-3', branchId: brMain, branchName: 'Lohawat Main', productId: 'prd-pe-shirt-m', productName: 'Peter England Slim Fit Formal Shirt', barcode: '8907001100011', moveType: 'SALE', refNo: 'FFM-00006', qtyDelta: -3, unitRate: 1020.1, notes: 'Demo POS bill' },
      { id: 'stl-demo-4', branchId: brMain, branchName: 'Lohawat Main', productId: 'prd-pe-shirt-m', productName: 'Peter England Slim Fit Formal Shirt', barcode: '8907001100011', moveType: 'TRANSFER_OUT', refNo: 'TRF-101', qtyDelta: -2, unitRate: 920, notes: 'Dispatched to Station Road Outlet' },
      { id: 'stl-demo-5', branchId: brMain, branchName: 'Lohawat Main', productId: 'prd-as-shirt', productName: 'Allen Solly Checkered Casual Shirt', barcode: '8907003300011', moveType: 'RETURN', refNo: 'CN-301', qtyDelta: 1, unitRate: 1949, notes: 'Demo size exchange return' },
    ];
    for (const m of demoMoves) {
      const { id, ...moveData } = m;
      batch.set(wsDoc(uid, 'stockLedger', id), {
        ownerId: uid,
        date: today,
        ...moveData,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${uid}`);
  }
}

export const DEMO_PRODUCT_IDS = [
  'prd-levis-30',
  'prd-levis-32',
  'prd-levis-34',
  'prd-pe-shirt-m',
  'prd-pe-shirt-l',
  'prd-uspolo-m',
  'prd-as-shirt',
  'prd-mnv-kurta',
  'prd-lh-saree',
  'prd-vh-shirt',
];

export const DEMO_BRANCH_IDS = ['br-lohawat-main', 'br-lohawat-station'];

export function hasDemoDataLoaded(
  products: { id: string }[],
  invoices: { id: string }[],
  transfers: { id: string }[],
  branches: { id: string }[] = [],
  staff: { id: string }[] = []
): boolean {
  return (
    products.some((p) => DEMO_PRODUCT_IDS.includes(p.id)) ||
    invoices.some((i) => i.id.startsWith('inv-sample-')) ||
    transfers.some((t) => t.id.startsWith('trf-demo-')) ||
    branches.some((b) => DEMO_BRANCH_IDS.includes(b.id)) ||
    staff.some((s) => ['stf-1', 'stf-mgr-1', 'stf-mgr-2', 'stf-2', 'stf-3'].includes(s.id))
  );
}

/** Cleanly removes ONLY demo-seeded records before going live (never deletes real live records) */
export async function clearDemoData(uid: string): Promise<number> {
  const path = `workspaces/${uid}`;
  try {
    const batch = writeBatch(db);
    let count = 0;

    const del = (colName: string, docId: string) => {
      batch.delete(wsDoc(uid, colName, docId));
      count++;
    };

    for (const id of DEMO_BRANCH_IDS) del('branches', id);
    for (const id of ['stf-1', 'stf-mgr-1', 'stf-mgr-2', 'stf-2', 'stf-3']) del('staff', id);
    for (const id of [
      'brn-allen', 'brn-levis', 'brn-handloom', 'brn-manyavar', 'brn-peter', 'brn-uspolo', 'brn-vanheusen',
      'cat-ethnic', 'cat-jeans', 'cat-sarees', 'cat-shirts', 'cat-tshirts',
    ]) del('brands', id);
    for (const id of ['off-bill500', 'off-combo-polo', 'off-pe-b2g1', 'off-levis-20']) del('offers', id);
    for (const pid of DEMO_PRODUCT_IDS) {
      del('products', pid);
      for (const bid of DEMO_BRANCH_IDS) {
        del('stock', stockDocId(bid, pid));
      }
    }
    for (const id of ['cus-1', 'cus-2', 'sup-1', 'sup-2']) del('parties', id);
    for (const id of ['inv-sample-1', 'inv-sample-2']) del('invoices', id);
    for (const id of ['ldg-s1', 'ldg-s2', 'ldg-exp1']) del('ledger', id);
    del('purchases', 'pur-demo-1');
    del('transfers', 'trf-demo-1');
    del('returns', 'ret-demo-1');
    for (const id of ['stl-demo-1', 'stl-demo-2', 'stl-demo-3', 'stl-demo-4', 'stl-demo-5']) {
      del('stockLedger', id);
    }

    await batch.commit();
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export { wsCol };
