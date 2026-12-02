import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Fuel } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useRequete } from '../hooks/useRequete';
import { obtenirPreferences, enregistrerPreferences } from '../services/preferenceService';
import { CARBURANTS } from '../constants/carburants';
import MessageEtat, { TYPES_MESSAGE } from '../components/MessageEtat';
import './Preferences.css';

/** Rayon proposé par le curseur quand l'utilisateur n'a pas de rayon préféré (même valeur que la recherche). */
const RAYON_PAR_DEFAUT = 10;

const MESSAGE_SUCCES = 'Vos préférences ont été enregistrées.';
const MESSAGES_CHAMP = {
  carburant: 'Carburant inconnu : choisissez un carburant dans la liste.',
  rayon: 'Choisissez un rayon entre 1 et 50 km.',
};

/**
 * Champ concerné par une erreur 400, d'après le message du backend
 * (« rayonPrefere : … » ou « Valeur invalide pour le champ carburantPrefere … »).
 * @param {import('../services/api').ApiError} erreur
 * @returns {'carburant'|'rayon'|null}
 */
function champEnErreur(erreur) {
  const message = erreur?.details?.message ?? '';
  if (message.includes('carburantPrefere')) return 'carburant';
  if (message.includes('rayonPrefere')) return 'rayon';
  return null;
}

/** Formulaire des préférences, monté une fois les préférences actuelles chargées. */
function FormulairePreferences({ initiales, surNonConnecte }) {
  const { mettreAJourUtilisateur } = useAuth();
  const [carburant, setCarburant] = useState(initiales.carburantPrefere ?? '');
  const [sansRayon, setSansRayon] = useState(initiales.rayonPrefere == null);
  const [rayon, setRayon] = useState(initiales.rayonPrefere ?? RAYON_PAR_DEFAUT);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [succes, setSucces] = useState('');
  const [erreurs, setErreurs] = useState({ carburant: '', rayon: '', generale: '' });

  const effacerMessages = () => {
    setSucces('');
    setErreurs({ carburant: '', rayon: '', generale: '' });
  };

  const soumettre = async (event) => {
    event.preventDefault();
    effacerMessages();
    setEnvoiEnCours(true);
    try {
      const enregistrees = await enregistrerPreferences({
        carburantPrefere: carburant || null,
        rayonPrefere: sansRayon ? null : rayon,
      });
      const { carburantPrefere, rayonPrefere } = enregistrees;
      // Le formulaire de recherche se préremplit avec ces valeurs, sans reconnexion.
      mettreAJourUtilisateur({ carburantPrefere, rayonPrefere });
      setSucces(MESSAGE_SUCCES);
    } catch (erreur) {
      if (erreur?.statut === 401) {
        surNonConnecte();
        return;
      }
      const champ = erreur?.statut === 400 ? champEnErreur(erreur) : null;
      setErreurs(champ
        ? { carburant: '', rayon: '', generale: '', [champ]: MESSAGES_CHAMP[champ] }
        : { carburant: '', rayon: '', generale: erreur?.message ?? '' });
    } finally {
      setEnvoiEnCours(false);
    }
  };

  return (
    <form className="page-preferences__formulaire" onSubmit={soumettre} noValidate>
      {erreurs.generale && (
        <p className="page-preferences__alerte page-preferences__alerte--erreur" role="alert">
          <AlertCircle aria-hidden="true" /> {erreurs.generale}
        </p>
      )}

      <div className="page-preferences__champ">
        <label htmlFor="preferences-carburant">Carburant préféré</label>
        <div className="page-preferences__select">
          <Fuel aria-hidden="true" />
          <select
            id="preferences-carburant"
            value={carburant}
            aria-invalid={erreurs.carburant ? 'true' : undefined}
            aria-describedby={erreurs.carburant ? 'preferences-carburant-erreur' : undefined}
            onChange={(event) => {
              setCarburant(event.target.value);
              effacerMessages();
            }}
          >
            <option value="">Aucune préférence</option>
            {CARBURANTS.map(({ code, libelle }) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </select>
        </div>
        {erreurs.carburant && (
          <p id="preferences-carburant-erreur" className="page-preferences__erreur-champ">
            <AlertCircle aria-hidden="true" /> {erreurs.carburant}
          </p>
        )}
      </div>

      <div className="page-preferences__champ">
        <label htmlFor="preferences-rayon">
          Rayon de recherche{' '}
          <span className="page-preferences__valeur">{sansRayon ? 'Aucune préférence' : `${rayon} km`}</span>
        </label>
        <input
          id="preferences-rayon"
          type="range"
          min="1"
          max="50"
          value={rayon}
          disabled={sansRayon}
          aria-invalid={erreurs.rayon ? 'true' : undefined}
          aria-describedby={erreurs.rayon ? 'preferences-rayon-erreur' : undefined}
          onChange={(event) => {
            setRayon(Number(event.target.value));
            effacerMessages();
          }}
        />
        <label className="page-preferences__case">
          <input
            type="checkbox"
            checked={sansRayon}
            onChange={(event) => {
              setSansRayon(event.target.checked);
              effacerMessages();
            }}
          />
          Aucune préférence
        </label>
        {erreurs.rayon && (
          <p id="preferences-rayon-erreur" className="page-preferences__erreur-champ">
            <AlertCircle aria-hidden="true" /> {erreurs.rayon}
          </p>
        )}
      </div>

      <button type="submit" className="page-preferences__bouton" disabled={envoiEnCours}>
        {envoiEnCours ? 'Enregistrement…' : 'Enregistrer'}
      </button>

      <div className="page-preferences__statut" role="status" aria-live="polite">
        {succes && (
          <p className="page-preferences__alerte page-preferences__alerte--succes">
            <CheckCircle2 aria-hidden="true" /> {succes}
          </p>
        )}
      </div>
    </form>
  );
}

/**
 * Carburant et rayon préférés de l'utilisateur connecté (/preferences, page protégée) (F13).
 * Les valeurs enregistrées préremplissent le formulaire de recherche.
 */
function Preferences() {
  const { deconnecter } = useAuth();
  const { donnees, chargement, erreur, relancer } = useRequete(obtenirPreferences, []);

  // Jeton expiré ou compte supprimé : on déconnecte, puis RouteProtegee redirige vers /connexion
  // (state.from = /preferences). À retirer quand le 401 sera géré globalement (L4-08, Fatim).
  const nonConnecte = erreur?.statut === 401;
  useEffect(() => {
    if (nonConnecte) deconnecter();
    // deconnecter change à chaque rendu d'AuthProvider : on ne réagit qu'au passage à 401.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonConnecte]);

  let contenu;
  if (chargement) {
    contenu = <MessageEtat type={TYPES_MESSAGE.CHARGEMENT} message="Chargement de vos préférences…" />;
  } else if (erreur) {
    contenu = nonConnecte ? null : (
      <MessageEtat type={TYPES_MESSAGE.ERREUR} message={erreur.message} onReessayer={relancer} />
    );
  } else {
    contenu = <FormulairePreferences initiales={donnees} surNonConnecte={deconnecter} />;
  }

  return (
    <section className="page-preferences">
      <div className="page-preferences__carte">
        <h1 className="page-preferences__titre">Mes préférences</h1>
        <p className="page-preferences__description">
          Votre carburant et votre rayon préférés préremplissent le formulaire de recherche.
        </p>
        {contenu}
      </div>
    </section>
  );
}

export default Preferences;
