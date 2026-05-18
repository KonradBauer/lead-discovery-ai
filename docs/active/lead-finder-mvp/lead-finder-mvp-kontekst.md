# Lead Finder MVP — Kontekst techniczny

Branch: `feature/lead-finder-mvp`
Ostatnia aktualizacja: 2026-05-18 (Poprawki po review fazy 4)

## Stack techniczny

| Warstwa | Technologia | Uwaga |
|---------|-------------|-------|
| Frontend | Next.js 14+ App Router | Server Components + Client Components |
| UI | TailwindCSS v4 + shadcn/ui | |
| Baza danych | Supabase PostgreSQL | service_role key, brak RLS |
| Auth | Next.js middleware + cookie | `ADMIN_PASSWORD` env var, brak Supabase Auth |
| AI | Claude Haiku 4.5 (`claude-haiku-4-5-20251001`) | cold email generation |
| Lead source | Google Maps Places API (Text Search) | |
| Kwalifikacja | PageSpeed Insights API | mobile strategy only |
| Email | Nodemailer + Gmail SMTP | App Password, port 587 STARTTLS |
| Export | ExcelJS | |
| Logging | Pino (structured JSON) | |
| Validation | Zod | na wszystkich granicach API |
| Type safety | TypeScript strict | `"strict": true` w tsconfig |

## Zmienne środowiskowe (`.env.local`)

```
GOOGLE_MAPS_API_KEY=          # Google Cloud, Places API + Text Search enabled
GOOGLE_PAGESPEED_API_KEY=     # Google Cloud, PageSpeed Insights API
ANTHROPIC_API_KEY=            # Anthropic console
GMAIL_USER=                   # twoj@gmail.com
GMAIL_APP_PASSWORD=           # 16-char App Password z Google Security
SUPABASE_URL=                 # https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=    # service_role (nie anon key!)
ADMIN_PASSWORD=               # dowolne hasło dostępu do aplikacji
```

## Schemat bazy danych

### Tabela `searches`
```
id uuid PK
query text NOT NULL          -- np. "elektryk"
location text NOT NULL       -- np. "Warszawa"
results_count int
created_at timestamptz
```

### Tabela `leads`
```
id uuid PK
search_id uuid FK searches
place_id text UNIQUE NOT NULL   -- Google place_id (klucz deduplication)
name text NOT NULL
address text
phone text
website text                    -- NULL = brak strony
email text                      -- NULL = do ręcznego wpisania
category text
city text
performance_score int           -- NULL = nie sprawdzono / błąd
performance_score_mobile int
performance_grade text          -- 'A'|'B'|'C'|'F'|'N/A'|'error'
mobile_friendly boolean
pagespeed_checked_at timestamptz
email_generated text
status text DEFAULT 'new'       -- 'new'|'contacted'|'replied'|'won'|'lost'
notes text
created_at timestamptz
```

### Tabela `email_logs`
```
id uuid PK
lead_id uuid FK leads
subject text
body text
recipient_email text
sent_at timestamptz
```

**Indeksy:** `leads(status)`, `leads(performance_grade)`, `leads(city)`, `leads(search_id)`

## Kluczowe decyzje techniczne

### 1. Brak Supabase Auth
Personal tool dla jednego użytkownika. Prosta ochrona hasłem w Next.js middleware sprawdza cookie `admin_session`. Supabase używany przez service_role key z server-side API routes tylko. Eliminuje całą warstwę auth complexity.

### 2. SSE dla PageSpeed streaming
Sprawdzenie 60 stron @ 1/sek = 60s. Blokujący API route = ryzyko timeout. Server-Sent Events: klient otwiera `EventSource`, serwer emituje `progress` → `result` × n → `done`. UI shows real-time progress. EventSource.close() obowiązkowy w useEffect cleanup.

### 3. `place_id` jako klucz deduplication
Google Maps `place_id` jest stabilny i unikalny per fizyczne miejsce. UNIQUE constraint na kolumnie. ON CONFLICT: UPDATE performance fields, zachowaj `status`, `notes`, `email`, `email_generated`. Re-import nie niszczy postępu CRM.

