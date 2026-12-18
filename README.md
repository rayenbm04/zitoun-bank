# Zitoun Bank

**Plateforme de gestion d'exploitation oléicole, du verger à la vente.**

Zitoun Bank donne aux oléiculteurs tunisiens un espace unique pour piloter leur saison : parcelles, récoltes, passages au moulin, stocks d'huile, prix du marché et ventes. Les stocks, rendements et alertes sont recalculés en temps réel à chaque saisie, et les règles métier (stock disponible, cycle de vie d'une vente) sont appliquées côté serveur.

![Angular](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT%20%2B%20bcrypt-black)

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture](#architecture)
- [Démarrage rapide](#démarrage-rapide)
- [Configuration](#configuration)
- [API REST](#api-rest)
- [Sécurité](#sécurité)
- [Qualité et performances](#qualité-et-performances)
- [Feuille de route](#feuille-de-route)

---

## Fonctionnalités

### Pilotage de l'exploitation

| Module | Description |
|---|---|
| **Tableau de bord** | Indicateurs clés animés, flux de la saison (récolte → moulin → stock → ventes), bilan financier, activité récente, prochains travaux, météo du jour et alertes contextuelles, filtrables par période |
| **Verger** | Gestion des parcelles dans les 24 gouvernorats (région, superficie, variété, nombre d'oliviers, état sanitaire) |
| **Récoltes** | Saisie par parcelle, total de saison, répartition par parcelle, historique filtrable |
| **Production d'huile** | Pressages au moulin avec calcul du rendement (densité 0,916) et courbe d'évolution |
| **Stocks** | Huile par qualité, olives en attente de pressage, journal des mouvements entrées / sorties |
| **Calendrier** | Planification des travaux par parcelle, tâches en retard remontées en alerte, repères saisonniers |

### Commercialisation

| Module | Description |
|---|---|
| **Marché et prix** | 32 acheteurs répartis dans toute la Tunisie, filtrables par région et qualité, meilleure offre mise en avant, écart à la moyenne |
| **Carte interactive** | Carte Leaflet / OpenStreetMap : étiquettes de prix par point de vente, géolocalisation de l'utilisateur avec distance à chaque acheteur, placement des parcelles d'un clic ou depuis sa position GPS |
| **Ventes** | Formulaire pré-rempli depuis une offre, contrôle du stock disponible, suivi du statut (*en attente → livrée → payée*) |
| **Simulateur de rentabilité** | Estimation du bénéfice à partir de la récolte, du rendement, des coûts et du prix de marché ; prix de vente minimum et scénarios |
| **Météo agricole** | Prévisions 7 jours par région (Open-Meteo) et conseils de récolte / traitement (gel, pluie, vent, chaleur) |

### Expérience utilisateur

- **Bilingue français / arabe**, avec mise en page de droite à gauche complète
- **Mode sombre** et design system maison basé sur des jetons CSS
- **Responsive** : menu latéral sur ordinateur, barre d'icônes sur tablette, navigation basse et tableaux en cartes sur mobile
- **Accessibilité** : contrastes WCAG AA, focus clavier visible, libellés sur tous les champs, états jamais signalés par la seule couleur
- États de chargement (squelettes), gestion des erreurs réseau avec reprise, notifications, animations respectant `prefers-reduced-motion`

---

## Stack technique

| Couche | Technologies |
|---|---|
| Frontend | Angular 21 (composants autonomes, signals, formulaires réactifs, lazy loading, View Transitions), TypeScript strict, CSS natif à base de jetons |
| Backend | Node.js 20, Express 4, `mysql2` (pool, requêtes paramétrées), `jsonwebtoken`, `bcryptjs` |
| Base de données | MySQL 8 / MariaDB : 7 tables relationnelles avec clés étrangères et suppressions en cascade |
| Cartographie | Leaflet, fond OpenStreetMap, API de géolocalisation du navigateur |
| Services externes | Open-Meteo (prévisions, sans clé API) |
| Outillage | ESLint (angular-eslint, règles d'accessibilité), Prettier, script de vérification des traductions |

---

## Architecture

```
┌──────────────────────┐   HTTPS / JSON + JWT   ┌──────────────────────┐   SQL paramétré   ┌─────────┐
│  Angular SPA         │ ─────────────────────▶ │  API Express         │ ────────────────▶ │  MySQL  │
│  signals + services  │ ◀───────────────────── │  validation, règles  │ ◀──────────────── │         │
└──────────┬───────────┘                        │  métier, isolation   │                   └─────────┘
           │                                    │  par utilisateur     │
           ▼                                    └──────────────────────┘
      Open-Meteo
```

- **État côté client** : `DataService` charge toutes les collections de l'utilisateur en parallèle (`forkJoin`) puis expose des `signal` et des `computed` ; stocks, totaux et alertes se recalculent automatiquement après chaque mutation, sans rechargement.
- **Règles métier côté serveur** : un pressage ne peut excéder le stock d'olives, une vente ne peut excéder le stock d'huile de la qualité vendue, une vente ne peut avancer que dans l'ordre *en attente → livrée → payée*. Les mêmes contrôles sont faits dans l'interface pour un retour immédiat.
- **Isolation des données** : toutes les requêtes sont filtrées par l'identifiant extrait du JWT ; un utilisateur ne peut ni lire ni modifier les données d'un autre.

```
.
├── backend/
│   ├── src/
│   │   ├── server.js            # point d'entrée, CORS, routes, healthcheck
│   │   ├── db.js                # pool MySQL
│   │   ├── outils.js            # gestion d'erreurs et validateurs partagés
│   │   ├── middleware/auth.js   # vérification du JWT
│   │   └── routes/              # une ressource REST par fichier
│   └── scripts/seed.js          # compte de démonstration avec une saison complète
├── database/
│   └── schema.sql               # schéma idempotent + offres de marché initiales
└── frontend/src/
    ├── styles/                  # jetons de design, base, composants
    └── app/
        ├── core/                # services (auth, données, météo, préférences), i18n, garde, intercepteur
        ├── layout/              # shell, barre latérale, barre supérieure
        ├── shared/ui/           # bibliothèque de composants (KPI, badge, modale, toast, graphiques…)
        └── pages/               # une fonctionnalité par dossier, chargée à la demande
```

---

## Démarrage rapide

**Prérequis** : Node.js ≥ 20.19, npm, et un serveur MySQL 8 ou MariaDB (par exemple via XAMPP).

```bash
git clone https://github.com/rayenbm04/zitoun-bank.git
cd zitoun-bank
```

**1. Base de données**

```bash
mysql -u root -p < database/schema.sql
```

(ou import de `database/schema.sql` depuis phpMyAdmin). Le script est idempotent : il peut être rejoué après une mise à jour sans perte de données utilisateur (il migre les tables existantes et rafraîchit les offres du marché, qui sont des données de référence).

**2. API**

```bash
cd backend
npm install
cp .env.example .env      # puis renseigner JWT_SECRET (voir Configuration)
npm run seed              # optionnel : crée un compte de démonstration
npm run dev               # http://localhost:3000
```

Vérification : `GET http://localhost:3000/api/health` renvoie `{"api":"ok","database":"ok"}`.

**3. Application web**

```bash
cd frontend
npm install
npm start                 # http://localhost:4200
```

**Compte de démonstration** (après `npm run seed`) : `demo@zitounbank.tn` / `demo12345`. La commande réinitialise ce compte à chaque exécution.

---

## Configuration

Variables d'environnement de l'API (`backend/.env`) :

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `3000` | Port d'écoute de l'API |
| `CLIENT_URL` | `http://localhost:4200` | Origine autorisée par CORS |
| `DB_HOST` / `DB_PORT` | `localhost` / `3306` | Serveur MySQL |
| `DB_USER` / `DB_PASSWORD` | `root` / *(vide)* | Identifiants MySQL |
| `DB_NAME` | `zitoun_bank` | Base de données |
| `JWT_SECRET` | **obligatoire** | Clé de signature des jetons ; l'API refuse de démarrer sans elle |
| `JWT_EXPIRES_IN` | `7d` | Durée de validité d'une session |

Générer un secret robuste :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

L'URL de l'API utilisée par le frontend est définie dans `frontend/src/app/core/config.ts`.

---

## API REST

Toutes les routes, sauf `register`, `login` et `health`, exigent l'en-tête `Authorization: Bearer <token>`. Les erreurs sont renvoyées sous la forme `{ "message": "..." }` avec le code HTTP approprié (400, 401, 404, 409, 500).

| Méthode | Route | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Création de compte, renvoie un JWT |
| `POST` | `/api/auth/login` | Authentification, renvoie un JWT |
| `GET` / `PUT` | `/api/auth/me` | Lecture / mise à jour du profil |
| `PUT` | `/api/auth/password` | Changement de mot de passe (ancien mot de passe requis) |
| `GET` / `POST` | `/api/parcelles` | Liste / création de parcelles |
| `PUT` / `DELETE` | `/api/parcelles/:id` | Modification / suppression d'une parcelle |
| `PATCH` | `/api/parcelles/:id/position` | Position GPS de la parcelle sur la carte (`null` pour la retirer) |
| `GET` / `POST` | `/api/recoltes` | Liste / saisie de récoltes |
| `GET` / `POST` | `/api/pressages` | Liste / saisie de pressages (contrôle du stock d'olives) |
| `GET` | `/api/offres` | Offres d'achat du marché, avec coordonnées du point de vente |
| `GET` / `POST` | `/api/ventes` | Liste / création de ventes (contrôle du stock d'huile) |
| `PATCH` | `/api/ventes/:id` | Avancement du statut : `Livrée`, puis `Payée` |
| `GET` / `POST` | `/api/taches` | Liste / création de tâches |
| `PATCH` / `DELETE` | `/api/taches/:id` | Marquer comme faite / supprimer |
| `GET` | `/api/health` | État de l'API et de la connexion à la base |

---

## Sécurité

- Mots de passe hachés avec **bcrypt** (jamais stockés ni renvoyés en clair)
- Authentification **JWT** sans état, expiration configurable, déconnexion automatique côté client sur réponse 401
- **Requêtes SQL paramétrées** sur l'ensemble de l'API (protection contre l'injection SQL)
- **Validation systématique** des entrées côté serveur (types, bornes, listes de valeurs autorisées, dates réelles)
- **Isolation multi-utilisateur** : chaque requête est restreinte à `user_id`
- **CORS** limité à l'origine du client ; le jeton n'est jamais transmis aux services tiers (Open-Meteo)
- Secrets hors du dépôt (`.env` ignoré par Git, `.env.example` fourni)

---

## Qualité et performances

```bash
cd frontend
npm run lint            # ESLint : TypeScript, Angular et accessibilité des templates
npm run format:check    # Prettier
npm run i18n:check      # vérifie que chaque libellé possède sa traduction arabe
npm run build           # build de production
```

- Chaque page est un chunk chargé à la demande
- Aucune image matricielle : logo, illustrations et icônes en SVG
- Polices auto-hébergées (`@fontsource`), aucun appel tiers au démarrage
- Prévisions météo mises en cache 30 minutes

Scores **Lighthouse** (build de production, profil mobile) :

| Page | Performance | Accessibilité | Bonnes pratiques | SEO |
|---|:-:|:-:|:-:|:-:|
| Accueil | 92 | 100 | 100 | 100 |
| Connexion | 94 | 100 | 100 | 100 |

---

## Feuille de route

- [ ] Réinitialisation du mot de passe par e-mail (lien signé à usage unique)
- [ ] Historique des prix alimenté par les offres réelles plutôt que par une série de référence
- [ ] Transactions SQL autour des contrôles de stock pour éliminer les accès concurrents
- [ ] Tests automatisés (API avec Supertest, composants avec Vitest)
- [ ] Conteneurisation (Docker Compose) et déploiement continu
