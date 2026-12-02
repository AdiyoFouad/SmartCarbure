package fr.miage.smartcarbure.controller;

import fr.miage.smartcarbure.dto.PreferencesDTO;
import fr.miage.smartcarbure.enums.Carburant;
import fr.miage.smartcarbure.exception.GlobalExceptionHandler;
import fr.miage.smartcarbure.service.PreferencesService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tests unitaires du contrôleur REST des préférences (L1-10, F13).
 * L'utilisateur connecté (id 1) est placé dans le SecurityContext, comme le fait JwtAuthenticationFilter.
 * Le refus sans jeton (401) est vérifié par PreferencesSecuriteTest.
 */
@ExtendWith(MockitoExtension.class)
class PreferencesControllerTest {

    private static final Long ID_UTILISATEUR = 1L;
    private static final String MESSAGE_RAYON = "rayonPrefere : Le rayon doit être compris entre 1 et 50 km.";

    @Mock
    private PreferencesService preferencesService;

    @InjectMocks
    private PreferencesController preferencesController;

    private MockMvc mockMvc;
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(ID_UTILISATEUR, null, List.of()));
        mockMvc = MockMvcBuilders.standaloneSetup(preferencesController)
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("GET /api/preferences : renvoie 200 avec les préférences enregistrées")
    void lire_avecPreferences_renvoie200() throws Exception {
        when(preferencesService.lire(ID_UTILISATEUR)).thenReturn(new PreferencesDTO(Carburant.GAZOLE, 15));

        mockMvc.perform(get("/api/preferences"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.carburantPrefere").value("GAZOLE"))
                .andExpect(jsonPath("$.rayonPrefere").value(15));
    }

    @Test
    @DisplayName("GET /api/preferences : renvoie 200 avec null/null si aucune préférence n'est enregistrée")
    void lire_sansPreferences_renvoie200AvecNull() throws Exception {
        when(preferencesService.lire(ID_UTILISATEUR)).thenReturn(new PreferencesDTO(null, null));

        mockMvc.perform(get("/api/preferences"))
                .andExpect(status().isOk())
                // Champs présents avec la valeur null, jamais omis (contrat)
                .andExpect(jsonPath("$.carburantPrefere").value(nullValue()))
                .andExpect(jsonPath("$.rayonPrefere").value(nullValue()))
                .andExpect(content().string(containsString("\"carburantPrefere\":null")))
                .andExpect(content().string(containsString("\"rayonPrefere\":null")));
    }

    @Test
    @DisplayName("PUT /api/preferences : enregistre et renvoie 200 avec les préférences enregistrées")
    void enregistrer_succes_renvoie200() throws Exception {
        when(preferencesService.enregistrer(eq(ID_UTILISATEUR), any(PreferencesDTO.class)))
                .thenReturn(new PreferencesDTO(Carburant.SP98, 20));

        mockMvc.perform(put("/api/preferences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(new PreferencesDTO(Carburant.SP98, 20))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.carburantPrefere").value("SP98"))
                .andExpect(jsonPath("$.rayonPrefere").value(20));

        ArgumentCaptor<PreferencesDTO> captor = ArgumentCaptor.forClass(PreferencesDTO.class);
        verify(preferencesService).enregistrer(eq(ID_UTILISATEUR), captor.capture());
        assertThat(captor.getValue().getCarburantPrefere()).isEqualTo(Carburant.SP98);
        assertThat(captor.getValue().getRayonPrefere()).isEqualTo(20);
    }

    @Test
    @DisplayName("PUT /api/preferences : accepte deux champs null (aucune préférence)")
    void enregistrer_champsNull_renvoie200() throws Exception {
        when(preferencesService.enregistrer(eq(ID_UTILISATEUR), any(PreferencesDTO.class)))
                .thenReturn(new PreferencesDTO(null, null));

        mockMvc.perform(put("/api/preferences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"carburantPrefere\": null, \"rayonPrefere\": null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.carburantPrefere").value(nullValue()))
                .andExpect(jsonPath("$.rayonPrefere").value(nullValue()));
    }

    @Test
    @DisplayName("PUT /api/preferences : renvoie 400 si le carburant est inconnu")
    void enregistrer_carburantInconnu_renvoie400() throws Exception {
        mockMvc.perform(put("/api/preferences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"carburantPrefere\": \"DIESEL\", \"rayonPrefere\": 15}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.statut").value(400))
                .andExpect(jsonPath("$.message").value("Valeur invalide pour le champ carburantPrefere : DIESEL. "
                        + "Valeurs acceptées : GAZOLE, SP95, SP98, E10, E85, GPLC."));

        verify(preferencesService, never()).enregistrer(any(), any());
    }

    @Test
    @DisplayName("PUT /api/preferences : renvoie 400 si le rayon vaut 0")
    void enregistrer_rayonZero_renvoie400() throws Exception {
        mockMvc.perform(put("/api/preferences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(new PreferencesDTO(Carburant.GAZOLE, 0))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.statut").value(400))
                .andExpect(jsonPath("$.message").value(MESSAGE_RAYON));

        verify(preferencesService, never()).enregistrer(any(), any());
    }

    @Test
    @DisplayName("PUT /api/preferences : renvoie 400 si le rayon vaut 51")
    void enregistrer_rayon51_renvoie400() throws Exception {
        mockMvc.perform(put("/api/preferences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(new PreferencesDTO(Carburant.GAZOLE, 51))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.statut").value(400))
                .andExpect(jsonPath("$.message").value(MESSAGE_RAYON));

        verify(preferencesService, never()).enregistrer(any(), any());
    }
}
