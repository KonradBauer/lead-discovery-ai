---
title: "feat: Lead Finder MVP — B2B lead discovery, qualification i email outreach"
type: feat
status: active
date: 2026-05-18
origin: docs/dev-brainstorms/2026-05-18-lead-finder-mvp-requirements.md
---

# feat: Lead Finder MVP

## Przegląd

Budujemy narzędzie dla freelancera web dev do automatycznego znajdowania polskich firm jako potencjalnych klientów na budowę/odświeżenie strony internetowej. Narzędzie: wyszukuje firmy (Google Maps Places API) → kwalifikuje jakość ich stron (PageSpeed Insights API) → przechowuje leady w CRM → generuje spersonalizowane pitche (Claude Haiku) → wysyła email (Gmail SMTP) → eksportuje do Excel.

Stack: Next.js 14+ App Router, Supabase PostgreSQL (service_role), TailwindCSS v4 + shadcn/ui, TypeScript strict, Zod, Pino.

## Ujęcie problemu

Ręczne szukanie firm bez stron lub ze starymi stronami jest żmudne: Google → weryfikacja strony → szukanie kontaktu → pisanie emaila. Narzędzie skraca ten cykl z godzin do minut: jedno zapytanie zwraca 20-60 zakwalifikowanych leadów z twardymi danymi (PageSpeed score, konkretne problemy) oraz gotowym, spersonalizowanym pitchem per lead.

(zob. źródło: docs/dev-brainstorms/2026-05-18-lead-finder-mvp-requirements.md)

## Śledzenie wymagań

- R1. Wyszukiwanie city+industry → Google Maps Places API → lista firm
- R2. Auto-sprawdzenie strony: PageSpeed score mobile+desktop, mobile-friendly
- R3. Firmy bez strony oznaczone "Brak strony" (najwyższy priorytet)
- R4. Dane leadu: nazwa, adres, telefon, URL, PageSpeed score, grade A/B/C/F/N/A
- R5. Filtrowanie/sortowanie: status, grade, miasto, branża
- R6. Generowanie emaila przez Claude Haiku na podstawie danych firmy + problemów PageSpeed
- R7. Edycja wygenerowanego emaila przed wysłaniem
- R8. Wysyłka przez Gmail SMTP z aplikacji
- R9. CRM statusy: Nowy → Skontaktowany → Odpowiedział → Wygrany / Przegrany
- R10. Notatki przy każdym leadzie
- R11. Export przefiltrowanej listy do .xlsx

## Granice scope'u

- Jeden użytkownik — brak Supabase Auth, brak RLS, prosta ochrona hasłem w middleware
- Polska — wolny tekst city+industry, brak dropdown
- Email only — brak SMS, WhatsApp, LinkedIn
- Jedno wysłanie per lead — brak sekwencji follow-up
- Brak open/click tracking
- Brak CEIDG/KRS/LinkedIn scraping

## Kontekst i research

### Decyzje z researchu

**Google Maps Places API:**
- Limit 60 wyników per query (3 strony × 20), `next_page_token` wymaga 2s delay
- Dla 50+ wyników: tiling geograficzny — kilka równoległych zapytań z różnymi terminami/dzielnicami
- `place_id` to unikalny klucz Google per miejsce — używamy jako klucz deduplication

**PageSpeed Insights API:**
- 25,000 calls/dzień, bezpieczne tempo: 1 call/sek
- Brak batchowania — jedno URL per call
- Parsować minimum: `categories.performance.score` × 100 + `loadingExperience.overall_category`
- Cachować w Supabase (24h TTL), unikać re-checku tego samego URL

**Gmail SMTP (Nodemailer):**
- App Password z Google 2FA, zmienne: `GMAIL_USER` + `GMAIL_APP_PASSWORD`
- `nodemailer` musi pozostać server-side only — nie importować w Client Components
- Limit 500 emaili/dzień dla darmowego konta Gmail

**Claude Haiku 4.5:**
- Optymalny model dla prostego cold email generation (~$0.001 per email)
- Prompt musi zawierać konkretne dane: `performanceScore`, `issues[]`, `category`, `city`
- To, nie generyczny template, daje personalizację bez halucynacji

**Supabase service_role pattern:**
- Wszystkie wywołania Supabase z API routes (server-side), z service_role key
- Brak Supabase Auth — osobna ochrona hasłem w Next.js middleware
- `(select auth.uid())` pattern w RLS nie używany — pomijamy RLS dla single-user tool

