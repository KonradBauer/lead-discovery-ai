# Lead Finder MVP — Checklist zadań

Branch: `feature/lead-finder-mvp`
Ostatnia aktualizacja: 2026-05-18

---

## Faza 1: Fundament ✅

### Unit 1: Project Setup ✅

- [x] Inicjalizacja Next.js 15 (TypeScript, TailwindCSS v4, App Router)
- [x] Instalacja dependencies: `@supabase/supabase-js`, `nodemailer`, `@anthropic-ai/sdk`, `exceljs`, `pino`, `zod`, `p-limit`
- [x] `tsconfig.json` — strict mode, path aliases (`@/*`)
- [x] Stwórz: `.env.local.example` (wszystkie wymagane zmienne, bez wartości)
- [x] Stwórz: `lib/logger.ts` — Pino structured logger
- [x] Stwórz: `lib/errors.ts` — typed AppError class
- [x] Stwórz: `middleware.ts` — ochrona hasłem (cookie `admin_session`, sha256)
- [x] Stwórz: `app/api/auth/route.ts` — login POST + logout DELETE
- [x] Stwórz: `app/login/page.tsx` — formularz logowania
- [x] Stwórz: `app/layout.tsx` — root layout
- [x] Stwórz: `app/page.tsx` — redirect → `/leads`

**Test: [E2E]** Otwórz `/leads` bez logowania → redirect do `/login`
**Test: [E2E]** Wpisz złe hasło → błąd "Nieprawidłowe hasło"
**Test: [E2E]** Wpisz poprawne hasło → redirect do `/leads`
**Test: [E2E]** Po zalogowaniu otwórz `/leads` → brak redirect

**Weryfikacja:** ✅ `npm run build` bez błędów TypeScript
**Weryfikacja:** ✅ Middleware blokuje dostęp do chronionych stron

---

### Unit 2: Database Schema ✅

- [x] Stwórz: `supabase/migrations/001_initial_schema.sql` (tabele searches, leads, email_logs)
- [x] Dodaj UNIQUE constraint `leads(place_id)`
- [x] Dodaj indeksy: `leads(status)`, `leads(performance_grade)`, `leads(city)`, `leads(search_id)`
- [x] Stwórz: `lib/supabase.ts` — lazy service_role client (server-side only)
- [x] Stwórz: `lib/types/database.ts` — TypeScript types matching schema
- [x] Stwórz: `lib/types/lead.ts` — `Lead`, `LeadStatus`, `PerformanceGrade` types + `rowToLead` mapper
- [x] Stwórz: `lib/validators/lead.ts` — Zod schemas
- [x] Stwórz: `lib/utils/grading.ts` — `gradeFromScore`, `gradeLabel`, `gradeColor`
- [x] Stwórz: `lib/types/lead.test.ts` — 16 unit testów ✅

**Test: [Unit]** ✅ `gradeFromScore(95, true)` → `'A'`
**Test: [Unit]** ✅ `gradeFromScore(45, true)` → `'F'`
**Test: [Unit]** ✅ `gradeFromScore(null, false)` → `'N/A'`; `gradeFromScore(null, true)` → `'error'`
**Test: [Unit]** ✅ Zod schema odrzuca `status: 'invalid_value'`
**Test: [Unit]** ✅ Zod schema akceptuje `email: null`

**Weryfikacja:** `npx supabase db push` — wymaga połączonego projektu Supabase
**Weryfikacja:** ✅ `npm run typecheck` bez błędów

---

## Faza 2: Data Pipeline ✅

### Unit 3: Google Maps Discovery API ✅

- [x] Stwórz: `lib/google-maps.ts` — `searchPlaces`, `getPlaceDetails`
- [x] Paginacja: iteracja przez max 3 strony, 2s delay między `next_page_token`
- [x] Rate limit Places Details: 10 concurrent z `p-limit` (w route)
- [x] Zod schema dla `SearchRequest` (już w `lib/validators/lead.ts`)
- [x] Stwórz: `app/api/search/route.ts` — POST endpoint
- [x] Upsert leads z ON CONFLICT(place_id): UPDATE score fields, zachowaj status/notes/email
- [x] Stwórz: `lib/google-maps.test.ts` — unit testy z mock fetch
- [x] Fix: `lib/types/database.ts` — dodano `Relationships: []` + `Views`/`Functions` do schema (wymóg Supabase JS v2)

