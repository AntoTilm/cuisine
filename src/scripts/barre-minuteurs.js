// La barre des minuteurs en cours, sur toutes les pages : on peut ouvrir une autre recette sans perdre la cuisson.
import { suivreMinuteurs, arreterMinuteur, libelleReste, estFini } from './minuteur.js';

const barre = document.getElementById('minuteurs-en-cours');
const annonce = document.getElementById('minuteurs-annonce');
const lignes = new Map();
const annonces = new Set();

// Un accompagnement lancé depuis la page d'un plat ramène à cette page.
const pageDe = (m) => m.page || m.slug;
export const lienMinuteur = (m) =>
  `${barre.dataset.base}recette/${pageDe(m)}/${m.retour || `?mode=${m.mode}`}#etape-${pageDe(m) === m.slug ? '' : `${m.slug}-`}${m.mode}-${m.etape}`;

function creer(m) {
  const ligne = document.createElement('div');
  ligne.className = 'minuteur-lance';
  const a = document.createElement('a');
  a.href = lienMinuteur(m);
  a.dataset.page = pageDe(m);
  a.dataset.mode = m.mode;
  const nom = document.createElement('span');
  nom.className = 'nom';
  nom.textContent = `${m.titre}, étape ${m.numero ?? m.etape}`;
  const reste = document.createElement('span');
  reste.className = 'reste';
  a.append(nom, reste);
  const fin = document.createElement('button');
  fin.type = 'button';
  fin.addEventListener('click', () => arreterMinuteur(m.id));
  ligne.append(a, fin);
  barre.append(ligne);
  return { ligne, reste, fin };
}

if (barre) {
  suivreMinuteurs((lances) => {
    for (const [id, l] of lignes) {
      if (lances.some((m) => m.id === id)) continue;
      l.ligne.remove();
      lignes.delete(id);
      annonces.delete(id);
    }
    for (const m of lances) {
      if (!lignes.has(m.id)) lignes.set(m.id, creer(m));
      const l = lignes.get(m.id);
      const fini = estFini(m);
      const t = libelleReste(m);
      if (l.reste.textContent !== t) l.reste.textContent = t;
      if (l.ligne.dataset.etat !== (fini ? 'fini' : 'marche')) {
        l.ligne.dataset.etat = fini ? 'fini' : 'marche';
        l.fin.textContent = fini ? 'OK' : '×';
        l.fin.setAttribute('aria-label', fini ? `Minuteur terminé, ${m.titre} : retirer` : `Arrêter le minuteur, ${m.titre}, étape ${m.numero ?? m.etape}`);
      }
      if (fini && !annonces.has(m.id)) {
        annonces.add(m.id);
        annonce.textContent = `Minuteur terminé : ${m.titre}, étape ${m.numero ?? m.etape}`;
      }
    }
    barre.hidden = !lances.length;
  });
}
