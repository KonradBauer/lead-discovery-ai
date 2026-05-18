# Lead Finder MVP — Plan implementacji

Branch: `feature/lead-finder-mvp`
Ostatnia aktualizacja: 2026-05-18

## Cele i zakres

**Cel biznesowy:** Narzędzie dla freelancera web dev do automatycznego znajdowania polskich firm jako potencjalnych klientów na budowę/odświeżenie strony. Skraca cykl sprzedażowy z godzin do minut.

**Cel techniczny:** Next.js 14+ App Router + Supabase PostgreSQL + Claude Haiku + Google Maps Places API + Gmail SMTP

**Zakres MVP:**
- Wyszukiwanie firm po city+industry (Google Maps Places API)
- Automatyczna kwalifikacja jakości stron (PageSpeed Insights API, SSE streaming)
- CRM z zarządzaniem leadami i statusami
- Generowanie spersonalizowanych emaili pitch (Claude Haiku)
- Wysyłka emaila (Gmail SMTP)
- Export do Excel

**Out of scope:** multi-tenant, follow-up sekwencje, open tracking, CEIDG/LinkedIn, SMS

## Podsumowanie wykonawcze

8 Implementation Units w 4 fazach. Projekt startuje od zera (blank repo). Kluczowe decyzje techniczne:
- Brak Supabase Auth — prosta middleware password auth
- SSE streaming dla PageSpeed queue (nie blokujący API route)
- `place_id` Google jako klucz deduplication leadów
- Claude Haiku 4.5 (najtańszy model, wystarczający dla cold email)

## Fazy implementacji

### Faza 1: Fundament (Units 1-2)

**Cel:** Sprawny projekt z DB i auth gotowy do integracji z zewnętrznymi API.

#### Unit 1: Project Setup — M
- Inicjalizacja Next.js 14+ z TypeScript strict, TailwindCSS v4, shadcn/ui
- Wszystkie dependencies (supabase, nodemailer, @anthropic-ai/sdk, exceljs, pino, zod, p-limit)
- Middleware password auth (`ADMIN_PASSWORD` env var, httpOnly cookie)
- Login page `/login`
- Typed AppError class + Pino logger
- `.env.local.example` z wszystkimi wymaganymi zmiennymi

**Kryteria akceptacji:**
- `npm run build` bez błędów
- Dostęp do `/leads` bez logowania → redirect do `/login`
- Po zalogowaniu → dostęp do chronionych stron

#### Unit 2: Database Schema — S
- Supabase migration: tabele `searches`, `leads`, `email_logs`
- UNIQUE constraint na `leads(place_id)`
- Indeksy: status, grade, city, search_id
- TypeScript domain types: `Lead`, `LeadStatus`, `PerformanceGrade`
- Zod validators + `gradeFromScore` utility
- Supabase service_role singleton client (server-side only)

**Kryteria akceptacji:**
- `npx supabase db push` bez błędów
- `npm run typecheck` bez błędów

---

### Faza 2: Data Pipeline (Units 3-4)

**Cel:** Działający pipeline: Google Maps → Supabase → PageSpeed z SSE streaming.

#### Unit 3: Google Maps Discovery API — M
- `POST /api/search` — wyszukuje firmy, zapisuje do Supabase z upsert
- `lib/google-maps.ts` — paginacja (max 3 strony, 2s delay), Places Details (10 concurrent z p-limit)
- Deduplication: ON CONFLICT(place_id) UPDATE score, zachowaj status/notes/email
- Zod validation inputu i outputu

**Kryteria akceptacji:**
- POST "elektryk Warszawa" zwraca ≥10 firm z place_id, name, website (lub null)
- Drugi import tego samego leadu zachowuje istniejący status CRM

#### Unit 4: PageSpeed Qualification (SSE) — M
- `GET /api/leads/check-quality?searchId=xxx` — SSE stream
- `lib/pagespeed.ts` — 1 call/sek, 10s timeout per URL, AbortController
- Grade thresholds: A≥90, B≥70, C≥50, F<50, N/A (brak strony), error (timeout)
- Cache: nie re-sprawdza URLi z `pagespeed_checked_at` < 24h temu

