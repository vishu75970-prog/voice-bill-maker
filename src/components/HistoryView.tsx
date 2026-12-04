import { Printer, Trash2 } from 'lucide-react';
import type { Bill } from '@/lib/supabase';
import { formatCurrency } from '@/lib/voice';
import type { Lang, Strings } from '@/lib/strings';

interface Props {
  bills: Bill[];
  t: Strings;
  lang: Lang;
  onDelete: (id: string) => void;
}

export default function HistoryView({ bills, t, lang, onDelete }: Props) {
  if (bills.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-400 mt-4">
        {t.noHistory}
      </div>
    );
  }
  return (
    <ul className="space-y-3 mt-2">
      {bills.map((bill) => (
        <li key={bill.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 truncate">{bill.shop_name}</p>
              <p className="text-xs text-slate-400">
                {new Date(bill.created_at).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN')}
                {' · '}
                {t.itemsCount(bill.items.length)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-base font-bold text-slate-900">{formatCurrency(bill.total)}</p>
              {bill.payment_mode === 'udhaar' && (
                <span
                  className={`inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    bill.paid_at
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {bill.paid_at ? t.paidBadge : t.udhaarBadge}
                </span>
              )}
            </div>
          </div>
          <div className="px-4 pb-3">
            <ul className="text-xs text-slate-500 space-y-0.5">
              {bill.items.map((it, i) => (
                <li key={i} className="flex justify-between">
                  <span className="truncate">{it.name} × {it.qty}</span>
                  <span className="whitespace-nowrap">{formatCurrency(it.price * it.qty)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="px-4 py-2 border-t border-slate-100 flex items-center justify-end gap-1">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-600 px-2 py-1 rounded-lg"
            >
              <Printer size={14} /> {t.print}
            </button>
            <button
              onClick={() => onDelete(bill.id)}
              className="flex items-center gap-1 text-xs text-slate-500 hover:text-red-500 px-2 py-1 rounded-lg"
            >
              <Trash2 size={14} /> {t.delete}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
