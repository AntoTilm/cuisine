// Les données d'un repas complet, pour les pages « Menu de la semaine » et « Recevoir ».
import { recettesListees, toutesLesRecettes, typesDe, dureeSimple } from './recettes.js';
import { HORS_RECETTE } from './assiette.js';
import { FAMILLES } from '../data/accompagnements.js';
import { cuisine } from '../data/cuisines.js';

// Les plats d'un soir : pas les brunchs.
const HORS_MENU = new Set(['petit-dejeuner-saumon-oeufs-bacon', 'oeufs-benedicte']);

/** { plats, entrees, desserts, noms, temps, horsRecette } ; `groupes` : ce qui va à côté d'un plat. */
export async function donneesRepas() {
  const parSlug = new Map((await toutesLesRecettes()).map((r) => [r.id, r]));
  const roleDe = (slug) => {
    const f = slug && parSlug.get(slug)?.data.famille;
    return f ? FAMILLES[f].role : null;
  };
  const fiche = (r) => {
    const p = r.data.portions;
    return {
      slug: r.id,
      titre: r.data.titre,
      cuisine: r.data.cuisine,
      nomCuisine: cuisine(r.data.cuisine)?.nom,
      saison: r.data.saison ?? '',
      asie: r.data.cuisine === 'asiatique' || /Chine|Japon|Corée|Thaï|Vietnam|Laos|Hawaï/.test(r.data.origine ?? ''),
      duree: dureeSimple(r),
      attente: r.data.simple.temps.attente,
      portions: { parPersonne: p.parPersonne, pas: p.pas, min: p.min ?? p.pas, unite: p.unite, pluriel: p.pluriel },
    };
  };
  const listees = await recettesListees();
  const plats = listees
    .filter((r) => r.data.type === 'plat' && !HORS_MENU.has(r.id))
    .map((r) => {
      const comprend = r.data.comprend ?? [];
      const groupes = (r.data.assiette ?? [])
        .map((g) => {
          // Un repas complet : le choix habituel du plat, sinon un accompagnement tiré au sort s'il en manque un.
          const manque =
            (g.role === 'feculent' && !comprend.length) || (g.role === 'legume' && !comprend.some((c) => roleDe(c.recette) === 'legume'));
          return g.defaut.length ? { toujours: g.defaut } : manque ? { parmi: g.choix.filter((s) => !(s in HORS_RECETTE)) } : null;
        })
        .filter(Boolean);
      return { ...fiche(r), comprend: comprend.map((c) => c.nom), groupes };
    });
  const deType = (t) => listees.filter((r) => typesDe(r).includes(t)).map(fiche);
  return {
    plats,
    entrees: deType('entree'),
    desserts: deType('dessert'),
    noms: {
      ...Object.fromEntries([...parSlug].map(([s, r]) => [s, r.data.titre])),
      ...Object.fromEntries(Object.entries(HORS_RECETTE).map(([s, x]) => [s, x.titre])),
    },
    temps: Object.fromEntries([...parSlug].map(([s, r]) => [s, { simple: r.data.simple.temps, chef: r.data.chef.temps }])),
    horsRecette: Object.keys(HORS_RECETTE),
  };
}
