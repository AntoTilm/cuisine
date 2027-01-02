// L'équivalent en grammes des cuillères, des volumes et des pièces, pour tout peser à la balance.
// Poids nets (épluchés, parés, sans coquille), arrondis à un calibre courant.
import { sansAccents } from './rayons.js';
import { normaliser, formater, uniteConnue } from './quantites.js';

// Grammes par millilitre : 1 c. à soupe = 15 ml, 1 c. à café = 5 ml. La première règle qui correspond gagne.
const DENSITES = [
  [/noix de coco rapee/, 0.35], [/lait de coco/, 1], [/eau de fleur/, 1], [/poudre de riz|farine de riz/, 0.6],
  [/(poudre|moulue?) ?(d'|de )?ail|ail en poudre/, 0.62], [/poudre d'oignon/, 0.48], [/dashi/, 0.65], [/piment.*(flocon|alep)|flocons? de piment/, 0.38],
  [/piment.*jamaique/, 0.4], [/piment.*(poudre|cayenne)/, 0.54], [/huile pimentee/, 0.95], [/(puree|pate) de piment|sriracha|harissa/, 1.1],
  [/huile/, 0.92], [/graisse/, 0.9], [/vinaigre balsamique/, 1.07], [/vinaigre/, 1.01],
  [/sauce d'huitre/, 1.25], [/sauce caramel/, 1.3], [/soja (claire|foncee)|sauce soja|kikkoman/, 1.17], [/lait de soja/, 1.03], [/poisson \(|sauce (de )?poisson|nuoc/, 1.2], [/worcestershire/, 1.1],
  [/sirop|miel|gelee/, 1.38], [/melasse/, 1.35], [/mirin/, 1.15], [/tamarin/, 1.2], [/concentre de tomate/, 1.07], [/coulis|ketchup/, 1.08],
  [/moutarde|raifort|yaourt|creme|mascarpone/, 1.02], [/mayonnaise/, 0.95], [/lait|babeurre/, 1.03],
  [/calvados|cognac|kirsch/, 0.95], [/jus|bouillon|fond |fond$|fumet|eau|vin |vin$|riesling|porto|madere|sake|biere|cidre|alcool de riz|cafe/, 1],
  [/gros sel/, 1.1], [/\bsel\b/, 1.2], [/cassonade/, 0.9], [/sucre/, 0.85], [/bicarbonate|levure chimique/, 0.92], [/ammoniaque/, 0.8], [/levure maltee/, 0.35], [/pectine/, 0.65],
  [/farine/, 0.55], [/fecule|maizena/, 0.6], [/chapelure/, 0.45], [/sesame/, 0.6], [/riz/, 0.85], [/cornichon/, 0.65],
  [/gingembre|galanga/, 0.9], [/persil|coriandre hachee|ciboulette/, 0.25], [/(graines de coriandre)/, 0.33], [/fenouil|celeri|cumin/, 0.42],
  [/poivre de sichuan/, 0.35], [/poivre.*grains/, 0.55], [/poivre|paprika|muscade/, 0.46], [/curcuma/, 0.6], [/cannelle|vanille|sumac/, 0.52], [/origan|thym|herbes de provence/, 0.22],
  [/epices|ras el hanout/, 0.42],
];

// Grammes par pièce.
const PIECES = [
  [/echalote/, 30], [/^ail\b/, 50], [/gros oignon/, 250], [/(oignons? (nouveau|vert)|cebette|ciboule)/, 15], [/oignon/, 120],
  [/blancs? d'oeuf/, 30], [/jaunes? d'oeuf/, 18], [/\boeuf/, 50],
  [/citron vert/, 70], [/citron/, 110], [/orange/, 180], [/pomme de terre|pommes de terre/, 120], [/pomme/, 160], [/poires?\b/, 170], [/demi-peche/, 60], [/peche/, 140], [/mangue/, 300], [/grenade/, 250], [/ananas/, 900], [/avocat/, 150],
  [/carotte/, 90], [/navet/, 150], [/radis/, 10], [/poireau/, 200], [/poivron/, 160], [/courgette/, 220], [/aubergine/, 280], [/concombre/, 350], [/chicon/, 150], [/celeri-rave/, 800],
  [/chou-fleur/, 1000], [/chou rouge/, 1000], [/tomates? cerise/, 15], [/tomate/, 120], [/epis? de mais/, 200], [/champignons? parfume/, 4],
  [/piment oiseau/, 1], [/piment seche/, 1], [/jalapeno|chipotle/, 15], [/piment/, 15],
  [/feuilles? de laitue/, 10], [/iceberg/, 500], [/sucrine/, 120], [/laitue|salade/, 250],
  [/carcasse/, 400], [/cuisses? de canard/, 250], [/hauts? de cuisse/, 130], [/cuisses? de poulet/, 220], [/(blancs?|supremes?) de poulet/, 170], [/jarret/, 1000], [/merguez/, 60], [/morteau/, 350], [/strasbourg/, 50], [/saucisse chinoise/, 40], [/steak/, 180], [/tournedos/, 165], [/foie gras/, 55], [/crevette/, 15], [/anchois/, 4],
  [/mozzarella|burrata/, 125], [/croute de parmesan/, 40], [/cornichon/, 15], [/bouillon cube/, 10], [/chocolat/, 10],
  [/pate (brisee|feuilletee)/, 230], [/croutes? feuilletee/, 30], [/baguette/, 250], [/pain burger/, 70], [/pain libanais/, 80], [/pain/, 400], [/tortillas? completes/, 60], [/tortilla/, 30], [/galette de riz/, 12], [/gyoza/, 7], [/nori/, 3],
  [/badiane|anis etoile/, 1.5], [/baton de cannelle/, 4], [/cardamome noire/, 2], [/gousse de vanille/, 3], [/genievre/, 0.1], [/clous? de girofle/, 0.1], [/grains de poivre/, 0.04],
];
const PAR_UNITE = {
  gousse: [[/ail/, 5]],
  tranche: [[/bacon/, 20], [/cheddar/, 20], [/gingembre/, 3], [/parme/, 15], [/jambon/, 35], [/lardo/, 8], [/pancetta/, 10], [/pain de campagne/, 45], [/pain/, 35]],
  bouquet: [[/./, 30]],
  botte: [[/oignon/, 120], [/ciboulette/, 25], [/./, 50]],
  brin: [[/ciboulette/, 0.5], [/romarin/, 2], [/./, 1]],
  branche: [[/citronnelle/, 20], [/celeri/, 50], [/thym/, 1]],
  feuille: [[/chou/, 50], [/gelatine/, 2], [/./, 0.4]],
  cm: [[/gingembre|galanga/, 8]],
  boite: [[/thon/, 140], [/haricot|pois chiche|tomate|coco/, 400]],
  cube: [[/bouillon/, 10]],
};
const CUILLERES = { cs: 15, cc: 5 };
const chercher = (table, n) => table?.find(([motif]) => motif.test(n))?.[1] ?? null;
const nombre = (t) => Number(t.replace(',', '.'));

/** Grammes pour une unité de cet ingrédient (une cuillère, un millilitre, une pièce), ou null si on ne sait pas. */
export function poidsUnitaire(nom, unite = 'piece', note = '', qte = 1) {
  const n = sansAccents(nom);
  const c = sansAccents(note);
  if (['g', 'kg', 'pincee', 'sachet', 'pot'].includes(unite)) return null;
  const vol = CUILLERES[unite] ?? (normaliser(1, unite).u === 'ml' ? normaliser(1, unite).q : null);
  if (vol) {
    const d = chercher(DENSITES, n);
    return d && d * vol;
  }
  // La note de la recette passe avant le calibre moyen : « environ 180 g pièce », « boules de 125 g », « environ 1,2 kg ».
  const dit = c.match(/(\d+(?:,\d+)?)(?: a (\d+(?:,\d+)?))? (k?g)\b( piece)?/);
  if (dit && !/pour \d/.test(c)) {
    const g = ((nombre(dit[1]) + nombre(dit[2] ?? dit[1])) / 2) * (dit[3] === 'kg' ? 1000 : 1);
    if (dit[4] || unite === 'boite' || /(boules|feuilles) de \d/.test(c)) return g;
    if (/environ \d/.test(c)) return g / qte;
  }
  if (unite !== 'piece') return chercher(PAR_UNITE[unite], n);
  if (/^(quelques gouttes|un trait)$/.test(c)) return null;
  if (/\boeuf/.test(n) && !/jaune|blanc/.test(n)) {
    if (/^les? blancs?( seulement)?$/.test(c)) return 30;
    if (/^les? jaunes?$/.test(c)) return 18;
    if (c === '1 entier + 2 jaunes') return 86 / 3;
  }
  if (/citron/.test(n)) {
    if (/^(le )?jus$/.test(c)) return /vert/.test(n) ? 30 : 40;
    if (/^le zeste$/.test(c)) return 3;
  }
  const g = chercher(PIECES, n);
  if (!g) return null;
  return g * (/^petite?s?\b/.test(c) ? 0.7 : /^(gros|grosses?|grande?s?)\b/.test(c) ? 1.4 : 1);
}

/** « 14 g », « ≈ 120 g » pour ce qui se compte (le calibre varie), ou '' quand le poids est inconnu ou infime. */
export function textePoids(q, unite, parUnite) {
  if (!parUnite || q == null || q * parUnite < 0.45) return '';
  const mesure = unite in CUILLERES || normaliser(1, unite).u === 'ml';
  const g = q * parUnite;
  return `${mesure ? '' : '≈ '}${formater(!mesure && g >= 20 ? Math.round(g / 5) * 5 : g, 'g')}`;
}

/** Une quantité et son poids : « 1 c. à soupe (14 g) ». */
export function quantitePesee(q, unite, parUnite) {
  const g = textePoids(q, unite, parUnite);
  return formater(q, unite) + (g ? ` (${g})` : '');
}

/** L'ingrédient nommé juste après une quantité dans une phrase : « … d'huile d'olive, l'ail… » → « huile d'olive ». */
export function poidsDapresSuite(suite, unite) {
  const m = uniteConnue(unite) && suite.match(/^ (?:de l['’]|de la |du |d['’]|de (?:leur )?)([^.,:;()+]{2,30})/);
  return m ? poidsUnitaire(m[1], unite) : null;
}

const MOTS = { une: 1, '½': 0.5, '¼': 0.25 };
/** Les cuillères écrites en toutes lettres dans les phrases : « 1 c. à soupe d'huile » → « 1 c. à soupe (14 g) d'huile ». */
export function peserPhrases(texte) {
  return texte.replace(/(^|[^\p{L}\d])(\d+(?:,\d+)?|une|½|¼) (c\.|cuillères?) à (soupe|café)(?= )/giu, (tout, avant, n, c, type, pos) => {
    const unite = type === 'soupe' ? 'cs' : 'cc';
    const suite = texte.slice(pos + tout.length);
    const g = poidsDapresSuite(suite, unite);
    const t = textePoids(MOTS[n.toLowerCase()] ?? nombre(n), unite, g);
    return t && !/^[^.,;]*\(environ \d+ g\)/.test(suite) ? `${tout} (${t})` : tout;
  });
}