### Referencje zewnętrzne

- Google Places API Text Search: https://developers.google.com/maps/documentation/places/web-service/text-search
- PageSpeed Insights API: https://developers.google.com/speed/docs/insights/v5/get-started
- Nodemailer Gmail: https://nodemailer.com/usage/using-gmail
- Claude Haiku 4.5 pricing: cheapest Anthropic model dla structured generation tasks

## Kluczowe decyzje techniczne

- **Brak Supabase Auth**: personal tool — prosta ochrona hasłem w Next.js middleware + `ADMIN_PASSWORD` w .env. Service_role key z server-side routes do wszystkich operacji DB. Eliminuje całą warstwę auth/session complexity.

- **SSE dla PageSpeed queue**: zamiast blokującego API route (60 leadów × 1s = 60s, ryzyko timeout), używamy Server-Sent Events. Klient otwiera SSE connection, serwer przetwarza leady jeden po jednym i streamuje wyniki. UX: pasek postępu "Sprawdzanie 12/60".

- **`place_id` jako dedup key**: UNIQUE constraint `(place_id)` w tabeli `leads`. ON CONFLICT: UPDATE `performance_score`, `performance_grade`, zachowaj `status`, `notes`, `email`, `email_generated`. Re-import tego samego leadu odświeża dane, nie niszczy postępu CRM.

- **Email nullable z ręcznym wpisem**: Google Maps nie zwraca emaili firm. Pole `email` w tabeli `leads` jest nullable. Lead detail view zawiera input "Email kontaktowy" — użytkownik wpisuje ręcznie po wejściu na stronę firmy. Przycisk "Wyślij" disabled gdy `email` jest null.

- **Grade thresholds**: A: 90-100, B: 70-89, C: 50-69, F: <50, N/A: brak strony lub błąd PageSpeed. Przechowywane jako enum w DB i jako Zod literal union w kodzie.

- **Haiku 4.5 dla generowania emaili**: wystarczający dla prostego cold email + najniższy koszt. Sonnet nie daje mierzalnie lepszych pitchy dla tego zadania.

- **ExcelJS dla exportu**: lżejsze niż SheetJS, czyste API, aktywnie utrzymywane.

## Otwarte pytania

### Rozwiązane podczas planowania

- **Gmail SMTP vs OAuth**: SMTP z App Password — prostsze dla personal use, OAuth dodaje complexity bez wartości przy jednym użytkowniku
- **PageSpeed timeout**: zapisz lead z `performance_score: null`, `performance_grade: 'error'`, pokaż "Sprawdź ponownie"
- **Dedup key**: `place_id` z Google Maps — naturalny, stabilny, unikalny per miejsce
- **Auth model**: brak Supabase Auth, Next.js middleware password, service_role z server

### Odroczone do implementacji

- Dokładny prompt dla Claude — optymalizować iteracyjnie po pierwszych testach
- Strategia geograficznego tilingu dla dużych miast — zaimplementować jako "Rozszerz wyszukiwanie" button gdy użytkownik potrzebuje >60 wyników
- Timeout wartość dla PageSpeed SSE stream — ustalić empirycznie (proponowane: 10s per URL)

## Implementation Units

```
Faza 1: Fundament
Unit 1: Project Setup
Unit 2: Database Schema

Faza 2: Data Pipeline
Unit 3: Google Maps Discovery API
Unit 4: PageSpeed Qualification (SSE)

Faza 3: UI + CRM
Unit 5: Lead Discovery UI
Unit 6: CRM — Lista i Szczegół Leadu

Faza 4: Outreach
Unit 7: AI Email Generation
Unit 8: Email Sending + Excel Export
```

---

- [ ] **Unit 1: Project Setup**

**Cel:** Inicjalizacja projektu ze wszystkimi zależnościami, konfiguracją TypeScript strict, ochroną hasłem i strukturą katalogów.

**Wymagania:** Prerequisite dla wszystkich pozostałych unitów.

**Zależności:** Brak.

