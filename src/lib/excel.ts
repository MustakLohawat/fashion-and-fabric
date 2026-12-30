import * as XLSX from 'xlsx';
import type { Product, ProductUnit } from '../types/erp';

export type ImportMode = 'PRODUCTS' | 'PURCHASE';

export interface ParsedImportRow {
  rowNo: number;
  raw: Record<string, string>;
  action: 'NEW' | 'QTY_MERGE' | 'CONFLICT' | 'ERROR';
  productId?: string;
  barcode: string;
  articleNo: string;
  name: string;
  brandName: string;
  categoryName: string;
  hsn: string;
  size: string;
  color: string;
  unit: ProductUnit;
  purchaseRate: number;
  mrp: number;
  salePrice: number;
  gstPercent: number;
  qty: number;
  minStock: number;
  invoiceNo: string;
  supplierName: string;
  errorReason: string;
  suggestedFix: string;
}

export interface ImportAnalysis {
  mode: ImportMode;
  totalRows: number;
  newCount: number;
  existingCount: number;
  qtyMergeCount: number;
  conflictCount: number;
  invalidCount: number;
  purchaseValue: number;
  rows: ParsedImportRow[];
  canImport: boolean;
}

export const PRODUCT_HEADERS = [
  'Barcode',
  'Article No',
  'Product Name',
  'Brand',
  'Category',
  'HSN',
  'Size',
  'Colour',
  'Unit',
  'Purchase Rate',
  'MRP',
  'Sale Price',
  'GST %',
  'Opening Qty',
  'Min Stock',
];

export const PURCHASE_HEADERS = [
  'Invoice No',
  'Supplier Name',
  'Barcode',
  'Article No',
  'Product Name',
  'Brand',
  'Category',
  'HSN',
  'Size',
  'Colour',
  'Unit',
  'Purchase Rate',
  'MRP',
  'Sale Price',
  'GST %',
  'Qty',
];

