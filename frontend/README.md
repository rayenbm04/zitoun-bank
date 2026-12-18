# Zitoun Bank · Frontend

Application Angular 21 (composants autonomes, signals, lazy loading). Voir le [README principal](../README.md) pour la présentation du projet et l'installation complète.

## Commandes

| Commande | Rôle |
|---|---|
| `npm start` | Serveur de développement sur http://localhost:4200 |
| `npm run build` | Build de production dans `dist/` |
| `npm run lint` | ESLint (TypeScript, Angular, accessibilité) |
| `npm run format` / `format:check` | Mise en forme Prettier |
| `npm run i18n:check` | Vérifie la couverture des traductions arabes |

L'application consomme l'API définie dans `src/app/core/config.ts` (par défaut `http://localhost:3000/api`).

## Organisation

| Dossier | Contenu |
|---|---|
| `src/styles/` | Jetons de design (`tokens.css`), styles de base et composants globaux |
| `src/app/core/` | Services (authentification, données, météo, préférences), i18n, garde de route, intercepteur HTTP |
| `src/app/layout/` | Shell de l'espace connecté, barre latérale, barre supérieure |
| `src/app/shared/ui/` | Composants réutilisables : KPI, badge, alerte, champ, modale, toast, graphiques, icônes |
| `src/app/pages/` | Une fonctionnalité par dossier, chacune chargée à la demande |
