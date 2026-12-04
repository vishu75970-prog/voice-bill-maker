import type { DailyStats } from '@/lib/daily';
import { formatCurrency } from '@/lib/voice';
import type { Strings } from '@/lib/strings';

export default function DailySummaryBar({ stats, t }: { stats: DailyStats; t: Strings }) {
  return (
    <div className="grid grid-cols-3 gap-2 mb-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-3 py-2.5 text-center">
        <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">{t.todayBills}</p>
        <p className="text-lg font-bold text-slate-800">{stats.billCount}</p>
      </div>
      <div className="bg-emerald-50 rounded-xl border border-emerald-100 shadow-sm px-3 py-2.5 text-center">
        <p className="text-[10px] font-medium text-emerald-600 uppercase tracking-wide">{t.cashSales}</p>
        <p className="text-lg font-bold text-emerald-700">
          {formatCurrency(stats.cashTotal)}
        </p>
      </div>
      <div
        className={`rounded-xl border shadow-sm px-3 py-2.5 text-center ${
          stats.udhaarTotal > 0
            ? 'bg-amber-50 border-amber-100'
            : 'bg-white border-slate-200'
        }`}
        >
        <p className={`text-[10px] font-medium uppercase tracking-wide ${stats.udhaarTotal > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
          {t.udhaarSales}
        </p>
        <p className={`text-lg font-bold ${stats.udhaarTotal > 0 ? 'text-amber-700' : 'text-slate-800'}`}>
          {formatCurrency(stats.udhaarTotal)}
        </p>
      </div>
    </div>
  );
}
