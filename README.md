# Carnet de cuisine

Mes recettes, tirées de mon fichier Excel (`sources/Recettes EXCEL2.xlsx`) et mises en site web.

- Rangées par type de cuisine : française, belge, italienne, méditerranéenne, américaine, asiatique, autres horizons.
- Chaque recette existe en version **Simple** et en version **Grande cuisine** (bouton en haut de la recette).
- Les quantités se recalculent selon le nombre de personnes (ou de croquettes, de rouleaux…).
- Chaque recette a sa **liste de courses**, rangée par rayon. Le bouton « Ajouter à ma liste de courses » la verse
  dans une liste globale qui additionne toutes les recettes choisies (page *Liste de courses*). La liste est
  enregistrée dans le navigateur de l'appareil.
- Minuteurs dans les étapes, étapes à cocher dans la marge, calculateur de cuisson pour l'entrecôte.
- Un minuteur lancé continue sur les autres pages du site, dans une barre en bas de l'écran, et sonne jusqu'à ce qu'on
  réponde. Il faut garder une page du site ouverte et l'écran allumé : un navigateur en veille ne sonne pas.
- Page *Accompagnements* : tout par famille, et « Que servir avec… ? » pour un plat donné.
- Page *Menu* : des repas complets tirés du carnet, à garder ou à changer, versés d'un coup dans la liste de courses.
- Page *Recevoir* (depuis le menu) : une entrée, un plat et un dessert, avec l'heure de chaque geste du soir. Tout se
  prépare avant l'arrivée des invités ; pendant le repas, il ne reste qu'à lancer une cuisson ou à cuire à la minute.
- *À table à 19 h 30* : sous « Composer l'assiette », l'heure où commencer chaque plat pour que tout soit prêt ensemble,
  avec une seule personne en cuisine (`src/lib/horaire.js`). Le calcul vient des `temps` de chaque recette : préparation,
  cuisson, attente, et `fin`, ce qui reste à faire après l'attente juste avant de servir (frire les croquettes, saisir la
  viande marinée).
