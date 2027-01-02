// Minuteurs des étapes : un bouton par temps de cuisson, plusieurs peuvent tourner en même temps.
// Ils continuent d'une page à l'autre : l'heure de fin est gardée dans le navigateur, et la page ouverte
// à ce moment-là sonne, puis re-sonne tant qu'on n'a pas touché « Terminé ».
import { lireMinuteurs, ecrireMinuteurs } from './stockage.js';

const RAPPEL = 8000;
const FIN_DES_RAPPELS = 120000;

let audio = null;

function reveillerAudio() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch {
    audio = null;
  }
}

function sonner() {
  reveillerAudio();
  if (audio) {
    try {
      for (let i = 0; i < 3; i++) {
        const t = audio.currentTime + i * 0.35;
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = 'square';
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + 0.26);
      }
    } catch {
      /* pas de son disponible */
    }
  }
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300]);
  } catch {
    /* pas de vibration disponible */
  }
}

export function libelleDuree(s) {
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return mm ? `${h} h ${String(mm).padStart(2, '0')}` : `${h} h`;
  }
  return r ? `${m} min ${String(r).padStart(2, '0')}` : `${m} min`;
}

const deux = (n) => String(n).padStart(2, '0');
const mmss = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${deux(Math.floor(s / 60) % 60)}:${deux(s % 60)}` : `${Math.floor(s / 60)}:${deux(s % 60)}`);

/** Ce qui reste d'un minuteur lancé : « 38:59 », « Terminé », puis « Terminé il y a 12 min ». */
export function libelleReste(m) {
  const reste = Math.round((m.fin - Date.now()) / 1000);
  if (reste > 0) return mmss(reste);
  return reste > -60 ? 'Terminé' : `Terminé il y a ${libelleDuree(Math.floor(-reste / 60) * 60)}`;
}
export const estFini = (m) => m.fin - Date.now() < 500;

// --- Les minuteurs lancés, toutes recettes confondues ------------------------------------
// { id, slug, titre, mode, etape, page, retour, total, fin } ; `page` : la recette ouverte au lancement.
// La copie en mémoire suffit si le stockage est indisponible.
let lances = [];
let battement = null;
let dernierRappel = 0;
const abonnes = new Set();

export const minuteursLances = () => lances;

function tic() {
  const maintenant = Date.now();
  const finis = lances.filter(estFini);
  if (finis.some((m) => maintenant - m.fin < FIN_DES_RAPPELS) && maintenant - dernierRappel >= RAPPEL) {
    dernierRappel = maintenant;
    sonner();
  }
  if (!finis.length) dernierRappel = 0;
  abonnes.forEach((f) => f(lances));
  if (lances.length && !battement) battement = setInterval(tic, 250);
  if (!lances.length && battement) {
    clearInterval(battement);
    battement = null;
  }
}

function changer(suivants) {
  lances = suivants;
  ecrireMinuteurs(lances);
  tic();
}

export function lancerMinuteur(m) {
  reveillerAudio();
  changer([...lances.filter((x) => x.id !== m.id), { ...m, fin: Date.now() + m.total * 1000 }]);
}
export function arreterMinuteur(id) {
  changer(lances.filter((x) => x.id !== id));
}

/** `f` est appelée tout de suite, puis à chaque battement tant qu'un minuteur tourne. */
export function suivreMinuteurs(f) {
  abonnes.add(f);
  tic();
}

if (typeof window !== 'undefined') {
  lances = lireMinuteurs();
  const relire = () => {
    lances = lireMinuteurs();
    tic();
  };
  window.addEventListener('storage', relire); // un autre onglet
  window.addEventListener('pageshow', (ev) => ev.persisted && relire()); // retour en arrière
  // Le son demande un geste : le premier toucher de la page le débloque.
  window.addEventListener('pointerdown', () => lances.length && reveillerAudio(), { passive: true });
}

// --- Les boutons d'une recette -------------------------------------------------------------
export function brancherMinuteurs(racine, { slug, titre }, page = slug) {
  racine.querySelectorAll('.etapes').forEach((l) =>
    [...l.children].forEach((li, i) => (li.dataset.cle = [slug, l.dataset.version, i + 1].join('|'))),
  );
  const boutons = [...racine.querySelectorAll('button.minuteur')].map((b) => {
    const li = b.closest('.etape');
    const liste = b.closest('.etapes');
    const mode = liste.dataset.version;
    const etape = [...liste.children].indexOf(li) + 1;
    const total = Number(b.dataset.s);
    const id = [slug, mode, etape, [...li.querySelectorAll('button.minuteur')].indexOf(b)].join('|');
    b.addEventListener('click', () => {
      if (lances.some((m) => m.id === id)) arreterMinuteur(id);
      else lancerMinuteur({ id, slug, titre, mode, etape, page, retour: location.search, total });
    });
    return { b, id, total };
  });
  suivreMinuteurs(() => {
    for (const { b, id, total } of boutons) {
      const m = lances.find((x) => x.id === id);
      const etat = !m ? 'pret' : estFini(m) ? 'fini' : 'marche';
      const texte = !m ? `▶ ${libelleDuree(total)}` : etat === 'fini' ? 'Terminé' : `■ ${libelleReste(m)}`;
      if (b.dataset.etat !== etat) {
        b.dataset.etat = etat;
        b.setAttribute(
          'aria-label',
          { pret: `Lancer un minuteur de ${libelleDuree(total)}`, marche: 'Arrêter le minuteur', fini: 'Minuteur terminé. Toucher pour le remettre à zéro.' }[etat],
        );
      }
      if (b.textContent !== texte) b.textContent = texte;
    }
  });
}
