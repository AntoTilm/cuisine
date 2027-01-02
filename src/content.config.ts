import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';
import { FAMILLES } from './data/accompagnements.js';

const MODES = ['simple', 'chef'] as const;
const TYPES = ['entree', 'plat', 'accompagnement', 'sauce', 'dessert'] as const;

const ingredient = z.object({
  nom: z.string(),
  qte: z.number().positive().optional(),
  // g, kg, ml, cl, dl, l, cs, cc, pincee, gousse, tranche, bouquet, botte, brin, branche, feuille, cm, boite, sachet, pot, cube
  unite: z.string().optional(),
  note: z.string().optional(),
  // Identifiant utilisé dans les étapes : {cle} affiche la quantité mise à l'échelle.
  cle: z.string().optional(),
  mode: z.enum(MODES).optional(),
  optionnel: z.boolean().optional(),
  // Préparation faite dans la recette (bouillon maison…) : pas dans la liste de courses.
  maison: z.boolean().optional(),
  rayon: z.string().optional(),
}).strict(); // une virgule non protégée dans une note crée une clé inconnue : on la signale

const etape = z.union([
  z.string(),
  z.object({
    titre: z.string().optional(),
    texte: z.string(),
    // En secondes. Une liste quand l'étape a plusieurs temps : [2400, 3600] = 40 min couvert, puis 1 h découvert.
    minuteur: z.union([z.number().int().positive(), z.array(z.number().int().positive()).min(2)]).optional(),
    alerte: z.array(z.string()).optional(),
  }),
]);

const temps = z
  .object({
    preparation: z.number().int().nonnegative().default(0),
    cuisson: z.number().int().nonnegative().default(0),
    attente: z.number().int().nonnegative().default(0),
    // Ce qui reste à faire après l'attente, juste avant de servir (compris dans la préparation et la cuisson).
    fin: z.number().int().positive().optional(),
  })
  .refine((t) => !t.fin || (t.attente > 0 && t.fin <= t.preparation + t.cuisson), {
    message: '« fin » se compte après une attente, et fait partie de la préparation et de la cuisson',
  });

const version = z.object({
  temps,
  etapes: z.array(etape).min(1),
  astuces: z.array(z.string()).optional(),
});

const recettes = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/recettes' }),
  schema: z
    .object({
    titre: z.string(),
    cuisine: z.enum(['francaise', 'belge', 'italienne', 'mediterraneenne', 'americaine', 'britannique', 'asiatique', 'healthy', 'autres-horizons']),
    origine: z.string().optional(),
    type: z.enum(TYPES),
    // Autres types sous lesquels ranger la recette (un riz cantonais est un plat, mais aussi un accompagnement).
    aussi: z.array(z.enum(TYPES)).default([]),
    // Famille d'accompagnement : obligatoire dès que la recette est un accompagnement.
    famille: z.enum(Object.keys(FAMILLES) as [string, ...string[]]).optional(),
    saison: z.enum(['hiver', 'ete']).optional(),
    resume: z.string(),
    portions: z.object({
      base: z.number().positive(),
      defaut: z.number().positive().optional(),
      unite: z.string().default('personne'),
      pluriel: z.string().default('personnes'),
      pas: z.number().positive().default(1),
      min: z.number().positive().optional(),
      // Combien d'unités par personne (2 rouleaux, 250 g d'entrecôte…) : sert à doser les accompagnements.
      parPersonne: z.number().positive().default(1),
    }),
    ingredients: z
      .array(
        z.object({
          groupe: z.string().optional(),
          mode: z.enum(MODES).optional(),
          items: z.array(ingredient).min(1),
        }),
      )
      .min(1),
    simple: version,
    chef: version,
    notes: z
      .array(z.object({ titre: z.string(), texte: z.string(), mode: z.enum(MODES).optional() }))
      .optional(),
    sources: z.array(z.object({ titre: z.string(), url: z.string().url() })).optional(),
    servirAvec: z.array(z.string()).optional(),
    voirAussi: z.array(z.string()).optional(),
    // Accompagnements déjà préparés dans la recette ; `recette` pointe vers leur fiche à part, si elle existe.
    comprend: z.array(z.object({ nom: z.string(), recette: z.string().optional() }).strict()).optional(),
    // Plat complet : pour chaque rôle, les recettes qu'on peut mettre à côté.
    assiette: z
      .array(
        z.object({
          role: z.enum(['feculent', 'legume', 'sauce', 'autre']),
          titre: z.string().optional(),
          choix: z.array(z.string()).min(1),
          defaut: z.array(z.string()).default([]),
          plusieurs: z.boolean().default(false),
          // Sauces intercalées dans le déroulé : après quelle étape préparer ce qui se fait à l'avance,
          // et après quelle étape monter une sauce dans la poêle (DANS_LA_POELE, src/lib/assiette.js).
          place: z.object({
            simple: z.object({ avance: z.number().int(), poele: z.number().int() }),
            chef: z.object({ avance: z.number().int(), poele: z.number().int() }),
          }).optional(),
        }),
      )
      .optional(),
    // Variantes d'une même recette : la recette principale porte nomVariante,
    // les autres portent aussi varianteDe (le slug de la principale) et ne sont pas listées à part.
    nomVariante: z.string().optional(),
    varianteDe: z.string().optional(),
    outil: z.enum(['cuisson-entrecote']).optional(),
    deroule: z.object({ titre: z.string(), url: z.string() }).optional(),
    })
    .refine((r) => !!r.famille === (r.type === 'accompagnement' || r.aussi.includes('accompagnement')), {
      message: 'un accompagnement doit indiquer sa « famille » (et seulement un accompagnement)',
    }),
});

const idees = defineCollection({
  loader: file('src/data/idees.yaml'),
  schema: z.object({
    titre: z.string(),
    cuisine: z.string(),
    note: z.string().optional(),
    lien: z.string().url().optional(),
  }),
});

export const collections = { recettes, idees };
