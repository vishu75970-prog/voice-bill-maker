# Project memory

## Product intent & audience

- Voice billing web app for Indian kirana shopkeepers who prefer speaking over typing.
- Speak item name + price (Hindi or English) to auto-build a clean, itemized bill with live total.
- Bilingual UI (Hindi/English) with full language toggle that also switches voice recognition locale (`hi-IN`/`en-IN`).
- Manual item entry as fallback when speech recognition is unavailable.
- Now tracks payment modes: Cash/UPI vs Udhaar (credit), with a per-customer credit ledger (Udhaar Khata).

## Brand personality & voice

- Practical, fast, hands-busy shopkeeper tool — clarity and speed over flourish.
- Bilingual labels; Hinglish retail terms used in UI (e.g. "Aaj ke Bills", "Cash Bikri", "Udhaar Bikri", "Udhaar Khata").

## Visual design & UX direction

- Mobile-first; large tappable mic button as primary action.
- Sticky bottom bar with live total + Save; green "Share on WhatsApp" button next to Print/Save.
- Payment mode toggle (Cash/UPI vs Udhaar) between item entry and item list; selecting Udhaar reveals a customer name field.
- Daily Galla summary bar at top of home screen: three compact cells (Aaj ke Bills count, Cash Bikri ₹, Udhaar Bikri ₹, pending udhaar highlighted amber).
- Udhaar Khata accessible via notebook icon in header with pending-count badge; lists unpaid credit bills with "Mark Paid" button.
- Language toggle (हिं/EN) top-right; browser print supported for bills.
- WhatsApp share opens a small panel for optional 10-digit customer mobile number before sharing.

## Decisions, constraints & rationale

- Stack: Vite + React, Tailwind CSS, Lucide React icons; `@/` alias maps to `src/`.
- Persistence via Supabase; single `bills` table extended with payment mode, customer name, and paid status; single-tenant (no sign-in). A localStorage copy of bills keeps stats/khata instant and consistent; synced after every save/payment/delete.
- Daily stats: Cash Bikri = cash/UPI bills today + udhaar marked paid today; Udhaar Bikri = today's unpaid credit bills.
- WhatsApp share formats a Hindi/English receipt (shop name, date/time, itemized list, grand total, customer name + Udhaar marker) and opens `wa.me/?text=` or `wa.me/91<number>?text=` in a new tab.
- Voice parsing handles Devanagari digits, spoken number words (English + Hindi), currency words, quantity, fillers — plus udhaar keywords ("udhaar", "credit", "baaki"/"उधार") which switch to Udhaar mode and extract the customer name by stripping udhaar/currency/number words (e.g. "Ramesh ke 250 rupaye udhaar").
- Marking udhaar paid updates DB + local copy and moves the amount into that day's Cash Bikri.
- Browser SpeechRecognition used directly (no extra packages); best in Chrome; manual fallback shown elsewhere. Mic permission requested on first tap.
- Shared strings extracted to a module; history and khata are separate components.

## Open questions & assumptions

- Assumed no multi-tenant/auth; revisit if shopkeeper accounts needed.
- Bill customization (tax, discounts, shop name config, GST) not yet specified — WhatsApp receipt currently uses a fixed shop name.
- Offline/local persistence not addressed; assumes online Supabase (localStorage is a cache only).
- Print format / receipt paper width not specified.
- Udhaar voice entry assumes single customer name per utterance; complex multi-item credit sentences untested.