**Pliki:**
- Stwórz: `package.json`, `tsconfig.json`, `next.config.ts`
- Stwórz: `.env.local.example` (nie `.env.local` — secrets nie w repozytorium)
- Stwórz: `middleware.ts` — ochrona hasłem
- Stwórz: `app/login/page.tsx` — formularz logowania
- Stwórz: `app/layout.tsx`, `app/page.tsx` (redirect → `/leads`)
- Stwórz: `lib/logger.ts` — pino structured logger
- Stwórz: `lib/errors.ts` — typed AppError class

**Podejście:**
- `npx create-next-app` z TypeScript, TailwindCSS, App Router, src/ off
- Zainstalować: `@supabase/supabase-js`, `nodemailer`, `@anthropic-ai/sdk`, `exceljs`, `pino`, `zod`, `p-limit`
- shadcn/ui init z TailwindCSS v4
- `tsconfig.json`: `"strict": true`, `"paths": { "@/*": ["./*"] }`
- Middleware: sprawdza cookie `admin_session`, jeśli brak → redirect do `/login`; `/login` i `/api/auth/*` są exclude z middleware
- Login API route: porównuje hasło z `ADMIN_PASSWORD` env var, ustawia `admin_session` cookie (httpOnly, sameSite=strict, 30-day expiry)
- `.env.local.example`: `GOOGLE_MAPS_API_KEY`, `GOOGLE_PAGESPEED_API_KEY`, `ANTHROPIC_API_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`

**Wzorce do naśladowania:**
- `.claude/skills/tailwind-react-guidelines/` — shadcn/ui setup, TailwindCSS v4
- `.claude/skills/supabase-dev-guidelines/` — Supabase client initialization

**Scenariusze testowe:**
- [E2E] Otwórz `/leads` bez logowania → redirect do `/login`
- [E2E] Wpisz złe hasło → błąd "Nieprawidłowe hasło"
- [E2E] Wpisz poprawne hasło → redirect do `/leads`
- [E2E] Po zalogowaniu otwórz `/leads` → brak redirect

**Weryfikacja:**
- `npm run build` bez błędów TypeScript
- Middleware blokuje dostęp do chronionych stron

---

- [ ] **Unit 2: Database Schema**

**Cel:** Schemat Supabase z tabelami `searches`, `leads`, `email_logs` oraz TypeScript types.

**Wymagania:** R1, R2, R4, R9, R10.

**Zależności:** Unit 1.

**Pliki:**
- Stwórz: `supabase/migrations/001_initial_schema.sql`
- Stwórz: `lib/supabase.ts` — server-side client (service_role)
- Stwórz: `lib/types/database.ts` — TypeScript types matching schema
- Stwórz: `lib/types/lead.ts` — domain types (Lead, LeadStatus, PerformanceGrade)
- Stwórz: `lib/validators/lead.ts` — Zod schemas
- Test: `lib/types/lead.test.ts`

**Podejście:**

Schema SQL:
```
searches:
  id uuid PK
  query text NOT NULL          -- "elektryk"
  location text NOT NULL       -- "Warszawa"
  results_count int
  created_at timestamptz

leads:
  id uuid PK
  search_id uuid FK searches
  place_id text UNIQUE NOT NULL  -- Google place_id, dedup key
  name text NOT NULL
  address text
  phone text
  website text                 -- null = brak strony
  email text                   -- null = do ręcznego wpisania
  category text
  city text
  performance_score int        -- null = nie sprawdzono / błąd
  performance_score_mobile int
  performance_grade text       -- 'A'|'B'|'C'|'F'|'N/A'|'error'
  mobile_friendly boolean
  pagespeed_checked_at timestamptz
  email_generated text
  status text DEFAULT 'new'    -- 'new'|'contacted'|'replied'|'won'|'lost'
  notes text
  created_at timestamptz

email_logs:
  id uuid PK
  lead_id uuid FK leads
  subject text
  body text
  recipient_email text
  sent_at timestamptz
```

UNIQUE constraint: `leads(place_id)`
Indeksy: `leads(status)`, `leads(performance_grade)`, `leads(city)`, `leads(search_id)`

`PerformanceGrade` type: `'A' | 'B' | 'C' | 'F' | 'N/A' | 'error'`
`LeadStatus` type: `'new' | 'contacted' | 'replied' | 'won' | 'lost'`

Grade thresholds (w `lib/utils/grading.ts`):
- A: score >= 90
- B: score >= 70
- C: score >= 50
- F: score < 50
- N/A: brak strony (website === null)
- error: PageSpeed call failed

