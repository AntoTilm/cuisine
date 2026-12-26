// « À table à 19 h 30 » : à quelle heure commencer chaque plat quand on est seul en cuisine.
// On part de la fin. Une préparation occupe le cuisinier ; une cuisson ou une attente le libère, sauf une cuisson
// courte (une entrecôte, des œufs), qui demande de rester devant.
import { formaterDuree } from './quantites.js';

export const MARGE = 10; // minutes gardées avant de passer à table
const COURTE = 15;

/**
 * plats : [{ titre, temps: { preparation, cuisson, attente } }] ; fin : heure du repas, en minutes.
 * Renvoie les mêmes plats dans l'ordre où l'on commence, avec `debut` et `pret` en minutes (négatifs : la veille).
 */
export function horaire(plats, fin) {
  const l = plats.map((p) => {
    const { preparation = 0, cuisson = 0, attente = 0 } = p.temps;
    const devant = cuisson <= COURTE;
    return { ...p, actif: preparation + (devant ? cuisson : 0), libre: attente + (devant ? 0 : cuisson) };
  });
  // Ce qui se prépare en dernier se place en premier : le plat qui cuit le moins longtemps tout seul.
  l.sort((a, b) => a.libre - b.libre || a.actif - b.actif);
  let occupe = fin - MARGE;
  for (const p of l) {
    const finPrep = Math.min(occupe, fin - MARGE - p.libre);
    p.debut = Math.floor((finPrep - p.actif) / 5) * 5;
    p.pret = p.debut + p.actif + p.libre;
    occupe = p.debut;
  }
  return l.sort((a, b) => a.debut - b.debut);
}

/** « 25 min de préparation, puis 1 h de cuisson » */
export function detail({ temps: { preparation = 0, cuisson = 0, attente = 0 } }) {
  const l = [
    preparation && `${formaterDuree(preparation)} de préparation`,
    cuisson && `${formaterDuree(cuisson)} de cuisson`,
    attente >= 5 && `${formaterDuree(attente)} d’attente`,
  ].filter(Boolean);
  return l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}`;
}

const deux = (n) => String(n).padStart(2, '0');
/** 1090 → « 18 h 10 » ; les minutes d'un autre jour sont ramenées dans la journée. */
export function heure(min) {
  const m = ((min % 1440) + 1440) % 1440;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${deux(m % 60)}` : ''}`;
}
/** Le jour où l'on commence, dit par rapport au repas. */
export function jour(min) {
  const j = Math.floor(min / 1440);
  return j === 0 ? '' : j === -1 ? 'la veille' : `${-j} jours avant`;
}
