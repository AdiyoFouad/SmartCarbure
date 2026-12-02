package fr.miage.smartcarbure.dto;

import fr.miage.smartcarbure.enums.Carburant;
import fr.miage.smartcarbure.model.Utilisateur;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Carburant et rayon de recherche préférés d'un utilisateur :
 * corps et réponse de /api/preferences. Les deux champs peuvent valoir null (aucune préférence).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PreferencesDTO {

    static final String MESSAGE_RAYON = "Le rayon doit être compris entre 1 et 50 km.";

    /** Carburant préféré (GAZOLE, SP95...), ou null. */
    private Carburant carburantPrefere;

    /** Rayon de recherche préféré en km (1 à 50), ou null. */
    @Min(value = 1, message = MESSAGE_RAYON)
    @Max(value = 50, message = MESSAGE_RAYON)
    private Integer rayonPrefere;

    public static PreferencesDTO toDTO(Utilisateur utilisateur) {
        return new PreferencesDTO(utilisateur.getCarburantPrefere(), utilisateur.getRayonPrefere());
    }
}
