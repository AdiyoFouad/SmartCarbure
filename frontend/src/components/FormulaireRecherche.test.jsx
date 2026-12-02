import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, test } from 'vitest';
import { AuthProvider, CLE_STOCKAGE_AUTH } from '../context/AuthContext';
import { useAuth } from '../hooks/useAuth';
import FormulaireRecherche from './FormulaireRecherche';

/** Simule la page Préférences : enregistre de nouvelles préférences puis revient à l'accueil. */
function PreferencesFictives({ modifications }) {
  const { mettreAJourUtilisateur } = useAuth();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        mettreAJourUtilisateur(modifications);
        navigate('/');
      }}
    >
      Enregistrer et revenir
    </button>
  );
}

function afficher(utilisateur, modifications) {
  localStorage.setItem(CLE_STOCKAGE_AUTH, JSON.stringify({ jeton: 'jeton', utilisateur }));
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/preferences']}>
        <Routes>
          <Route path="/" element={<FormulaireRecherche />} />
          <Route path="/preferences" element={<PreferencesFictives modifications={modifications} />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

afterEach(() => {
  localStorage.clear();
});

describe('FormulaireRecherche - préremplissage avec les préférences (F13)', () => {
  test('se préremplit avec les nouvelles préférences juste après mettreAJourUtilisateur, sans reconnexion', async () => {
    afficher(
      { id: 1, nom: 'Camille Martin', carburantPrefere: 'GAZOLE', rayonPrefere: 15 },
      { carburantPrefere: 'E85', rayonPrefere: 30 },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et revenir' }));

    expect(screen.getByLabelText('Carburant')).toHaveValue('E85');
    expect(screen.getByLabelText(/^Rayon/)).toHaveValue('30');
    expect(screen.getByText('30 km')).toBeInTheDocument();
    // La session stockée est aussi à jour (rechargement de la page).
    expect(JSON.parse(localStorage.getItem(CLE_STOCKAGE_AUTH)).utilisateur)
      .toMatchObject({ carburantPrefere: 'E85', rayonPrefere: 30 });
  });

  test('préférences remises à null : revient aux valeurs par défaut (Gazole, 10 km)', async () => {
    afficher(
      { id: 1, nom: 'Camille Martin', carburantPrefere: 'SP98', rayonPrefere: 40 },
      { carburantPrefere: null, rayonPrefere: null },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et revenir' }));

    expect(screen.getByLabelText('Carburant')).toHaveValue('GAZOLE');
    expect(screen.getByLabelText(/^Rayon/)).toHaveValue('10');
  });
});
