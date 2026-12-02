import { afterEach, describe, expect, test, vi } from 'vitest';

/** Recharge le service (et api.js) avec ou sans mode démo, avec un jeton éventuel. */
async function chargerService(modeDemo, jeton = null) {
  vi.stubEnv('VITE_USE_MOCK', modeDemo ? 'true' : 'false');
  vi.resetModules();
  const service = await import('./preferenceService');
  const api = await import('./api');
  const mock = await import('./mock');
  mock.reinitialiserPanneSimulee();
  api.definirJeton(jeton);
  return { ...service, ApiError: api.ApiError };
}

function reponse(statut, corps) {
  return {
    ok: statut >= 200 && statut < 300,
    status: statut,
    text: async () => (corps === undefined ? '' : JSON.stringify(corps)),
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('preferenceService - mode réel', () => {
  test('obtenirPreferences envoie GET /api/preferences avec le jeton et renvoie les préférences', async () => {
    const fetch = vi.fn().mockResolvedValue(reponse(200, { carburantPrefere: 'GAZOLE', rayonPrefere: 15 }));
    vi.stubGlobal('fetch', fetch);

    const { obtenirPreferences } = await chargerService(false, 'jeton-reel');
    const resultat = await obtenirPreferences();

    expect(resultat).toEqual({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    expect(fetch.mock.calls[0][0]).toBe('/api/preferences');
    expect(fetch.mock.calls[0][1].method).toBe('GET');
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer jeton-reel');
  });

  test('enregistrerPreferences envoie PUT /api/preferences avec uniquement les deux champs', async () => {
    const fetch = vi.fn().mockResolvedValue(reponse(200, { carburantPrefere: 'SP98', rayonPrefere: 20 }));
    vi.stubGlobal('fetch', fetch);

    const { enregistrerPreferences } = await chargerService(false, 'jeton-reel');
    const resultat = await enregistrerPreferences({ carburantPrefere: 'SP98', rayonPrefere: 20, autre: 'x' });

    expect(resultat).toEqual({ carburantPrefere: 'SP98', rayonPrefere: 20 });
    expect(fetch.mock.calls[0][0]).toBe('/api/preferences');
    expect(fetch.mock.calls[0][1].method).toBe('PUT');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ carburantPrefere: 'SP98', rayonPrefere: 20 });
  });

  test('enregistrerPreferences envoie null pour les champs absents ou null', async () => {
    const fetch = vi.fn().mockResolvedValue(reponse(200, { carburantPrefere: null, rayonPrefere: null }));
    vi.stubGlobal('fetch', fetch);

    const { enregistrerPreferences } = await chargerService(false, 'jeton-reel');
    await enregistrerPreferences({ carburantPrefere: null });

    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ carburantPrefere: null, rayonPrefere: null });
  });

  test('propage un 400 du backend avec son message dans details', async () => {
    const corps = { statut: 400, message: 'rayonPrefere : Le rayon doit être compris entre 1 et 50 km.' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reponse(400, corps)));

    const { enregistrerPreferences, ApiError } = await chargerService(false, 'jeton-reel');
    const erreur = await enregistrerPreferences({ carburantPrefere: 'GAZOLE', rayonPrefere: 80 }).catch((e) => e);

    expect(erreur).toBeInstanceOf(ApiError);
    expect(erreur.statut).toBe(400);
    expect(erreur.details).toEqual(corps);
  });

  test('propage un 401 sans jeton valide', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reponse(401, { statut: 401, message: 'Authentification requise' })));

    const { obtenirPreferences } = await chargerService(false);

    await expect(obtenirPreferences()).rejects.toMatchObject({ statut: 401 });
  });
});

describe('preferenceService - mode démo', () => {
  test('lit les préférences du compte de démo connecté sans appeler le backend', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    const { obtenirPreferences } = await chargerService(true, 'jwt-demo-1-123');

    await expect(obtenirPreferences()).resolves.toEqual({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
    expect(fetch).not.toHaveBeenCalled();
  });

  test('un compte sans préférences connues reçoit null/null', async () => {
    const { obtenirPreferences } = await chargerService(true, 'jwt-demo-99-123');

    await expect(obtenirPreferences()).resolves.toEqual({ carburantPrefere: null, rayonPrefere: null });
  });

  test('enregistre les préférences puis les relit', async () => {
    const { obtenirPreferences, enregistrerPreferences } = await chargerService(true, 'jwt-demo-2-123');

    await expect(enregistrerPreferences({ carburantPrefere: 'E85', rayonPrefere: 30 }))
      .resolves.toEqual({ carburantPrefere: 'E85', rayonPrefere: 30 });
    await expect(obtenirPreferences()).resolves.toEqual({ carburantPrefere: 'E85', rayonPrefere: 30 });
  });

  test('remet les préférences à null (remplacement complet)', async () => {
    const { obtenirPreferences, enregistrerPreferences } = await chargerService(true, 'jwt-demo-1-123');

    await enregistrerPreferences({ carburantPrefere: null, rayonPrefere: null });

    await expect(obtenirPreferences()).resolves.toEqual({ carburantPrefere: null, rayonPrefere: null });
  });

  test('400 avec le message du backend si le carburant est inconnu', async () => {
    const { enregistrerPreferences, ApiError } = await chargerService(true, 'jwt-demo-1-123');

    const erreur = await enregistrerPreferences({ carburantPrefere: 'DIESEL', rayonPrefere: 15 }).catch((e) => e);

    expect(erreur).toBeInstanceOf(ApiError);
    expect(erreur.statut).toBe(400);
    expect(erreur.details.message).toBe(
      'Valeur invalide pour le champ carburantPrefere : DIESEL. Valeurs acceptées : GAZOLE, SP95, SP98, E10, E85, GPLC.',
    );
  });

  test.each([0, 51, 12.5])('400 avec le message du contrat si le rayon vaut %s', async (rayon) => {
    const { enregistrerPreferences } = await chargerService(true, 'jwt-demo-1-123');

    const erreur = await enregistrerPreferences({ carburantPrefere: 'GAZOLE', rayonPrefere: rayon }).catch((e) => e);

    expect(erreur.statut).toBe(400);
    expect(erreur.details.message).toBe('rayonPrefere : Le rayon doit être compris entre 1 et 50 km.');
  });

  test('un enregistrement refusé ne modifie pas les préférences', async () => {
    const { obtenirPreferences, enregistrerPreferences } = await chargerService(true, 'jwt-demo-1-123');

    await enregistrerPreferences({ carburantPrefere: 'GAZOLE', rayonPrefere: 0 }).catch(() => {});

    await expect(obtenirPreferences()).resolves.toEqual({ carburantPrefere: 'GAZOLE', rayonPrefere: 15 });
  });

  test('401 sans jeton, en lecture comme en enregistrement', async () => {
    const { obtenirPreferences, enregistrerPreferences } = await chargerService(true, null);

    await expect(obtenirPreferences()).rejects.toMatchObject({ statut: 401 });
    await expect(enregistrerPreferences({ carburantPrefere: 'GAZOLE', rayonPrefere: 10 }))
      .rejects.toMatchObject({ statut: 401 });
  });
});
