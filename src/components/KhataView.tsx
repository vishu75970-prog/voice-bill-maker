import { BadgeCheck, Trash2 } from 'lucide-react';
import type { Bill } from '@/lib/supabase';
import { formatCurrency } from '@/lib/voice';
import { isPendingUdhaar } from '@/lib/daily';
import type { Strings } from '@/lib/strings';

interface Props {
  bills: Bill[];
  t: Strings;
  onMarkPaid: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function KhataView({ bills, t, onMarkPaid, onDelete }: Props) {
  const pending = bills.filter(isPendingUdhaar);
  if (pending.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-400 mt-4">
        {t.noKhata}
      </div>
    );
  }
  return (
    <ul className="space-y-3 mt-2">
      {pending.map((bill) => (
        <li key={bill.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 truncate">
                {bill.customer_name || '—'}
              </p>
              <p className="text-xs text-slate-400">
                {new Date(bill.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })}
                {' · '}
                {t.itemsCount(bill.items.length)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-base font-bold text-amber-700">{formatCurrency(bill.total)}</p>
              <span className="inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                {t.udhaarBadge}
              </span>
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
              onClick={() => onMarkPaid(bill.id)}
              className="flex items-center gap-1 text-xs bg-green-500 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg font-medium"
            >
              <BadgeCheck size={14} /> {t.markPaid}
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
