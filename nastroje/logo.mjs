/**
 * Vyrobi logo a favicon:  node nastroje/logo.mjs
 *
 * Logo je ciste typograficke — zadny obrazek, jen napis „Za Kninicky"
 * ve dvou barvach. Drivejsi znacka (kruh se zelenym brehem nad modrou
 * hladinou) je pryc: web je laden do sedozelene a syta modra hladina
 * v hlavicce byla jedina vec, ktera do neho nepatrila.
 *
 * Wordmark je Montserrat — tedy tentyz rez, jakym je sazeny cely web.
 *
 * Text se prevadi na cesty schvalne. Logo se nacita pres <img>, kam se
 * webfont ze stranky nedostane, takze <text> by se na kazdem pocitaci
 * vysadilo jinym pismem — presne to, co logo delat nesmi.
 *
 * Rezy Montserratu se stahuji jednou a ukladaji do nastroje/.pisma/. Berou
 * se staticke soubory, ne ty ze src/pisma/: tam je Montserrat variabilni
 * a fontkit z jeho woff2 instance vraci prazdne glyfy, takze by z toho nesel
 * dostat jiny rez nez Regular.
 *
 * Montserrat (c) The Montserrat Project Authors, licence SIL Open Font
 * License 1.1.
 */

import fs from 'node:fs';
import path from 'node:path';
import * as fontkit from 'fontkit';

const KOREN = path.resolve(import.meta.dirname, '..');
const PISMA = path.join(KOREN, 'nastroje', '.pisma');

// Vaha 300 pro „Za", 600 pro „Kninicky", 700 pro favicon. Kazda vaha ma dva
// podsoubory: latin ma vsechna pismena krome „c" s hackem, to je jen
// v latin-ext.
//
// Do prosince 2026 bylo „Za" v 500 a „Kninicky" v 700. Tym chtel „Kninicky"
// o stupen tensi a „Za" o dva — vybiralo se vzdy z vah vykreslenych vedle
// sebe v hlavicce. „Za" je ted lehke a „Kninicky" nese hlavni vahu napisu.
// Favicon zustava v 700: na 16 pixelech by tensi tah zeslabl do sede smouhy.
const VAHA_ZA = 300;
const VAHA_JMENA = 600;

const REZY_KE_STAZENI = [
  ['latin', 300],
  ['latin-ext', 300],
  ['latin', 600],
  ['latin-ext', 600],
  ['latin', 700],
  ['latin-ext', 700],
];

async function stahniPisma() {
  fs.mkdirSync(PISMA, { recursive: true });
  for (const [podmnozina, vaha] of REZY_KE_STAZENI) {
    const soubor = path.join(PISMA, `montserrat-${podmnozina}-${vaha}.woff`);
    if (fs.existsSync(soubor)) continue;
    const adresa = `https://cdn.jsdelivr.net/npm/@fontsource/montserrat@5/files/montserrat-${podmnozina}-${vaha}-normal.woff`;
    console.log('   stahuji ' + path.basename(soubor));
    const odpoved = await fetch(adresa);
    if (!odpoved.ok) throw new Error(`Stazeni pisma selhalo (${odpoved.status}): ${adresa}`);
    fs.writeFileSync(soubor, Buffer.from(await odpoved.arrayBuffer()));
  }
}

await stahniPisma();

const rez = (podmnozina, vaha) =>
  fontkit.openSync(path.join(PISMA, `montserrat-${podmnozina}-${vaha}.woff`));

const REZY = {
  300: { latin: rez('latin', 300), ext: rez('latin-ext', 300) },
  600: { latin: rez('latin', 600), ext: rez('latin-ext', 600) },
  700: { latin: rez('latin', 700), ext: rez('latin-ext', 700) },
};

/*
 * Barvy se do SVG musi zapsat natvrdo — logo se nacita pres <img>, kam se
 * promenne z CSS nedostanou. Odpovidaji tokenum v src/styles/tokeny.css.
 *
 * „Kninicky" je `--sedozelena-tmava` (#3e5e47) — o stupen tmavsi nez hlavni
 * barva webu, na pul cesty k `--sedozelena-text`. Vybiralo se ze tri odstinu
 * vykreslenych vedle sebe. Stejnou barvu ma podklad zvyraznene zalozky
 * „Aktuality" v hlavicce; kdyz se meni tady, musi se zmenit i token
 * v src/styles/tokeny.css. Na papiru 6,4 : 1. Logova `--zelena` by nesla:
 * 2,9 : 1.
 *
 * Seda u „Za" je svetlejsi, aby predlozka ustoupila a nazev obce vynikl.
 * Na papiru ma 4,2 : 1. Vybiralo se ze ctyr odstinu vedle sebe: tym
 * nejdriv vzal svetlejsi #78837c (3,5 : 1) a po ztmaveni „Kninicky" ho
 * chtel o stupen tmavsi, aby slova nebyla od sebe tolik daleko. Svetlejsi
 * nez #78837c ne: varianta s 2,8 : 1 byla na mobilu u tenkeho rezu 300
 * bleda.
 *
 * Slova se od sebe lisi svetlosti (seda je svetlejsi) i silou pisma (300
 * proti 600), takze splynout nemuzou ani barvoslepym.
 */