### 4. Email nullable z ręcznym wpisem
Google Places API nie zwraca emaili firm. Pole `email` nullable. Lead detail view: input "Email kontaktowy" z auto-save. Przycisk "Wyślij email" disabled gdy email === null.

### 5. Grade thresholds (PageSpeed score)
- A: score ≥ 90
- B: score ≥ 70
- C: score ≥ 50
- F: score < 50
- N/A: brak strony (website === null)
- error: PageSpeed call failed/timeout

### 6. Haiku 4.5 dla AI generation
~$0.001 per email. Sonnet nie daje mierzalnie lepszych cold pitchy. Model: `claude-haiku-4-5-20251001`.

## Kluczowe pliki źródłowe (po implementacji)

```
middleware.ts                          -- password auth check
lib/supabase.ts                        -- Supabase service_role singleton
lib/logger.ts                          -- Pino logger
lib/errors.ts                          -- AppError typed class
lib/google-maps.ts                     -- Places API klient
lib/pagespeed.ts                       -- PageSpeed API klient
lib/claude.ts                          -- Anthropic SDK + prompt builder
lib/mailer.ts                          -- Nodemailer singleton
lib/excel.ts                           -- ExcelJS export
lib/utils/grading.ts                   -- gradeFromScore + gradeLabel
lib/types/lead.ts                      -- Lead, LeadStatus, PerformanceGrade
lib/validators/lead.ts                 -- Zod schemas
supabase/migrations/001_initial_schema.sql

app/api/auth/route.ts                  -- login/logout
app/api/search/route.ts                -- POST search
app/api/leads/route.ts                 -- GET lista leadów
app/api/leads/check-quality/route.ts   -- GET SSE PageSpeed stream
app/api/leads/export/route.ts          -- GET Excel download
app/api/leads/[id]/route.ts            -- PATCH update lead
app/api/leads/[id]/generate-email/route.ts  -- POST Claude generation
app/api/leads/[id]/send-email/route.ts      -- POST Gmail send

app/login/page.tsx
app/search/page.tsx
app/search/SearchForm.tsx
app/search/SearchResults.tsx
app/leads/page.tsx
app/leads/LeadsTable.tsx
app/leads/[id]/page.tsx
app/leads/[id]/LeadDetailForm.tsx

components/ui/LeadCard.tsx
components/ui/GradeBadge.tsx
components/ui/ProgressBar.tsx
```

## Ograniczenia zewnętrznych API

| API | Limit | Uwaga |
|-----|-------|-------|
| Google Maps Places | 60 wyników max per query | 3 strony × 20, next_page_token wymaga 2s delay |
| Google Places Details | brak twardego limitu/sek | throttle do 10 concurrent (p-limit) |
| PageSpeed Insights | 25,000/dzień, 1/sek safe | brak batchowania, AbortController 10s timeout |
| Gmail SMTP | 500 emaili/dzień | App Password, port 587 STARTTLS |
| Claude Haiku | brak relevant limitu | ~$0.001 per email, max 400 tokenów |

## Zależności między unitami

```
Unit 1 (Setup) ──→ Unit 2 (Schema)
Unit 2 ──→ Unit 3 (Google Maps API)
Unit 3 ──→ Unit 4 (PageSpeed SSE)
Unit 3 + Unit 4 ──→ Unit 5 (Search UI)
Unit 2 + Unit 5 ──→ Unit 6 (CRM)
Unit 6 ──→ Unit 7 (AI Email)
Unit 7 ──→ Unit 8 (Send + Export)
```

## Reguły kodowania (z .claude/rules/coding-rules.md)

Kluczowe ograniczenia wpływające na implementację:
- Plik max 300 linii → modularyzacja wymagana (np. `lib/google-maps.ts` split na sub-moduły jeśli >300 linii)
- Funkcja max 50 linii, nesting max 2 poziomy
- Zero `any` w TypeScript — `unknown` + type guards lub explicit interface
- Structured logging (Pino) — nie `console.log` w produkcji
- Typed errors — `throw new AppError(...)`, nie `throw "string"`
- Rate limiting na każdym public endpoint
- `nodemailer` TYLKO server-side — nigdy importować w Client Components