Supabase client w `lib/supabase.ts` — `createClient` z `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, eksportowany jako singleton, używany wyłącznie w server-side code (API routes, Server Components).

**Wzorce do naśladowania:**
- `.claude/skills/supabase-dev-guidelines/resources/database-patterns.md`

**Scenariusze testowe:**
- [Unit] `gradeFromScore(95)` → `'A'`
- [Unit] `gradeFromScore(45)` → `'F'`
- [Unit] `gradeFromScore(null)` → `'N/A'` gdy no website, `'error'` gdy błąd
- [Unit] Zod schema odrzuca `status: 'invalid_value'`
- [Unit] Zod schema akceptuje `website: null`

**Weryfikacja:**
- `npx supabase db push` bez błędów
- `npm run typecheck` bez błędów po wygenerowaniu types

---

- [ ] **Unit 3: Google Maps Discovery API**

**Cel:** Server-side API route wyszukujący firmy przez Google Maps Places API, obsługujący paginację i zapisujący leady do Supabase z deduplication.

**Wymagania:** R1, R3.

**Zależności:** Unit 2.

**Pliki:**
- Stwórz: `app/api/search/route.ts` — POST endpoint
- Stwórz: `lib/google-maps.ts` — klient Places API
- Stwórz: `lib/validators/search.ts` — Zod schema dla request body
- Test: `lib/google-maps.test.ts`

**Podejście:**

`POST /api/search` body: `{ query: string, location: string }`

Flow:
1. Zod validate input
2. Stwórz rekord w `searches`
3. Call `googleMaps.searchPlaces(query, location)` — iteruje przez max 3 strony (`next_page_token`, 2s delay między stronami)
4. Dla każdego miejsca: call `googleMaps.getPlaceDetails(place_id)` — pobiera `website`, `formatted_phone_number`, `vicinity`
5. Upsert do `leads`: ON CONFLICT(place_id) UPDATE performance fields, zachowaj `status`, `notes`, `email`, `email_generated`
6. Zwróć `{ searchId, leads: Lead[] }`

`lib/google-maps.ts` eksportuje:
- `searchPlaces(query, location)` → `PlaceSearchResult[]`
- `getPlaceDetails(placeId)` → `PlaceDetails`

Rate limiting: Places Details — nie ma twardego limitu per-second, ale throttle do 10 concurrent requests z `p-limit`.

Response structure z Places Details: `name`, `place_id`, `website`, `formatted_phone_number`, `vicinity`, `types[0]` (jako category).

Zod schema: `SearchRequest = { query: z.string().min(2).max(100), location: z.string().min(2).max(100) }`

Error handling:
- Google API error (invalid key, quota exceeded) → `AppError` z code `GOOGLE_API_ERROR`
- Timeout (15s per request) → log + skip miejsce, kontynuuj

**Wzorce do naśladowania:**
- Coding rules: funkcje max 50 linii, nesting max 2 poziomy
- Zod validation na granicy API (wejście i wyjście)

**Scenariusze testowe:**
- [Unit] `searchPlaces` z mockiem Google API zwraca poprawną tablicę `PlaceSearchResult`
- [Unit] Paginacja: mock zwraca `next_page_token` → funkcja wykonuje drugie zapytanie po 2s
- [Unit] `getPlaceDetails` mapuje response na `PlaceDetails` z nullable `website`
- [Unit] Upsert: drugi import tego samego `place_id` zachowuje istniejący `status`

**Weryfikacja:**
- POST na `/api/search` z "elektryk Warszawa" zwraca ≥10 firm
- Leady w Supabase mają poprawne `place_id`, `name`, `website` (lub null)

---

- [ ] **Unit 4: PageSpeed Qualification (SSE)**

**Cel:** Server-Sent Events endpoint sprawdzający jakość stron dla listy leadów, strumieniujący wyniki do klienta jeden po jednym.

**Wymagania:** R2, R3, R4.

**Zależności:** Unit 3.

**Pliki:**
- Stwórz: `app/api/leads/check-quality/route.ts` — GET endpoint (SSE)
- Stwórz: `lib/pagespeed.ts` — klient PageSpeed Insights API
- Stwórz: `lib/utils/grading.ts` — `gradeFromScore`, `gradeLabel` functions
- Test: `lib/pagespeed.test.ts`, `lib/utils/grading.test.ts`

**Podejście:**

`GET /api/leads/check-quality?searchId=xxx`

Zwraca `text/event-stream`. Format zdarzeń:
```
event: progress
data: { "leadId": "...", "current": 5, "total": 60 }