// Do prosince 2026 bylo „Za" zelene (`--zelena-text`) a „Kninicky" tmave
// sede (#444e48). Tym barvy prohodil, zelenou vzal z navigace a ztmavil
// a sedou zesvetlil.
const SEDOZELENA = '#3e5e47'; // „Kníničky"
const SEDA = '#6b766f';      // „Za" — seda s nadechem do zelena, at sedne do palety

/**
 * Vysazi text na cesty.
 *
 * Retezec se deli na useky podle toho, ktery podsoubor Montserratu ma dany
 * znak. Kerning se pocita uvnitr useku, takze na svu mezi nimi se ztrati —
 * u „KNÍNI|Č|KY" jde o dvojice N-I a K-Y, kde Montserrat nekerni tak jako tak.
 *
 * Vraci i obalku (`obalka`) v souradnicich SVG. Diky ni si viewBox sedne
 * tesne na pismena: bez znacky uz neni ctverec 240 x 240, ktery by vysku
 * urcoval, a natvrdo napsana vyska by nechala nad napisem prazdny pruh.
 */
function sazba(text, vaha, velikost, prostrkani = 0) {
  const { latin, ext } = REZY[vaha];
  const useky = [];
  for (const znak of text) {
    const font = latin.hasGlyphForCodePoint(znak.codePointAt(0)) ? latin : ext;
    const posledni = useky.at(-1);
    if (posledni?.font === font) posledni.text += znak;
    else useky.push({ font, text: znak });
  }

  const meritko = velikost / latin.unitsPerEm;
  let x = 0;
  let d = '';
  const obalka = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };

  for (const usek of useky) {
    const rozlozeni = usek.font.layout(usek.text);
    for (let i = 0; i < rozlozeni.glyphs.length; i++) {
      const pozice = rozlozeni.positions[i];
      const cesta = rozlozeni.glyphs[i].path
        .translate(x + (pozice.xOffset ?? 0), pozice.yOffset ?? 0)
        // Zaporne Y: v pisme souradnice rostou nahoru, v SVG dolu.
        .scale(meritko, -meritko);
      d += cesta.toSVG();

      // Mezera zadnou cestu nema a jeji obalka vychazi jako nekonecno —
      // bez tehle podminky by z toho byl viewBox s NaN a prazdne logo.
      const b = cesta.bbox;
      if (Number.isFinite(b.minX)) {
        obalka.minX = Math.min(obalka.minX, b.minX);
        obalka.minY = Math.min(obalka.minY, b.minY);
        obalka.maxX = Math.max(obalka.maxX, b.maxX);
        obalka.maxY = Math.max(obalka.maxY, b.maxY);
      }
      x += pozice.xAdvance + prostrkani / meritko;
    }
  }
  return { d, sirka: x * meritko, obalka };
}

/** Posune obalku po ose X — kdyz se usek sazi jinam nez na nulu. */
const posun = (o, dx) => ({ ...o, minX: o.minX + dx, maxX: o.maxX + dx });

/** Nejmensi obdelnik, do ktereho se vejdou vsechny zadane obalky. */
const spoj = (...obalky) => ({
  minX: Math.min(...obalky.map((o) => o.minX)),
  minY: Math.min(...obalky.map((o) => o.minY)),
  maxX: Math.max(...obalky.map((o) => o.maxX)),
  maxY: Math.max(...obalky.map((o) => o.maxY)),
});

const HLAVICKA = `<!-- Zastupne logo. Vygenerovano skriptem nastroje/logo.mjs - needitovat rucne.
     Wordmark je Montserrat prevedeny na cesty; Montserrat (c) The Montserrat
     Project Authors, licence SIL Open Font License 1.1. -->`;

/**
 * Napis „ZA KNÍNIČKY" — „ZA" sede, „KNÍNIČKY" zelene.
 *
 * Verzalkami na prani tymu. Verzalky potrebuji kladne prostrkani: pismo je
 * kernene pro mala pismena a bez nej se v celych verzalkach slova slepi.
 * 0,03 em je tolik, aby to bylo znat, a min, nez kolik uz by z napisu
 * udelalo rozsypany caj.
 */
