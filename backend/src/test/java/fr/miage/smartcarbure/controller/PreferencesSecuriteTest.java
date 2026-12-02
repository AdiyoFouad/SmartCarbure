package fr.miage.smartcarbure.controller;

import fr.miage.smartcarbure.config.ReponseErreurSecurite;
import fr.miage.smartcarbure.config.SecurityConfig;
import fr.miage.smartcarbure.dto.PreferencesDTO;
import fr.miage.smartcarbure.enums.Carburant;
import fr.miage.smartcarbure.repository.UtilisateurRepository;
import fr.miage.smartcarbure.service.JwtService;
import fr.miage.smartcarbure.service.PreferencesService;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Protection des routes /api/preferences par la vraie configuration de sécurité
 * (SecurityConfig, JwtAuthenticationFilter, ReponseErreurSecurite) : 401 au format du contrat
 * sans jeton valide. Les tests de sécurité généraux relèvent de la tâche L4-09.
 */
@WebMvcTest(PreferencesController.class)
@Import({SecurityConfig.class, ReponseErreurSecurite.class})
class PreferencesSecuriteTest {

    private static final String MESSAGE_401 = "Authentification requise : jeton absent, invalide ou expiré.";
    private static final String CORPS = "{\"carburantPrefere\": \"GAZOLE\", \"rayonPrefere\": 15}";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PreferencesService preferencesService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UtilisateurRepository utilisateurRepository;

    @Test
    @DisplayName("GET /api/preferences sans jeton : 401 avec le message du contrat")
    void lire_sansJeton_renvoie401() throws Exception {
        verifier401(mockMvc.perform(get("/api/preferences")));
        verify(preferencesService, never()).lire(any());
    }

    @Test
    @DisplayName("PUT /api/preferences sans jeton : 401 avec le message du contrat")
    void enregistrer_sansJeton_renvoie401() throws Exception {
        verifier401(mockMvc.perform(put("/api/preferences")
                .contentType(MediaType.APPLICATION_JSON).content(CORPS)));
        verify(preferencesService, never()).enregistrer(any(), any());
    }

    @Test
    @DisplayName("GET /api/preferences avec un jeton invalide ou expiré : 401")
    void lire_jetonInvalide_renvoie401() throws Exception {
        when(jwtService.extraireIdUtilisateur("jeton.invalide")).thenThrow(new JwtException("signature invalide"));

        verifier401(mockMvc.perform(get("/api/preferences")
                .header(HttpHeaders.AUTHORIZATION, "Bearer jeton.invalide")));
    }

    @Test
    @DisplayName("PUT /api/preferences avec le jeton valide d'un compte supprimé : 401")
    void enregistrer_compteSupprime_renvoie401() throws Exception {
        when(jwtService.extraireIdUtilisateur("jeton.valide")).thenReturn(1L);
        when(utilisateurRepository.existsById(1L)).thenReturn(false);

        verifier401(mockMvc.perform(put("/api/preferences")
                .header(HttpHeaders.AUTHORIZATION, "Bearer jeton.valide")
                .contentType(MediaType.APPLICATION_JSON).content(CORPS)));
        verify(preferencesService, never()).enregistrer(any(), any());
    }

    @Test
    @DisplayName("GET /api/preferences avec un jeton valide : 200, l'identifiant du jeton est transmis au service")
    void lire_jetonValide_renvoie200() throws Exception {
        when(jwtService.extraireIdUtilisateur("jeton.valide")).thenReturn(1L);
        when(utilisateurRepository.existsById(1L)).thenReturn(true);
        when(preferencesService.lire(1L)).thenReturn(new PreferencesDTO(Carburant.GAZOLE, 15));

        mockMvc.perform(get("/api/preferences").header(HttpHeaders.AUTHORIZATION, "Bearer jeton.valide"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.carburantPrefere").value("GAZOLE"))
                .andExpect(jsonPath("$.rayonPrefere").value(15));
    }

    private static void verifier401(ResultActions resultat) throws Exception {
        resultat.andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.statut").value(401))
                .andExpect(jsonPath("$.message").value(MESSAGE_401));
    }
}
