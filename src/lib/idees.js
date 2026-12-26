// La réserve d'idées (src/data/idees.yaml) peut être vide : on le regarde dans le fichier, pour ne pas interroger une
// collection vide à chaque page, ce qui remplirait la construction du site d'avertissements.
import { getCollection } from 'astro:content';
import brut from '../data/idees.yaml?raw';

export const resteDesIdees = /^- id:/m.test(brut);
export const lireIdees = async () => (resteDesIdees ? getCollection('idees') : []);
