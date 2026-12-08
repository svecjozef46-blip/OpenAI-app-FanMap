# Postup pri bezpečnostnom incidente

Krátky postup pre majiteľa (a kohokoľvek, kto appku prevezme). Nie je to právne poradenstvo; miesta, ktoré sa nedali overiť, sú označené `REVIEW`. Stav k 2026-12-08.

## Čo je incident

Čokoľvek, čo ohrozuje dôvernosť, integritu alebo dostupnosť appky alebo údajov, napríklad:

- únik tajného kľúča (`FANMAP_VOTE_SECRET`, `TURNSTILE_SECRET_KEY`, heslo admina, prístup do GitHubu/Vercelu/Supabase),
- hlasy, ktoré zjavne nepochádzajú od ľudí (náhla dávka z jednej siete, krajina bez návštevnosti),
- zmeny v databáze alebo v admine, ktoré nikto z nás neurobil,
- nahlásená zraniteľnosť (`SECURITY.md`, `/.well-known/security.txt`), ktorá sa dá zneužiť,
- výpadok alebo zmena stránky, ktorú sme nenasadili.

Bežná chyba bez dopadu na údaje alebo bezpečnosť nie je incident (rieši sa ako bežná oprava).

## Prvá hodina

1. **Zapíš si čas a čo si videl** (snímka obrazovky, odkaz, logy). Nič nemaž.
2. **Zastav škodu podľa situácie:**
   - **Pokazené alebo podvrhnuté nasadenie:** Vercel → projekt → Deployments → posledné dobré produkčné nasadenie → **Instant Rollback**. (`REVIEW`: na pláne Hobby sa dá vrátiť len na predchádzajúce produkčné nasadenie – overiť v dokumentácii Vercelu.)
   - **Pozastavenie hlasovania (bez nového nasadenia):** v Supabase SQL Editore zmeň odtlačok kľúča na náhodný:
     ```sql
     update public.server_secrets set secret_hash = encode(sha256(convert_to(gen_random_uuid()::text, 'UTF8')), 'hex') where name = 'vote';
     ```
     Server potom každý hlas odmietne („Voting is temporarily unavailable“), výsledky ostanú viditeľné. Obnovenie = krok 2 rotácie kľúča nižšie (README „Hlasovanie a bezpečnosť“).
   - **Celá stránka mimo prevádzky:** Vercel → projekt → Settings → pozastavenie projektu (`REVIEW`: presný názov voľby overiť v rozhraní Vercelu).
3. **Vymeň uniknuté alebo podozrivé kľúče:**
   - `FANMAP_VOTE_SECRET`: postup v README „Hlasovanie a bezpečnosť“ (nový kľúč vo Verceli a v `.env.local`, nový odtlačok v `server_secrets`, nové nasadenie).
   - Turnstile: v Cloudflare → Turnstile → widget vygeneruj nový tajný kľúč (`REVIEW`: presný postup overiť v Cloudflare), nastav nový `TURNSTILE_SECRET_KEY` vo Verceli a znova nasaď (README „Ochrana pred hromadným hlasovaním“).
   - Heslo admina a prístupy do GitHubu, Vercelu a Supabase: zmeniť heslo, odhlásiť ostatné relácie, skontrolovať 2FA.
4. **Skontroluj rozsah:** logy Vercelu (Runtime Logs) a Supabase (Logs, Advisors), posledné zmeny v admine (`matches`, `teams`, `leagues`), počty hlasov podľa krajín.

## Kto koho informuje

- **Majiteľ** rozhoduje o všetkých krokoch a komunikácii. Kto incident zistí, hneď informuje majiteľa.
- **Nahlasovateľ zraniteľnosti:** potvrdenie do 5 pracovných dní, potom priebežne (`SECURITY.md`).
- **Poskytovatelia** (Vercel, Supabase, Cloudflare), ak je chyba u nich alebo potrebujeme ich logy: cez ich podporu.
- **B2B zákazníci a partneri**, ak budú: podľa zmluvy; dnes žiadne zmluvy nie sú.

## Osobné údaje (GDPR)

Ak incident zasiahne osobné údaje (napr. `voter_hash`, odtlačky IP, e-maily v `feedback`, údaje admina):

- Posúď, či hrozí **riziko pre práva ľudí**. Ak áno, oznám porušenie **Úradu na ochranu osobných údajov Slovenskej republiky** (https://dataprotection.gov.sk/) **do 72 hodín** od zistenia (čl. 33 GDPR). Ak riziko nehrozí, oznámenie netreba, ale rozhodnutie a dôvod zapíš.
- Ak hrozí **vysoké riziko**, informuj aj dotknutých ľudí (čl. 34 GDPR). Appka nemá účty ani e-maily návštevníkov, takže by to bolo oznámenie na stránke.
- `REVIEW`: znenie čl. 33 a 34 sa z pracovného prostredia nepodarilo otvoriť na eur-lex.europa.eu (overené len z pamäti), potvrdiť s právnikom. Na stránke úradu je správa z 3. 12. 2026 o novom zákone o ochrane osobných údajov s účinnosťou od 1. 1. 2027 – pri ďalšej revízii skontrolovať, či mení postup.

## Záznam o incidente

Každý incident (aj ten, ktorý sa neoznamuje) zapíš, napríklad do `docs/incidents/RRRR-MM-DD-nazov.md` (mimo verejného repozitára, ak obsahuje osobné údaje):

- kedy sa stal a kedy sa zistil, kto ho zistil,
- čo sa stalo a aké údaje alebo funkcie zasiahol,
- čo sa urobilo a kedy (čas každého kroku),
- či sa oznamoval úradu alebo ľuďom a prečo áno/nie,
- čo zmeníme, aby sa to neopakovalo.

## Kedy by nastúpili povinnosti podľa CRA

Dnes appka pod nariadenie o kybernetickej odolnosti (CRA) nespadá – je to webová služba, nie produkt s digitálnymi prvkami uvádzaný na trh (podrobnosti a spúšťače v `docs/compliance.md`). Zmenilo by sa to napríklad, keby sme:

- vydali **appku v obchode** (App Store, Google Play) alebo inak distribuovaný softvér,
- ponúkli **SDK alebo widget**, ktorý si médiá vkladajú do svojich stránok či aplikácií.

Potom by sa aktívne zneužívaná zraniteľnosť a závažný incident hlásili cez jednotnú platformu **ENISA** s **prvým varovaním do 24 hodín**. **Dnes táto povinnosť neplatí.** `REVIEW`: lehoty a dátumy účinnosti CRA sú zo zadania majiteľa, text nariadenia sa nepodarilo otvoriť – overiť pred vydaním takého produktu.
