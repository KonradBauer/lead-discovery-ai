# Code Review — Faza 4 (Units 7+8)

Data: 2026-05-18
Branch: `feature/lead-finder-mvp`
Commit: `796198a`

---

## Statystyki

- Plików sprawdzonych: 9
- 🔴 [P1-blocking]: 2
- 🟠 [P2-important]: 12
- 🟡 [P3-nit]: 11
- 🌐 [E2E]: 4/4 passed

---

## 🔴 P1 — Blocking

### P1-1 — Duplikacja `parseEmailGenerated` bez shared modułu
**Pliki:** `app/api/leads/[id]/send-email/route.ts:11-22`, `app/leads/[id]/LeadDetailForm.tsx:28-35`

Identyczna implementacja w dwóch miejscach. Narusza regułę: "Wyciągaj shared logic do dedykowanego modułu zamiast duplikować". `GeneratedEmail` interface już istnieje w `lib/claude.ts` — tam powinna trafić funkcja pomocnicza `parseEmailGenerated` lub `parseGeneratedEmail`.

**Fix:** Przenieś do `lib/claude.ts` (eksportuj obok `GeneratedEmail`) lub do `lib/utils/email.ts`.

---

### P1-2 — Non-null assertion `!` w `mailer.ts:35`
**Plik:** `lib/mailer.ts:35`

```typescript
const from = process.env.GMAIL_USER!
```

Narusza regułę 10: "NIGDY nie używaj non-null assertions (`!`) — obsłuż nullability explicite". `GMAIL_USER` jest walidowany w `getTransporter()` 5 linii wyżej, ale `send()` może być wywołana w innych kontekstach (np. testy).

**Fix:** `const from = process.env.GMAIL_USER ?? ''` (wartość gwarantowana przez wcześniejszą walidację w `getTransporter()`).

---

## 🟠 P2 — Important

### P2-1 — PII w logach: pełny email adres odbiorcy
**Pliki:** `lib/mailer.ts:44`, `app/api/leads/[id]/send-email/route.ts:68`

```typescript
logger.info({ to: options.to, subject: options.subject }, 'Email sent via SMTP')
logger.info({ leadId: id, to: lead.email }, 'Email sent and logged')
```

Adresy email to PII (RODO). Logowanie pełnego adresu do structured logs naraża dane w systemach logowania.

**Fix:** Zamień `to: lead.email` na `to: lead.email?.split('@')[1]` (tylko domena) lub całkowicie pomiń z logów.

---

### P2-2 — `handleEmailContentBlur` może nadpisać dane podczas generowania
**Plik:** `app/leads/[id]/LeadDetailForm.tsx:80-83`

```typescript
function handleEmailContentBlur() {
  if (!emailSubject && !emailBody) return  // guard tylko dla obydwu pustych
  save({ email_generated: JSON.stringify({ subject: emailSubject, body: emailBody }) })
}
```

Scenariusz: użytkownik klika w pole podczas generowania → blur odpala save z pustym subject → nadpisuje dane zanim `handleGenerate` je wypełni.

**Fix:** Dodaj `if (isGenerating) return` jako pierwszy guard.

---

### P2-3 — Singleton `_transporter` — problem izolacji testów
**Plik:** `lib/mailer.ts`

`_transporter` żyje w module scope. Testy które używają `vi.resetModules()` są OK, ale brak eksportowanego mechanizmu resetu dla integracyjnych scenariuszy.

**Fix:** Dodaj `export function _resetTransporter() { _transporter = null }` (eksport z `_` prefix = internal/test-only).

---

### P2-4 — Brak testu dla `app/api/leads/export/route.ts`
Cały plik testowy dla export route nie istnieje. Plan techniczny wymagał: "Export z filtrem `grade=F` zawiera tylko leady F w arkuszu".

**Fix:** Stwórz `app/api/leads/export/route.test.ts` z co najmniej 2 testami.

---

### P2-5 — Brak testu: `email_generated: null` przy wysyłce
**Plik:** `app/api/leads/[id]/send-email/route.ts:51-52`

```typescript
const subject = parsed?.subject ?? `Propozycja współpracy — ${lead.name}`
const body = parsed?.body ?? lead.email_generated ?? ''
```

Gdy `email_generated === null`, email wysyłany z pustym body — cicha degradacja. Brak testu tego scenariusza.

**Fix:** Dodaj test w `route.test.ts` + rozważ `400` zamiast cichego fallbacku na pusty body.

---

### P2-6 — Brak testu: Claude zwraca partial JSON (valid JSON bez `subject`/`body`)
**Plik:** `lib/claude.ts:55-57`

Implementacja rzuca `AppError` dla partial JSON (dobry behavior), ale test w `claude.test.ts` pokrywa tylko całkowite nie-JSON — nie pokrywa `{"subject":"OK"}` (brak `body`).

**Fix:** Dodaj test case w `claude.test.ts`.

---

### P2-7 — Brak testu dla `app/api/leads/[id]/generate-email/route.ts`
Cały plik testowy nie istnieje. Scenariusze niepokryte: lead not found (404), błąd Supabase update, błąd Claude API.

**Fix:** Stwórz `app/api/leads/[id]/generate-email/route.test.ts`.

---

### P2-8 — `excel.test.ts:73-74` — słaba asercja `toBeDefined()` dla grade label
**Plik:** `lib/excel.test.ts:73-74`

```typescript
const gradeVal = gradeCell.find(v => typeof v === 'string' && v.startsWith('F'))
expect(gradeVal).toBeDefined()  // przejdzie dla KAŻDEGO stringa zaczynającego się na 'F'
```