- *Cuisiner pas à pas* sur chaque recette : une étape à la fois, en grand, écran allumé, minuteurs compris.
- Favoris (le cœur en haut d'une recette). Comme la liste et le menu, ils restent dans le navigateur de l'appareil.
- Le site s'installe sur le téléphone (menu de Chrome, « Ajouter à l'écran d'accueil »). Les pages principales et les
  recettes déjà ouvertes se lisent sans réseau (`public/sw.js`).
- La page *Idées à tester* reprend les plats notés dans le fichier sans recette.
- Le déroulé minuté de l'entrecôte bleue est conservé tel quel dans `public/deroules/entrecote-bleue.html`.

Site statique construit avec [Astro](https://astro.build). Pas de base de données, pas de serveur.

## Lancer le site sur son PC

Il faut **Node.js 22.12 ou plus récent** (`node --version` pour vérifier).

```bash
npm install
npm run dev
```

Puis ouvrir <http://localhost:4321>. Les modifications des recettes s'affichent immédiatement.

## Ajouter ou modifier une recette

Une recette = un fichier YAML dans `src/content/recettes/`. Le nom du fichier donne l'adresse de la page
(`ramen.yaml` → `/recette/ramen/`). Le plus simple est de copier une recette proche et de l'adapter.

```yaml
titre: Chili con carne
cuisine: americaine        # francaise, belge, italienne, mediterraneenne, americaine, asiatique, autres-horizons
origine: Tex-Mex           # facultatif
type: plat                 # entree, plat, accompagnement, sauce, dessert
aussi: [accompagnement]    # facultatif : autres types sous lesquels ranger la recette
famille: legumes           # obligatoire pour un accompagnement (liste ci-dessous)
saison: hiver              # facultatif : hiver ou ete
resume: Une phrase qui donne envie.
portions:
  base: 4                  # les quantités ci-dessous sont pour 4
  # defaut: 4              # nombre affiché à l'ouverture, si différent de base
  # unite: croquette       # par défaut « personne » / « personnes »
  # pluriel: croquettes
  # pas: 6                 # de combien les boutons + et − font varier

ingredients:
  - groupe: Le chili       # titre du groupe, facultatif
    items:
      - { nom: Bœuf haché, qte: 600, unite: g }
      - { nom: Oignon, qte: 2 }                       # sans unité = à la pièce
      - { nom: Tabasco, optionnel: true }             # sans quantité
      - { nom: Vin rouge, qte: 25, unite: cl, cle: vin }  # « cle » pour citer la quantité dans une étape
  - groupe: Pour servir
    mode: chef             # groupe affiché seulement en version grande cuisine
    items:
      - { nom: Crème aigre, qte: 150, unite: g }

simple:
  temps: { preparation: 15, cuisson: 30 }   # en minutes ; « attente » aussi possible, et « fin » (ce qui suit l'attente)
  etapes:
    - "Une étape, en une phrase ou deux."
    - texte: "Verser {vin} de vin et laisser mijoter 20 min."   # {vin} affiche la quantité recalculée
      minuteur: 1200                                            # en secondes
    - texte: "40 min sous un papier, puis 1 h à découvert."
      minuteur: [2400, 3600]                                    # deux temps, deux minuteurs
  astuces:
    - "Facultatif."

chef:
  temps: { preparation: 40, cuisson: 150 }
  etapes:
    - titre: La veille
      texte: "…"
  astuces:
    - "Affichées sous le titre « Le mot du chef »."
```

Unités possibles : `g`, `kg`, `ml`, `cl`, `dl`, `l`, `cs` (c. à soupe), `cc` (c. à café), `pincee`, `gousse`,
`tranche`, `bouquet`, `botte`, `brin`, `branche`, `feuille`, `cm`, `boite`, `sachet`, `pot`, `cube`.

Une étape peut aussi citer une partie d'un ingrédient : `{2 cs}` (nombre avec un point, puis une unité) affiche
« 2 c. à soupe » et suit les portions. À écrire ainsi dès qu'une quantité doit changer avec le nombre de personnes.

Autres options d'un ingrédient :

- `mode: simple` ou `mode: chef` : n'apparaît que dans cette version.
- `maison: true` : préparé dans la recette (un bouillon maison…), donc absent de la liste de courses.
- `rayon: epicerie` : force le rayon de la liste de courses si le classement automatique se trompe
  (`fruits-legumes`, `boucherie`, `cremerie`, `boulangerie`, `epicerie`, `asiatique`, `sucre`, `surgeles`, `cave`,
  `placard`, `divers`). Le classement automatique est dans `src/lib/rayons.js`.

### Les grammes

Chaque cuillère, volume ou pièce s'affiche avec son poids (« 1 c. à soupe (14 g) », « 1 échalote, ≈ 30 g »), dans les
ingrédients, les étapes et la liste de courses. Le poids vient de `src/lib/poids.js` : densités pour les cuillères et les
volumes, calibres moyens pour les pièces. Un poids écrit dans la `note` (« environ 180 g pièce », « environ 1 kg ») passe
avant. Pour un nouvel ingrédient absent de ces tables, y ajouter une ligne.

### Plat complet : composer l'assiette

Un plat peut proposer ses accompagnements, rôle par rôle (`feculent`, `legume`, `sauce`, `autre`). Sur la page, on
les choisit sur l'ardoise. Leurs ingrédients et leurs étapes s'affichent alors dans la page du plat, et ils s'ajoutent à la
liste de courses, pour le bon nombre de personnes. « Cuisiner pas à pas » passe d'une recette du repas à l'autre. Une sauce
qui se monte dans la poêle de la viande se déclare dans `DANS_LA_POELE` (`src/lib/assiette.js`).

Pour intercaler la sauce choisie dans les étapes du plat, le groupe `sauce` porte `place` : `avance` est l'étape après
laquelle on prépare ses ingrédients (et on fait une sauce froide ou une béarnaise), `poele` celle après laquelle on monte
une sauce dans la poêle. Exemple : `place: { simple: { avance: 1, poele: 4 }, chef: { avance: 1, poele: 5 } }`.

```yaml
assiette:
  - role: feculent
    choix: [frites-maison, frites-au-four, friterie, gratin-dauphinois]   # slugs de recettes
    defaut: [frites-maison]                                             # cochés à l'ouverture
  - role: sauce
    choix: [sauce-cacahuete-tamarin, sauce-nuoc-mam]
    defaut: [sauce-cacahuete-tamarin, sauce-nuoc-mam]
    plusieurs: true                                                     # cases à cocher au lieu d'un choix unique
```

Les accompagnements se comptent en personnes. Si le plat se compte autrement (rouleaux, grammes de viande),
`portions.parPersonne` dit combien d'unités fait une personne (`parPersonne: 2` pour les rouleaux). `friterie` est
un choix sans recette, défini dans `src/lib/assiette.js`.

### Variantes

Une recette déclinée en plusieurs façons garde un seul titre. La principale porte `nomVariante`, les autres portent
aussi `varianteDe: <slug de la principale>` : elles n'apparaissent pas dans les sommaires, et des onglets passent de
l'une à l'autre (voir `entrecote.yaml` et `entrecote-bleue.yaml`).

Autres champs d'une recette : `notes` (encadrés « Notes du carnet »), `sources` (liens), `servirAvec` et
`voirAussi` (noms de fichiers d'autres recettes, sans `.yaml`). Voir les recettes existantes pour des exemples.

### Accompagnements

Un accompagnement (`type: accompagnement`, ou un autre type avec `aussi: [accompagnement]`) indique sa `famille` :
`pommes-de-terre`, `riz-cereales`, `pates`, `legumes`, `salades`, `pains` ou `a-cote`
(liste dans `src/data/accompagnements.js`). Il se compte en personnes.

C'est le **plat** qui dit avec quoi il se sert. La page *Accompagnements* et les « Se sert avec » en découlent :

```yaml
comprend:                  # ce qui est déjà préparé dans la recette
  - { nom: "Pommes de terre rôties", recette: pommes-de-terre-roties-graisse-canard }  # fiche à part, facultative
assiette:                  # ce qu'on peut mettre à côté
  - role: feculent         # feculent, legume, sauce ou autre
    choix: [frites-maison, puree-maison, friterie]   # noms de fichiers, ou « friterie » et « pain »
    defaut: [frites-maison]                          # coché à l'ouverture, facultatif
```

Quand un accompagnement est décrit dans un plat et peut servir ailleurs, lui créer sa propre fiche, le citer dans
`comprend` et l'ajouter à l'`assiette` des autres plats.

Si un fichier contient une erreur (champ manquant, unité inconnue…), `npm run dev` et `npm run build` l'indiquent
avec le nom du fichier.

Les idées de recettes sont dans `src/data/idees.yaml`.

## Publier le site

### Sur GitHub Pages

Le fichier `.github/workflows/deploy.yml` publie le site à chaque `git push` sur `main`.

1. Créer un dépôt sur GitHub (par exemple `cuisine`) et y pousser ce dossier.
2. Dans le dépôt : **Settings > Pages > Source : GitHub Actions**.
3. Pousser. Le site apparaît sur `https://<utilisateur>.github.io/cuisine/` après une ou deux minutes
   (onglet **Actions** pour suivre la publication).

L'adresse suit le nom du dépôt automatiquement. Avec un compte GitHub gratuit, le dépôt doit être public : le
fichier Excel de `sources/` et les notes seront donc visibles aussi.

### Ailleurs

```bash
npm run build
```

Le site complet est généré dans `dist/` : des fichiers HTML, CSS et JS à déposer sur n'importe quel hébergement
statique (Azure Static Web Apps, Netlify, Cloudflare Pages, GitHub Pages, un IIS…).

Pour un site publié dans un sous-dossier (par exemple `https://exemple.github.io/cuisine/`) :

```bash
BASE_PATH=/cuisine npm run build
```

Sous PowerShell : `$env:BASE_PATH="/cuisine"; npm run build`.

## Organisation des fichiers

```
src/content/recettes/   une recette par fichier YAML
src/data/               cuisines (ordre, textes) et idées à tester
src/lib/                quantités, liste de courses, rayons, calcul de cuisson
src/scripts/            interactivité dans le navigateur (portions, modes, minuteurs, liste)
src/pages/              les pages du site
src/styles/global.css   la mise en page
public/deroules/        pages autonomes (déroulé de l'entrecôte bleue)
sources/                le fichier Excel d'origine
NOTES-CONVERSION.md     ce qui a été corrigé ou complété par rapport à l'Excel
```
