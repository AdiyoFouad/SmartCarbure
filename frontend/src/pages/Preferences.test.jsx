import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ApiError, MESSAGES_ERREUR } from '../services/api';
import { AuthProvider, CLE_STOCKAGE_AUTH } from '../context/AuthContext';
import RouteProtegee from '../components/RouteProtegee';
import Preferences from './Preferences';

const mockObtenirPreferences = vi.fn();
const mockEnregistrerPreferences = vi.fn();
const mockMettreAJourUtilisateur = vi.fn();
const mockDeconnecter = vi.fn();
// true : useAuth réel (AuthProvider) pour le test de redirection ; false : useAuth simulé.
let mockAuthReel = false;

vi.mock('../services/preferenceService', () => ({
  obtenirPreferences: (...args) => mockObtenirPreferences(...args),
  enregistrerPreferences: (...args) => mockEnregistrerPreferences(...args),
}));

vi.mock('../hooks/useAuth', async (importOriginal) => {
  const original = await importOriginal();
  return {
    useAuth: () => (mockAuthReel
      ? original.useAuth()
      : {
        estConnecte: true,
        utilisateur: { id: 1, nom: 'Camille Martin' },
        mettreAJourUtilisateur: mockMettreAJourUtilisateur,
        deconnecter: mockDeconnecter,
      }),
  };
});

function erreur400(message) {
  return new ApiError(400, undefined, { statut: 400, message });
}

function afficherPage() {
  return render(<Preferences />);
}

const champCarburant = () => screen.getByLabelText('Carburant préféré');
const curseurRayon = () => screen.getByLabelText(/^Rayon de recherche/);
const caseSansRayon = () => screen.getByRole('checkbox', { name: 'Aucune préférence' });
const boutonEnregistrer = () => screen.getByRole('button', { name: /enregistr/i });

beforeEach(() => {
  vi.clearAllMocks();
  mockAuthReel = false;
});

afterEach(() => {
  localStorage.clear();
});

