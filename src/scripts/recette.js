// Page recette : mode simple / grande cuisine, portions, liste de courses, minuteurs.
import { textePoids, quantitePesee } from '../lib/poids.js';
import { lignesRecette, fusionner, parRayon, texteQuantite, enTexte } from '../lib/courses.js';
import { textesCalcul } from '../lib/entrecote.js';
import { modePrefere, memoriserMode, ajouterRecette, dansLaListe, lireFavoris, basculerFavori, lireEtapes, ecrireEtapes, lireHeure, ecrireHeure } from './stockage.js';
import { brancherMinuteurs } from './minuteur.js';
import { personnes, DANS_LA_POELE, avecSaucePoele } from '../lib/assiette.js';
import { deroule, titreGeste, detail, heure, jour, quand, laVeille, MARGE } from '../lib/horaire.js';

const article = document.querySelector('article.recette');
if (article) {
  const recette = JSON.parse(document.getElementById('donnees-recette').textContent);
  const { base, pas, unite, pluriel } = recette.portions;
  const min = recette.portions.min ?? pas;
  const url = new URL(location.href);

  let mode = url.searchParams.get('mode') === 'chef' || url.searchParams.get('mode') === 'simple'
    ? url.searchParams.get('mode')
    : modePrefere();
  let portions = Number(url.searchParams.get('p')) || recette.portions.defaut || base;

  const champPortions = article.querySelector('#portions');
  const uniteEl = article.querySelector('[data-unite-portions]');
  const boutonsMode = article.querySelectorAll('[data-choix-mode]');
  const panneauCourses = article.querySelector('#courses');
  const boutonAjout = article.querySelector('#ajouter-liste');
  const etatAjout = article.querySelector('#etat-liste');

  // --- Assiette (accompagnements) ------------------------------------------
  const choixAssiette = article.querySelectorAll('[data-assiette]');
  const accompagnements = new Map(
    (recette.assiette || []).flatMap((g) => g.choix).map((c) => [c.slug, c]),
  );
  const demandes = url.searchParams.get('avec');
  if (demandes != null && choixAssiette.length) {
    const voulus = new Set(demandes.split(',').filter(Boolean));
    choixAssiette.forEach((i) => (i.checked = i.value ? voulus.has(i.value) : false));
    // Un groupe à choix unique sans rien de coché : « aucun ».
    const groupes = new Set([...choixAssiette].map((i) => i.name));
    groupes.forEach((n) => {
      const ins = [...article.querySelectorAll(`[name="${n}"]`)];
      if (!ins.some((i) => i.checked)) {
        const aucun = ins.find((i) => !i.value);
        if (aucun) aucun.checked = true;
      }
    });
  }
  const choisis = () => [...choixAssiette].filter((i) => i.checked && i.value).map((i) => i.value);
  const nbPersonnes = () => personnes(portions, recette.portions.parPersonne);
  const accompagnementsAAcheter = () =>
    choisis()
      .map((s) => accompagnements.get(s))
      .filter((c) => c && !c.horsRecette)
      .map((c) => ({ slug: c.slug, recette: c, portions: nbPersonnes() }));

  function majAssiette() {
    const n = nbPersonnes();
    article.querySelectorAll('[data-personnes]').forEach((e) => (e.textContent = String(n)));
    article.querySelectorAll('[data-personnes-unite]').forEach((e) => (e.textContent = n >= 2 ? 'personnes' : 'personne'));
    if (!choixAssiette.length) return;
    const actifs = new Set(choisis());
    article.querySelectorAll('[data-avec]').forEach((e) => (e.hidden = !actifs.has(e.dataset.avec)));
    // La sauce est dans le déroulé du plat : on renumérote, et le titre le dit.
    article.querySelectorAll('.etapes').forEach((l) =>
      [...l.children].filter((li) => !li.hidden).forEach((li, i) => {
        const b = li.querySelector('.numero');
        b.textContent = String(i + 1);
        b.setAttribute('aria-label', `Étape ${i + 1} : marquer comme faite`);
      }),
    );
    const sauce = accompagnements.get([...actifs].find((s) => article.querySelector(`.de-sauce[data-avec="${s}"]`)));
    article.querySelectorAll('[data-nom-partie]').forEach((e) => {
      e.textContent = recette.titre + (sauce ? ` et ${sauce.titre[0].toLowerCase()}${sauce.titre.slice(1)}` : '');
    });
    article.querySelectorAll('[data-menu]').forEach((li) => {
      li.hidden = !actifs.has(li.dataset.menu);
      const a = li.querySelector('[data-lien-accompagnement]');
      if (a) {
        const u = new URL(a.href, location.href);
        u.searchParams.set('p', String(n));
        u.searchParams.set('mode', mode);
        a.href = u.pathname + u.search;
      }
    });
  }

  // --- À table à… : quand commencer chaque plat ------------------------------
  const blocHeure = article.querySelector('[data-horaire]');
  const champHeure = article.querySelector('[data-heure]');
  function majHoraire() {
    if (!blocHeure) return;
    const avec = accompagnementsAAcheter().map((a) => a.recette);
    const sauce = avec.find((r) => r.slug in DANS_LA_POELE);
    const plats = [...avec.filter((r) => r !== sauce), recette].reverse().map((r) => ({
      slug: r.slug,
      titre: r.titre,
      temps: r === recette && sauce ? avecSaucePoele(r.temps[mode]) : r.temps[mode],
    }));
    const [h, m] = (champHeure.value || '19:30').split(':').map(Number);
    const fin = h * 60 + m;
    const l = deroule(plats, fin);
    // L'heure où commencer chaque recette, rappelée au-dessus de ses étapes.
    const debuts = new Map();
    l.forEach((g) => g.plat && !debuts.has(g.plat.slug) && debuts.set(g.plat.slug, g.a));
    article.querySelectorAll('[data-partie]').forEach((e) => {
      const p = e.querySelector('[data-debut-texte]');
      const a = debuts.get(e.dataset.partie);
      p.hidden = a == null;
      if (a == null) return;
      e.dataset.debut = String(a);
      e.dataset.quand = quand(a);
      p.textContent = `À commencer à ${heure(a)}${jour(a) ? ` (${jour(a)})` : ''}, pour manger à ${heure(fin)}.`;
    });
    article.querySelector('[data-depart]').replaceChildren(
      ...l.map((g) => {
        const li = document.createElement('li');
        const b = document.createElement('b');
        b.textContent = quand(g.a);
        const a = g.plat && (document.getElementById(`partie-${g.plat.slug}`) || document.getElementById(`etape-${g.plat.slug}-${mode}-0`));
        const t = document.createElement(a ? 'a' : 'span');
        t.className = 'horaire-titre';
        t.textContent = g.geste === 'servir' ? 'À table' : titreGeste(g);
        if (a) t.href = `#${a.id}`;
        li.append(b, t);
        if (g.geste !== 'servir') {
          const d = document.createElement('span');
          d.className = 'horaire-detail';
          d.textContent = detail(g) + (g.pret && fin - MARGE - g.pret >= 15 ? ` ; prêt vers ${heure(g.pret)}` : '') + laVeille(g) + (sauce && g.geste === 'finir' && g.plat.slug === recette.slug ? ' ; avec la sauce pendant le repos' : '');
          li.append(d);
        }
        return li;
      }),
    );
    // Trop tard pour ce soir ? On dit quand ce serait prêt en commençant maintenant.
    const d = new Date();
    const ici = d.getHours() * 60 + d.getMinutes();
    const debut = l[0].a;
    article.querySelector('[data-horaire-note]').textContent =
      fin > ici && debut < ici
        ? `En commençant maintenant, ce serait prêt vers ${heure(Math.ceil((ici + fin - debut) / 5) * 5)}${ici + fin - debut >= 1440 ? ', demain' : ''}.`
        : plats.length > 1
          ? 'Pour une personne seule en cuisine, avec un peu de marge.'
          : 'Avec un peu de marge.';
    blocHeure.hidden = false;
  }
  if (champHeure) {
    champHeure.value = lireHeure();
    champHeure.addEventListener('change', () => {
      if (champHeure.value) ecrireHeure(champHeure.value);
      majHoraire();
    });
    setInterval(() => document.visibilityState === 'visible' && majHoraire(), 60000);
  }

  // --- Quantités ------------------------------------------------------------
  function majQuantites() {
    article.querySelectorAll('[data-q]').forEach((el) => {
      const avec = el.closest('[data-avec]');
      const f = avec ? nbPersonnes() / Number(avec.dataset.base) : portions / base;
      const q = Number(el.dataset.q) * f;
      const g = Number(el.dataset.g);
      el.textContent = el.classList.contains('poids') ? textePoids(q, el.dataset.u, g) : quantitePesee(q, el.dataset.u, g);
    });
    champPortions.value = String(portions);
    uniteEl.textContent = portions >= 2 ? pluriel : unite;
  }

  // --- Liste de courses de la recette --------------------------------------
  function majCourses() {
    majAssiette();
    majHoraire();
    const avec = accompagnementsAAcheter();
    const lignes = [
      ...lignesRecette(recette, portions, mode),
      ...avec.flatMap((a) => lignesRecette(a.recette, a.portions, mode)),
    ];
    const rayons = parRayon(fusionner(lignes));
    panneauCourses.replaceChildren(
      ...rayons.map((r) => {
        const bloc = document.createElement('section');
        bloc.className = 'rayon';
        const h = document.createElement('h3');
        h.textContent = r.nom;
        const ul = document.createElement('ul');
        r.items.forEach((i) => {
          const li = document.createElement('li');
          const nom = document.createElement('span');
          nom.className = 'nom';
          nom.textContent = i.nom + (i.optionnel ? ' (facultatif)' : '');
          if (avec.length) {
            const pour = document.createElement('span');
            pour.className = 'pour';
            pour.textContent = i.recettes.join(', ');
            nom.append(pour);
          }
          const q = document.createElement('span');
          q.className = 'quantite';
          q.textContent = texteQuantite(i);
          li.append(nom, q);
          ul.append(li);
        });
        bloc.append(h, ul);
        return bloc;
      }),
    );
    panneauCourses.dataset.texte = enTexte(
      rayons,
      `${recette.titre}${avec.length ? ` avec ${avec.map((a) => a.recette.titre.toLowerCase()).join(', ')}` : ''} (${portions} ${portions >= 2 ? pluriel : unite}, ${mode === 'chef' ? 'grande cuisine' : 'simple'})`,
    );
    majEtatListe();
  }

  function majEtatListe() {
    const e = dansLaListe(recette.slug);
    if (!e) {
      boutonAjout.textContent = 'Ajouter à ma liste de courses';
      etatAjout.hidden = true;
      return;
    }
    const avec = accompagnementsAAcheter().map((a) => a.slug).join(',');
    const identique = e.portions === portions && e.mode === mode && (e.avec || []).join(',') === avec;
    boutonAjout.textContent = identique ? 'Dans ma liste de courses' : 'Mettre à jour ma liste de courses';
    etatAjout.hidden = false;
  }

  boutonAjout.addEventListener('click', () => {
    ajouterRecette(recette.slug, portions, mode, accompagnementsAAcheter());
    majEtatListe();
  });

  article.querySelector('#copier-courses')?.addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    try {
      await navigator.clipboard.writeText(panneauCourses.dataset.texte || '');
      b.textContent = 'Liste copiée';
    } catch {
      b.textContent = 'Copie impossible ici';
    }
    setTimeout(() => (b.textContent = 'Copier la liste'), 2500);
  });

  // --- Mode --------------------------------------------------------------
  function appliquerMode(m, memoriser) {
    mode = m;
    article.dataset.mode = m;
    boutonsMode.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.choixMode === m)));
    if (memoriser) memoriserMode(m);
    majCourses();
    majUrl();
  }
  boutonsMode.forEach((b) => b.addEventListener('click', () => appliquerMode(b.dataset.choixMode, true)));

  // --- Portions ------------------------------------------------------------
  function changerPortions(n) {
    if (!Number.isFinite(n)) return;
    portions = Math.max(min, Math.round(n / pas) * pas || min);
    majQuantites();
    majCourses();
    majUrl();
  }
  article.querySelector('[data-portions="moins"]').addEventListener('click', () => changerPortions(portions - pas));
  article.querySelector('[data-portions="plus"]').addEventListener('click', () => changerPortions(portions + pas));
  champPortions.addEventListener('change', () => changerPortions(Number(champPortions.value)));

  function majUrl() {
    const u = new URL(location.href);
    u.searchParams.set('mode', mode);
    if (portions !== (recette.portions.defaut || base)) u.searchParams.set('p', String(portions));
    else u.searchParams.delete('p');
    if (choixAssiette.length) u.searchParams.set('avec', choisis().join(','));
    history.replaceState(null, '', u);
  }

  choixAssiette.forEach((i) =>
    i.addEventListener('change', () => {
      majCourses();
      majUrl();
    }),
  );

  // --- Onglets du panneau ------------------------------------------------
  const onglets = article.querySelectorAll('[role="tab"]');
  onglets.forEach((o) =>
    o.addEventListener('click', () => {
      onglets.forEach((x) => {
        const actif = x === o;
        x.setAttribute('aria-selected', String(actif));
        x.tabIndex = actif ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !actif;
      });
    }),
  );

  // --- Étapes cochées dans la marge -------------------------------------
  // Gardées une demi-journée : on les retrouve en revenant de la recette d'à côté.
  // Un accompagnement partage ses coches et ses minuteurs avec sa propre fiche.
  const cocher = (n, fait) => {
    n.setAttribute('aria-pressed', String(fait));
    n.closest('.etape').classList.toggle('faite', fait);
  };
  const etapesDe = new Map(); // fiche → ses étapes, dans les deux versions
  article.querySelectorAll('.etape').forEach((li) => {
    const [fiche, version, n] = li.dataset.cle.split('|');
    etapesDe.set(fiche, [...(etapesDe.get(fiche) ?? []), { version, i: Number(n) - 1, numero: li.querySelector('.numero') }]);
  });
  etapesDe.forEach((etapes, fiche) => {
    const dejaFaites = lireEtapes(fiche);
    etapes.forEach(({ version, i, numero }) => {
      if (dejaFaites[version]?.includes(i)) cocher(numero, true);
      numero.addEventListener('click', () => {
        cocher(numero, numero.getAttribute('aria-pressed') !== 'true');
        const faites = { simple: [], chef: [] };
        etapes.forEach((e) => e.numero.getAttribute('aria-pressed') === 'true' && faites[e.version].push(e.i));
        ecrireEtapes(fiche, faites);
      });
    });
  });
  brancherMinuteurs(article, recette.slug, new Map([recette, ...accompagnements.values()].map((f) => [f.slug, f.titre])));

  // --- Calculateur de cuisson -------------------------------------------
  const calc = article.querySelector('.calculateur');
  if (calc) {
    const epaisseur = calc.querySelector('#epaisseur');
    const sortie = calc.querySelector('#epaisseur-valeur');
    const majCalc = () => {
      const cuisson = calc.querySelector('input[name="cuisson"]:checked').value;
      const e = Number(epaisseur.value);
      sortie.textContent = `${String(e).replace('.', ',')} cm`;
      const t = textesCalcul(e, cuisson);
      article.querySelectorAll('[data-calc]').forEach((el) => (el.textContent = t[el.dataset.calc]));
    };
    calc.addEventListener('input', majCalc);
    majCalc();
  }

  // --- Favori -------------------------------------------------------------
  const coeur = article.querySelector('#favori');
  const majCoeur = (oui) => {
    coeur.setAttribute('aria-pressed', String(oui));
    coeur.querySelector('span').textContent = oui ? 'Dans mes favoris' : 'Ajouter à mes favoris';
  };
  coeur.addEventListener('click', () => majCoeur(basculerFavori(recette.slug)));
  majCoeur(lireFavoris().includes(recette.slug));

  // --- Écran allumé ---------------------------------------------------------
  const boutonEcran = article.querySelector('#ecran');
  if (boutonEcran) {
    if (!('wakeLock' in navigator)) boutonEcran.hidden = true;
    let verrou = null;
    let voulu = false;
    const demander = async () => {
      try {
        verrou = await navigator.wakeLock.request('screen');
        boutonEcran.setAttribute('aria-pressed', 'true');
        verrou.addEventListener('release', () => {
          verrou = null;
          if (!voulu) boutonEcran.setAttribute('aria-pressed', 'false');
        });
      } catch {
        voulu = false;
        boutonEcran.setAttribute('aria-pressed', 'false');
      }
    };
    boutonEcran.addEventListener('click', () => {
      voulu = !voulu;
      if (voulu) demander();
      else {
        verrou?.release();
        boutonEcran.setAttribute('aria-pressed', 'false');
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (voulu && !verrou && document.visibilityState === 'visible') demander();
    });
  }

  window.addEventListener('carnet:liste', majEtatListe);
  window.addEventListener('storage', majEtatListe);

  majQuantites();
  appliquerMode(mode, false);

  // --- Revenir à l'étape d'un minuteur --------------------------------------
  const allerA = (ancre) => {
    const li = /^#etape-[a-z\d-]*(simple|chef)-\d+$/.test(ancre) && document.querySelector(ancre);
    if (!li) return;
    // L'accompagnement a été décoché entre-temps : on le remet.
    const cache = li.closest('[data-avec][hidden]');
    const choix = cache && [...choixAssiette].find((i) => i.value === cache.dataset.avec);
    if (choix) {
      choix.checked = true;
      majCourses();
      majUrl();
    }
    li.scrollIntoView({ block: 'center' });
    li.querySelector('.numero').focus({ preventScroll: true });
  };
  document.getElementById('minuteurs-en-cours').addEventListener('click', (ev) => {
    const a = ev.target.closest('a');
    if (a?.dataset.page !== recette.slug) return;
    ev.preventDefault();
    if (a.dataset.mode !== mode) appliquerMode(a.dataset.mode, false);
    allerA(a.hash);
  });
  allerA(location.hash);
}
