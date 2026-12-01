'use strict';

/**
 * Chargement des variables d'environnement.
 * - `mizak-palace/.env` (lancement local depuis ce dossier)
 * - `.env` a la racine du projet (lancement via `npm start` a la racine)
 *
 * Les variables deja presentes dans le processus (Railway, shell) sont
 * toujours prioritaires : dotenv ne les remplace pas.
 */

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

module.exports = {};
