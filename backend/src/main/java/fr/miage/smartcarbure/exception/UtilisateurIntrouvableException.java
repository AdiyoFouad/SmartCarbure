package fr.miage.smartcarbure.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 * Levée quand le jeton est valide mais que son utilisateur n'existe plus (compte supprimé).
 * Renvoyée en 401, comme un jeton invalide : le frontend redirige alors vers la page de connexion.
 */
@ResponseStatus(HttpStatus.UNAUTHORIZED)
public class UtilisateurIntrouvableException extends RuntimeException {

    /** Même message que les autres refus d'authentification (voir contrat d'API, « Routes protégées »). */
    static final String MESSAGE = "Authentification requise : jeton absent, invalide ou expiré.";

    private final Long idUtilisateur;

    public UtilisateurIntrouvableException(Long idUtilisateur) {
        super(MESSAGE);
        this.idUtilisateur = idUtilisateur;
    }

    /** Identifiant contenu dans le jeton, introuvable en base. */
    public Long getIdUtilisateur() {
        return idUtilisateur;
    }
}
