import { useState } from 'react';
import { X, Share2 } from 'lucide-react';
import type { Strings } from '@/lib/strings';

interface Props {
  open: boolean;
  onClose: () => void;
  onSend: (phone: string | null) => void;
  t: Strings;
}

export default function WhatsAppShareModal({ open, onClose, onSend, t }: Props) {
  const [phone, setPhone] = useState('');
  const clean = phone.replace(/\D/g, '');
  const valid = /^\d{10}$/.test(clean);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-black/40 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5 pb-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-800 flex items-center gap-2">
            <Share2 size={18} className="text-green-600" /> {t.shareWhatsApp}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">{t.phoneLabel}</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="numeric"
            placeholder={t.phoneHint}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:border-green-500 focus:ring-2 focus:ring-green-100 outline-none text-sm"
          />
          {clean.length > 0 && !valid && (
            <p className="text-xs text-red-500 mt-1">{t.phoneHint}</p>
            )}
        </div>
        <button
          onClick={() => onSend(valid ? clean : null)}
          className="w-full py-3 rounded-xl bg-green-500 text-white text-sm font-semibold hover:bg-green-600 flex items-center justify-center gap-2"
        >
          <Share2 size={16} /> {t.shareWhatsApp}
        </button>
      </div>
    </div>
  );
}