**Test: [Unit]** ✅ `searchPlaces` z mock API zwraca poprawną tablicę `PlaceBasic[]`
**Test: [Unit]** ✅ Paginacja: mock zwraca `next_page_token` → funkcja wywołuje drugie zapytanie
**Test: [Unit]** ✅ `getPlaceDetails` mapuje response na `PlaceDetails` z nullable `website`
**Test: [Unit]** Upsert: drugi import tego samego `place_id` zachowuje istniejący `status` (wymaga Supabase — weryfikacja manualna)

**Weryfikacja:** POST "elektryk Warszawa" zwraca ≥10 firm
**Weryfikacja:** Leady w Supabase mają poprawne `place_id`, `name`, `website` (lub null)

---

### Unit 4: PageSpeed Qualification (SSE) ✅

- [x] Stwórz: `lib/pagespeed.ts` — `checkUrl(url, strategy)` z AbortController 10s
- [x] `gradeFromScore`, `gradeLabel` już w Unit 2
- [x] Stwórz: `app/api/leads/check-quality/route.ts` — GET SSE endpoint
- [x] SSE events: `progress`, `result`, `error`, `done`
- [x] Sleep 1000ms między każdym PageSpeed call (rate limit)
- [x] Leady bez website → natychmiastowy grade N/A, bez PageSpeed call
- [x] Leady z pagespeed_checked_at < 24h → skip (cache)
- [x] Stwórz: `lib/pagespeed.test.ts`

**Test: [Unit]** ✅ `checkUrl` z mock zwracającym score 0.45 → `{ score: 45, mobileFriendly: false }`
**Test: [Unit]** ✅ `checkUrl` z timeout mock → `{ score: null, mobileFriendly: null }`
**Test: [Unit]** ✅ `gradeFromScore(72)` → `'B'` (w lead.test.ts)
**Test: [Unit]** ✅ `gradeFromScore(null)` (website = null) → `'N/A'` (w lead.test.ts)
**Test: [Unit]** ✅ `gradeFromScore(null)` (PageSpeed error) → `'error'` (w lead.test.ts)
**Test: [E2E]** Otwórz `/search`, kliknij "Sprawdź strony" → pasek postępu aktualizuje się, tabela pokazuje grade dla każdego leadu

**Weryfikacja:** SSE stream emituje eventy sekwencyjnie
**Weryfikacja:** Leady w Supabase mają `performance_score` i `performance_grade` po zakończeniu
**Weryfikacja:** Leady bez strony mają `performance_grade = 'N/A'`

---

## Faza 3: UI + CRM ✅

### Unit 5: Lead Discovery UI ✅

- [x] Stwórz: `app/search/page.tsx` — Server Component wrapper
- [x] Stwórz: `app/search/SearchForm.tsx` — Client Component (formularz Miasto+Branża)
- [x] Stwórz: `app/search/SearchResults.tsx` — Client Component (EventSource consumer)
- [x] EventSource: nasłuchuje `progress`, `result`, `done`
- [x] useEffect cleanup: `return () => eventSource.close()`
- [x] Stwórz: `components/ui/LeadCard.tsx` — karta leadu z grade badge
- [x] Stwórz: `components/ui/GradeBadge.tsx` — kolorowy badge (A=zielony, F=czerwony, N/A=szary)
- [x] Stwórz: `components/ui/ProgressBar.tsx`

**Test: [E2E]** Wpisz "elektryk" + "Warszawa", kliknij "Szukaj" → lista leadów pojawia się, progress bar startuje, grade'y pojawiają się kolejno
**Test: [E2E]** Lead bez strony → od razu pokazuje badge "Brak strony" (N/A), nie czeka na PageSpeed
**Test: [E2E]** Zamknij stronę podczas sprawdzania → EventSource.close() wywoływane (brak błędów w konsoli)

**Weryfikacja:** Lista leadów wyświetla się przed zakończeniem sprawdzania PageSpeed
**Weryfikacja:** Grade badge dla każdego leadu aktualizuje się przez SSE
**Weryfikacja:** Brak memory leak (EventSource cleanup w useEffect)

---

### Unit 6: CRM — Lista i Szczegół Leadu ✅

