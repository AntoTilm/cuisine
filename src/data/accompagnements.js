// Les accompagnements, rangés par famille (ordre de la page /accompagnements/).
// `role` : la place de la famille dans l'assiette (voir ROLES dans src/lib/assiette.js).
export const FAMILLES = {
  'pommes-de-terre': { titre: 'Pommes de terre', role: 'feculent', intro: 'Frites, rôties, en purée ou en gratin.' },
  'riz-cereales': { titre: 'Riz et céréales', role: 'feculent', intro: 'Riz, semoule et polenta.' },
  pates: { titre: 'Pâtes et nouilles', role: 'feculent', intro: 'En petite portion, à côté du plat.' },
  legumes: { titre: 'Légumes chauds', role: 'legume', intro: 'Poêlés, rôtis, braisés ou glacés.' },
  salades: { titre: 'Salades', role: 'legume', intro: 'Pour la fraîcheur et le croquant.' },
  pains: { titre: 'Pains', role: 'autre', intro: 'Pour saucer.' },
  'a-cote': { titre: 'Petits à-côtés', role: 'autre', intro: 'Compotes et pickles : une cuillère suffit.' },
};
