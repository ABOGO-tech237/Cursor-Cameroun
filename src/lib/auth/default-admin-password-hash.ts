/**
 * Empreinte scrypt du mot de passe admin, commitée pour que la connexion
 * fonctionne dès le déploiement, sans modifier les variables du VPS.
 *
 * Ce n'est pas le mot de passe. Format :
 * `scrypt$N$r$p$<sel base64>$<empreinte base64>` (empreinte de 64 octets).
 *
 * `ADMIN_PASSWORD_HASH` remplace cette valeur quand elle est définie.
 * `ADMIN_PASSWORD`, s'il est défini, reste accepté tel quel.
 */
export const DEFAULT_ADMIN_PASSWORD_HASH =
  "scrypt$16384$8$1$3t2p4x+F/by5HiEnnZUbTw==$JT9Qh9/NtbdRIQUHl7U6r+s2JW86O0bkqYC3ZDODfi/ceEVhiHx7MhEK0++3D9rk9A6Wjc/tWlb7azumgZot1w==";