- [x] Stwórz: `app/api/leads/route.ts` — GET z filtrami (status, grade, city, query, searchId), paginacja 50/page
- [x] Stwórz: `app/api/leads/[id]/route.ts` — PATCH (status, notes, email, email_generated)
- [x] Zod validate PATCH: tylko dozwolone pola, email valid lub null
- [x] Stwórz: `app/leads/page.tsx` — Server Component z searchParams
- [x] Stwórz: `app/leads/LeadsTable.tsx` — Client Component z filtrami → URL searchParams
- [x] Stwórz: `app/leads/[id]/page.tsx` — Lead detail Server Component
- [x] Stwórz: `app/leads/[id]/LeadDetailForm.tsx` — edycja email/notes/status, auto-save on blur
- [x] Przycisk "Wyślij email" disabled gdy lead.email === null (tooltip "Wpisz email kontaktowy")
- [x] Historia wysłanych emaili z `email_logs`

**Test: [Unit]** `PATCH /api/leads/[id]` z `{ status: 'invalid' }` → 400
**Test: [Unit]** `PATCH /api/leads/[id]` z `{ email: 'not-an-email' }` → 400
**Test: [Unit]** `GET /api/leads?grade=F` zwraca tylko leady z grade F
**Test: [E2E]** Otwórz `/leads` → tabela z leadami, filtruj po grade=F → lista się odświeża
**Test: [E2E]** Otwórz `/leads/[id]` → wpisz email, zmień status → zapisuje się bez page reload
**Test: [E2E]** Lead bez emaila → przycisk "Wyślij email" jest disabled z tooltipem

**Weryfikacja:** Filtry działają przez URL searchParams (bookmarkowalne)
**Weryfikacja:** PATCH zachowuje pola które nie zostały przekazane

---

## Faza 4: Outreach

### Unit 7: AI Email Generation ✅

- [x] Stwórz: `lib/claude.ts` — `generateColdEmail(lead)` → `{ subject, body }`
- [x] Model: `claude-haiku-4-5-20251001`, max 400 tokenów
- [x] Prompt w języku polskim, 3 akapity max, 150 słów max
- [x] Prompt zawiera: name, category, city, website (lub info o braku), performance_score, issues
- [x] Parsowanie JSON response z `response.content[0].text`
- [x] Stwórz: `app/api/leads/[id]/generate-email/route.ts` — POST endpoint
- [x] Zapisz do `leads.email_generated` po generacji
- [x] Modyfikuj: `app/leads/[id]/LeadDetailForm.tsx` — sekcja z subject input + body textarea
- [x] Button "Generuj ponownie" — nadpisuje poprzedni pitch
- [x] Stwórz: `lib/claude.test.ts` — unit testy z mock Anthropic SDK

**Test: [Unit]** ✅ `generateColdEmail` z mock Claude zwraca `{ subject, body }` jako string
**Test: [Unit]** ✅ Lead z `website: null` → prompt zawiera "firma nie ma strony internetowej"
**Test: [Unit]** ✅ Lead z `performance_score: 28` → prompt zawiera score 28
**Test: [E2E]** Kliknij "Generuj pitch" → loading state, potem textarea z wygenerowanym emailem
**Test: [E2E]** Edytuj wygenerowany email → po blur auto-save, po odświeżeniu strony treść zachowana

**Weryfikacja:** Generowany email zawiera nazwę firmy i PageSpeed score
**Weryfikacja:** `leads.email_generated` zaktualizowane w Supabase po generacji

---

### Unit 8: Email Sending + Excel Export ✅

- [x] Stwórz: `lib/mailer.ts` — Nodemailer singleton (GMAIL_USER + GMAIL_APP_PASSWORD, port 587)
- [x] `mailer.send(options)` → throws AppError przy SMTP failure
- [x] Stwórz: `app/api/leads/[id]/send-email/route.ts` — POST endpoint
- [x] Validate: lead.email !== null, w przeciwnym razie 400
- [x] INSERT email_logs po wysłaniu
- [x] UPDATE leads.status = 'contacted' (jeśli był 'new')
- [x] Stwórz: `lib/excel.ts` — ExcelJS builder z kolumnami leadów
- [x] Kolumny .xlsx: Nazwa, Adres, Miasto, Branża, Telefon, Email, Strona, Grade, Score, Status, Notatki, Data dodania
- [x] Stwórz: `app/api/leads/export/route.ts` — GET z filtrami → download .xlsx
- [x] `Content-Disposition: attachment; filename="leady-YYYY-MM-DD.xlsx"`
- [x] UI: toast sukcesu po wysłaniu + zmiana statusu w UI
- [x] UI: button "Eksportuj do Excel" na `/leads` z aktualnymi filtrami
- [x] Stwórz: `lib/mailer.test.ts`, `lib/excel.test.ts`

