// Mémoire du navigateur : mode préféré et liste de courses.
// Tout est protégé : en navigation privée, le stockage peut être indisponible.

const CLE_LISTE = 'carnet:liste';
const CLE_MODE = 'carnet:mode';

function lire(cle, defaut) {
  try {
    const v = localStorage.getItem(cle);
    return v ? JSON.parse(v) : defaut;
  } catch {
    return defaut;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    /* stockage indisponible : on continue sans mémoriser */
  }
}

export function modePrefere() {
  const m = lire(CLE_MODE, 'simple');
  return m === 'chef' ? 'chef' : 'simple';
}

export function memoriserMode(mode) {
  ecrire(CLE_MODE, mode);
}

export function lireListe() {
  const l = lire(CLE_LISTE, null) || {};
  return {
    recettes: Array.isArray(l.recettes) ? l.recettes : [],
    coches: l.coches && typeof l.coches === 'object' ? l.coches : {},
    extras: Array.isArray(l.extras) ? l.extras : [],
  };
}

export function ecrireListe(liste) {
  ecrire(CLE_LISTE, liste);
  window.dispatchEvent(new CustomEvent('carnet:liste'));
}

/**
 * Ajoute (ou met à jour) une recette dans la liste. `avec` : les accompagnements choisis
 * ({ slug, portions }), rangés sous le plat ; ceux d'un ajout précédent sont remplacés.
 */
export function ajouterRecette(slug, portions, mode, avec = []) {
  const liste = lireListe();
  liste.recettes = liste.recettes.filter((r) => r.pour !== slug);
  const existante = liste.recettes.find((r) => r.slug === slug && !r.pour);
  if (existante) Object.assign(existante, { portions, mode, avec: avec.map((a) => a.slug) });
  else liste.recettes.push({ slug, portions, mode, avec: avec.map((a) => a.slug) });
  const i = liste.recettes.findIndex((r) => r.slug === slug && !r.pour);
  liste.recettes.splice(i + 1, 0, ...avec.map((a) => ({ slug: a.slug, portions: a.portions, mode, pour: slug })));
  ecrireListe(liste);
}

export function dansLaListe(slug) {
  return lireListe().recettes.find((r) => r.slug === slug && !r.pour) || null;
}

export function nombreDansLaListe() {
  const l = lireListe();
  return l.recettes.length + l.extras.length;
}

const CLE_FAVORIS = 'carnet:favoris';
const CLE_MENU = 'carnet:menu';

export function lireFavoris() {
  const f = lire(CLE_FAVORIS, []);
  return Array.isArray(f) ? f : [];
}

/** Ajoute ou retire un favori ; renvoie le nouvel état. */
export function basculerFavori(slug) {
  const f = lireFavoris();
  const present = f.includes(slug);
  ecrire(CLE_FAVORIS, present ? f.filter((s) => s !== slug) : [...f, slug]);
  return !present;
}

// Une cuisson dure rarement plus d'une demi-journée : au-delà, minuteurs et étapes cochées sont oubliés.
const CLE_MINUTEURS = 'carnet:minuteurs';
const CLE_ETAPES = 'carnet:etapes';
const PERIME = 12 * 3600 * 1000;

export function lireMinuteurs() {
  const l = lire(CLE_MINUTEURS, []);
  return Array.isArray(l) ? l.filter((m) => m?.id && m.fin > Date.now() - PERIME) : [];
}

export function ecrireMinuteurs(minuteurs) {
  ecrire(CLE_MINUTEURS, minuteurs);
}

function lireToutesLesEtapes() {
  const e = lire(CLE_ETAPES, {});
  return Object.fromEntries(Object.entries(e && typeof e === 'object' ? e : {}).filter(([, x]) => x?.le > Date.now() - PERIME));
}

/** Les étapes déjà cochées d'une recette : { simple: [0, 1], chef: [] }. */
export function lireEtapes(slug) {
  return lireToutesLesEtapes()[slug]?.faites ?? {};
}

export function ecrireEtapes(slug, faites) {
  const e = lireToutesLesEtapes();
  if (Object.values(faites).some((l) => l.length)) e[slug] = { le: Date.now(), faites };
  else delete e[slug];
  ecrire(CLE_ETAPES, e);
}

/** L'heure du repas, gardée d'une recette à l'autre : « 19:30 ». */
export function lireHeure() {
  const h = lire('carnet:heure', '');
  return /^\d\d:\d\d$/.test(h) ? h : '19:30';
}

export function ecrireHeure(h) {
  ecrire('carnet:heure', h);
}

/** Le dernier repas composé sur la page « Recevoir » : { entree, plat, avec, dessert, personnes }. */
export function lireRecevoir() {
  const r = lire('carnet:recevoir', null);
  return r && typeof r === 'object' ? r : null;
}

export function ecrireRecevoir(repas) {
  ecrire('carnet:recevoir', repas);
}

export function lireMenu() {
  const m = lire(CLE_MENU, null);
  return m && typeof m === 'object' ? m : null;
}

export function ecrireMenu(menu) {
  ecrire(CLE_MENU, menu);
}