describe('Page Préférences (F13) - chargement', () => {
  test('affiche le chargement puis les préférences enregistrées', async () => {
    mockObtenirPreferences.mockResolvedValue({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    afficherPage();

    expect(screen.getByRole('heading', { name: 'Mes préférences' })).toBeInTheDocument();
    expect(screen.getByText('Chargement de vos préférences…')).toBeInTheDocument();

    expect(await screen.findByLabelText('Carburant préféré')).toHaveValue('GAZOLE');
    expect(curseurRayon()).toHaveValue('15');
    expect(curseurRayon()).toBeEnabled();
    expect(caseSansRayon()).not.toBeChecked();
    expect(screen.getByText('15 km')).toBeInTheDocument();
  });

  test('valeurs null : « Aucune préférence » pour le carburant et le rayon, curseur désactivé', async () => {
    mockObtenirPreferences.mockResolvedValue({ carburantPrefere: null, rayonPrefere: null });
    afficherPage();

    const select = await screen.findByLabelText('Carburant préféré');
    expect(select).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Aucune préférence' }).selected).toBe(true);
    expect(caseSansRayon()).toBeChecked();
    expect(curseurRayon()).toBeDisabled();
  });

  test('erreur de chargement : message et bouton « Réessayer » qui relance la lecture', async () => {
    mockObtenirPreferences
      .mockRejectedValueOnce(new ApiError(503))
      .mockResolvedValueOnce({ carburantPrefere: 'SP95', rayonPrefere: 20 });
    afficherPage();

    expect(await screen.findByText(MESSAGES_ERREUR[503])).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByLabelText('Carburant préféré')).toHaveValue('SP95');
    expect(mockObtenirPreferences).toHaveBeenCalledTimes(2);
  });
});

describe('Page Préférences (F13) - enregistrement', () => {
  test('envoie les valeurs choisies, désactive le bouton pendant l\'envoi, puis affiche le succès', async () => {
    mockObtenirPreferences.mockResolvedValue({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    let terminerEnvoi;
    mockEnregistrerPreferences.mockReturnValue(new Promise((resoudre) => { terminerEnvoi = resoudre; }));
    afficherPage();

    await userEvent.selectOptions(await screen.findByLabelText('Carburant préféré'), 'SP98');
    fireEvent.change(curseurRayon(), { target: { value: '25' } });
    expect(screen.getByText('25 km')).toBeInTheDocument();
    await userEvent.click(boutonEnregistrer());

    expect(mockEnregistrerPreferences).toHaveBeenCalledWith({ carburantPrefere: 'SP98', rayonPrefere: 25 });
    expect(boutonEnregistrer()).toBeDisabled();
    expect(boutonEnregistrer()).toHaveTextContent('Enregistrement…');

    terminerEnvoi({ carburantPrefere: 'SP98', rayonPrefere: 25 });

    expect(await screen.findByText('Vos préférences ont été enregistrées.')).toBeInTheDocument();
    expect(screen.getByText('Vos préférences ont été enregistrées.').closest('[aria-live="polite"]'))
      .toHaveAttribute('role', 'status');
    expect(boutonEnregistrer()).toBeEnabled();
    expect(mockMettreAJourUtilisateur).toHaveBeenCalledWith({ carburantPrefere: 'SP98', rayonPrefere: 25 });
  });

  test('« Aucune préférence » partout : envoie null pour les deux champs', async () => {
    mockObtenirPreferences.mockResolvedValue({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    mockEnregistrerPreferences.mockResolvedValue({ carburantPrefere: null, rayonPrefere: null });
    afficherPage();

    await userEvent.selectOptions(await screen.findByLabelText('Carburant préféré'), '');
    await userEvent.click(caseSansRayon());
    expect(curseurRayon()).toBeDisabled();
    await userEvent.click(boutonEnregistrer());

    expect(mockEnregistrerPreferences).toHaveBeenCalledWith({ carburantPrefere: null, rayonPrefere: null });
    await waitFor(() => expect(mockMettreAJourUtilisateur)
      .toHaveBeenCalledWith({ carburantPrefere: null, rayonPrefere: null }));
  });

  test('erreur 400 sur le rayon : message sous le curseur, pas de mise à jour de l\'utilisateur', async () => {
    mockObtenirPreferences.mockResolvedValue({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    mockEnregistrerPreferences.mockRejectedValue(
      erreur400('rayonPrefere : Le rayon doit être compris entre 1 et 50 km.'),
    );
    afficherPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer' }));

    const message = await screen.findByText('Choisissez un rayon entre 1 et 50 km.');
    expect(curseurRayon()).toHaveAttribute('aria-invalid', 'true');
    expect(curseurRayon()).toHaveAttribute('aria-describedby', message.id);
    expect(champCarburant()).not.toHaveAttribute('aria-invalid');
    expect(mockMettreAJourUtilisateur).not.toHaveBeenCalled();
    expect(screen.queryByText('Vos préférences ont été enregistrées.')).not.toBeInTheDocument();
  });

  test('erreur 400 sur le carburant : message sous la liste déroulante', async () => {
    mockObtenirPreferences.mockResolvedValue({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    mockEnregistrerPreferences.mockRejectedValue(erreur400(
      'Valeur invalide pour le champ carburantPrefere : DIESEL. Valeurs acceptées : GAZOLE, SP95, SP98, E10, E85, GPLC.',
    ));
    afficherPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer' }));

    const message = await screen.findByText('Carburant inconnu : choisissez un carburant dans la liste.');
    expect(champCarburant()).toHaveAttribute('aria-invalid', 'true');
    expect(champCarburant()).toHaveAttribute('aria-describedby', message.id);
    expect(curseurRayon()).not.toHaveAttribute('aria-invalid');
  });

  test('erreur 400 sans champ reconnu ou 503 : message général', async () => {
    mockObtenirPreferences.mockResolvedValue({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    mockEnregistrerPreferences
      .mockRejectedValueOnce(erreur400('Corps de la requête absent ou JSON mal formé.'))
      .mockRejectedValueOnce(new ApiError(503));
    afficherPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES_ERREUR[400]);

    await userEvent.click(boutonEnregistrer());
    expect(await screen.findByText(MESSAGES_ERREUR[503])).toBeInTheDocument();
  });
});

describe('Page Préférences (F13) - non connecté (401)', () => {
  test('401 au chargement : déconnecte l\'utilisateur', async () => {
    mockObtenirPreferences.mockRejectedValue(new ApiError(401));
    afficherPage();

    await waitFor(() => expect(mockDeconnecter).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  test('401 à l\'enregistrement : déconnecte l\'utilisateur', async () => {
    mockObtenirPreferences.mockResolvedValue({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    mockEnregistrerPreferences.mockRejectedValue(new ApiError(401));
    afficherPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(mockDeconnecter).toHaveBeenCalled());
    expect(mockMettreAJourUtilisateur).not.toHaveBeenCalled();
  });

  test('jeton expiré : RouteProtegee redirige vers /connexion avec state.from = /preferences', async () => {
    mockAuthReel = true;
    localStorage.setItem(CLE_STOCKAGE_AUTH, JSON.stringify({
      jeton: 'jeton-expire',
      utilisateur: { id: 1, nom: 'Camille Martin', carburantPrefere: 'GAZOLE', rayonPrefere: 15 },
    }));
    mockObtenirPreferences.mockRejectedValue(new ApiError(401));

    function PageConnexionFictive() {
      const location = useLocation();
      return <p>Connexion (retour vers {location.state?.from?.pathname})</p>;
    }

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/preferences']}>
          <Routes>
            <Route path="/preferences" element={<RouteProtegee><Preferences /></RouteProtegee>} />
            <Route path="/connexion" element={<PageConnexionFictive />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText('Connexion (retour vers /preferences)')).toBeInTheDocument();
    expect(localStorage.getItem(CLE_STOCKAGE_AUTH)).toBeNull();
  });
});