**Test: [Unit]** ✅ `POST /api/leads/[id]/send-email` z lead bez emaila → 400 z jasnym komunikatem
**Test: [Unit]** ✅ `mailer.send` z mock transporter zwraca void bez błędu
**Test: [Unit]** ✅ Excel builder tworzy poprawny Buffer z oczekiwanymi kolumnami
**Test: [Unit]** ✅ Export z filtrem `grade=F` zawiera tylko leady F w arkuszu
**Test: [E2E]** Kliknij "Wyślij email" → loading state, sukces toast, status leadu zmienia się na "Skontaktowany"
**Test: [E2E]** Kliknij "Eksportuj do Excel" → przeglądarka pobiera plik .xlsx

**Weryfikacja:** Email dostarczony do odbiorcy testowego
**Weryfikacja:** `email_logs` ma rekord z treścią i datą wysłania
**Weryfikacja:** Pobrany .xlsx otwiera się w Excel/Google Sheets z poprawnymi kolumnami

---

## Do poprawy po review fazy 4 ✅

- [x] 🔴 [blocking] **lib/mailer.ts:35** — non-null assertion `!` na `GMAIL_USER`; użyj `?? ''`
- [x] 🔴 [blocking] **send-email/route.ts:11-22 + LeadDetailForm.tsx:28-35** — zduplikowana `parseEmailGenerated`; przenieś do `lib/claude.ts`
- [x] 🟠 [important] **lib/mailer.ts:44 + send-email/route.ts:68** — PII w logach: pełny email; zastąp przez domenę `email.split('@')[1]`
- [x] 🟠 [important] **LeadDetailForm.tsx:80** — brak `if (isGenerating) return` w `handleEmailContentBlur`
- [x] 🟠 [important] **lib/mailer.ts** — dodaj `export function _resetTransporter()` dla izolacji testów
- [x] 🟠 [important] **brak pliku** — stwórz `app/api/leads/export/route.test.ts` (plan wymagał testu filtra `grade=F`)
- [x] 🟠 [important] **send-email/route.test.ts** — dodaj test: `email_generated: null` → email z pustym body
- [x] 🟠 [important] **claude.test.ts** — dodaj test: partial JSON z Claude (`{ subject }` bez `body`)
- [x] 🟠 [important] **brak pliku** — stwórz `app/api/leads/[id]/generate-email/route.test.ts` (lead not found, błąd Claude)
- [x] 🟠 [important] **lib/excel.test.ts:74** — zamień `toBeDefined()` na `toBe('F — Słaba')` (asercja precyzyjna)
- [x] 🟠 [important] **export/route.ts:43** — dodaj `isAppError(err)` check w catch (spójność z innymi routes)
- [x] 🟠 [important] **send-email/route.ts:56** — dodaj `{ error }` check po `email_logs.insert` i `logger.warn`
- [x] 🟠 [important] **LeadDetailForm.tsx:61** — dodaj `toast.error(...)` przy błędzie `save()` (spójność z generate/send)
- [x] 🟠 [important] **generate-email/route.ts + send-email/route.ts** — waliduj format UUID `id` przed `.eq('id', id)` (fail fast)
- [x] 🟡 [nit] **LeadsTable.tsx:37-44** — zmiana filtra resetuje `page` do 1
- [x] 🟡 [nit] **export/route.ts** — dodaj `.limit(2000)` + log warn gdy `leads.length >= 2000`
- [x] 🟡 [nit] **send-email/route.test.ts** — test 200-OK sprawdza `body.data.sent === true` i `newStatus`
- [x] 🟡 [nit] **claude.test.ts:69** — zmień `toContain('28')` na `toContain('28/100')` (precyzyjniejsza asercja)

---

## Postęp ogólny

- [x] Faza 1: Fundament (Units 1-2) ✅ — commit 48c2680
- [x] Faza 2: Data Pipeline (Units 3-4) ✅
- [x] Faza 3: UI + CRM (Units 5-6) ✅
- [x] Faza 4: Outreach (Units 7-8) ✅
