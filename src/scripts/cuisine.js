// Mode cuisine : une étape à la fois, en grand, avec les minuteurs et l'écran allumé.
import { minuteursLances, libelleReste, estFini } from './minuteur.js';
import { lienMinuteur } from './barre-minuteurs.js';

const article = document.querySelector('article.recette');
const boite = document.getElementById('mode-cuisine');

if (article && boite) {
  const $ = (s) => boite.querySelector(s);
  const texte = $('[data-c-texte]');
  const compteur = $('[data-c-compteur]');
  const minuteurs = $('[data-c-minuteurs]');
  const alerte = $('[data-c-alerte]');
  const encours = $('[data-c-encours]');
  const precedent = $('[data-c-precedent]');
  const suivant = $('[data-c-suivant]');
  const ingredients = $('[data-c-ingredients]');
  const plats = $('[data-c-plats]');
  let etapes = [];
  let i = 0;
  let suivi = null;
  let verrou = null;

  // Un repas complet : chaque étape appartient à une partie (le plat, la sauce, un accompagnement).
  const partie = (e) => e.closest('[data-partie]');
  const nomPartie = (e) => partie(e)?.querySelector('.partie-titre').textContent ?? '';
  const memes = (e) => etapes.filter((x) => partie(x) === partie(e));
  const faite = (e) => e.classList.contains('faite');
  /** La place, parmi les étapes affichées, de celle qui porte ce minuteur ; -1 si elle n'est pas ici. */
  const placeDe = (m) => etapes.findIndex((e) => e.dataset.cle === m.id.split('|').slice(0, 3).join('|'));

  const boutons = (e) => [...(e?.querySelectorAll('button.minuteur') ?? [])];

  function montrer(n) {
    i = Math.max(0, Math.min(n, etapes.length - 1));
    const e = etapes[i];
    const l = memes(e);
    const k = l.indexOf(e);
    compteur.textContent = `Étape ${k + 1} sur ${l.length}`;
    $('[data-c-avance]').style.width = `${((k + 1) / l.length) * 100}%`;
    montrerPlats();
    texte.innerHTML = e.querySelector('.etape-texte').innerHTML;
    const a = e.querySelector('.alerte');
    alerte.hidden = !a;
    alerte.innerHTML = a ? a.innerHTML : '';
    precedent.disabled = i === 0;
    const apres = etapes[i + 1];
    suivant.textContent = !apres ? 'Terminé' : partie(apres) === partie(e) ? 'Suivant' : 'Recette suivante';
    $('.cuisine-corps').scrollTop = 0;
    copierMinuteurs();
    suivre();
  }

  // Un bouton par recette du repas : on passe des frites au steak et on revient où on en était.
  function montrerPlats() {
    const parties = [...new Set(etapes.map(partie))];
    plats.hidden = parties.length < 2;
    if (plats.hidden) return;
    plats.replaceChildren(
      ...parties.map((p) => {
        const siennes = etapes.filter((e) => partie(e) === p);
        const b = document.createElement('button');
        b.type = 'button';
        const nom = document.createElement('b');
        nom.textContent = nomPartie(siennes[0]);
        const q = document.createElement('span');
        q.textContent = siennes.every(faite) ? 'fait' : p.dataset.quand || '';
        b.append(nom, q);
        if (p === partie(etapes[i])) b.setAttribute('aria-current', 'true');
        b.addEventListener('click', () => montrer(etapes.indexOf(siennes.find((e) => !faite(e)) ?? siennes[0])));
        return b;
      }),
    );
    const actif = plats.querySelector('[aria-current]');
    plats.scrollLeft = actif.offsetLeft - plats.offsetLeft - 16;
  }

  // Les boutons d'ici pilotent les vrais minuteurs de la page : ils continuent quand on change d'étape.
  function copierMinuteurs() {
    minuteurs.replaceChildren(
      ...boutons(etapes[i]).flatMap((b, k) => {
        const copie = document.createElement('button');
        copie.type = 'button';
        copie.className = 'minuteur';
        copie.addEventListener('click', () => {
          b.click();
          suivre();
        });
        if (!k) return [copie];
        const puis = document.createElement('span');
        puis.className = 'puis';
        puis.textContent = 'puis';
        return [puis, copie];
      }),
    );
    minuteurs.hidden = !minuteurs.children.length;
  }

  function suivre() {
    const copies = minuteurs.querySelectorAll('button');
    boutons(etapes[i]).forEach((b, k) => {
      const t = b.textContent.trim();
      if (copies[k].textContent !== t) copies[k].textContent = t;
      copies[k].dataset.etat = b.dataset.etat;
      copies[k].setAttribute('aria-label', b.getAttribute('aria-label'));
    });
    // Les autres minuteurs : ceux des étapes voisines, et ceux de la recette d'à côté.
    const actifs = minuteursLances().filter((m) => placeDe(m) !== i);
    while (encours.children.length > actifs.length) encours.lastElementChild.remove();
    actifs.forEach((m, k) => {
      const li = encours.children[k] || encours.appendChild(document.createElement('button'));
      li.type = 'button';
      li.className = 'puce';
      const n = placeDe(m);
      const voisine = n >= 0 && partie(etapes[n]) === partie(etapes[i]);
      li.dataset.n = n >= 0 ? String(n) : '';
      li.dataset.lien = n >= 0 ? '' : lienMinuteur(m);
      li.dataset.etat = estFini(m) ? 'fini' : 'marche';
      const t = `${voisine ? `Étape ${etapes[n].querySelector('.numero').textContent.trim()}` : m.titre} : ${libelleReste(m)}`;
      if (li.textContent !== t) li.textContent = t;
    });
  }

  async function garderAllume() {
    try {
      verrou = await navigator.wakeLock?.request('screen');
      if (!boite.open) verrou?.release();
    } catch {
      /* pas de verrou disponible */
    }
  }

  function ouvrir() {
    // Les recettes se suivent dans l'ordre où les commencer.
    etapes = [...article.querySelectorAll(`.etapes[data-version="${article.dataset.mode}"] .etape`)]
      .filter((e) => !e.closest('[hidden]'))
      .sort((a, b) => Number(partie(a)?.dataset.debut ?? 0) - Number(partie(b)?.dataset.debut ?? 0));
    ingredients.replaceChildren(document.getElementById('volet-ingredients').cloneNode(true));
    ingredients.firstChild.removeAttribute('id');
    ingredients.firstChild.hidden = false;
    ingredients.querySelectorAll('[data-version]').forEach((e) => {
      if (e.dataset.version !== article.dataset.mode) e.remove();
    });
    ingredients.querySelectorAll('[hidden]').forEach((e) => e.remove());
    $('details').open = false;
    boite.showModal();
    // On reprend à la première étape pas encore cochée.
    const reprise = etapes.findIndex((e) => !faite(e));
    montrer(reprise === -1 ? 0 : reprise);
    suivi = setInterval(suivre, 250);
    garderAllume();
    // Le bouton « retour » du téléphone ferme le mode cuisine sans quitter la recette.
    history.pushState({ cuisine: true }, '');
  }

  boite.addEventListener('close', () => {
    clearInterval(suivi);
    verrou?.release();
    verrou = null;
    if (history.state?.cuisine) history.back();
  });
  window.addEventListener('popstate', () => boite.open && boite.close());
  document.addEventListener('visibilitychange', () => {
    if (boite.open && document.visibilityState === 'visible') garderAllume();
  });

  function avancer() {
    const n = etapes[i].querySelector('.numero');
    if (n.getAttribute('aria-pressed') !== 'true') n.click();
    if (i === etapes.length - 1) boite.close();
    else montrer(i + 1);
  }
  const reculer = () => i > 0 && montrer(i - 1);

  document.getElementById('ouvrir-cuisine').addEventListener('click', ouvrir);
  $('[data-c-fermer]').addEventListener('click', () => boite.close());
  suivant.addEventListener('click', avancer);
  precedent.addEventListener('click', reculer);
  encours.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (b?.dataset.lien) location.href = b.dataset.lien;
    else if (b) montrer(Number(b.dataset.n));
  });
  boite.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight') avancer();
    if (ev.key === 'ArrowLeft') reculer();
  });

  // Glisser à gauche ou à droite pour changer d'étape.
  let depart = null;
  const corps = $('.cuisine-corps');
  corps.addEventListener('touchstart', (ev) => (depart = ev.touches.length === 1 ? ev.touches[0] : null), { passive: true });
  corps.addEventListener('touchend', (ev) => {
    if (!depart) return;
    const f = ev.changedTouches[0];
    const dx = f.clientX - depart.clientX;
    const dy = f.clientY - depart.clientY;
    depart = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) / 2) return;
    if (dx > 0) reculer();
    else if (i < etapes.length - 1) avancer();
  });
}
