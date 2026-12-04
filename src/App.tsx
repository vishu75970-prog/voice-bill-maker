import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic, MicOff, Plus, Trash2, Save, Receipt, History, X, Store, Share2, Volume2,
} from 'lucide-react';
import { supabase, type Bill, type BillItem, type PaymentMode } from '@/lib/supabase';
import { STR, type Lang, type Strings } from '@/lib/strings';
import { loadCachedBills, saveCachedBills, computeDailyStats, isPendingUdhaar } from '@/lib/daily';
import {
  createRecognition, parseVoiceItem, formatCurrency, buildBillText, numberToHindiWords, detectUdhaar,
  type SpeechRecognitionLike, type SpeechRecognitionEventLike,
} from '@/lib/voice';
import DailySummaryBar from '@/components/DailySummaryBar';
import WhatsAppShareModal from '@/components/WhatsAppShareModal';
import KhataView from '@/components/KhataView';
import HistoryView from '@/components/HistoryView';

export default function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [shopName, setShopName] = useState('My Shop');
  const [items, setItems] = useState<BillItem[]>([]);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [view, setView] = useState<'bill' | 'history' | 'khata'>('bill');
  const [bills, setBills] = useState<Bill[]>(() => loadCachedBills());
  const [saving, setSaving] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // manual add form
  const [mName, setMName] = useState('');
  const [mPrice, setMPrice] = useState('');
  const [mQty, setMQty] = useState('1');
  const [showManual, setShowManual] = useState(false);

  // payment mode / udhaar
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
  const [customerName, setCustomerName] = useState('');

  // whatsapp share
  const [shareOpen, setShareOpen] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const t = STR[lang] as Strings;

  const flash = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 2200);
  };

  const addItem = useCallback(
    (item: BillItem) => {
      setItems((prev) => [...prev, item]);
      flash(`${t.added}: ${item.name} — ${formatCurrency(item.price)}`);
    },
    [t.added]
  );

  const startListening = useCallback(() => {
    const existing = recognitionRef.current;
    if (existing) {
      try { existing.abort(); } catch { /* ignore */ }
    }
    const rec = createRecognition(lang);
    if (!rec) {
      flash(t.micUnsupported, false);
      return;
    }
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event: SpeechRecognitionEventLike) => {
      let text = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        text += event.results[i][0].transcript;
      }
      text = text.trim();
      setTranscript(text);

      const udhaar = detectUdhaar(text);
      if (udhaar) {
        setPaymentMode('udhaar');
        if (udhaar.customerName) setCustomerName(udhaar.customerName);
        if (udhaar.item) {
          // e.g. "Suresh 2 kilo chini 90 rupaye udhaar" → add the real item
          addItem({ name: udhaar.item.name, price: udhaar.item.price, qty: udhaar.item.qty });
        } else if (udhaar.amount && udhaar.amount > 0) {
          // e.g. "Ramesh ke 250 rupaye udhaar" → generic amount-only entry
          addItem({ name: t.udhaarEntry, price: udhaar.amount, qty: 1 });
        }
        flash(lang === 'hi'
          ? `उधार: ${udhaar.customerName ?? ''}`
          : `Udhaar: ${udhaar.customerName ?? ''}`);
        return;
      }

      const parsed = parseVoiceItem(text);
      if (parsed) {
        addItem({ name: parsed.name, price: parsed.price, qty: parsed.qty });
      } else {
        flash(t.notUnderstood, false);
      }
    };
    recognitionRef.current = rec;
    try { rec.start(); } catch { setListening(false); }
  }, [lang, addItem, t.micUnsupported, t.notUnderstood, t.udhaarEntry]);

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) { try { rec.stop(); } catch { /* ignore */ } }
    setListening(false);
  }, []);

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current;
      if (rec) { try { rec.abort(); } catch { /* ignore */ } }
    };
  }, []);

  // Refresh local cache from the database whenever we load bills
  const loadBills = useCallback(async () => {
    const { data, error } = await supabase
      .from('bills')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      flash(lang === 'hi' ? 'इतिहास लोड नहीं हो सका' : 'Could not load history', false);
      return;
    }
    const rows = (data ?? []) as Bill[];
    setBills(rows);
    saveCachedBills(rows);
  }, [lang]);

  // Load once on mount so today's summary + khata are populated
  useEffect(() => {
    void loadBills();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dailyStats = useMemo(() => computeDailyStats(bills), [bills]);
  const pendingUdhaarCount = bills.filter(isPendingUdhaar).length;

  const handleSave = async () => {
    if (items.length === 0) return;
    if (paymentMode === 'udhaar' && !customerName.trim()) {
      flash(lang === 'hi' ? t.customerNameLabel : t.customerNameLabel, false);
      return;
    }
    setSaving(true);
    const total = computeTotal(items);
    const { data, error } = await supabase
      .from('bills')
      .insert({
        shop_name: shopName || 'My Shop',
        items,
        total,
        language: lang,
        payment_mode: paymentMode,
        customer_name: paymentMode === 'udhaar' ? customerName.trim() : null,
      })
      .select()
      .maybeSingle();
    setSaving(false);
    if (error || !data) {
      flash(lang === 'hi' ? 'बिल सेव नहीं हुआ' : 'Could not save bill', false);
      return;
    }
    const saved = data as Bill;
    const next = [saved, ...bills];
    setBills(next);
    saveCachedBills(next);
    flash(t.saved);
    setItems([]);
    setTranscript('');
    setPaymentMode('cash');
    setCustomerName('');
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('bills').delete().eq('id', id);
    if (error) {
      flash(lang === 'hi' ? 'हटाया नहीं जा सका' : 'Could not delete', false);
      return;
    }
    const next = bills.filter((b) => b.id !== id);
    setBills(next);
    saveCachedBills(next);
  };

  const handleMarkPaid = async (id: string) => {
    const paidAt = new Date().toISOString();
    const { error } = await supabase.from('bills').update({ paid_at: paidAt }).eq('id', id);
    if (error) {
      flash(lang === 'hi' ? 'अपडेट नहीं हुआ' : 'Could not update', false);
      return;
    }
    const next = bills.map((b) => (b.id === id ? { ...b, paid_at: paidAt } : b));
    setBills(next);
    saveCachedBills(next);
    flash(t.markedPaid);
  };

  const handleManualAdd = () => {
    const name = mName.trim();
    const price = parseFloat(mPrice);
    const qty = parseInt(mQty, 10) || 1;
    if (!name || !price || price <= 0) return;
    addItem({ name, price, qty });
    setMName('');
    setMPrice('');
    setMQty('1');
    setShowManual(false);
  };

  const openWhatsApp = (phone: string | null) => {
    if (items.length === 0) {
      flash(t.addItemsFirst, false);
      return;
    }
    const text = buildBillText(
      shopName || 'My Shop',
      items,
      computeTotal(items),
      lang,
      { customerName: customerName || null, paymentMode }
    );
    const base = phone ? `https://wa.me/91${phone}` : 'https://wa.me/';
    window.open(`${base}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    setShareOpen(false);
  };

  const handleShareWhatsApp = () => {
    if (items.length === 0) {
      flash(t.addItemsFirst, false);
      return;
    }
    setShareOpen(true);
  };

  const handleSpeakTotal = () => {
    if (items.length === 0) {
      flash(t.addItemsFirst, false);
      return;
    }
    if (!('speechSynthesis' in window)) {
      flash(t.micUnsupported, false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`कुल बिल ${numberToHindiWords(computeTotal(items))} है`);
    utter.lang = 'hi-IN';
    utter.rate = 0.9;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
    setSpeaking(false);
  };

  const total = computeTotal(items);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-md mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                <Receipt size={20} />
              </div>
              <div className="leading-tight">
                <h1 className="text-base font-bold">{t.appTitle}</h1>
                <p className="text-[11px] text-slate-500">{t.appSubtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <LangToggle lang={lang} setLang={setLang} />
              <button
                onClick={() => setView(view === 'history' ? 'bill' : 'history')}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"
                aria-label={t.history}
              >
                {view === 'history' ? <X size={20} /> : <History size={20} />}
              </button>
            </div>
          </div>
          {/* Tabs: New Bill | Udhaar Khata */}
          <div className="flex gap-1 mt-3 bg-slate-100 rounded-xl p-1">
            <button
              onClick={() => setView('bill')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                view !== 'khata'
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t.newBill}
            </button>
            <button
              onClick={() => setView('khata')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                view === 'khata'
                  ? 'bg-white text-amber-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t.khata}
              {pendingUdhaarCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {pendingUdhaarCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-4 pb-32">
        {view === 'history' && (
          <HistoryView bills={bills} t={t} lang={lang} onDelete={handleDelete} />
        )}
        {view === 'khata' && (
          <KhataView bills={bills} t={t} onMarkPaid={handleMarkPaid} onDelete={handleDelete} />
        )}
        {view === 'bill' && (
          <>
            {/* Daily summary */}
            <DailySummaryBar stats={dailyStats} t={t} />

            {/* Shop name */}
            <div className="mb-4">
              <label className="text-xs font-medium text-slate-500 flex items-center gap-1 mb-1">
                <Store size={12} /> {t.shopName}
              </label>
              <input
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
                placeholder={t.shopName}
              />
            </div>

            {/* Voice card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col items-center text-center mb-4">
              <button
                onClick={listening ? stopListening : startListening}
                className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-lg ${
                  listening
                    ? 'bg-red-500 text-white animate-pulse scale-105'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95'
                }`}
                aria-label={listening ? t.listening : t.tapMic}
              >
                {listening ? <MicOff size={32} /> : <Mic size={32} />}
              </button>
              <p className="mt-4 text-sm font-medium text-slate-700">
                {listening ? t.listening : t.tapMic}
              </p>
              <p className="text-xs text-slate-400 mt-1">{t.example}</p>
              {transcript && (
                <p className="mt-3 text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
                  <span className="font-medium text-slate-600">{t.heard}: </span>
                  "{transcript}"
                </p>
              )}
            </div>

            {/* Manual add toggle */}
            <button
              onClick={() => setShowManual((s) => !s)}
              className="w-full mb-3 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-slate-300 text-slate-600 text-sm font-medium hover:border-emerald-400 hover:text-emerald-600 transition-colors"
            >
              <Plus size={16} /> {t.addManually}
            </button>

            {showManual && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-4 space-y-3">
                <input
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
                  placeholder={t.itemName}
                />
                <div className="flex gap-2">
                  <input
                    value={mPrice}
                    onChange={(e) => setMPrice(e.target.value)}
                    type="number"
                    inputMode="decimal"
                    className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
                    placeholder={t.price}
                  />
                  <input
                    value={mQty}
                    onChange={(e) => setMQty(e.target.value)}
                    type="number"
                    inputMode="numeric"
                    className="w-20 px-3 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none text-sm"
                    placeholder={t.qty}
                  />
                </div>
                <button
                  onClick={handleManualAdd}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
                >
                  {t.addManually}
                </button>
              </div>
            )}

            {/* Payment mode + customer name section */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 mb-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPaymentMode('cash')}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    paymentMode === 'cash'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.paymentCash}
                </button>
                <button
                  onClick={() => setPaymentMode('udhaar')}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    paymentMode === 'udhaar'
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.paymentUdhaar}
                </button>
              </div>
              <div className="mt-3">
                <label
                  className={`flex items-center gap-1 text-xs font-medium mb-1 ${
                    paymentMode === 'udhaar' ? 'text-amber-600' : 'text-slate-500'
                  }`}
                >
                  {t.customerNameLabel}
                  {paymentMode === 'udhaar' && <span className="text-red-500">*</span>}
                </label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={`w-full px-3 py-2.5 rounded-xl border outline-none text-sm transition-colors ${
                    paymentMode === 'udhaar'
                      ? 'border-amber-300 bg-amber-50 focus:border-amber-500 focus:ring-2 focus:ring-amber-100'
                      : 'border-slate-200 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100'
                  }`}
                  placeholder={t.customerNamePh}
                />
              </div>
            </div>

            {/* Items list */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-semibold text-slate-700">
                  {t.items}{' '}
                  <span className="text-slate-400 font-normal">({t.itemsCount(items.length)})</span>
                </h2>
                {items.length > 0 && (
                  <button
                    onClick={() => setItems([])}
                    className="text-xs text-slate-400 hover:text-red-500"
                  >
                    {t.clear}
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
                  {t.noItems}
                </div>
              ) : (
                <ul className="space-y-2">
                  {items.map((item, idx) => (
                    <li
                      key={idx}
                      className="bg-white rounded-xl border border-slate-200 shadow-sm px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800 truncate">{item.name}</p>
                        <p className="text-xs text-slate-400">
                          {formatCurrency(item.price)} × {item.qty}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-slate-800 whitespace-nowrap">
                        {formatCurrency(item.price * item.qty)}
                      </span>
                      <button
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50"
                        aria-label={t.delete}
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </main>

      {/* Bottom total + save bar (bill view only) */}
      {view === 'bill' && (
        <div className="fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
          <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wide">{t.total}</p>
              <p className="text-xl font-bold text-slate-900">{formatCurrency(total)}</p>
            </div>
            <button
              onClick={handleSpeakTotal}
              disabled={items.length === 0 || speaking}
              className="flex items-center justify-center w-11 h-11 rounded-xl bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
              aria-label={t.speakTotal}
              title={t.speakTotal}
            >
              <Volume2 size={18} />
            </button>
            <button
              onClick={handleShareWhatsApp}
              disabled={items.length === 0}
              className="flex items-center justify-center w-11 h-11 rounded-xl bg-green-500 text-white hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
              aria-label={t.shareWhatsApp}
              title={t.shareWhatsApp}
            >
              <Share2 size={18} />
            </button>
            <button
              onClick={handleSave}
              disabled={items.length === 0 || saving}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
            >
              <Save size={18} /> {t.saveBill}
            </button>
          </div>
        </div>
      )}

      <WhatsAppShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        onSend={openWhatsApp}
        t={t}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg transition-all ${
            toast.ok ? 'bg-emerald-600 text-white' : 'bg-red-500 text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function LangToggle({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <div className="flex items-center bg-slate-100 rounded-lg p-0.5 text-xs font-semibold">
      <button
        onClick={() => setLang('en')}
        className={`px-2.5 py-1 rounded-md transition-colors ${
          lang === 'en' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400'
        }`}
      >
        EN
      </button>
      <button
        onClick={() => setLang('hi')}
        className={`px-2.5 py-1 rounded-md transition-colors ${
          lang === 'hi' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400'
        }`}
      >
        हिं
      </button>
    </div>
  );
}

function computeTotal(items: BillItem[]): number {
  return items.reduce((sum, it) => sum + it.price * it.qty, 0);
}
