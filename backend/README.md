# Zitoun Bank · API

API REST Node.js / Express / MySQL. Voir le [README principal](../README.md) pour la présentation du projet, la liste des routes et la configuration.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Démarre l'API avec rechargement automatique |
| `npm start` | Démarre l'API |
| `npm run seed` | (Ré)initialise le compte de démonstration `demo@zitounbank.tn` |

Copier `.env.example` en `.env` et renseigner au minimum `JWT_SECRET` avant le premier lancement.

## Organisation

| Fichier | Rôle |
|---|---|
| `src/server.js` | Point d'entrée : CORS, parsing JSON, montage des routes, healthcheck |
| `src/db.js` | Pool de connexions MySQL |
| `src/outils.js` | Enveloppe d'erreurs des routes et validateurs partagés |
| `src/middleware/auth.js` | Vérification du JWT et extraction de l'utilisateur |
| `src/routes/*.js` | Une ressource REST par fichier, toutes filtrées par utilisateur |
| `scripts/seed.js` | Jeu de données d'une saison complète |