export function downloadExcelTemplate(mode: ImportMode) {
  const wb = XLSX.utils.book_new();
  if (mode === 'PRODUCTS') {
    const sample = [
      {
        Barcode: '8909990001112',
        'Article No': 'LV-512-IND',
        'Product Name': "Levi's 512 Tapered Jeans",
        Brand: "Levi's",
        Category: 'Jeans',
        HSN: '6203',
        Size: '32',
        Colour: 'Dark Indigo',
        Unit: 'PCS',
        'Purchase Rate': 1950,
        MRP: 3499,
        'Sale Price': 3499,
        'GST %': 18,
        'Opening Qty': 10,
        'Min Stock': 3,
      },
      {
        Barcode: '8909990001129',
        'Article No': 'PE-CR-40',
        'Product Name': 'Peter England Formal Shirt',
        Brand: 'Peter England',
        Category: 'Shirts',
        HSN: '6205',
        Size: '40',
        Colour: 'Sky Blue',
        Unit: 'PCS',
        'Purchase Rate': 890,
        MRP: 1699,
        'Sale Price': 1699,
        'GST %': 5,
        'Opening Qty': 12,
        'Min Stock': 4,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample, { header: PRODUCT_HEADERS });
    XLSX.utils.book_append_sheet(wb, ws, 'Product_Master');
    XLSX.writeFile(wb, 'FF_Product_Master_Template.xlsx');
  } else {
    const sample = [
      {
        'Invoice No': 'JTD-2026-88',
        'Supplier Name': 'Jodhpur Textile Distributors',
        Barcode: '5400599111111',
        'Article No': 'LV-511-30',
        'Product Name': "Levi's 511 Slim Jeans",
        Brand: "Levi's",
        Category: 'Jeans',
        HSN: '6203',
        Size: '30',
        Colour: 'Indigo',
        Unit: 'PCS',
        'Purchase Rate': 1950,
        MRP: 3299,
        'Sale Price': 3299,
        'GST %': 18,
        Qty: 6,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample, { header: PURCHASE_HEADERS });
    XLSX.utils.book_append_sheet(wb, ws, 'Purchase_Stock');
    XLSX.writeFile(wb, 'FF_Purchase_Stock_Template.xlsx');
  }
}

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || 'Report').slice(0, 31);
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const aoa = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = headers.map((header, colIdx) => {
    let maxLen = String(header || '').length;
    for (let r = 0; r < Math.min(rows.length, 250); r++) {
      const len = String(rows[r]?.[colIdx] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.max(12, Math.min(42, maxLen + 3)) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheetName));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

function variantKey(
  name: string,
  brand: string,
  article: string,
  size: string,
  color: string
) {
  return [name, brand, article, size, color]
    .map((s) => (s || '').trim().toLowerCase())
    .join('|');
}

function pickField(row: Record<string, string>, keys: string[]): string {
  const entries = Object.entries(row);
  for (const key of keys) {
    const lk = key.toLowerCase();
    const match = entries.find(([k]) => k.trim().toLowerCase() === lk);
    if (match && match[1] !== undefined && match[1] !== null) {
      return String(match[1]).trim();
    }
  }
  return '';
}

function parseUnit(raw: string): ProductUnit {
  const u = raw.trim().toUpperCase();
  if (u === 'MTR' || u === 'SET' || u === 'BOX') return u;
  return 'PCS';
}

export async function analyzeExcelFile(
  file: File,
  mode: ImportMode,
  existingProducts: Product[],
  existingPurchaseBills: string[]
): Promise<ImportAnalysis> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  const existingByKey = new Map<string, Product>();
  const existingByBarcode = new Map<string, Product[]>();
  for (const p of existingProducts) {
    existingByKey.set(
      variantKey(p.name, p.brandName || '', p.articleNo || p.sku || '', p.size || '', p.color || ''),
      p
    );
    const bKey = (p.originalBarcode || p.barcode || '').trim().toLowerCase();
    if (bKey) {
      existingByBarcode.set(bKey, [...(existingByBarcode.get(bKey) || []), p]);
    }
  }

  const seenInFile = new Map<string, number>();
  const existingBillsSet = new Set(existingPurchaseBills.map((b) => b.trim().toLowerCase()));

  let newCount = 0;
  let existingCount = 0;
  let qtyMergeCount = 0;
  let conflictCount = 0;
  let invalidCount = 0;
  let purchaseValue = 0;

  const rows: ParsedImportRow[] = rawObjects.map((obj, idx) => {
    const rowNo = idx + 2; // Excel row number (header = row 1)
    const raw: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      raw[k] = String(v ?? '').trim();
    }

    const barcode = pickField(raw, ['Barcode', 'Original Barcode', 'Itemcode']);
    const articleNo = pickField(raw, ['Article No', 'Article', 'SKU', 'SKU Code']);
    const name = pickField(raw, ['Product Name', 'Product', 'Name', 'Item']);
    const brandName = pickField(raw, ['Brand', 'Brand Name']);
    const categoryName = pickField(raw, ['Category', 'Category Name']);
    const hsn = pickField(raw, ['HSN', 'HSN Code']) || '6205';
    const size = pickField(raw, ['Size']);
    const color = pickField(raw, ['Colour', 'Color']);
    const unit = parseUnit(pickField(raw, ['Unit']) || 'PCS');
    const purchaseRate = Number(pickField(raw, ['Purchase Rate', 'Cost', 'Rate'])) || 0;
    const mrp = Number(pickField(raw, ['MRP'])) || 0;
    const salePriceRaw = pickField(raw, ['Sale Price', 'Selling Price']);
    const salePrice = salePriceRaw ? Number(salePriceRaw) || 0 : mrp;
    const gstPercentRaw = pickField(raw, ['GST %', 'GST', 'Tax %']);
    const gstPercent = gstPercentRaw === '' ? NaN : Number(gstPercentRaw);
    const qtyRaw = pickField(raw, mode === 'PURCHASE' ? ['Qty', 'Quantity'] : ['Opening Qty', 'Qty', 'Quantity']);
    const qty = qtyRaw === '' ? 0 : Number(qtyRaw);
    const minStock = Number(pickField(raw, ['Min Stock', 'Min Alert'])) || 2;
    const invoiceNo = pickField(raw, ['Invoice No', 'Bill No', 'Purchase Bill']);
    const supplierName = pickField(raw, ['Supplier Name', 'Supplier']);

    const errors: string[] = [];
    const fixes: string[] = [];

    if (!name) {
      errors.push('Missing Product Name');
      fixes.push('Enter the product name');
    }
    if (!barcode) {
      errors.push('Missing Original Barcode');
      fixes.push('Provide Original Barcode (minimum 3 chars)');
    } else if (barcode.length < 3) {
      errors.push('Barcode too short');
      fixes.push('Use a barcode with at least 3 characters');
    }
    if (mrp <= 0) {
      errors.push('MRP must be greater than 0');
      fixes.push('Enter valid MRP value > 0');
    }
    if (purchaseRate < 0 || Number.isNaN(purchaseRate)) {
      errors.push('Invalid Purchase Rate');
      fixes.push('Enter a valid non-negative Purchase Rate');
    }
    if (Number.isNaN(gstPercent) || gstPercent < 0 || gstPercent > 28) {
      errors.push('Invalid GST % (0–28)');
      fixes.push('Set GST % to 0, 5, 12, or 18');
    }
    if (mode === 'PURCHASE') {
      if (!invoiceNo) {
        errors.push('Missing Invoice No');
        fixes.push('Enter supplier Invoice No');
      }
      if (!supplierName) {
        errors.push('Missing Supplier Name');
        fixes.push('Enter Supplier Name');
      }
      if (qty <= 0 || Number.isNaN(qty)) {
        errors.push('Qty must be > 0 for purchase stock');
        fixes.push('Enter positive integer Qty');
      }
    } else if (qty < 0 || Number.isNaN(qty)) {
      errors.push('Opening Qty cannot be negative');
      fixes.push('Use 0 or positive Opening Qty');
    }

    const vKey = variantKey(name, brandName, articleNo, size, color);
    let action: ParsedImportRow['action'] = 'NEW';
    let productId: string | undefined;

    if (errors.length > 0) {
      action = 'ERROR';
      invalidCount++;
    } else if (seenInFile.has(vKey)) {
      // Same variant duplicated inside the uploaded file
      const firstRow = seenInFile.get(vKey)!;
      if (mode === 'PURCHASE') {
        action = 'QTY_MERGE';
        qtyMergeCount++;
      } else {
        action = 'CONFLICT';
        conflictCount++;
        errors.push(`Duplicate variant in file (matches row ${firstRow})`);
        fixes.push(`Merge quantity into row ${firstRow} or change Size/Colour/Article`);
      }
    } else {
      seenInFile.set(vKey, rowNo);
      const matchedExisting = existingByKey.get(vKey);
      if (matchedExisting) {
        productId = matchedExisting.id;
        existingCount++;
        const sameBarcode =
          (matchedExisting.originalBarcode || matchedExisting.barcode).trim().toLowerCase() ===
          barcode.toLowerCase();
        if (sameBarcode) {
          if (mode === 'PURCHASE' && invoiceNo && existingBillsSet.has(invoiceNo.toLowerCase())) {
            action = 'CONFLICT';
            conflictCount++;
            errors.push(`Purchase invoice ${invoiceNo} already exists`);
            fixes.push('Use a new invoice number or remove duplicate row');
          } else {
            action = 'QTY_MERGE';
            qtyMergeCount++;
          }
        } else {
          // Strict barcode rule: never overwrite original barcode!
          action = 'CONFLICT';
          conflictCount++;
          errors.push(`Barcode mismatch with existing variant (${matchedExisting.barcode})`);
          fixes.push(`Keep original barcode ${matchedExisting.barcode} or change Article/Size/Colour`);
        }
      } else {
        action = 'NEW';
        newCount++;
      }
    }

    purchaseValue += Math.max(0, qty) * Math.max(0, purchaseRate);

    return {
      rowNo,
      raw,
      action,
      productId,
      barcode,
      articleNo: articleNo || barcode,
      name,
      brandName,
      categoryName,
      hsn,
      size,
      color,
      unit,
      purchaseRate,
      mrp,
      salePrice,
      gstPercent: Number.isNaN(gstPercent) ? 5 : gstPercent,
      qty: Number.isNaN(qty) ? 0 : qty,
      minStock,
      invoiceNo,
      supplierName,
      errorReason: errors.join('; '),
      suggestedFix: fixes.join('; '),
    };
  });

  return {
    mode,
    totalRows: rows.length,
    newCount,
    existingCount,
    qtyMergeCount,
    conflictCount,
    invalidCount,
    purchaseValue: Math.round(purchaseValue * 100) / 100,
    rows,
    canImport: rows.length > 0 && invalidCount === 0 && conflictCount === 0,
  };
}

export function downloadBugFile(analysis: ImportAnalysis) {
  const originalCols = Array.from(
    new Set(analysis.rows.flatMap((r) => Object.keys(r.raw)))
  );
  const headers = [
    'Original Row #',
    'Status',
    ...originalCols,
    'Error Reason',
    'Suggested Correction',
  ];
  const aoa = [
    headers,
    ...analysis.rows.map((r) => [
      r.rowNo,
      r.action === 'ERROR' || r.action === 'CONFLICT' ? r.action : 'OK',
      ...originalCols.map((c) => r.raw[c] || ''),
      r.errorReason,
      r.suggestedFix,
    ]),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  // Set column widths for clean readability
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(14, Math.min(34, h.length + 6)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Import_Bug_Report');
  XLSX.writeFile(
    wb,
    `FF_${analysis.mode === 'PRODUCTS' ? 'Products' : 'Purchase'}_Bug_File.xlsx`
  );
}
