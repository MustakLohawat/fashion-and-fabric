import { useMemo, useState } from 'react';
import { Cake, Copy, Gift, Heart, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { buildSmsUrl, buildWhatsAppUrl, formatINR, formatMonthDay } from '../lib/format';
import type { BrandOffer, Party, WorkspaceSettings } from '../types/erp';

type TemplateKey = 'NEW_OFFER' | 'BIRTHDAY' | 'ANNIVERSARY' | 'LOYALTY' | 'CUSTOM';

interface Props {
  customer?: Party | null;
  customers?: Party[];
  offers: BrandOffer[];
  settings: WorkspaceSettings | null;
  initialTemplate?: TemplateKey;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  onClose: () => void;
}

export default function OfferMessageModal({
  customer,
  customers = [],
  offers,
  settings,
  initialTemplate = 'NEW_OFFER',
  onNotify,
  onClose,
}: Props) {
  const company = settings?.companyName || 'FASHION & FABRIC';
  const tagline = settings?.tagline || 'A Multi Brand Store, Lohawat';
  const storePhone = settings?.phone || '';
  const activeOffers = useMemo(() => offers.filter((o) => o.isActive), [offers]);

  const targets = useMemo(() => {
    if (customer) return [customer];
    return customers.filter((c) => c.partyType === 'CUSTOMER' && c.phone && c.offerOptIn !== false);
  }, [customer, customers]);

  const [template, setTemplate] = useState<TemplateKey>(initialTemplate);
  const [selectedOfferId, setSelectedOfferId] = useState<string>(activeOffers[0]?.id || '');

  const buildMessage = (key: TemplateKey, recipient?: Party | null) => {
    const firstName = recipient?.name ? recipient.name.split(' ')[0] : 'Valued Customer';
    const pickedOffer = activeOffers.find((o) => o.id === selectedOfferId) || activeOffers[0];
    const offerHighlight = pickedOffer
      ? pickedOffer.discountType === 'PERCENT'
        ? `${pickedOffer.title} (${pickedOffer.discountValue}% OFF)`
        : pickedOffer.discountType === 'B2G1'
        ? `${pickedOffer.title} (Buy 2 Get 1 FREE)`
        : pickedOffer.discountType === 'COMBO'
        ? `${pickedOffer.title} (Combo @ ${formatINR(pickedOffer.discountValue)})`
        : `${pickedOffer.title} (${formatINR(pickedOffer.discountValue)} OFF)`
      : 'Flat Festive Savings on Top Brands (Levi\'s, Peter England, Allen Solly, U.S. Polo & Manyavar)';
    const pts = recipient?.loyaltyPoints ?? 0;

    switch (key) {
      case 'BIRTHDAY':
        return `🎂 *Happy Birthday ${firstName}!* 🎉\n\nWishing you a wonderful year ahead from *${company}*, Lohawat.\n\nAs our special gift, enjoy *15% OFF* on your birthday shopping (Use code: *BDAY15* at billing)! Valid for 7 days.\n\nVisit us soon!${storePhone ? `\nCall: ${storePhone}` : ''}`;
      case 'ANNIVERSARY':
        return `💐 *Happy Anniversary ${firstName}!* 🥂\n\nWarm wishes from *${company}* — ${tagline}.\n\nCelebrate in style with an exclusive *15% OFF* couple/family shopping offer (Code: *ANNI15*).\n\nLook forward to welcoming you!${storePhone ? `\nCall: ${storePhone}` : ''}`;
      case 'LOYALTY':
        return `🎁 *Hello ${firstName}, Your Reward Points Are Waiting!* \n\nYou have *${pts} Loyalty Points (= ${formatINR(pts)} value)* at *${company}*.\n\nRedeem your points directly on your next visit & enjoy the latest branded collection!\n\nSee you soon!${storePhone ? `\nCall: ${storePhone}` : ''}`;
      case 'NEW_OFFER':
        return `✨ *NEW OFFER ALERT — ${company}* ✨\n\nHello ${firstName}! Fresh stock & special showroom offer is LIVE:\n\n🏷️ *${offerHighlight}*\n\nVisit *${company}*, ${tagline} today!\n${storePhone ? `Contact: ${storePhone}` : ''}\nReply STOP to opt out.`;
      case 'CUSTOM':
      default:
        return `Hello ${firstName}! Special update from *${company}* (${tagline}): `;
    }
  };

  const [message, setMessage] = useState(() => buildMessage(initialTemplate, customer));

  const switchTemplate = (key: TemplateKey) => {
    setTemplate(key);
    setMessage(buildMessage(key, customer));
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      onNotify('Offer message copied!');
    } catch {
      onNotify('Could not copy message', 'error');
    }
  };

  const handleCopyNumbers = async () => {
    const nums = targets
      .map((c) => (c.phone || '').replace(/\D/g, ''))
      .filter((n) => n.length >= 10)
      .map((n) => (n.length === 10 ? `+91${n}` : `+${n}`));
    if (nums.length === 0) {
      onNotify('No valid mobile numbers found', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(nums.join(', '));
      onNotify(`Copied ${nums.length} WhatsApp/SMS numbers for broadcast`);
    } catch {
      onNotify('Could not copy numbers', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              {customer ? `Send Offer to ${customer.name}` : `Customer Offer Broadcast (${targets.length})`}
            </h2>
            <p className="text-[11px] text-slate-500">
              {customer
                ? `${customer.phone || 'No mobile'}${customer.loyaltyPoints ? ` · ${customer.loyaltyPoints} pts` : ''}${customer.dateOfBirth ? ` · DOB ${formatMonthDay(customer.dateOfBirth)}` : ''}${customer.anniversaryDate ? ` · Anni ${formatMonthDay(customer.anniversaryDate)}` : ''}`
                : 'Send WhatsApp / SMS offer wishes to opted-in showroom customers.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Template Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['NEW_OFFER', 'New Offer', Sparkles],
                ['BIRTHDAY', 'Birthday Wish', Cake],
                ['ANNIVERSARY', 'Anniversary', Heart],
                ['LOYALTY', 'Points Alert', Gift],
                ['CUSTOM', 'Custom Msg', Send],
              ] as [TemplateKey, string, typeof Sparkles][]
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => switchTemplate(key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                  template === key
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {template === 'NEW_OFFER' && activeOffers.length > 0 && (
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">Pick Active Offer</span>
              <select
                value={selectedOfferId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedOfferId(id);
                  const picked = activeOffers.find((o) => o.id === id);
                  if (picked) {
                    const firstName = customer?.name ? customer.name.split(' ')[0] : 'Valued Customer';
                    const highlight =
                      picked.discountType === 'PERCENT'
                        ? `${picked.title} (${picked.discountValue}% OFF)`
                        : picked.discountType === 'B2G1'
                        ? `${picked.title} (Buy 2 Get 1 FREE)`
                        : picked.discountType === 'COMBO'
                        ? `${picked.title} (Combo @ ${formatINR(picked.discountValue)})`
                        : `${picked.title} (${formatINR(picked.discountValue)} OFF)`;
                    setMessage(
                      `✨ *NEW OFFER ALERT — ${company}* ✨\n\nHello ${firstName}! Fresh stock & special showroom offer is LIVE:\n\n🏷️ *${highlight}*\n\nVisit *${company}*, ${tagline} today!${storePhone ? `\nContact: ${storePhone}` : ''}\nReply STOP to opt out.`
                    );
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {activeOffers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} ({o.brandName || 'All Brands'})
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Message Editor */}
          <label className="block space-y-1">
            <span className="font-semibold text-slate-700">Message Preview (Editable)</span>
            <textarea
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7] leading-relaxed"
            />
          </label>

          {/* Single Customer Direct Send */}
          {customer ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {customer.phone ? (
                <>
                  <a
                    href={buildWhatsAppUrl(customer.phone, message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Send on WhatsApp
                  </a>
                  <a
                    href={buildSmsUrl(customer.phone, message)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send SMS
                  </a>
                </>
              ) : (
                <span className="text-amber-700 font-semibold">Add mobile number first to send WhatsApp/SMS.</span>
              )}
              <button
                type="button"
                onClick={handleCopyMessage}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Text
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-700">
                  Eligible Recipients ({targets.length} opted-in with mobile)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 hover:bg-slate-50 font-semibold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy Message
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyNumbers}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-black text-white font-semibold cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy All Numbers
                  </button>
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {targets.length === 0 ? (
                  <div className="p-6 text-center text-slate-400">
                    No opted-in customers with mobile numbers found.
                  </div>
                ) : (
                  targets.map((c) => {
                    const personalized = message.replace(/Hello [^!,\n]+/i, `Hello ${c.name.split(' ')[0]}`);
                    return (
                      <div key={c.id} className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{c.name}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {c.phone} · {c.loyaltyPoints ?? 0} pts
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={buildWhatsAppUrl(c.phone || '', personalized)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 font-semibold"
                          >
                            WhatsApp
                          </a>
                          <a
                            href={buildSmsUrl(c.phone || '', personalized)}
                            className="px-2.5 py-1 rounded bg-sky-50 border border-sky-200 text-sky-800 hover:bg-sky-100 font-semibold"
                          >
                            SMS
                          </a>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
