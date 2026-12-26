// Toutes les données brutes (recettes et idées), pour sauvegarde ou réutilisation.
import { getCollection } from 'astro:content';
import { lireIdees } from '../../lib/idees.js';

export async function GET() {
  const recettes = (await getCollection('recettes')).map((r) => ({ slug: r.id, ...r.data }));
  const idees = (await lireIdees()).map((i) => ({ id: i.id, ...i.data }));
  return new Response(JSON.stringify({ exporte: new Date().toISOString(), recettes, idees }, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
