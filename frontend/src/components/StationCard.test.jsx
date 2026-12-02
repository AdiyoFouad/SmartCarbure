import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import { STATIONS } from '../data/stations';
import StationCard from './StationCard';

function afficherCarte(props = {}) {
  return render(
    <MemoryRouter>
      <StationCard station={STATIONS[1]} carburantRecherche="E85" {...props} />
    </MemoryRouter>,
  );
}

describe('StationCard', () => {
  test('affiche les informations de la station et le prix du carburant recherché', () => {
    afficherCarte({ moinsCher: true });

    expect(screen.getByRole('heading', { name: 'Station-service' })).toBeInTheDocument();
    expect(screen.getByText('2 avenue des Pays-Bas, 35200 Rennes')).toBeInTheDocument();
    expect(screen.getByText('E85 / litre')).toBeInTheDocument();
    expect(screen.getByText('0,899 €')).toBeInTheDocument();
    expect(screen.getByText('Le moins cher')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir la fiche de la station-service à Rennes' })).toHaveAttribute(
      'href',
      '/stations/35200102',
    );
  });

  test('signale une rupture et barre le prix', () => {
    afficherCarte({ carburantRecherche: 'SP98' });

    expect(screen.getByText('Rupture définitive depuis le 27/03/2026')).toBeInTheDocument();
    expect(screen.getByText('Prix indisponible')).toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveClass('station-card--rupture');
  });

  test('rupture avec un dernier prix connu : badge et prix affiché barré', () => {
    // E85 de la station 35200102 : rupture temporaire, dernier prix connu 0,899 €
    afficherCarte({ carburantRecherche: 'E85' });

    expect(screen.getByText('Rupture temporaire depuis le 12/11/2026')).toBeInTheDocument();
    expect(screen.getByText('0,899 €')).toHaveClass('badge-prix--barre');
    expect(screen.getByRole('article')).toHaveClass('station-card--rupture');
  });

  test('carburant disponible : prix non barré, pas de badge de rupture', () => {
    afficherCarte({ carburantRecherche: 'GAZOLE' });

    expect(screen.getByText('1,689 €')).not.toHaveClass('badge-prix--barre');
    expect(screen.queryByText(/rupture/i)).not.toBeInTheDocument();
    expect(screen.getByRole('article')).not.toHaveClass('station-card--rupture');
  });

  test('transmet les actions de survol et de favori au parent', () => {
    const onSurvol = vi.fn();
    const onBasculerFavori = vi.fn();
    afficherCarte({ onSurvol, onBasculerFavori, estFavori: true });

    fireEvent.mouseEnter(screen.getByRole('article'));
    fireEvent.click(screen.getByRole('button', { name: 'Retirer 2 avenue des Pays-Bas des favoris' }));

    expect(onSurvol).toHaveBeenCalledWith('35200102');
    expect(onBasculerFavori).toHaveBeenCalledWith('35200102');
  });
});