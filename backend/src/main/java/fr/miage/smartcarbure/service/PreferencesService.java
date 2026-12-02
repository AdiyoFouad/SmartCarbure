package fr.miage.smartcarbure.service;

import fr.miage.smartcarbure.dto.PreferencesDTO;
import fr.miage.smartcarbure.exception.UtilisateurIntrouvableException;
import fr.miage.smartcarbure.model.Utilisateur;
import fr.miage.smartcarbure.repository.UtilisateurRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lit et enregistre les préférences (carburant et rayon) de l'utilisateur connecté. */
@Service
@RequiredArgsConstructor
public class PreferencesService {

    private final UtilisateurRepository utilisateurRepository;

    /** Préférences de l'utilisateur ; null/null s'il n'en a jamais enregistré. */
    @Transactional(readOnly = true)
    public PreferencesDTO lire(Long idUtilisateur) {
        return PreferencesDTO.toDTO(trouver(idUtilisateur));
    }

    /**
     * Remplace les deux préférences par celles reçues : un champ null efface la préférence.
     * Renvoie les préférences enregistrées.
     */
    @Transactional
    public PreferencesDTO enregistrer(Long idUtilisateur, PreferencesDTO preferences) {
        Utilisateur utilisateur = trouver(idUtilisateur);
        utilisateur.setCarburantPrefere(preferences.getCarburantPrefere());
        utilisateur.setRayonPrefere(preferences.getRayonPrefere());
        return PreferencesDTO.toDTO(utilisateurRepository.save(utilisateur));
    }

    /** Compte supprimé alors que le jeton est encore valide : 401. */
    private Utilisateur trouver(Long idUtilisateur) {
        return utilisateurRepository.findById(idUtilisateur)
                .orElseThrow(() -> new UtilisateurIntrouvableException(idUtilisateur));
    }
}
