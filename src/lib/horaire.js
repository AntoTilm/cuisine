// « À table à 19 h 30 » : à quelle heure faire quoi quand on est seul en cuisine. On part de la fin.
//
// Chaque recette se découpe en trois temps, tirés de ses `temps` (en minutes) :
//   1. la préparation, qui occupe le cuisinier ;
//   2. ce qui se fait tout seul : une longue cuisson, une marinade, un repos ;
//   3. la fin (`temps.fin`), ce qui reste après l'attente, juste avant de servir : frire les croquettes, saisir la viande marinée.
import { formaterDuree } from './quantites.js';

export const MARGE = 10; // minutes gardées avant de passer à table
const COURTE = 15; // une cuisson aussi courte demande de rester devant
const DEVANT = 20; // une fin aussi courte aussi ; au-delà, c'est le four qui travaille

function decouper({ preparation = 0, cuisson = 0, attente = 0, fin = 0 }, pendant) {
  // Pendant le repas, une cuisson courte se fait au dernier moment, même sans attente avant elle.
  const f = fin || (pendant && cuisson <= COURTE ? cuisson || (!attente && preparation <= 10 ? preparation : 0) : 0);
  const cuireAvant = Math.max(0, cuisson - f);
  const preparer = preparation - Math.max(0, f - cuisson);
  const seule = cuireAvant > COURTE;
  return { actif: preparer + (seule ? 0 : cuireAvant), libre: attente + (seule ? cuireAvant : 0), fin: f, cuireAvant, seule };
}

/**
 * plats = [{ titre, temps, service }], `service` en minutes après l'heure du repas (0 : prêt pour passer à table).
 * Tout se prépare avant de passer à table ; pendant le repas, il ne reste qu'à lancer une cuisson ou à finir un plat.
 * Renvoie les gestes dans l'ordre : { a, geste: 'preparer' | 'lancer' | 'finir' | 'servir', duree, plat | plats, pret }.
 */
export function deroule(plats, heureRepas) {
  const avant = heureRepas - MARGE;
  const gestes = [];
  const pris = []; // [début, fin] des gestes qui demandent d'être là
  const placer = (duree, limite) => {
    let debut = Math.floor((limite - duree) / 5) * 5;
    for (let gene; (gene = pris.find(([d, f]) => d < debut + duree && f > debut)); ) debut = Math.floor((gene[0] - duree) / 5) * 5;
    pris.push([debut, debut + duree]);
    return debut;
  };
  // Le plat principal se finit en dernier : ses accompagnements passent avant lui.
  const l = plats
    .map((plat) => ({ plat, service: plat.service ?? 0, ...decouper(plat.temps, plat.service > 0) }))
    .map((x) => ({ ...x, servi: heureRepas + x.service - (x.fin || x.service ? 5 : MARGE) }));
  for (const x of l) {
    x.limite = x.servi - x.libre;
    if (x.fin) {
      const debut = x.fin <= DEVANT ? placer(x.fin, x.servi) : Math.floor((x.servi - x.fin) / 5) * 5;
      gestes.push({ a: debut, geste: 'finir', duree: x.fin, plat: x.plat });
      x.limite = debut - x.libre;
    } else if (x.service && x.seule && x.limite > avant) {
      gestes.push({ a: Math.floor(x.limite / 5) * 5, geste: 'lancer', duree: x.cuireAvant, plat: x.plat });
    }
    x.limite = Math.min(avant, x.limite);
  }
  // Ce qui se prépare le plus tard se place d'abord.
  for (const x of l.filter((y) => y.actif > 0).sort((a, b) => b.limite - a.limite || a.actif - b.actif)) {
    const debut = placer(x.actif, x.limite);
    gestes.push({ a: debut, geste: 'preparer', duree: x.actif, plat: x.plat, libre: x.libre, pret: x.fin ? null : debut + x.actif + x.libre });
  }
  for (const s of [...new Set(l.map((x) => x.service))]) gestes.push({ a: heureRepas + s, geste: 'servir', plats: l.filter((x) => x.service === s).map((x) => x.plat) });
  const rang = { servir: 0, lancer: 1, preparer: 2, finir: 3 };
  return gestes.sort((a, b) => a.a - b.a || rang[a.geste] - rang[b.geste]);
}

/** « Finir : Croquettes aux crevettes grises » */
export function titreGeste(g) {
  const avant = { lancer: 'Lancer la cuisson : ', finir: g.duree > DEVANT ? 'Cuire : ' : 'Finir : ' }[g.geste] ?? '';
  return avant + g.plat.titre;
}

/** Ce que l'on fait, dit en une ligne : « 25 min de préparation, puis 1 h de cuisson ». */
export function detail(g) {
  const { cuisson = 0, attente = 0 } = g.plat.temps;
  if (g.geste === 'lancer') return formaterDuree(g.duree);
  if (g.geste === 'finir') return `${formaterDuree(g.duree)}${g.duree <= DEVANT ? ', sans s’éloigner' : ''}`;
  const { fin, cuireAvant, seule } = decouper(g.plat.temps, g.plat.service > 0);
  const suite = [seule && `${formaterDuree(cuireAvant)} de cuisson`, attente >= 5 && `${formaterDuree(attente)} d’attente`].filter(Boolean);
  const compris = !seule && cuireAvant > 0 && cuisson > 0;
  return `${formaterDuree(g.duree)} de préparation${compris ? ' et de cuisson' : ''}${suite.length ? `, puis ${suite.join(' et ')}` : ''}${fin && !suite.length && !compris ? ', cuisson au dernier moment' : ''}`;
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
/** « la veille, 18 h 10 » */
export const quand = (min) => [jour(min), heure(min)].filter(Boolean).join(', ');
/** Personne ne se lève à 4 h pour un bourguignon : ce qui attend ou mijote longtemps se fait aussi bien la veille. */
export function laVeille(g) {
  const { cuisson = 0, attente = 0 } = g.plat?.temps ?? {};
  if (g.geste !== 'preparer' || ((g.a % 1440) + 1440) % 1440 >= 420 || (attente < 240 && cuisson < 120)) return '';
  return g.a < 0 ? ' ; ou le soir d’avant' : ' ; ou la veille au soir';
}
