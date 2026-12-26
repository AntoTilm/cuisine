// Page « Menu de la semaine » : tirage de repas complets, gardé dans le navigateur.
import { lireFavoris, lireMenu, ecrireMenu, ajouterRecette, modePrefere, lireHeure } from './stockage.js';
import { libelleTemps } from '../lib/quantites.js';
import { horaire, heure, jour } from '../lib/horaire.js';

const { plats, noms, temps, horsRecette } = JSON.parse(document.getElementById('donnees-menu').textContent);
const parSlug = new Map(plats.map((p) => [p.slug, p]));
const base = document.querySelector('.page-menu').dataset.base;
const $ = (id) => document.getElementById(id);
const form = $('reglages');
const champs = form.elements;

const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
const saisonActuelle = () => ([3, 4, 5, 6, 7, 8].includes(new Date().getMonth()) ? 'ete' : 'hiver');

let repas = []; // { slug, avec: [slugs], garde }

function candidats() {
  const max = Number(champs.temps.value) || Infinity;
  const saison = champs.saison.value;
  const favoris = champs.favoris.checked ? new Set(lireFavoris()) : null;
  return plats.filter((p) => p.duree <= max && (!saison || !p.saison || p.saison === saison) && (!favoris || favoris.has(p.slug)));
}

/** Tire un plat absent du menu, dans la cuisine la moins présente si possible. */
function tirer(autres, sauf) {
  const pris = new Set([...autres.map((r) => r.slug), sauf]);
  const libres = candidats().filter((p) => !pris.has(p.slug));
  if (!libres.length) return null;
  const compte = (c) => autres.filter((r) => parSlug.get(r.slug).cuisine === c).length;
  const mini = Math.min(...libres.map((p) => compte(p.cuisine)));
  const cuisines = [...new Set(libres.filter((p) => compte(p.cuisine) === mini).map((p) => p.cuisine))];
  const c = auHasard(cuisines);
  const plat = auHasard(libres.filter((p) => p.cuisine === c));
  const avec = plat.groupes.flatMap((g) => g.toujours ?? [auHasard(g.parmi)]);
  return { slug: plat.slug, avec, garde: false };
}

/** Garde les repas gardés à leur place et remplit le reste. */
function composer(toutChanger) {
  const n = Number(champs.repas.value);
  const anciens = repas.slice(0, n);
  const conserves = anciens.map((r) => (toutChanger && !r.garde ? null : r));
  while (conserves.length < n) conserves.push(null);
  for (let i = 0; i < n; i++) {
    if (!conserves[i]) conserves[i] = tirer(conserves.filter(Boolean), toutChanger ? anciens[i]?.slug : undefined);
  }
  repas = conserves.filter(Boolean);
  rendre();
}

const quantite = (p) => {
  const { parPersonne, pas, min } = p.portions;
  return Math.max(min, Math.ceil((Number(champs.personnes.value) * parPersonne) / pas) * pas);
};

function el(tag, cls, texte) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (texte != null) e.textContent = texte;
  return e;
}

function carte(r, i) {
  const p = parSlug.get(r.slug);
  const li = el('li', r.garde ? 'menu-jour garde' : 'menu-jour');
  li.append(el('p', 'menu-numero', `Repas ${i + 1}`));
  const h = el('h2');
  const a = el('a', null, p.titre);
  a.href = `${base}recette/${p.slug}/?p=${quantite(p)}&avec=${r.avec.join(',')}`;
  h.append(a);
  li.append(h);
  const avec = [...p.comprend, ...r.avec.map((s) => noms[s])];
  if (avec.length) li.append(el('p', 'menu-avec', `Avec : ${avec.join(', ')}`));
  li.append(el('p', 'menu-infos', `${p.nomCuisine}, ${libelleTemps({ preparation: p.duree, attente: p.attente })}`));
  // L'heure du repas se règle sur la page d'une recette, sous « Composer l'assiette ».
  const [hh, mm] = lireHeure().split(':').map(Number);
  const table = hh * 60 + mm;
  const debut = horaire([r.slug, ...r.avec].filter((s) => temps[s]).map((s) => ({ temps: temps[s][modePrefere()] })), table)[0].debut;
  li.append(el('p', 'menu-infos', `Pour ${heure(table)} : commencer ${jour(debut) ? `${jour(debut)}, ` : ''}à ${heure(debut)}`));

  const actions = el('div', 'menu-boutons');
  const garder = el('button', 'puce', r.garde ? 'Gardé' : 'Garder');
  garder.type = 'button';
  garder.setAttribute('aria-pressed', String(r.garde));
  garder.setAttribute('aria-label', `Garder ${p.titre}`);
  garder.addEventListener('click', () => {
    r.garde = !r.garde;
    rendre();
    $('jours').children[i].querySelector('.puce').focus();
  });
  const changer = el('button', 'puce', 'Changer');
  changer.type = 'button';
  changer.setAttribute('aria-label', `Changer ${p.titre}`);
  changer.addEventListener('click', () => {
    const nouveau = tirer(repas.filter((x) => x !== r), r.slug);
    if (!nouveau) return dire('Aucun autre plat avec ces réglages.');
    repas[i] = nouveau;
    rendre();
    $('jours').children[i].querySelectorAll('.puce')[1].focus();
  });
  actions.append(garder, changer);
  li.append(actions);
  return li;
}

function dire(t) {
  $('message').textContent = t;
  $('message').hidden = !t;
}

function rendre() {
  const n = Number(champs.repas.value);
  $('jours').replaceChildren(...repas.map(carte));
  if (champs.favoris.checked && !lireFavoris().length) dire('Pas encore de favori : touche le cœur en haut d’une recette.');
  else if (repas.length < n) dire(`Seulement ${repas.length} plat${repas.length > 1 ? 's' : ''} avec ces réglages.`);
  else dire('');
  $('courses').disabled = !repas.length;
  $('courses').textContent = 'Tout ajouter à ma liste de courses';
  $('ajoute').hidden = true;
  ecrireMenu({
    repas,
    reglages: Object.fromEntries(['repas', 'personnes', 'temps', 'saison'].map((k) => [k, champs[k].value])),
    favoris: champs.favoris.checked,
  });
}

$('autre').addEventListener('click', () => composer(true));
$('courses').addEventListener('click', () => {
  const mode = modePrefere();
  const n = Number(champs.personnes.value);
  repas.forEach((r) =>
    ajouterRecette(
      r.slug,
      quantite(parSlug.get(r.slug)),
      mode,
      r.avec.filter((s) => !horsRecette.includes(s)).map((slug) => ({ slug, portions: n })),
    ),
  );
  $('courses').textContent = 'Ajouté à ma liste de courses';
  $('ajoute').hidden = false;
});
form.addEventListener('submit', (ev) => ev.preventDefault());
form.addEventListener('change', (ev) => {
  if (['temps', 'saison', 'favoris'].includes(ev.target.name)) {
    // On ne retire que les repas qui ne respectent plus les réglages.
    const ok = new Set(candidats().map((p) => p.slug));
    repas = repas.filter((r) => r.garde || ok.has(r.slug));
  }
  composer(false);
});

const memoire = lireMenu();
champs.saison.value = saisonActuelle();
if (memoire) {
  for (const [k, v] of Object.entries(memoire.reglages ?? {})) if (champs[k]) champs[k].value = v;
  champs.favoris.checked = !!memoire.favoris;
  // Recettes ou accompagnements disparus du site depuis : on les ignore.
  repas = (memoire.repas ?? []).filter((r) => parSlug.has(r.slug)).map((r) => ({ ...r, avec: r.avec.filter((s) => s in noms) }));
}
composer(false);