event: result
data: { "leadId": "...", "performanceScore": 34, "grade": "F", "mobileFriendly": false }

event: error
data: { "leadId": "...", "error": "timeout" }

event: done
data: { "checked": 60, "errors": 3 }
```

Flow:
1. Pobierz wszystkie leads dla `searchId` gdzie `website IS NOT NULL` i `pagespeed_checked_at IS NULL` (lub starsze niż 24h)
2. Emit `event: progress` ze wszystkimi leadami do sprawdzenia (total count)
3. Dla każdego leadu z `website`:
   - Call PageSpeed API (mobile strategy) z timeout 10s
   - Sleep 1000ms (rate limit)
   - Wylicz grade z `gradeFromScore`
   - UPDATE lead w Supabase
   - Emit `event: result`
4. Dla leadów bez `website`: UPDATE grade = 'N/A', emit `event: result`
5. Emit `event: done`

`lib/pagespeed.ts`:
- `checkUrl(url, strategy: 'mobile' | 'desktop')` → `{ score: number | null, mobileFriendly: boolean }`
- Parsuje: `lighthouseResult.categories.performance.score * 100`
- Timeout: `AbortController` z 10s
- On error/timeout: zwróć `{ score: null, mobileFriendly: null }`

Sprawdzamy tylko mobile strategy (wystarczy dla MVP — mobile score jest zazwyczaj gorszy i bardziej przekonujący w pitchu).

**Scenariusze testowe:**
- [Unit] `checkUrl` z mockiem zwracającym score 0.45 → `{ score: 45, mobileFriendly: false }`
- [Unit] `checkUrl` z timeout mock → `{ score: null, mobileFriendly: null }`
- [Unit] `gradeFromScore(72)` → `'B'`
- [Unit] `gradeFromScore(null)` (website = null) → `'N/A'`
- [Unit] `gradeFromScore(null)` (PageSpeed error) → `'error'`
- [E2E] Po wyszukaniu: otwórz `/search`, kliknij "Sprawdź strony" → pasek postępu aktualizuje się, po zakończeniu tabela pokazuje grade dla każdego leadu

**Weryfikacja:**
- SSE stream emituje eventy sekwencyjnie
- Leady w Supabase mają `performance_score` i `performance_grade` po zakończeniu
- Leady bez strony mają `performance_grade = 'N/A'`

---

- [ ] **Unit 5: Lead Discovery UI**

**Cel:** Strona wyszukiwania z formularzem city+industry, listą wyników w czasie rzeczywistym (SSE progress) i zapisem do CRM.

**Wymagania:** R1, R2, R3, R4.

**Zależności:** Unit 3, Unit 4.

**Pliki:**
- Stwórz: `app/search/page.tsx` — Search page (Server Component wrapper)
- Stwórz: `app/search/SearchForm.tsx` — Client Component
- Stwórz: `app/search/SearchResults.tsx` — Client Component (SSE consumer)
- Stwórz: `components/ui/LeadCard.tsx` — card z danymi leadu + grade badge
- Stwórz: `components/ui/GradeBadge.tsx` — kolorowy badge (A=zielony, F=czerwony, N/A=szary)
- Stwórz: `components/ui/ProgressBar.tsx`

**Podejście:**

`SearchForm`: formularz z dwoma polami (Miasto, Branża), submit wywołuje `POST /api/search`, po sukcesie przekazuje `searchId` do `SearchResults`.

`SearchResults` — Client Component:
1. Wyświetla natychmiast listę leadów z `POST /api/search` response (bez grade)
2. Automatycznie startuje SSE connection do `GET /api/leads/check-quality?searchId=xxx`
3. Nasłuchuje `event: result` → aktualizuje grade w lokalnym state per leadId
4. `event: progress` → aktualizuje `ProgressBar`
5. `event: done` → ukrywa progress bar, wyświetla podsumowanie

`LeadCard` pokazuje:
- Nazwa firmy + adres
- Telefon (jeśli jest)
- URL strony (link, lub "Brak strony" badge)
- `GradeBadge` (spinner podczas sprawdzania, potem grade)
- Button "Przejdź do leadu" → `/leads/[id]`

Cleanup: `useEffect` zwraca `() => eventSource.close()` (zgodnie z coding rules: AbortController/EventSource cleanup obowiązkowy).

**Wzorce do naśladowania:**
- `.claude/skills/tailwind-react-guidelines/resources/loading-and-error-states.md` — stany ładowania
- `.claude/skills/ux-ui-guidelines/resources/patterns.md`

**Scenariusze testowe:**
- [E2E] Wpisz "elektryk" + "Warszawa", kliknij "Szukaj" → lista leadów pojawia się, progress bar startuje, grade'y pojawiają się kolejno
- [E2E] Lead bez strony → od razu pokazuje badge "Brak strony" (N/A), nie czeka na PageSpeed
- [E2E] Zamknij stronę podczas sprawdzania → EventSource.close() wywoływane

**Weryfikacja:**
- Lista leadów wyświetla się przed zakończeniem sprawdzania PageSpeed
- Grade badge dla każdego leadu aktualizuje się przez SSE
- Brak memory leak (EventSource cleanup w useEffect)

---

- [ ] **Unit 6: CRM — Lista i Szczegół Leadu**

**Cel:** Widok listy leadów z filtrami/sortowaniem, widok szczegółowy z edycją statusu, emaila, notatek.

**Wymagania:** R4, R5, R9, R10.

**Zależności:** Unit 2, Unit 5.

**Pliki:**
- Stwórz: `app/leads/page.tsx` — CRM lista (Server Component z searchParams)
- Stwórz: `app/leads/LeadsTable.tsx` — Client Component (tabela z filtrami)
- Stwórz: `app/leads/[id]/page.tsx` — Lead detail page (Server Component)
- Stwórz: `app/leads/[id]/LeadDetailForm.tsx` — Client Component (edycja)
- Stwórz: `app/api/leads/[id]/route.ts` — PATCH endpoint (update lead)
- Stwórz: `app/api/leads/route.ts` — GET endpoint (lista z filtrami)

**Podejście:**

`GET /api/leads?status=new&grade=F&city=Warszawa&sort=grade_asc` — paginowany endpoint, limit 50 per page.

`LeadsTable` — filtry jako controlled inputs → aktualizują URL searchParams → strona re-renderuje z nowymi danymi (Server Component pattern).

Filtry:
- Status: multiselect (Nowy, Skontaktowany, Odpowiedział, Wygrany, Przegrany)
- Grade: multiselect (A, B, C, F, N/A)
- Miasto: text input
- Branża: text input

Tabela kolumny: Nazwa, Miasto, Branża, Strona, Grade badge, Status badge, Telefon, Akcje (Przejdź).

`/leads/[id]`:
- Wszystkie dane leadu
- Edytowalne pola (inline form, auto-save on blur): Email kontaktowy, Notatki
- Status dropdown (Nowy → Skontaktowany → ...)
- Sekcja "Email" z przyciskami "Generuj pitch" i "Wyślij email"
- Historia wysłanych emaili (z `email_logs`)

`PATCH /api/leads/[id]` body: partial Lead — aktualizuje `status`, `notes`, `email`, `email_generated`.
Zod validate: tylko dozwolone pola, `email` musi być valid email lub null.

**Scenariusze testowe:**
- [Unit] `PATCH /api/leads/[id]` z `{ status: 'invalid' }` → 400
- [Unit] `PATCH /api/leads/[id]` z `{ email: 'not-an-email' }` → 400
- [Unit] `GET /api/leads?grade=F` zwraca tylko leady z grade F
- [E2E] Otwórz `/leads` → tabela z leadami, filtruj po grade=F → lista się odświeża
- [E2E] Otwórz `/leads/[id]` → wpisz email, zmień status → zapisuje się bez page reload
- [E2E] Lead bez emaila → przycisk "Wyślij email" jest disabled z tooltipem "Wpisz email kontaktowy"

**Weryfikacja:**
- Filtry działy przez URL searchParams (bookmarkowalne, shareable)
- PATCH zachowuje pola które nie zostały przekazane

---

- [ ] **Unit 7: AI Email Generation**

**Cel:** API route generujący spersonalizowany cold email pitch przez Claude Haiku, z edytowalnym textareą w UI.

**Wymagania:** R6, R7.

**Zależności:** Unit 6.

**Pliki:**
- Stwórz: `app/api/leads/[id]/generate-email/route.ts` — POST endpoint
- Stwórz: `lib/claude.ts` — Anthropic SDK klient + prompt builder
- Modyfikuj: `app/leads/[id]/LeadDetailForm.tsx` — sekcja generowania emaila
- Test: `lib/claude.test.ts`

**Podejście:**

`POST /api/leads/[id]/generate-email` — pobiera lead z Supabase, wywołuje Claude, zapisuje wygenerowany email do `leads.email_generated`, zwraca `{ subject: string, body: string }`.

`lib/claude.ts`:
- `generateColdEmail(lead: Lead)` → `{ subject: string, body: string }`
- Model: `claude-haiku-4-5-20251001`
- Max tokens: 400
- Prompt structure:

Prompt structure (w `lib/claude.ts`):
- System: "Jesteś specjalistą od cold email outreach dla agencji web design. Piszesz krótkie, konkretne emaile po polsku."
- User: zawiera dane firmy — nazwa, branża, miasto, URL strony (lub info o braku), `performance_score`, konkretne problemy (wolna strona mobilna, brak responsywności), prośba o: 3 akapity max, 150 słów max, bez subject line w body

Zwróć JSON: `{ subject: string, body: string }` — parsuj z `response.content[0].text`.

UI w `LeadDetailForm`:
- Button "Generuj pitch" → POST generate-email → loading state
- Po odpowiedzi: `subject` input (edytowalny) + `body` textarea (edytowalny)
- Zmiany zapisywane auto-save do `leads.email_generated` przez PATCH
- Button "Generuj ponownie" (nadpisuje poprzedni pitch)

Prompt caching: nie potrzebny dla prostych 150-słownych emaili.

**Wzorce do naśladowania:**
- `.claude/skills/tailwind-react-guidelines/resources/forms.md` — textarea, auto-resize
- Coding rules: typed errors, nie łap generic Error

**Scenariusze testowe:**
- [Unit] `generateColdEmail` z mockiem Claude zwraca `{ subject, body }` jako string
- [Unit] Lead z `website: null` → prompt zawiera "firma nie ma strony internetowej"
- [Unit] Lead z `performance_score: 28` → prompt zawiera score 28
- [E2E] Kliknij "Generuj pitch" → loading state, potem textarea z wygenerowanym emailem
- [E2E] Edytuj wygenerowany email → po blur auto-save, po odświeżeniu strony treść zachowana

**Weryfikacja:**
- Generowany email zawiera nazwę firmy i score w treści
- `leads.email_generated` zaktualizowane w Supabase po generacji

---

- [ ] **Unit 8: Email Sending + Excel Export**

**Cel:** Wysyłka emaila przez Gmail SMTP, logowanie w `email_logs`, aktualizacja statusu leadu; export przefiltrowanej listy do .xlsx.

**Wymagania:** R8, R11.

**Zależności:** Unit 7.

**Pliki:**
- Stwórz: `app/api/leads/[id]/send-email/route.ts` — POST endpoint
- Stwórz: `app/api/leads/export/route.ts` — GET endpoint (Excel download)
- Stwórz: `lib/mailer.ts` — Nodemailer transporter singleton
- Stwórz: `lib/excel.ts` — ExcelJS export builder
- Test: `lib/mailer.test.ts`, `lib/excel.test.ts`

**Podejście:**

`POST /api/leads/[id]/send-email` body: `{ subject: string, body: string }`
1. Pobierz lead — sprawdź że `email` nie jest null, w przeciwnym razie 400
2. Wyślij przez `mailer.send({ to, subject, html: body })`
3. INSERT do `email_logs`
4. UPDATE `leads.status = 'contacted'` (jeśli status był 'new')
5. Zwróć `{ ok: true, sentAt: string }`

`lib/mailer.ts`:
- `createTransport` z `GMAIL_USER` + `GMAIL_APP_PASSWORD`, port 587, STARTTLS
- Singleton — tworzyć raz, reużywać (koszt połączenia)
- `send(options: MailOptions)` → `void` — throws `AppError` przy failurze SMTP

`GET /api/leads/export?status=new&grade=F&city=Warszawa`
- Akceptuje te same query params co lista leadów
- Pobiera wszystkie pasujące leady (bez paginacji — max 1000 per query)
- Buduje `.xlsx` przez ExcelJS:
  - Kolumny: Nazwa, Adres, Miasto, Branża, Telefon, Email, Strona, Grade, Score, Status, Notatki, Data dodania
  - Wiersz nagłówkowy pogrubiony
  - Kolumny auto-width
- Zwraca `Response` z `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- `Content-Disposition: attachment; filename="leady-YYYY-MM-DD.xlsx"`

