// Page « Recevoir » : une entrée, un plat et ses accompagnements, un dessert, et le déroulé du soir.
import { lireRecevoir, ecrireRecevoir, ajouterRecette, modePrefere, lireHeure, ecrireHeure } from './stockage.js';
import { libelleTemps, formaterDuree } from '../lib/quantites.js';
import { deroule, heure, jour, MARGE } from '../lib/horaire.js';

const { plats, entrees, desserts, noms, temps, horsRecette } = JSON.parse(document.getElementById('donnees-repas').textContent);
const LISTES = { entree: entrees, plat: plats, dessert: desserts };
const COURS = Object.keys(LISTES);
const base = document.querySelector('.page-menu').dataset.base;
const $ = (id) => document.getElementById(id);
const champs = $('reglages').elements;
const mode = modePrefere();
const saison = [3, 4, 5, 6, 7, 8].includes(new Date().getMonth()) ? 'ete' : 'hiver';

const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
const fiche = (cours, slug) => LISTES[cours].find((r) => r.slug === slug);
const accompagner = (slug) => (fiche('plat', slug)?.groupes ?? []).flatMap((g) => g.toujours ?? [auHasard(g.parmi)]);
/** Une recette de saison, différente de la précédente ; l'entrée vient du même bout du monde que le plat. */
function tirer(cours, sauf) {
  const l = LISTES[cours].filter((r) => r.slug !== sauf && (!r.saison || r.saison === saison));
  const plat = cours === 'entree' && fiche('plat', repas.plat);
  const accordees = plat ? l.filter((r) => r.asie === plat.asie) : l;
  return auHasard(accordees.length ? accordees : l).slug;
}
const personnes = () => Number(champs.personnes.value);
const quantite = ({ parPersonne, pas, min }) => Math.max(min, Math.ceil((personnes() * parPersonne) / pas - 0.02) * pas);

let repas = lireRecevoir() ?? {};
for (const c of ['plat', 'entree', 'dessert']) if (repas[c] == null || (repas[c] && !fiche(c, repas[c]))) repas[c] = tirer(c);
if (!Array.isArray(repas.avec) || repas.avec.some((s) => !(s in noms))) repas.avec = accompagner(repas.plat);
if (repas.personnes) champs.personnes.value = repas.personnes;
champs.heure.value = lireHeure();

const minutes = () => {
  const [h, m] = (champs.heure.value || '19:30').split(':').map(Number);
  return h * 60 + m;
};

/** Les plats et leur service : le plat 40 minutes après l'entrée, le dessert 45 minutes après le plat. */
function services() {
  const plat = repas.entree ? 40 : 0;
  const un = (slug, service) => ({ slug, titre: noms[slug], temps: temps[slug][mode], service });
  return [
    ...(repas.entree ? [un(repas.entree, 0)] : []),
    un(repas.plat, plat),
    ...repas.avec.filter((s) => temps[s]).map((s) => un(s, plat)),
    ...(repas.dessert ? [un(repas.dessert, plat + 45)] : []),
  ];
}

const suite = ({ cuisson = 0, attente = 0 }, compris) =>
  [!compris && cuisson && `${formaterDuree(cuisson)} de cuisson`, attente >= 5 && `${formaterDuree(attente)} d’attente`].filter(Boolean).join(' et ');

function phrase(g) {
  const t = g.plat?.titre;
  if (g.geste === 'servir') return [g.a === minutes() ? 'À table' : 'Servir', g.plats.map((p) => p.titre).join(', ')];
  if (g.geste === 'lancer') return [`Lancer la cuisson : ${t}`, formaterDuree(g.duree)];
  if (g.geste === 'cuire') return [`Cuire : ${t}`, `${formaterDuree(g.duree)}, sans s’éloigner`];
  if (g.geste === 'minute') return [`Préparer au dernier moment : ${t}`, formaterDuree(g.duree)];
  const compris = g.duree > (g.plat.temps.preparation ?? 0);
  const apres = suite(g.plat.temps, compris);
  return [t, `${formaterDuree(g.duree)} de préparation${compris ? ' et de cuisson' : ''}${apres ? `, puis ${apres}` : ''}`];
}

