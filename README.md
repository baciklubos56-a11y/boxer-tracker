# Boxer Training Tracker

Tréningová appka pre boxera: plán na týždeň, silové a boxerské tréningy, zápis každej série, história a grafy progresu.
Funguje v mobile aj na počítači, bez registrácie, bez servera a aj offline. Všetky dáta sú uložené iba v tvojom zariadení.

**Technológie:** React, TypeScript, Vite, Tailwind CSS, IndexedDB (Dexie), PWA (Workbox).

## 1. Spustenie na počítači

Potrebuješ [Node.js](https://nodejs.org) 22 alebo novší.

```bash
npm ci          # nainštaluje závislosti
npm run dev     # vývojová verzia, adresu vypíše do terminálu
npm test        # testy výpočtov
npm run build   # hotová verzia v priečinku dist/
npm run preview # spustí hotovú verziu
```

## 2. Nahratie na GitHub

### Cez prehliadač (bez inštalácie)

1. Rozbaľ ZIP.
2. Na GitHube klikni **+ → New repository**, názov napr. `boxer-tracker`, zvoľ **Public** a **Create repository**.
3. Na stránke repozitára klikni **uploading an existing file**.
4. Otvor rozbalený priečinok, označ **všetko vo vnútri** (nie samotný priečinok) a pretiahni to do okna prehliadača.
   - Musí tam byť aj priečinok `.github`. Na Macu je skrytý, zobrazíš ho cez **Cmd + Shift + .** (bodka).
   - Priečinky `node_modules` a `dist` nenahrávaj, ak ich máš.
5. Klikni **Commit changes**.

Ak sa `.github` nenahral: **Add file → Create new file**, ako názov napíš `.github/workflows/deploy.yml`, vlož obsah
súboru `deploy.yml` z projektu a potvrď.

### Cez terminál

```bash
git init -b main
git add .
git commit -m "Boxer Training Tracker"
git remote add origin https://github.com/TVOJE-MENO/boxer-tracker.git
git push -u origin main
```

## 3. Zapnutie GitHub Pages

1. V repozitári otvor **Settings → Pages**.
2. Pri **Source** vyber **GitHub Actions** (nie „Deploy from a branch“).
3. Otvor záložku **Actions**. Prvý beh môže byť červený, lebo prebehol skôr, než boli Pages zapnuté.
   Otvor ho a klikni **Re-run all jobs**.
4. Keď je zelený, appka beží na `https://TVOJE-MENO.github.io/boxer-tracker/`.

Každá ďalšia zmena vo vetve `main` sa nasadí sama. Názov repozitára môže byť ľubovoľný, cesty sú relatívne
(`base: './'` vo `vite.config.ts`), takže nič netreba prepisovať.

## 4. Otvorenie na iPhone

Otvor adresu z predošlého kroku v **Safari**.

## 5. Pridanie na plochu

1. V Safari ťukni na **Zdieľať** (štvorec so šípkou; v novšom iOS môže byť pod **•••**).
2. Vyber **Pridať na plochu** a potvrď **Pridať**.
3. Odteraz appku spúšťaj z ikony na ploche.

**Najprv pridaj na plochu, až potom zapisuj tréningy.** iPhone má pre Safari a pre appku na ploche oddelené úložisko,
takže to, čo zapíšeš v Safari, v appke z plochy neuvidíš. Preniesť sa to dá cez Export a Import v Settings.

Android: v Chrome otvor menu **⋮ → Pridať na plochu / Inštalovať**.

## Zálohovanie

- **Settings → Export data (JSON)** uloží všetko do súboru: plány, históriu, váhy, série, opakovania aj rekordy.
- **Import data (JSON)** zálohu obnoví, alebo ju pridá k aktuálnym dátam.
- Appka si raz denne a pred každým importom spraví aj kópiu v zariadení (posledných 7).
- Odstránenie ikony z plochy na iPhone zmaže aj dáta. Predtým vždy exportuj.
- Dáta sa medzi mobilom a počítačom samy nesynchronizujú.

## Ako sú uložené dáta

```
Plán (dá sa kedykoľvek meniť)          História (zmrazená kópia)
Exercise ─< Template ─< PlanEntry  ──>  Session ─< SessionExercise ─< SetLog
```

- `Session` si pri vytvorení skopíruje názvy, kategórie aj ciele. Zmena alebo zmazanie cviku či tréningu preto históriu neprepíše.
- `PlanEntry` je naplánovaný tréning. Po odcvičení ukazuje na `Session`, aj keď si robil niečo iné, než bolo v pláne.
- Osobné rekordy sa počítajú vždy z histórie. Po oprave starého tréningu teda sedia.
- Rozbehnutý tréning sa ukladá po každej zmene, prežije zatvorenie appky aj reštart.
- Pri zmene štruktúry dát pridaj v `src/db/db.ts` novú `version(2)` s `upgrade`, verziu 1 neprepisuj.

| Priečinok | Obsah |
|---|---|
| `src/types.ts` | dátové modely |
| `src/db` | databáza, vzorové tréningy, zápisy, zálohy |
| `src/lib` | výpočty: progres, rekordy, štatistiky, dátumy |
| `src/components` | spoločné časti rozhrania |
| `src/pages` | obrazovky |
| `.github/workflows` | automatické nasadenie |

### Pravidlá výpočtov

- **Osobný rekord:** vyššia váha než kedykoľvek predtým, alebo lepšia séria podľa odhadu maxima (váha × (1 + opakovania / 30)),
  takže 30 kg × 7 je rekord oproti 30 kg × 5. Bez váhy rozhodujú opakovania, čas alebo vzdialenosť. Prvý tréning cviku je základ, nie rekord.
- **Predvyplnenie:** posledný výkon. Ak si medzitým upravil cieľ v tréningu, platí nový cieľ.
- **Consistency:** splnené z naplánovaných tréningov do dneška, bez regenerácie.
- **Week 01:** týždeň, v ktorom si appku prvýkrát otvoril. Zmeníš v Settings.