**Kryteria akceptacji:**
- SSE emituje `progress` → `result` × n → `done`
- Leady bez strony natychmiast otrzymują grade N/A
- Leady z błędem PageSpeed mają grade "error" + `pagespeed_checked_at`

---

### Faza 3: UI + CRM (Units 5-6)

**Cel:** Kompletny UI wyszukiwania i zarządzania leadami.

#### Unit 5: Lead Discovery UI — M
- `/search` — formularz (Miasto + Branża) + lista wyników z real-time SSE
- `SearchResults` Client Component: EventSource consumer, progress bar, grade badge per card
- `LeadCard`, `GradeBadge`, `ProgressBar` komponenty
- EventSource.close() cleanup w useEffect (coding rules wymóg)

**Kryteria akceptacji:**
- Lista leadów pojawia się przed zakończeniem PageSpeed check
- Grade badge aktualizuje się przez SSE bez page reload
- Leady bez strony: natychmiastowy badge N/A

#### Unit 6: CRM — Lista i Szczegół Leadu — L
- `/leads` — tabela z filtrami (status, grade, miasto, branża) przez URL searchParams
- `/leads/[id]` — detail view: edytowalne pola (email, notatki), status dropdown, historia emaili
- `GET /api/leads?filters` — paginacja 50/page
- `PATCH /api/leads/[id]` — partial update z Zod validation

**Kryteria akceptacji:**
- Filtry działają przez URL searchParams (bookmarkowalne)
- Lead bez emaila: przycisk "Wyślij" disabled z tooltipem
- PATCH zachowuje pola nieprzekazane w request body

---

### Faza 4: Outreach (Units 7-8)

**Cel:** Pełny flow sprzedażowy: generowanie → edycja → wysyłka → export.

#### Unit 7: AI Email Generation — S
- `POST /api/leads/[id]/generate-email` — Claude Haiku 4.5, max 400 tokenów
- Prompt: system PL + user z danymi firmy (name, category, city, URL/brak, score, issues)
- Zwraca JSON `{ subject, body }`; zapisuje do `leads.email_generated`
- UI: button "Generuj pitch" → edytowalny subject input + body textarea + auto-save

**Kryteria akceptacji:**
- Generowany email zawiera nazwę firmy i PageSpeed score
- Edycja emaila → auto-save → po reload treść zachowana
- Lead bez strony: prompt zawiera "firma nie ma strony internetowej"

#### Unit 8: Email Sending + Excel Export — M
- `POST /api/leads/[id]/send-email` — Nodemailer, insert email_logs, update status
- `GET /api/leads/export` — ExcelJS, te same filtry co lista, download .xlsx
- UI: toast sukcesu po wysłaniu, zmiana statusu na "Skontaktowany"

**Kryteria akceptacji:**
- Wysłanie emaila → rekord w email_logs + status lead "contacted"
- Lead bez emaila → 400 z komunikatem
- .xlsx pobiera się z poprawnymi kolumnami i danymi z filtrów

---

## Ryzyka

| Ryzyko | Prawdopodobieństwo | Mitygacja |
|--------|-------------------|-----------|
| Vercel 60s SSE timeout dla >60 leadów | Średnie | Chunki po 30 lub własny serwer |
| Google Maps Places API cost ~$1/search | Znane | Cache place_id, nie re-fetch szczegółów |
| PageSpeed API niedostępność | Niskie | grade='error' + retry button |
| Gmail App Password wygasłe | Niskie | Komunikat 535 → instrukcja regeneracji |

## Mierniki sukcesu

- 50+ leadów dla city+industry w < 2 minuty
- Każdy lead: komplet danych bez ręcznego szukania
- AI email unikalny per lead (nie generyczny template)
- Śledzenie statusu przez cały lejek sprzedażowy

## Źródła

- Requirements doc: docs/dev-brainstorms/2026-05-18-lead-finder-mvp-requirements.md
- Plan techniczny: docs/plans/2026-05-18-001-feat-lead-finder-mvp-plan.md