## Review Fazy 4 (2026-05-18)

Code review przeprowadzony przez 5 agentów (security, performance, architecture, coverage, E2E).
Pełny raport: `docs/active/lead-finder-mvp/review-faza-4.md`

**Wynik:** ⛔ WYMAGA POPRAWEK — 2×P1, 12×P2, 11×P3, E2E 4/4 passed

**Kluczowe wnioski:**
- P1: `parseEmailGenerated` zduplikowana w `route.ts` i `LeadDetailForm` — przenieść do `lib/claude.ts`
- P1: Non-null assertion `!` w `mailer.ts:35` — niezgodność z coding rules
- P2: PII (email adresy) w structured logs
- P2: Race condition w `handleEmailContentBlur` podczas `isGenerating`
- P2: Brak test files dla `export/route.ts` i `generate-email/route.ts`
- P2: Słaba asercja `toBeDefined()` w `excel.test.ts`

---

## Zmiany — Poprawki po review fazy 4 (2026-05-18)

### P1 — Blokujące

- `lib/claude.ts`: dodano export `parseEmailGenerated(raw)` — eliminuje duplikację między `send-email/route.ts` i `LeadDetailForm.tsx`
- `lib/mailer.ts`: usunięto non-null assertion `!` → `GMAIL_USER ?? ''`; dodano `export function _resetTransporter()` do izolacji testów

### P2 — Ważne

- `lib/mailer.ts`: log PII fix — `to: options.to` → `toDomain: options.to.split('@')[1]` (RODO)
- `app/api/leads/[id]/send-email/route.ts`: log PII fix analogiczny; import `parseEmailGenerated` z `lib/claude.ts`; UUID validation (early 404); error check po `email_logs.insert`
- `app/api/leads/[id]/generate-email/route.ts`: UUID validation dodana
- `app/api/leads/export/route.ts`: `.limit(2000)` na zapytaniu Supabase; `logger.warn` przy truncation; `isAppError` check w catch
- `app/leads/[id]/LeadDetailForm.tsx`: import `parseEmailGenerated` z `lib/claude.ts`; guard `if (isGenerating) return` w `handleEmailContentBlur`; `toast.error` w error path `save()`
- `app/leads/LeadsTable.tsx`: reset page na 1 przy zmianie filtrów (`sp.delete('page')`)
- Nowe pliki testowe: `app/api/leads/export/route.test.ts` (3 testy), `app/api/leads/[id]/generate-email/route.test.ts` (3 testy)

### P3 — Drobne

- `lib/claude.test.ts`: `toThrow('CLAUDE_API_ERROR')` → `rejects.toMatchObject({ code: 'CLAUDE_API_ERROR' })`; test dla partial JSON (tylko subject bez body); `mockCreate.mockClear()` w `beforeEach`
- `lib/mailer.test.ts`: `toThrow('SMTP_ERROR')` → `rejects.toMatchObject({ code: 'SMTP_ERROR' })`
- `lib/excel.test.ts`: usunięto `toBeInstanceOf(Buffer)` (ExcelJS zwraca Node Buffer, nie ArrayBuffer); asercja grade przez `getCell(8)` (index) zamiast `getCell('grade')` (klucz nie przeżywa round-trip do buffer)
- `app/api/leads/[id]/send-email/route.test.ts`: `vi.resetModules()` przed każdym `vi.doMock`; UUID w test IDs; test fallback gdy `email_generated: null`

### Wynik testów po poprawkach

55/55 testów przechodzi. Zero błędów TypeScript. Zero błędów lintera.

---

## Zmiany — Faza 4 (2026-05-18)