function logo({ velikost = 150 } = {}) {
  const prostrkani = velikost * 0.03;

  // „Z" a „A" se dotykaji — na prani tymu. Spodni rameno „Z" konci tam, kde
  // zacina leva nozicka „A", obe na uctarii. Poloha „A" se proto nebere
  // z prostrkani, ale z obalek obou pismen: jakakoliv pevna hodnota by se
  // pri zmene rezu rozjela a pismena by se bud nedotkla, nebo prekryla.
  // Prekryv 0,02 em je tam schvalne: obalka „Z" sahá o kousek dal nez konec
  // spodniho ramene (presahuje ho horni rameno), takze pri dotyku obalek
  // mezi pismeny zustala viditelna mezirka. Vybiralo se ze ctyr hodnot
  // vykreslenych ve zvetsenem vyrezu — 0,02 je prvni, kde rameno plynule
  // prechazi v nozicku; vic uz nozicku zasouva do ramene.
  const z = sazba('Z', VAHA_ZA, velikost);
  const a = sazba('A', VAHA_ZA, velikost);
  const posunA = z.obalka.maxX - a.obalka.minX - velikost * 0.02;
  const za = { obalka: spoj(z.obalka, posun(a.obalka, posunA)) };
  // Mezera mezi slovy je o 0,08 em vetsi nez bezna mezera — na prani tymu,
  // po stazeni „ZA" k sobe se slova opticky slepovala. Vybiralo se ze ctyr
  // velikosti vykreslenych vedle sebe; vetsi uz logo trhaly na dve slova.
  const mezislovi = posunA + a.sirka + prostrkani + sazba(' ', VAHA_ZA, velikost, prostrkani).sirka + velikost * 0.08;
  const jmeno = sazba('KNÍNIČKY', VAHA_JMENA, velikost, prostrkani);

  // Okraj kolem napisu. Bez nej by se cárky nad „í" a nozicka „y" dotykaly
  // hrany obrazku a pri zaobleni nebo oriznuti by se ustrihly.
  const okraj = velikost * 0.06;
  const o = spoj(za.obalka, posun(jmeno.obalka, mezislovi));

  const sirka = Math.ceil(o.maxX - o.minX + okraj * 2);
  const vyska = Math.ceil(o.maxY - o.minY + okraj * 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sirka} ${vyska}" role="img" aria-label="Za Kníničky">
${HLAVICKA}
  <g transform="translate(${(okraj - o.minX).toFixed(2)} ${(okraj - o.minY).toFixed(2)})">
    <path fill="${SEDA}" d="${z.d}"/>
    <path fill="${SEDA}" transform="translate(${posunA.toFixed(2)} 0)" d="${a.d}"/>
    <path fill="${SEDOZELENA}" transform="translate(${mezislovi.toFixed(2)} 0)" d="${jmeno.d}"/>
  </g>
</svg>
`;
}

/**
 * Monogram „ZK" ve ctverci — favicon.
 *
 * Favicon musi byt obrazek, takze cely napis se do nej nevejde: na 16
 * pixelech by z „Za Kníničky" byla seda smouha. Monogram drzi obe barvy
 * loga, takze zalozka a hlavicka porad patri k sobe.
 */
function znak() {
  const VELIKOST = 100;
  const z = sazba('Z', 700, VELIKOST);
  const k = sazba('K', 700, VELIKOST);
  // Kerning mezi Z a K je v Montserratu nulovy, takze staci sirka samotneho „Z".
  const o = spoj(z.obalka, posun(k.obalka, z.sirka));

  const sirkaTextu = o.maxX - o.minX;
  const vyskaTextu = o.maxY - o.minY;
  // Ctverec 240 s okrajem 24 — monogram se do nej vejde delsi stranou.
  const meritko = (240 - 48) / Math.max(sirkaTextu, vyskaTextu);
  const posunX = (240 - sirkaTextu * meritko) / 2 - o.minX * meritko;
  const posunY = (240 - vyskaTextu * meritko) / 2 - o.minY * meritko;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="Za Kníničky">
${HLAVICKA}
  <g transform="translate(${posunX.toFixed(2)} ${posunY.toFixed(2)}) scale(${meritko.toFixed(4)})">
    <path fill="${SEDA}" d="${z.d}"/>
    <path fill="${SEDOZELENA}" transform="translate(${z.sirka.toFixed(2)} 0)" d="${k.d}"/>
  </g>
</svg>
`;
}

const SOUBORY = [
  ['public/logo.svg', logo()],
  ['public/favicon.svg', znak()],
];

for (const [cesta, obsah] of SOUBORY) {
  const cil = path.join(KOREN, cesta);
  fs.mkdirSync(path.dirname(cil), { recursive: true });
  fs.writeFileSync(cil, obsah);
  console.log('   ' + cesta + '  (' + Math.round(obsah.length / 1024) + ' kB)');
}

// Pomer stran se vypisuje kvuli atributum `width`/`height` u <img>
// v Hlavicce a na uvodni strance. Jsou tam proto, aby stranka pri nacitani
// neposkocila — a kdyz se logo prekresli na jiny pomer, musi se prepsat.
const rozmer = /viewBox="0 0 (\d+) (\d+)"/.exec(logo());
console.log(`\n   pomer stran loga: ${rozmer[1]} x ${rozmer[2]}`);
console.log('   (tyhle dve cisla patri do width/height u <img> v Hlavicce a index.astro)');

console.log('\nHotovo.');
