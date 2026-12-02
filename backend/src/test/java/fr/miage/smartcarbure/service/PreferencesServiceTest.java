package fr.miage.smartcarbure.service;

import fr.miage.smartcarbure.dto.PreferencesDTO;
import fr.miage.smartcarbure.enums.Carburant;
import fr.miage.smartcarbure.exception.UtilisateurIntrouvableException;
import fr.miage.smartcarbure.model.Utilisateur;
import fr.miage.smartcarbure.repository.UtilisateurRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Tests unitaires de PreferencesService (L1-10, F13) :
 * lecture, enregistrement (remplacement complet), remise à null et compte supprimé (401).
 */
@ExtendWith(MockitoExtension.class)
class PreferencesServiceTest {

    @Mock
    private UtilisateurRepository utilisateurRepository;

    private PreferencesService preferencesService;
    private Utilisateur utilisateur;

    @BeforeEach
    void setUp() {
        preferencesService = new PreferencesService(utilisateurRepository);
        utilisateur = new Utilisateur("Camille Martin", "camille@exemple.fr", "hash");
        utilisateur.setId(1L);
    }

    @Test
    @DisplayName("Lecture : renvoie le carburant et le rayon enregistrés")
    void lire_renvoieLesPreferences() {
        utilisateur.setCarburantPrefere(Carburant.GAZOLE);
        utilisateur.setRayonPrefere(15);
        when(utilisateurRepository.findById(1L)).thenReturn(Optional.of(utilisateur));

        PreferencesDTO resultat = preferencesService.lire(1L);

        assertThat(resultat.getCarburantPrefere()).isEqualTo(Carburant.GAZOLE);
        assertThat(resultat.getRayonPrefere()).isEqualTo(15);
    }

    @Test
    @DisplayName("Lecture : renvoie null/null si aucune préférence n'a été enregistrée")
    void lire_sansPreferences_renvoieNull() {
        when(utilisateurRepository.findById(1L)).thenReturn(Optional.of(utilisateur));

        PreferencesDTO resultat = preferencesService.lire(1L);

        assertThat(resultat.getCarburantPrefere()).isNull();
        assertThat(resultat.getRayonPrefere()).isNull();
    }

    @Test
    @DisplayName("Enregistrement : met à jour l'utilisateur, le sauvegarde et renvoie les préférences")
    void enregistrer_sauvegardeLesPreferences() {
        when(utilisateurRepository.findById(1L)).thenReturn(Optional.of(utilisateur));
        when(utilisateurRepository.save(any(Utilisateur.class))).thenAnswer(invocation -> invocation.getArgument(0));

        PreferencesDTO resultat = preferencesService.enregistrer(1L, new PreferencesDTO(Carburant.E85, 30));

        ArgumentCaptor<Utilisateur> captor = ArgumentCaptor.forClass(Utilisateur.class);
        verify(utilisateurRepository).save(captor.capture());
        assertThat(captor.getValue().getCarburantPrefere()).isEqualTo(Carburant.E85);
        assertThat(captor.getValue().getRayonPrefere()).isEqualTo(30);

        assertThat(resultat.getCarburantPrefere()).isEqualTo(Carburant.E85);
        assertThat(resultat.getRayonPrefere()).isEqualTo(30);
    }

    @Test
    @DisplayName("Enregistrement : des champs null effacent les préférences existantes (remplacement complet)")
    void enregistrer_champsNull_remetLesPreferencesANull() {
        utilisateur.setCarburantPrefere(Carburant.GAZOLE);
        utilisateur.setRayonPrefere(15);
        when(utilisateurRepository.findById(1L)).thenReturn(Optional.of(utilisateur));
        when(utilisateurRepository.save(any(Utilisateur.class))).thenAnswer(invocation -> invocation.getArgument(0));

        PreferencesDTO resultat = preferencesService.enregistrer(1L, new PreferencesDTO(null, null));

        assertThat(utilisateur.getCarburantPrefere()).isNull();
        assertThat(utilisateur.getRayonPrefere()).isNull();
        assertThat(resultat.getCarburantPrefere()).isNull();
        assertThat(resultat.getRayonPrefere()).isNull();
    }

    @Test
    @DisplayName("Compte supprimé : la lecture lève UtilisateurIntrouvableException (401)")
    void lire_utilisateurIntrouvable_leveException() {
        when(utilisateurRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> preferencesService.lire(99L))
                .isInstanceOf(UtilisateurIntrouvableException.class)
                .hasMessage("Authentification requise : jeton absent, invalide ou expiré.");
    }

    @Test
    @DisplayName("Compte supprimé : l'enregistrement lève UtilisateurIntrouvableException sans rien sauvegarder")
    void enregistrer_utilisateurIntrouvable_leveException() {
        when(utilisateurRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> preferencesService.enregistrer(99L, new PreferencesDTO(Carburant.GAZOLE, 10)))
                .isInstanceOf(UtilisateurIntrouvableException.class);

        verify(utilisateurRepository, never()).save(any());
    }
}