let texte = '';
function rendre() {
  for (const c of COURS) {
    const li = document.querySelector(`[data-cours="${c}"]`);
    const r = repas[c] && fiche(c, repas[c]);
    const a = li.querySelector('[data-titre]');
    li.querySelector('[data-choix]').value = repas[c];
    li.querySelector('h2').hidden = !r;
    li.querySelector('[data-infos]').textContent = r ? libelleTemps(temps[r.slug][mode]) : '';
    li.querySelector('[data-avec]').textContent = '';
    if (!r) continue;
    const q = quantite(r.portions);
    a.textContent = r.titre;
    a.href = `${base}recette/${r.slug}/?p=${q}${c === 'plat' ? `&avec=${repas.avec.join(',')}` : ''}`;
    if (r.portions.unite !== 'personne') li.querySelector('[data-infos]').textContent += `, ${q} ${q >= 2 ? r.portions.pluriel : r.portions.unite}`;
    const avec = c === 'plat' ? [...r.comprend, ...repas.avec.map((s) => noms[s])] : [];
    li.querySelector('[data-avec]').textContent = avec.length ? `Avec : ${avec.join(', ')}` : '';
  }
  const fin = minutes();
  const l = deroule(services(), fin);
  const lignes = l.map((g) => {
    const nuit = g.geste === 'preparer' && ((g.a % 1440) + 1440) % 1440 < 420;
    const [titre, detail] = phrase(g);
    return { quand: [jour(g.a), heure(g.a)].filter(Boolean).join(', '), titre, detail: detail + (nuit ? (g.a < 0 ? ' ; ou le soir d’avant' : ' ; ou la veille au soir') : ''), geste: g.geste };
  });
  $('deroule').replaceChildren(
    ...lignes.map((x) => {
      const li = document.createElement('li');
      li.className = `geste-${x.geste}`;
      const b = document.createElement('b');
      b.textContent = x.quand;
      const t = document.createElement('span');
      t.textContent = x.titre;
      const d = document.createElement('span');
      d.className = 'horaire-detail';
      d.textContent = x.detail;
      li.append(b, t, d);
      return li;
    }),
  );
  const d = new Date();
  const ici = d.getHours() * 60 + d.getMinutes();
  $('note-deroule').textContent =
    fin > ici && l[0].a < ici
      ? `Trop tard pour ce soir : en commençant maintenant, on passerait à table vers ${heure(Math.ceil((ici + fin - l[0].a) / 5) * 5)}.`
      : `${MARGE} min de marge avant de passer à table. Les heures se déplacent avec les invités : ce qui compte, c’est l’ordre.`;
  texte = `Repas pour ${personnes()}, à table à ${heure(fin)}\n${lignes.map((x) => `${x.quand} : ${x.titre} (${x.detail})`).join('\n')}`;
  $('courses').textContent = 'Tout ajouter à ma liste de courses';
  $('ajoute').hidden = true;
  ecrireRecevoir({ ...repas, personnes: personnes() });
}

document.querySelectorAll('[data-cours]').forEach((li) => {
  const c = li.dataset.cours;
  const choisir = (slug) => {
    repas[c] = slug;
    if (c === 'plat') repas.avec = accompagner(slug);
    rendre();
  };
  li.querySelector('[data-choix]').addEventListener('change', (ev) => choisir(ev.target.value));
  li.querySelector('[data-autre]').addEventListener('click', () => choisir(tirer(c, repas[c])));
});
$('hasard').addEventListener('click', () => {
  for (const c of ['plat', 'entree', 'dessert']) repas[c] = tirer(c, repas[c]);
  repas.avec = accompagner(repas.plat);
  rendre();
});
$('reglages').addEventListener('submit', (ev) => ev.preventDefault());
$('reglages').addEventListener('change', (ev) => {
  if (ev.target.name === 'heure' && ev.target.value) ecrireHeure(ev.target.value);
  rendre();
});
$('courses').addEventListener('click', () => {
  for (const c of COURS) {
    if (!repas[c]) continue;
    const avec = c === 'plat' ? repas.avec.filter((s) => !horsRecette.includes(s)).map((slug) => ({ slug, portions: personnes() })) : [];
    ajouterRecette(repas[c], quantite(fiche(c, repas[c]).portions), mode, avec);
  }
  $('courses').textContent = 'Ajouté à ma liste de courses';
  $('ajoute').hidden = false;
});
$('copier').addEventListener('click', async (ev) => {
  const b = ev.currentTarget;
  try {
    await navigator.clipboard.writeText(texte);
    b.textContent = 'Déroulé copié';
  } catch {
    b.textContent = 'Copie impossible ici';
  }
  setTimeout(() => (b.textContent = 'Copier le déroulé'), 2500);
});
rendre();
