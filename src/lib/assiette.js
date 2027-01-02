// Plats complets : rôles des accompagnements et choix qui ne sont pas des recettes.

export const ROLES = {
  feculent: { titre: 'Féculent', aucun: 'Sans féculent' },
  legume: { titre: 'Légumes', aucun: 'Sans légumes' },
  sauce: { titre: 'Sauce', aucun: 'Sans sauce' },
  autre: { titre: 'À côté', aucun: 'Rien' },
};

// Choix possibles sans recette : rien à cuisiner, rien sur la liste de courses.
export const HORS_RECETTE = {
  friterie: {
    titre: 'Frites de la friterie',
    resume: 'Un cornet par personne, pris en rentrant. Les commander « bien cuites » si la viande attend.',
  },
  pain: {
    titre: 'Du bon pain',
    resume: 'Un pain de campagne à croûte épaisse, pour saucer jusqu’à la dernière goutte.',
  },
};

/** Nombre de personnes servies par un plat, selon ses portions (rouleaux, grammes de viande…). */
export function personnes(portions, parPersonne = 1) {
  return Math.max(1, Math.ceil(portions / parPersonne - 0.01));
}

// Sauces montées dans la poêle de la viande : elles se font pendant son repos, pas avant.
// Le nombre dit combien de leurs premières étapes se font quand même à l'avance (concasser le poivre, émietter le fromage).
export const DANS_LA_POELE = {
  'sauce-au-poivre': { simple: 0, chef: 1 },
  'sauce-au-fromage': { simple: 0, chef: 1 },
};
const SAUCE_EN_PLUS = 5; // minutes pour préparer ses ingrédients, et autant au-delà du repos de la viande

/** Les temps d'un plat dont la sauce se fait dans la poêle pendant le repos. */
export function avecSaucePoele(temps) {
  return { ...temps, preparation: temps.preparation + SAUCE_EN_PLUS, cuisson: temps.cuisson + SAUCE_EN_PLUS, ...(temps.fin ? { fin: temps.fin + SAUCE_EN_PLUS } : {}) };
}