UI: Button "Eksportuj do Excel" na stronie `/leads` — wywołuje GET z aktualnymi filtrami, przeglądarka pobiera plik.

**Wzorce do naśladowania:**
- Coding rules: nie importuj `nodemailer` w Client Components — tylko server-side
- `.claude/skills/security/resources/auth-security-patterns.md` — nie loguj credentiali

**Scenariusze testowe:**
- [Unit] `POST /api/leads/[id]/send-email` z lead bez emaila → 400 z jasnym komunikatem
- [Unit] `mailer.send` z mockiem transporter zwraca void bez błędu
- [Unit] Excel builder tworzy poprawny Buffer z oczekiwanymi kolumnami
- [Unit] Export z filtrem `grade=F` zawiera tylko leady F w arkuszu
- [E2E] Kliknij "Wyślij email" → loading state, sukces toast, status leadu zmienia się na "Skontaktowany"
- [E2E] Kliknij "Eksportuj do Excel" → przeglądarka pobiera plik .xlsx

**Weryfikacja:**
- Email dostarczony do odbiorcy testowego
- `email_logs` ma rekord z treścią i datą wysłania
- Pobrany .xlsx otwiera się w Excel/Google Sheets z poprawnymi kolumnami

---

## Wpływ systemowy

- **Przepływ danych**: `searches` → `leads` (1:n) → `email_logs` (1:n). `place_id` jako zewnętrzny klucz integracyjny z Google Maps.
- **SSE lifecycle**: EventSource musi być zamknięty przez cleanup w `useEffect`. Serwer musi obsługiwać wcześniejsze zamknięcie połączenia (klient odświeżył stronę) bez crash.
- **Rate limiting na API routes**: każdy route który wywołuje zewnętrzne API powinien mieć rate limiting (coding rules R9). Dla personal tool: prosty counter w pamięci lub `p-limit` w obrębie jednego request.
- **Service_role key**: nigdy nie eksponować w Client Components ani w odpowiedziach API. Tylko `lib/supabase.ts` importuje ten klucz, tylko z server-side code.
- **PageSpeed timeout propagacja**: jeśli SSE stream zostanie przerwany przez timeout serwera (Vercel default 60s), leady które nie zostały sprawdzone pozostają z `performance_grade = null`. UI powinno umożliwiać retry ("Sprawdź niezweryfikowane").