Asercja nie weryfikuje właściwej wartości `gradeLabel`. Narusza regułę: "nie osłabiaj asercji".

**Fix:** `expect(gradeVal).toBe('F — Słaba strona')` (lub sprawdź dokładną wartość z `gradeLabel('F')`).

---

### P2-9 — `export/route.ts` — niespójny error handling (brak `isAppError` check)
**Plik:** `app/api/leads/export/route.ts:43-49`

```typescript
catch (err) {
  logger.error({ err }, 'GET /api/leads/export error')
  return new Response(JSON.stringify({ ... }), { status: 500 })
}
```

Wszystkie inne routes mają `if (isAppError(err)) { ... }` z właściwymi status codes. Export zawsze zwraca 500, nawet dla `DATABASE_ERROR` (który powinien być 500 — ale wzorzec jest niespójny).

**Fix:** Dodaj `isAppError(err)` check jak w pozostałych routes.

---

### P2-10 — Brak walidacji formatu UUID dla `[id]` params
**Pliki:** `app/api/leads/[id]/generate-email/route.ts`, `app/api/leads/[id]/send-email/route.ts`

`id` z URL przekazywany bezpośrednio do `.eq('id', id)` bez walidacji formatu UUID. Supabase SDK parametryzuje query (brak SQL injection), ale narusza regułę "Fail fast — waliduj inputy na początku funkcji".

**Fix:** `if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: { code: 'NOT_FOUND', ... }}, { status: 404 })`.

---

### P2-11 — `email_logs` insert failure — brak error check
**Plik:** `app/api/leads/[id]/send-email/route.ts:56-62`

```typescript
await supabase.from('email_logs').insert({ ... })
// brak { error } check
```

Jeśli insert się nie uda (np. brak miejsca, constraint), email został wysłany ale błąd jest cicho ignorowany. Powiązany brak testu.

**Fix:** Sprawdź `error` z insert i zaloguj `logger.warn` (nie rzucaj AppError — email już wysłany).

---

### P2-12 — `save()` w `LeadDetailForm` — cicha porażka bez toast
**Plik:** `app/leads/[id]/LeadDetailForm.tsx:60-61`

```typescript
if (!res.ok) setSaveError('Nie udało się zapisać')
```

Generate/send używają `toast.error(...)`, ale PATCH auto-save używa tylko `setSaveError` (lokalny state widoczny tylko przy pasku nad formularzem). Niespójne UX.

**Fix:** Dodaj `toast.error('Nie udało się zapisać')` obok `setSaveError`.

---

## 🟡 P3 — Nit / Suggestion

| # | Plik | Opis |
|---|------|------|
| 1 | `lib/claude.ts` | `getClient()` tworzy nowego `Anthropic` per request — minimal overhead, ale warto singleton dla batch use |
| 2 | `app/api/leads/export/route.ts` | Brak `.limit(2000)` — Supabase default może być niższy niż zakładany 1000 |
| 3 | `app/leads/LeadsTable.tsx` | Zmiana filtra nie resetuje `page` do 1 — użytkownik może dostać pustą stronę |
| 4 | `app/leads/[id]/LeadDetailForm.tsx:89,101` | `as` cast na `res.json()` bez Zod — narusza regułę 10 |
| 5 | `app/api/leads/[id]/send-email/route.ts:79` | Hardcoded `'INTERNAL_ERROR'` string — nie w ErrorCode union |
| 6 | `app/api/leads/[id]/send-email/route.ts` | Test 200-OK nie sprawdza response body (`sent: true`, `newStatus`) |
| 7 | `lib/claude.test.ts:69` | `toContain('28')` — wartość `28` może pojawić się przypadkowo; użyj `'PageSpeed score: 28/100'` |
| 8 | `lib/mailer.test.ts` | Brak testu dla brakujących env vars (`CONFIG_ERROR`) |
| 9 | `lib/excel.test.ts` | Brak testu `buildExcel([])` z pustą tablicą |
| 10 | `lib/claude.ts` | Prompt injection — dane Google Places wchodzą bezpośrednio; marginalne przy personal tool |
| 11 | `lib/mailer.ts` | Singleton nie reaguje na zmianę env w runtime — edge case dev/test only |

---

## 🌐 E2E Verification — 4/4 passed

| Scenariusz | Wynik |
|-----------|-------|
| Sekcja "Email pitch" widoczna na `/leads/[id]` (subject input + textarea + generate button) | ✅ |
| "Wyślij email" disabled gdy brak emaila + tooltip | ✅ |
| "Eksportuj do Excel" link widoczny w filtrach na `/leads` | ✅ |
| `<Toaster position="bottom-right" />` zamontowany w root layout | ✅ |

---

## Odchylenia od planu technicznego

1. **`send-email` ignoruje body z request** — plan mówił `{ subject, body }` w body request, implementacja pobiera z `leads.email_generated` w DB. Decyzja lepsza technicznie (single source of truth), ale nieudokumentowana w planie.
2. **Brak test file dla `export/route.ts` i `generate-email/route.ts`** — plan wymagał testów dla obu.
3. **`parseEmailGenerated` w dwóch miejscach** — plan flagował duplikację, nie usunięto.

---

## Severity Gate

⛔ **WYMAGA POPRAWEK** — znaleziono 2 problemy P1 blokujące kontynuację (duplikacja `parseEmailGenerated`, non-null assertion `!`).
