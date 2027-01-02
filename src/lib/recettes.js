// Outils côté serveur (rendu des pages).
import { getCollection } from 'astro:content';
import { CUISINES } from '../data/cuisines.js';
import { QUANTITE_DIRECTE, uniteConnue } from './quantites.js';
import { poidsUnitaire, poidsDapresSuite, quantitePesee, peserPhrases } from './poids.js';
import { textesCalcul } from './entrecote.js';

export async function toutesLesRecettes() {
  const recettes = await getCollection('recettes');
  return recettes.sort((a, b) => a.data.titre.localeCompare(b.data.titre, 'fr'));
}

/** Les recettes affichées dans les sommaires : les variantes sont rangées sous leur recette principale. */
export async function recettesListees() {
  return (await toutesLesRecettes()).filter((r) => !r.data.varianteDe);
}

export function parCuisine(recettes) {
  return CUISINES.map((c) => ({ ...c, recettes: recettes.filter((r) => r.data.cuisine === c.slug) })).filter(
    (c) => c.recettes.length,
  );
}

/** Tous les types d'une recette : le principal, puis les secondaires (`aussi`). */
export function typesDe(r) {
  return [r.data.type, ...r.data.aussi];
}

/** Les plats (et entrées) qui proposent ou contiennent cette recette, par slug d'accompagnement. */
export function platsParAccompagnement(recettes) {
  const index = new Map();
  for (const r of recettes) {
    if (r.data.varianteDe) continue;
    const slugs = new Set([
      ...(r.data.comprend ?? []).map((c) => c.recette).filter(Boolean),
      ...(r.data.assiette ?? []).flatMap((g) => g.choix),
      ...(r.data.servirAvec ?? []),
    ]);
    for (const s of slugs) if (s !== r.id) index.set(s, [...(index.get(s) ?? []), r]);
  }
  return index;
}

/** Lien interne qui respecte le `base` d'Astro (utile si le site est publié dans un sous-dossier). */
export function lien(chemin = '') {
  const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
  return base + chemin.replace(/^\//, '');
}

export function portionsDefaut(r) {
  return r.portions.defaut ?? r.portions.base;
}

/** Temps en cuisine : préparation et cuisson, sans l'attente. */
export function dureeActive(temps) {
  return (temps.preparation || 0) + (temps.cuisson || 0);
}

/** Du premier geste à l'assiette, attente comprise : c'est ce que regardent les filtres « Prêt en ». */
export function dureeTotale(temps) {
  return dureeActive(temps) + (temps.attente || 0);
}

const echapper = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function trouverIngredient(recette, cle) {
  for (const g of recette.ingredients) for (const it of g.items) if (it.cle === cle) return it;
  return null;
}

/**
 * Texte d'étape → HTML. {cle} devient la quantité de l'ingrédient (mise à jour avec les portions),
 * {3 cs} une quantité écrite sur place (mise à jour elle aussi),
 * {@face} etc. devient un résultat du calculateur de cuisson.
 */
export function etapeEnHtml(texte, recette, slug) {
  const facteur = portionsDefaut(recette) / recette.portions.base;
  const calc = textesCalcul(3, 'saignant');
  const quantite = (q, u, g) => `<span class="qte" data-q="${q}" data-u="${u}"${g ? ` data-g="${g}"` : ''}>${quantitePesee(q * facteur, u, g)}</span>`;
  const direct = echapper(peserPhrases(texte)).replace(QUANTITE_DIRECTE, (tout, q, u, pos, phrase) => {
    if (!uniteConnue(u)) throw new Error(`${slug} : unité inconnue dans {${q} ${u}}`);
    return quantite(Number(q), u, poidsDapresSuite(phrase.slice(pos + tout.length), u));
  });
  return direct.replace(/\{(@?)([a-z]+)\}/g, (_, arobase, cle) => {
    if (arobase) {
      if (!(cle in calc)) throw new Error(`${slug} : résultat de calcul inconnu {@${cle}}`);
      return `<span class="calc" data-calc="${cle}">${calc[cle]}</span>`;
    }
    const it = trouverIngredient(recette, cle);
    if (!it || it.qte == null) throw new Error(`${slug} : ingrédient {${cle}} introuvable ou sans quantité`);
    return quantite(it.qte, it.unite || 'piece', poidsUnitaire(it.nom, it.unite, it.note, it.qte));
  });
}

/** Notes : paragraphes séparés par une ligne vide, lignes « - » en liste. */
export function noteEnHtml(texte) {
  return peserPhrases(texte)
    .trim()
    .split(/\n\s*\n/)
    .map((bloc) => {
      const lignes = bloc.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lignes.every((l) => l.startsWith('- '))) {
        return `<ul>${lignes.map((l) => `<li>${echapper(l.slice(2))}</li>`).join('')}</ul>`;
      }
      return `<p>${echapper(lignes.join(' '))}</p>`;
    })
    .join('');
}

/** Données minimales envoyées au navigateur pour les listes de courses. */
export function donneesClient(entree) {
  const r = entree.data;
  return {
    slug: entree.id,
    titre: r.titre,
    portions: r.portions,
    ingredients: r.ingredients,
    temps: { simple: r.simple.temps, chef: r.chef.temps },
  };
}

/** Temps en cuisine de la version simple, pour composer un menu. */
export function dureeSimple(r) {
  return dureeActive(r.data.simple.temps);
}
