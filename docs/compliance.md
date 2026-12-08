# Súlad: CRA a NIS2 (stručne)

Prehľad pre majiteľa a podklad pre bezpečnostné dotazníky B2B zákazníkov. Nie je to právne poradenstvo. Stav k 2026-12-08.

`REVIEW` – podklady: zadanie spomína bezpečnostný audit `claude/bezpecnostny-audit-2026-12-08.md`, ale tento súbor v repozitári nie je (ani na žiadnej vetve). Závery nižšie preto vychádzajú zo zadania majiteľa a z toho, čo sa dalo overiť v kóde a v databáze. Text nariadenia CRA a smernice NIS2 sa z pracovného prostredia nepodarilo otvoriť (eur-lex.europa.eu neodpovedal), takže dátumy a lehoty nie sú overené – potvrdiť s právnikom pred tým, ako sa na ne niekto odvolá.

## Cyber Resilience Act (CRA, nariadenie (EÚ) 2024/2847)

**Prečo dnes neplatí (podľa zadania majiteľa):** CRA sa týka produktov s digitálnymi prvkami, ktoré sa uvádzajú na trh (hardvér a distribuovaný softvér). Global Fan Map je webová stránka prevádzkovaná na našich serveroch; návštevník nič neinštaluje a nič mu nepredávame.

**Čo by to zmenilo:**

- vydanie appky v obchode (App Store, Google Play) alebo iného softvéru na stiahnutie,
- SDK alebo widget, ktorý si médiá či partneri vložia do vlastných stránok alebo aplikácií,
- predaj softvéru (nie len dát alebo prehľadov) B2B zákazníkom.

Potom by platili napr. povinnosti pri zraniteľnostiach a hlásenie aktívne zneužívaných zraniteľností a závažných incidentov cez platformu ENISA (prvé varovanie do 24 hodín, podľa zadania). Postup: `docs/incident-response.md`.

## NIS2 (smernica (EÚ) 2022/2555)

**Prečo dnes neplatí (podľa zadania majiteľa):** NIS2 sa týka subjektov v uvedených odvetviach, spravidla od veľkosti stredného podniku. Projekt je malý a zatiaľ bez komerčnej prevádzky (`REVIEW`: veľkosť a právnu formu prevádzkovateľa doplní majiteľ).

**Čo by to zmenilo:** rast nad hranicu malého podniku v odvetví, ktoré smernica uvádza (napr. digitálni poskytovatelia), alebo dodávanie služieb subjektu, ktorý pod NIS2 spadá a požaduje to zmluvne od dodávateľov. `REVIEW`: presné odvetvia a prahy overiť v texte smernice a v slovenskom zákone o kybernetickej bezpečnosti.

## Dobrovoľné opatrenia (dôkaz pre B2B dotazníky)

Zavedené v pull requeste „security-hardening“ (2026-12-08), inšpirované základnými požiadavkami CRA (príloha I) na riešenie zraniteľností:

| Oblasť | Opatrenie | Kde |
|---|---|---|
| Kontakt pre zraniteľnosti | Politika nahlasovania, odpoveď do 5 pracovných dní, bez bug bounty | `SECURITY.md`, `/security` |
| Strojovo čitateľný kontakt | `security.txt` podľa RFC 9116 (platnosť 364 dní od buildu, RFC 9116 odporúča menej ako rok) | `/.well-known/security.txt` |
| Kontrola závislostí | `npm audit --omit=dev --audit-level=high` pri každom PR a pushi do `main` | `.github/workflows/ci.yml` |
| Aktualizácie závislostí | Dependabot: npm týždenne, GitHub Actions mesačne; major verzie sa riešia samostatne | `.github/dependabot.yml` |
| Zoznam komponentov (SBOM) | CycloneDX SBOM z `npm sbom` ako artefakt každého behu CI (90 dní) | `.github/workflows/ci.yml` |
| Kontrola kódu | TypeScript, ESLint a testy bez databázy pri každom PR | `.github/workflows/ci.yml` |
| Postup pri incidente | Prvá hodina, rotácia kľúčov, GDPR 72 h, záznam o incidente | `docs/incident-response.md` |
| Bezpečnostné hlavičky | CSP, X-Frame-Options, nosniff, Permissions-Policy, Referrer-Policy | `src/lib/securityHeaders.ts` |
| Najmenšie oprávnenia v DB | RLS + odobraté zbytočné oprávnenia tabuliek pre verejný kľúč; nové tabuľky bez automatických oprávnení | `docs/migrations/2026-12-08-security-hardening.sql` |
| Integrita hlasovania | Hlas len cez serverovú funkciu s tajným kľúčom, Turnstile, limit podľa IP | `docs/schema.sql`, README |
| Žiadny service-role kľúč | Appka používa len verejný kľúč; privilegované kroky sú v auditovateľných DB funkciách | `docs/decisions-log.md` 2026-10-19 |
| Ochrana súkromia | Údaje v EÚ (Supabase `eu-west-1`, serverový kód Vercel `dub1`), anonymizácia `voter_hash` po 35 dňoch, odtlačky IP max. hodinu | `docs/privacy.md` |
| Odolnosť proti zneužitiu nákladov | Rozpočet mapy platí len pri Mapboxe; pri MapLibre ho nemožno vyčerpať a zastaviť hlasovanie | `src/lib/mapBudgetPolicy.ts` |

Ručné kroky, ktoré k tomu patria (2FA, súkromný repozitár, ochrana nasadení, zálohy), sú v popise pull requestu a v `README.md`.

## Čo ešte chýba (známe medzery)

- Pravidelné zálohy: podľa zadania buď Supabase Pro pred spustením, alebo pravidelný `supabase db dump` mimo Supabase – ručný krok pre majiteľa.
- Nezávislý penetračný test – zatiaľ nie.
- CSP s `'unsafe-inline'` pre skripty (kompromis kvôli statickému renderovaniu, `docs/decisions-log.md` 2026-12-08).
- Formálne posúdenie rizík a právna revízia `REVIEW` bodov.
