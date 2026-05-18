---
date: 2026-05-18
topic: lead-finder-mvp
---

# Lead Finder MVP

## Problem

Freelancer web developer ręcznie szuka firm bez stron lub ze starymi stronami — potencjalnych klientów na budowę/odświeżenie strony. Proces jest żmudny: Google, sprawdzanie po jednej firmie, brak kontaktów.

Narzędzie automatyzuje: wyszukiwanie → kwalifikację → generowanie spersonalizowanego pitcha → wysyłkę emaila.

## Wymagania

- **R1.** Użytkownik wpisuje miasto + branżę (np. "elektryk Warszawa") → system zwraca listę firm z Google Maps Places API
- **R2.** Dla każdej firmy system automatycznie sprawdza: czy ma stronę www, jaki jest PageSpeed score (mobile + desktop), czy strona jest mobile-friendly
- **R3.** Firmy bez strony www są oznaczane jako "brak strony" (highest priority lead)
- **R4.** System wyświetla listę leadów z danymi: nazwa, adres, telefon, URL strony (jeśli jest), PageSpeed score, ocena jakości (A/B/C/F)
- **R5.** Użytkownik może filtrować/sortować leads: wg statusu, oceny strony, miasta, branży
- **R6.** Dla każdego leadu można wygenerować spersonalizowany email pitch przez Claude API (na podstawie: nazwa firmy, branża, lokalizacja, status/jakość strony, konkretne problemy z PageSpeed)
- **R7.** Użytkownik może edytować wygenerowaną wiadomość przed wysłaniem
- **R8.** Wysyłka emaila przez Gmail SMTP bezpośrednio z aplikacji
- **R9.** CRM z statusami leadów: Nowy → Skontaktowany → Odpowiedział → Wygrany / Przegrany
- **R10.** Notatki przy każdym leadzie
- **R11.** Export aktualnej listy leadów (z filtrami) do pliku Excel (.xlsx)

## Kryteria sukcesu

- Wyszukanie 50+ firm dla danego miasto+branża w ciągu < 2 minut
- Dla każdego leadu: komplet danych (nazwa, kontakt, URL, jakość strony) bez ręcznego sprawdzania
- AI generuje unikalny email per lead — nie generyczny template
- Użytkownik może śledzić status każdego leadu przez cały lejek sprzedażowy

## Granice scope'u

- Jeden użytkownik (brak multi-tenant, brak rejestracji/logowania dla innych)
- Polska — użytkownik wpisuje miasto + branżę, brak dropdownu z listą miast
- Email tylko (brak SMS, WhatsApp, LinkedIn)
- Brak auto-sekwencji follow-up (jedno wysłanie per lead w MVP)
- Brak śledzenia otwarć emaila (open/click tracking) w MVP
- Brak integracji CEIDG/KRS w MVP
- Brak LinkedIn scraping

## Kluczowe decyzje

- **Google Maps Places API jako core źródło**: naturalne dla polskich lokalnych firm, pole `website` daje natychmiastową kwalifikację, legalne i stabilne
- **PageSpeed Insights API**: darmowe, daje twardy argument sprzedażowy (liczby, nie opinia)
- **Claude API do personalizacji**: pitch zawiera konkretne dane firmy + diagnozy problemów = wyższy CTR niż template
- **Gmail SMTP**: najprostsze dla personal use; limit 500 emaili/dzień wystarczy dla jednego freelancera
- **Next.js + Supabase**: API routes ukrywają klucze API server-side, Supabase przechowuje leady/statusy, jeden deployment

## Zależności / Założenia

- Użytkownik ma konto Google Cloud z włączonym Places API i kluczem API
- Użytkownik ma konto Anthropic (Claude API) z aktywnym kluczem
- Firmy na Google Maps mają numery telefonów i/lub emaile w Places Details — jeśli nie, email trzeba znaleźć ręcznie lub ze strony firmy
- Gmail SMTP działa z App Password (2FA wymagane na koncie Gmail)

## Otwarte pytania

### Do rozwiązania przed planowaniem

*(brak — wszystkie kluczowe decyzje podjęte)*

### Odroczone do planowania

- [Dotyczy R2][Techniczne] Strategia paginacji Google Maps Places API — jak iterować przez >20 wyników (next_page_token), żeby unikać opłat za zbyt wiele calls
- [Dotyczy R2][Wymaga researchu] PageSpeed Insights API ma limit 25,000 calls/dzień — czy wystarczy, czy potrzeba własnego lighthouse runner
- [Dotyczy R6][Techniczne] Prompt engineering dla Claude — jak strukturyzować kontekst firmy żeby AI generował najbardziej skuteczne cold email pitche
- [Dotyczy R8][Techniczne] Gmail SMTP vs Gmail API (OAuth) — SMTP z App Password prostsze, OAuth bardziej niezawodne długoterminowo

## Następne kroki

→ `/dev-plan` do planowania technicznego implementacji
