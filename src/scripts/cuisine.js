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
  const { slug } = JSON.parse(document.getElementById('donnees-recette').textContent);
  let etapes = [];
  let i = 0;
  let suivi = null;
  let verrou = null;

  const boutons = (e) => [...(e?.querySelectorAll('button.minuteur') ?? [])];

  function montrer(n) {
    i = Math.max(0, Math.min(n, etapes.length - 1));
    const e = etapes[i];
    compteur.textContent = `Étape ${i + 1} sur ${etapes.length}`;
    $('[data-c-avance]').style.width = `${((i + 1) / etapes.length) * 100}%`;
    texte.innerHTML = e.querySelector('.etape-texte').innerHTML;
    const a = e.querySelector('.alerte');
    alerte.hidden = !a;
    alerte.innerHTML = a ? a.innerHTML : '';
    precedent.disabled = i === 0;
    suivant.textContent = i === etapes.length - 1 ? 'Terminé' : 'Suivant';
    $('.cuisine-corps').scrollTop = 0;
    copierMinuteurs();
    suivre();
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
    const ici = (m) => m.slug === slug && m.mode === article.dataset.mode;
    const actifs = minuteursLances().filter((m) => !ici(m) || m.etape !== i + 1);
    while (encours.children.length > actifs.length) encours.lastElementChild.remove();
    actifs.forEach((m, k) => {
      const li = encours.children[k] || encours.appendChild(document.createElement('button'));
      li.type = 'button';
      li.className = 'puce';
      li.dataset.n = ici(m) ? String(m.etape - 1) : '';
      li.dataset.lien = ici(m) ? '' : lienMinuteur(m);
      li.dataset.etat = estFini(m) ? 'fini' : 'marche';
      const t = `${ici(m) ? `Étape ${m.etape}` : m.titre} : ${libelleReste(m)}`;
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
    etapes = [...article.querySelectorAll(`.etapes[data-version="${article.dataset.mode}"] .etape`)];
    ingredients.replaceChildren(document.getElementById('volet-ingredients').cloneNode(true));
    ingredients.firstChild.removeAttribute('id');
    ingredients.firstChild.hidden = false;
    ingredients.querySelectorAll('[data-version]').forEach((e) => {
      if (e.dataset.version !== article.dataset.mode) e.remove();
    });
    $('details').open = false;
    boite.showModal();
    // On reprend à la première étape pas encore cochée.
    const reprise = etapes.findIndex((e) => !e.classList.contains('faite'));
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
