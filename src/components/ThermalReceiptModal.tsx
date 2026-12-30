import { useMemo } from 'react';
import { Printer, Share2, X } from 'lucide-react';
import BarcodeSvg from './BarcodeSvg';
import { amountInWordsINR, buildWhatsAppBillText, buildWhatsAppUrl, formatINR } from '../lib/format';
import type { Invoice, WorkspaceSettings } from '../types/erp';

interface Props {
  invoice: Invoice;
  settings: WorkspaceSettings | null;
  onClose: () => void;
}

export default function ThermalReceiptModal({ invoice, settings, onClose }: Props) {
  const widthMm = settings?.thermalWidthMm === 80 ? 80 : 58;
  const maxWidthPx = widthMm === 80 ? 360 : 320;
  const waText = buildWhatsAppBillText(invoice, settings);
  const waUrl = invoice.customerPhone ? buildWhatsAppUrl(invoice.customerPhone, waText) : '';

  const formattedDate = useMemo(() => {
    const parts = (invoice.date || '').split('-');
    if (parts.length !== 3) return invoice.date;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }, [invoice.date]);

  const timeNow = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const taxSummary = useMemo(() => {
    const map = new Map<number, { taxable: number; gst: number }>();
    for (const item of invoice.items) {
      const rate = item.gstPercent || 0;
      const taxable = item.amount / (1 + rate / 100);
      const gst = item.amount - taxable;
      const prev = map.get(rate) || { taxable: 0, gst: 0 };
      map.set(rate, { taxable: prev.taxable + taxable, gst: prev.gst + gst });
    }
    const rows = Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([rate, val]) => ({
        rate,
        taxable: val.taxable,
        cgst: val.gst / 2,
        sgst: val.gst / 2,
      }));
    const totals = rows.reduce(
      (acc, r) => ({
        taxable: acc.taxable + r.taxable,
        cgst: acc.cgst + r.cgst,
        sgst: acc.sgst + r.sgst,
      }),
      { taxable: 0, cgst: 0, sgst: 0 }
    );
    return { rows, totals };
  }, [invoice.items]);

  const totalSaved =
    (invoice.offerDiscount ?? 0) +
    (invoice.discountAmount ?? 0) +
    (invoice.couponDiscount ?? 0) +
    (invoice.loyaltyDiscount ?? 0);
  const preRoundTotal = invoice.totalAmount - (invoice.roundOff ?? 0);
  const termsLines = (
    settings?.terms ||
    'Exchange within 15 days with original bill & tags.\nNo cash refund. Exchange only.\nExchange item must be of equal or higher value.'
  )
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Tax Invoice Receipt</h2>
            <p className="text-[11px] text-slate-500">
              {widthMm}mm thermal format · {invoice.invoiceNo}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 bg-slate-100 flex justify-center max-h-[72vh] overflow-y-auto">
          <div
            id="print-area"
            style={{ width: `${maxWidthPx}px`, fontFamily: 'Georgia, "Times New Roman", serif' }}
            className="bg-white text-black px-4 py-5 shadow-sm text-[11px] leading-snug"
          >
            {/* Header with Store Logo */}
            <div className="text-center pb-2">
              <div className="flex justify-center mb-1.5">
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-30_at_11.57.28_AM_2d9413e3.jpeg"
                  alt={settings?.companyName || 'FASHION & FABRIC'}
                  className="max-h-14 w-auto object-contain mx-auto mix-blend-multiply"
                  style={{ filter: 'grayscale(1) contrast(1.45)' }}
                />
              </div>
              <div className="font-bold text-xs tracking-wide">Tax Invoice</div>
              {settings?.gstin && <div className="mt-0.5">GSTIN NO : {settings.gstin}</div>}
              {settings?.email && <div>Email : {settings.email}</div>}
              {settings?.phone && <div>Phone No : {settings.phone}</div>}
              <div className="font-semibold">{invoice.branchName || 'Lohawat Main'}</div>
              {settings?.address && <div className="text-[10px]">{settings.address}</div>}
            </div>

            <div className="border-t border-dashed border-black my-1.5" />

            {/* Meta */}
            <div className="grid grid-cols-2 gap-x-2 text-[10.5px]">
              <div>Name : {invoice.customerName || 'Walk-in Customer'}</div>
              <div className="text-right">Date : {formattedDate}</div>
              <div>Mobile : {invoice.customerPhone || ''}</div>
              <div className="text-right">Time : {timeNow}</div>
              <div className="col-span-2 mt-0.5 flex items-center justify-between">
                <span>Invoice No. : <strong className="font-bold">{invoice.invoiceNo}</strong></span>
                {invoice.modifiedCount ? (
                  <span className="text-[9px] font-bold border border-black px-1">REVISED ×{invoice.modifiedCount}</span>
                ) : null}
              </div>
            </div>

            <div className="border-t border-dashed border-black my-1.5" />

            {/* Itemized Table */}
            <table className="w-full text-[10px]">
              <thead>
                <tr className="border-b border-black/15">
                  <th className="py-1 text-left w-4">#</th>
                  <th className="py-1 text-left">Item</th>
                  <th className="py-1 text-right">Qty</th>
                  <th className="py-1 text-right">MRP</th>
                  <th className="py-1 text-right">Disc</th>
                  <th className="py-1 text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item, idx) => {
                  const gross = item.mrp * item.qty;
                  const disc = Math.max(0, gross - item.amount);
                  return (
                    <tr key={`${item.productId}-${idx}`} className="align-top">
                      <td className="pt-1.5">{idx + 1}</td>
                      <td className="pt-1.5 pr-1" colSpan={5}>
                        <div className="font-bold leading-tight">{item.name}</div>
                        <div className="grid grid-cols-12 items-baseline text-[9.5px] mt-0.5 tabular-nums">
                          <span className="col-span-5 italic">
                            HSN: {item.hsn || '6205'} GST {item.gstPercent}%
                          </span>
                          <span className="col-span-2 text-right">{item.qty.toFixed(3)}</span>
                          <span className="col-span-2 text-right">{item.mrp.toFixed(2)}</span>
                          <span className="col-span-1 text-right">{disc > 0 ? disc.toFixed(0) : '0'}</span>
                          <span className="col-span-2 text-right font-semibold">{item.amount.toFixed(2)}</span>
                        </div>
                        {item.offerLabel && (
                          <div className="italic text-[9px] text-black/80">Offer: {item.offerLabel}</div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="border-t border-dashed border-black my-2" />

            {/* Totals */}
            <div className="space-y-0.5 px-2 tabular-nums">
              {(invoice.additionalCharges ?? 0) > 0 && (
                <div className="flex justify-between text-[10.5px]">
                  <span>{invoice.additionalChargesLabel || 'ADD. CHARGES'}</span>
                  <span>: &nbsp;&nbsp;&nbsp;+{(invoice.additionalCharges ?? 0).toFixed(2)}</span>
                </div>
              )}
              {(invoice.couponDiscount ?? 0) > 0 && (
                <div className="flex justify-between text-[10.5px]">
                  <span>COUPON ({invoice.couponCode || 'OFFER'})</span>
                  <span>: &nbsp;&nbsp;&nbsp;-{(invoice.couponDiscount ?? 0).toFixed(2)}</span>
                </div>
              )}
              {(invoice.loyaltyDiscount ?? 0) > 0 && (
                <div className="flex justify-between text-[10.5px]">
                  <span>LOYALTY ({invoice.loyaltyPointsUsed ?? 0} pts)</span>
                  <span>: &nbsp;&nbsp;&nbsp;-{(invoice.loyaltyDiscount ?? 0).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold">
                <span>TOTAL</span>
                <span>: &nbsp;&nbsp;&nbsp;{preRoundTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[10.5px]">
                <span>ROUND OFF</span>
                <span>: &nbsp;&nbsp;&nbsp;{(invoice.roundOff ?? 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[10.5px]">
                <span>BY {invoice.paymentMode}</span>
                <span>: &nbsp;&nbsp;&nbsp;{invoice.totalAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className="text-center mt-2.5 space-y-1">
              <div className="text-[10.5px] tabular-nums">NO OF QTY : {invoice.itemsCount.toFixed(2)}</div>
              {totalSaved > 0 && (
                <>
                  <div className="text-sm font-semibold tabular-nums">
                    You Saved Rs. : {totalSaved.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  {invoice.notes && (
                    <div className="text-[9.5px] leading-tight text-black/80">{invoice.notes}</div>
                  )}
                </>
              )}
              {(invoice.loyaltyPointsEarned ?? 0) > 0 && (
                <div className="text-[10px] font-bold">
                  Loyalty Points Earned: +{invoice.loyaltyPointsEarned} pts
                </div>
              )}
            </div>

            <div className="border-t border-dashed border-black my-2" />

            <div className="text-[9.5px] leading-snug">
              <div>{amountInWordsINR(invoice.totalAmount)}</div>
              <div className="text-black/85">Prices are inclusive of all taxes - Place of Supply : Rajasthan</div>
            </div>

            {/* Bordered Tax Summary Table */}
            <div className="mt-2">
              <div className="text-center font-bold text-[10px] mb-1">TAX SUMMARY</div>
              <table className="w-full border border-black border-collapse text-[9px] text-center tabular-nums">
                <thead>
                  <tr className="font-bold">
                    <th className="border border-black py-0.5 px-1">GST</th>
                    <th className="border border-black py-0.5 px-1">TAXABLE</th>
                    <th className="border border-black py-0.5 px-1">CGST</th>
                    <th className="border border-black py-0.5 px-1">SGST</th>
                    <th className="border border-black py-0.5 px-1">Cess</th>
                    <th className="border border-black py-0.5 px-1">IGST</th>
                  </tr>
                </thead>
                <tbody>
                  {taxSummary.rows.map((r) => (
                    <tr key={r.rate}>
                      <td className="border border-black py-0.5">{r.rate}%</td>
                      <td className="border border-black py-0.5">{r.taxable.toFixed(2)}</td>
                      <td className="border border-black py-0.5">{r.cgst.toFixed(2)}</td>
                      <td className="border border-black py-0.5">{r.sgst.toFixed(2)}</td>
                      <td className="border border-black py-0.5">0.00</td>
                      <td className="border border-black py-0.5">0.00</td>
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td className="border border-black py-0.5">Total</td>
                    <td className="border border-black py-0.5">{taxSummary.totals.taxable.toFixed(2)}</td>
                    <td className="border border-black py-0.5">{taxSummary.totals.cgst.toFixed(2)}</td>
                    <td className="border border-black py-0.5">{taxSummary.totals.sgst.toFixed(2)}</td>
                    <td className="border border-black py-0.5">0.00</td>
                    <td className="border border-black py-0.5">0.00</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="border-t border-dashed border-black my-2" />

            <div className="text-[10px]">
              <div>Customer Details {invoice.orderType === 'DELIVERY' ? '(DELIVERY)' : ''}</div>
              <div>Address : {invoice.deliveryAddress || '-'}</div>
            </div>

            <div className="border-t border-dashed border-black my-2" />

            <div className="text-[9.5px] space-y-0.5">
              <div className="font-bold">T &amp; C</div>
              {termsLines.map((line, i) => (
                <div key={i}>- {line}</div>
              ))}
            </div>

            {/* Scannable Invoice Barcode */}
            <div className="mt-3 flex flex-col items-center">
              <BarcodeSvg value={invoice.invoiceNo} height={36} width={1.8} displayValue={false} />
              <div className="text-xs mt-1">{settings?.thermalFooter || 'Thank you for shopping with us'}</div>
            </div>

            <div className="mt-3 flex justify-between text-[8.5px] text-black/80">
              <span>Printed On: {formattedDate} {timeNow}</span>
              <span>E &amp; O E.</span>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-end gap-2">
          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
            >
              <Share2 className="w-3.5 h-3.5" />
              WhatsApp Bill
            </a>
          ) : (
            <span className="text-[11px] text-slate-500 mr-auto">
              Add customer mobile to share on WhatsApp. ({formatINR(invoice.totalAmount)})
            </span>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