### Nowe pliki
- `lib/claude.ts` — `generateColdEmail(lead)`, model haiku-4-5, prompt PL, JSON response
- `lib/mailer.ts` — Nodemailer singleton, port 587 STARTTLS, `send(options)` throws AppError
- `lib/excel.ts` — ExcelJS builder, 12 kolumn, return `Buffer` (cast do BodyInit w route)
- `app/api/leads/[id]/generate-email/route.ts` — POST, zapisuje do email_generated
- `app/api/leads/[id]/send-email/route.ts` — POST, INSERT email_logs, UPDATE status→contacted
- `app/api/leads/export/route.ts` — GET Excel download z filtrami
- `lib/claude.test.ts`, `lib/mailer.test.ts`, `lib/excel.test.ts`, `send-email/route.test.ts`

### Modyfikacje
- `app/leads/[id]/LeadDetailForm.tsx` — sekcja "Email pitch" (generate + send), sonner toasts
- `app/leads/LeadsTable.tsx` — button "Eksportuj do Excel" z aktualnymi filtrami
- `app/layout.tsx` — `<Toaster position="bottom-right" />` dodany

### Fix TypeScript 6 (Buffer generics)
TypeScript 6 + @types/node 22 strictuje generyki `Buffer<ArrayBufferLike>` / `Uint8Array<ArrayBufferLike>`.  
`BodyInit` wymaga `ArrayBufferView.buffer: ArrayBuffer`, nie `ArrayBufferLike`.  
Obejście: `buffer as unknown as BodyInit` w route.ts (runtime-safe — Node.js Buffer IS valid BodyInit).  
ExcelJS `wb.xlsx.load`: `buf as unknown as ArrayBuffer` (ExcelJS `Buffer` = `interface Buffer extends ArrayBuffer {}`).

---

## Zmiany — Faza 3 (2026-05-18)

### Nowe pliki
- `components/ui/GradeBadge.tsx`, `ProgressBar.tsx`, `LeadCard.tsx` — UI komponenty
- `app/search/page.tsx`, `SearchForm.tsx`, `SearchResults.tsx` — Search UI z EventSource + SSE
- `app/leads/page.tsx`, `LeadsTable.tsx` — CRM lista z filtrami przez URL searchParams
- `app/leads/[id]/page.tsx`, `LeadDetailForm.tsx` — Lead detail z auto-save on blur
- `app/api/leads/route.ts` — GET z filtrami (status/grade/city/query/searchId), paginacja 50
- `app/api/leads/[id]/route.ts` — PATCH z Zod validation
- Testy: `route.test.ts` (PATCH validation + GET filter) — 6 nowych testów

### Decyzje architektoniczne
- `/leads` strona: Supabase bezpośrednio z Server Component (brak HTTP round-trip)
- `/search` wyniki: client-side fetch `/api/leads?searchId=` + EventSource SSE
- Auto-save: `onBlur` handler, bez debounce (zgodnie ze specyfikacją)
- `searchId` dodany jako filtr do GET /api/leads (potrzebny przez SearchResults)

## Zmiany — Faza 2 (2026-05-18)

### Nowe pliki
- `lib/google-maps.ts` — searchPlaces (3 strony, 2s delay) + getPlaceDetails
- `lib/pagespeed.ts` — checkUrl z AbortController 10s, strategy mobile
- `app/api/search/route.ts` — POST, upsert ON CONFLICT(place_id), p-limit 10 concurrent
- `app/api/leads/check-quality/route.ts` — GET SSE: progress/result/done/error events, 1s delay, 24h cache
- `lib/google-maps.test.ts` — 7 unit testów (pagination fake timers)
- `lib/pagespeed.test.ts` — 5 unit testów (AbortError simulation)

### Poprawka database.ts
Supabase JS v2.106 wymaga `Relationships: []` per tabela oraz `Views` + `Functions` w schemacie. Bez tego typy spada do `never`. Dodano pola do `lib/types/database.ts`.

## Źródła

- Requirements doc: docs/dev-brainstorms/2026-05-18-lead-finder-mvp-requirements.md
- Plan techniczny: docs/plans/2026-05-18-001-feat-lead-finder-mvp-plan.md
