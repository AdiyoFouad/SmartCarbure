package fr.miage.smartcarbure.controller;

import fr.miage.smartcarbure.dto.PreferencesDTO;
import fr.miage.smartcarbure.service.PreferencesService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Expose les routes REST de lecture et d'enregistrement des préférences (F13).
 * Routes protégées (SecurityConfig) : l'identifiant de l'utilisateur connecté vient du jeton JWT.
 */
@RestController
@RequestMapping("/api/preferences")
@RequiredArgsConstructor
public class PreferencesController {

    private final PreferencesService preferencesService;

    /** GET /api/preferences : préférences de l'utilisateur connecté (200). */
    @GetMapping
    public PreferencesDTO lire(@AuthenticationPrincipal Long idUtilisateur) {
        return preferencesService.lire(idUtilisateur);
    }

    /** PUT /api/preferences : remplace les préférences et renvoie celles enregistrées (200). */
    @PutMapping
    public PreferencesDTO enregistrer(@AuthenticationPrincipal Long idUtilisateur,
                                      @Valid @RequestBody PreferencesDTO preferences) {
        return preferencesService.enregistrer(idUtilisateur, preferences);
    }
}