## Ryzyka i zależności

- **Vercel timeout dla SSE**: domyślny limit 60s może przerwać stream dla >60 leadów. Mitygacja: uruchomić na własnym serwerze lub Vercel Pro (300s limit), lub podzielić na chunki po 30 leadów.
- **Google Maps Places API cost**: Places Details to $0.017 per request. 60 firm = ~$1. Przy codziennym użyciu: ~$30/mies. Mitygacja: cache `place_id` → nie re-fetch Details dla znanych miejsc.
- **PageSpeed API niedostępność**: zewnętrzny serwis Google może być niedostępny. Mitygacja: `performance_grade: 'error'` + retry button, nie blokuje reszty flow.
- **Gmail App Password**: Google może wymagać re-generacji App Password przy zmianach bezpieczeństwa konta. Mitygacja: jasny komunikat błędu 535 SMTP → "Sprawdź App Password w ustawieniach Google".

## Źródła i referencje

- **Dokument źródłowy:** [docs/dev-brainstorms/2026-05-18-lead-finder-mvp-requirements.md](../dev-brainstorms/2026-05-18-lead-finder-mvp-requirements.md)
- Google Places API Text Search: https://developers.google.com/maps/documentation/places/web-service/text-search
- PageSpeed Insights API: https://developers.google.com/speed/docs/insights/v5/get-started
- Nodemailer Gmail: https://nodemailer.com/usage/using-gmail
- Supabase patterns: `.claude/skills/supabase-dev-guidelines/`
- Coding rules: `.claude/rules/coding-rules.md`