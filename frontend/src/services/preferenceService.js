import { api, ApiError, obtenirJeton } from './api';
import { MODE_DEMO, reponseSimulee } from './mock';
import { UTILISATEURS } from '../data/utilisateurs';
import { CODES_CARBURANTS } from '../constants/carburants';

// Mode démo : préférences gardées en mémoire par id d'utilisateur (perdues au rechargement de la page).
const preferencesDemo = new Map(
  UTILISATEURS.map((u) => [u.id, { carburantPrefere: u.carburantPrefere, rayonPrefere: u.rayonPrefere }]),
);

/** Id de l'utilisateur du jeton de démo « jwt-demo-<id>-<horodatage> » ; 401 sans jeton valide. */
function idUtilisateurDemo() {
  const correspondance = /^jwt-demo-(\d+)-/.exec(obtenirJeton() ?? '');
  if (!correspondance) {
    throw new ApiError(401, undefined, {
      statut: 401,
      message: 'Authentification requise : jeton absent, invalide ou expiré.',
    });
  }
  return Number(correspondance[1]);
}

function erreur400(message) {
  return new ApiError(400, undefined, { statut: 400, message });
}

/** Mêmes règles et mêmes messages que le backend (PreferencesDTO, GlobalExceptionHandler). */
function validerDemo({ carburantPrefere, rayonPrefere }) {
  if (carburantPrefere != null && !CODES_CARBURANTS.includes(carburantPrefere)) {
    throw erreur400(
      `Valeur invalide pour le champ carburantPrefere : ${carburantPrefere}. `
        + `Valeurs acceptées : ${CODES_CARBURANTS.join(', ')}.`,
    );
  }
  if (rayonPrefere != null
    && !(Number.isInteger(rayonPrefere) && rayonPrefere >= 1 && rayonPrefere <= 50)) {
    throw erreur400('rayonPrefere : Le rayon doit être compris entre 1 et 50 km.');
  }
}

/**
 * Récupère les préférences de l'utilisateur connecté : GET /api/preferences.
 * @returns {Promise<{carburantPrefere: string|null, rayonPrefere: number|null}>} préférences
 *   (null/null si l'utilisateur n'en a jamais enregistré)
 * @throws {ApiError} 401 si l'utilisateur n'est pas connecté, 503 si le service est indisponible
 */
export async function obtenirPreferences() {
  if (MODE_DEMO) {
    return reponseSimulee(() => {
      const id = idUtilisateurDemo();
      return preferencesDemo.get(id) ?? { carburantPrefere: null, rayonPrefere: null };
    });
  }

  return api.get('/preferences');
}

/**
 * Enregistre les préférences : PUT /api/preferences { carburantPrefere, rayonPrefere }.
 * Remplacement complet : un champ null efface la préférence.
 * @param {{carburantPrefere: string|null, rayonPrefere: number|null}} preferences
 * @returns {Promise<{carburantPrefere: string|null, rayonPrefere: number|null}>} préférences enregistrées
 * @throws {ApiError} 400 si le carburant est inconnu ou le rayon hors de 1 à 50 km,
 *   401 si l'utilisateur n'est pas connecté, 503 si le service est indisponible
 */
export async function enregistrerPreferences(preferences) {
  const corps = {
    carburantPrefere: preferences?.carburantPrefere ?? null,
    rayonPrefere: preferences?.rayonPrefere ?? null,
  };

  if (MODE_DEMO) {
    return reponseSimulee(() => {
      const id = idUtilisateurDemo();
      validerDemo(corps);
      preferencesDemo.set(id, corps);
      return corps;
    });
  }

  return api.put('/preferences', corps);
}
