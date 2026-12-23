// Fiche d'installation du site sur le téléphone (« Ajouter à l'écran d'accueil »).
import { lien } from '../lib/recettes.js';

export function GET() {
  const icone = (t, purpose) => ({ src: lien(`icones/${purpose === 'maskable' ? 'masque-' : ''}${t}.png`), sizes: `${t}x${t}`, type: 'image/png', purpose });
  return new Response(
    JSON.stringify({
      name: 'Carnet de cuisine',
      short_name: 'Carnet',
      lang: 'fr-BE',
      id: lien(),
      start_url: lien(),
      scope: lien(),
      display: 'standalone',
      background_color: '#f3ebdc',
      theme_color: '#6e1b29',
      icons: [icone(192, 'any'), icone(512, 'any'), icone(512, 'maskable')],
      shortcuts: [
        { name: 'Liste de courses', url: lien('liste-de-courses/') },
        { name: 'Menu de la semaine', url: lien('menu/') },
        { name: 'Accompagnements', url: lien('accompagnements/') },
      ],
    }),
    { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } },
  );
}
