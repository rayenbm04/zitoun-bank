# Zitoun Bank

**Plateforme de gestion d'exploitation oléicole, du verger à la vente.**

Zitoun Bank donne aux oléiculteurs tunisiens un espace unique pour piloter leur saison : parcelles, récoltes, passages au moulin, stocks d'huile, prix du marché et ventes. Les stocks, rendements et alertes sont recalculés en temps réel à chaque saisie, et les règles métier (stock disponible, cycle de vie d'une vente) sont appliquées côté serveur.

![Angular](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT%20%2B%20bcrypt-black)

> [!IMPORTANT]
> **Pour l'évaluation :** la section [Voir la base de données évoluer en direct](#voir-la-base-de-données-évoluer-en-direct) explique pas à pas comment observer, dans phpMyAdmin, chaque action de l'application s'enregistrer dans MySQL.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture](#architecture)
- [Démarrage rapide](#démarrage-rapide)
- [**Voir la base de données évoluer en direct**](#voir-la-base-de-données-évoluer-en-direct) ⚠️ important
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

## Voir la base de données évoluer en direct

> [!IMPORTANT]
> Cette démonstration prouve que **chaque action faite dans l'application est enregistrée dans MySQL** : rien n'est simulé côté navigateur. Elle prend une dizaine de minutes et se fait entièrement en local, avec phpMyAdmin (fourni avec XAMPP).

### 1. Préparer l'environnement

1. Ouvrir le panneau de contrôle **XAMPP** et cliquer sur **Start** pour **Apache** et **MySQL** (Apache sert phpMyAdmin, MySQL héberge la base).
2. Si ce n'est pas déjà fait, importer `database/schema.sql` (voir [Démarrage rapide](#démarrage-rapide), étape 1).
3. Lancer l'API dans un premier terminal :
   ```bash
   cd backend
   npm run seed     # remet le compte de démonstration dans un état connu
   npm run dev
   ```
4. Lancer l'application dans un second terminal :
   ```bash
   cd frontend
   npm start
   ```
5. Vérifier la connexion entre l'API et la base : http://localhost:3000/api/health doit afficher `{"api":"ok","database":"ok"}`.

### 2. Disposer les deux fenêtres côte à côte

| Moitié gauche de l'écran | Moitié droite de l'écran |
|---|---|
| L'application : http://localhost:4200, connecté avec `demo@zitounbank.tn` / `demo12345` | phpMyAdmin : http://localhost/phpmyadmin, base **`zitoun_bank`** dans la colonne de gauche |

Sous Windows : cliquer sur une fenêtre puis `Windows + ←`, l'autre puis `Windows + →`.

Dans phpMyAdmin, la base contient 7 tables :

| Table | Ce qu'elle contient | Page de l'application |
|---|---|---|
| `users` | Comptes (mot de passe haché par bcrypt) | Inscription, Profil |
| `parcelles` | Parcelles, avec leur position GPS | Verger, Marché et prix (carte) |
| `recoltes` | Récoltes par parcelle | Récoltes |
| `pressages` | Passages au moulin | Production d'huile |
| `offres` | Offres des acheteurs, avec coordonnées | Marché et prix |
| `ventes` | Ventes et leur statut | Ventes |
| `taches` | Travaux planifiés | Calendrier |

### 3. Afficher les dernières lignes en premier

Pour chaque table observée, le plus lisible est d'ouvrir l'onglet **SQL** de phpMyAdmin, de coller la requête ci-dessous puis de cliquer sur **Exécuter**. Après chaque action dans l'application, appuyer sur **F5** (ou cliquer à nouveau sur **Exécuter**) : la nouvelle ligne apparaît en haut.

```sql
SELECT * FROM ventes ORDER BY id DESC LIMIT 10;
```

Remplacer `ventes` par le nom de la table à observer. Autre méthode, sans SQL : cliquer sur le nom de la table, puis sur l'en-tête de la colonne **id** pour trier du plus récent au plus ancien.

> [!TIP]
> Requête « tableau de bord » qui montre l'essentiel en une seule fois (onglet SQL, puis **Exécuter** ; les résultats s'affichent les uns sous les autres) :
> ```sql
> SELECT id, date, acheteur, qualite, quantite_l, prix_par_l, statut FROM ventes ORDER BY id DESC LIMIT 5;
> SELECT id, nom, region, latitude, longitude FROM parcelles ORDER BY id DESC LIMIT 5;
> SELECT id, date, type, note, faite FROM taches ORDER BY id DESC LIMIT 5;
> SELECT id, date, parcelle_id, quantite_kg FROM recoltes ORDER BY id DESC LIMIT 5;
> ```

### 4. Scénario de démonstration

Faire chaque action dans l'application (à gauche), puis actualiser phpMyAdmin (à droite) et constater le changement.

| # | Action dans l'application | Table | Changement visible dans phpMyAdmin |
|:-:|---|---|---|
| 1 | **Ventes** → remplir le formulaire *Nouvelle vente* (acheteur, qualité, quantité, prix) → **Valider la vente** | `ventes` | Une nouvelle ligne apparaît, `statut` = `En attente` |
| 2 | **Ventes** → dans l'historique, cliquer sur **Marquer livrée** pour cette vente | `ventes` | La même ligne passe à `statut` = `Livrée` |
| 3 | Cliquer ensuite sur **Marquer payée** | `ventes` | `statut` = `Payée` |
| 4 | **Marché et prix** → carte → *Placer une parcelle* : choisir « Parcelle Nord » puis cliquer sur la carte | `parcelles` | `latitude` et `longitude` passent de `NULL` aux coordonnées du clic |
| 5 | Sur la carte, cliquer sur la parcelle puis **Retirer de la carte** | `parcelles` | `latitude` et `longitude` repassent à `NULL` |
| 6 | **Verger** → **Ajouter une parcelle** (par exemple dans le gouvernorat de Béja) | `parcelles` | Nouvelle ligne avec `region` = `Béja` |
| 7 | **Récoltes** → *Nouvelle récolte* → **Enregistrer la récolte** | `recoltes` | Nouvelle ligne, `parcelle_id` = identifiant de la parcelle choisie |
| 8 | **Production d'huile** → *Nouveau pressage* → **Enregistrer le pressage** | `pressages` | Nouvelle ligne avec `olives_kg`, `huile_l` et `qualite` |
| 9 | **Calendrier** → **Ajouter une tâche**, puis cocher sa case | `taches` | Nouvelle ligne, puis `faite` passe de `0` à `1` |
| 10 | **Profil** → modifier le téléphone ou la région → enregistrer | `users` | La ligne du compte `demo@zitounbank.tn` est mise à jour |
| 11 | **Verger** → supprimer la parcelle créée à l'étape 6 | `parcelles` | La ligne disparaît ; dans `recoltes` et `taches`, ses références passent à `NULL` (clé étrangère `ON DELETE SET NULL`) |

### 5. Points à montrer en complément

- **Sécurité des mots de passe** : dans `users`, la colonne `password_hash` contient une empreinte bcrypt (`$2a$10$…`), jamais le mot de passe en clair.
- **Règles métier appliquées par le serveur** : essayer de vendre plus d'huile que le stock disponible. L'application affiche « Stock insuffisant » et **aucune ligne n'est ajoutée** dans `ventes`.
- **Isolation des comptes** : créer un second compte via **Créer un compte**. Une nouvelle ligne apparaît dans `users`, et ses futures données portent un autre `user_id` : chaque agriculteur ne voit que ses propres lignes.
- **Structure de la base** : onglet **Concepteur** de phpMyAdmin (dans la base `zitoun_bank`) pour afficher le schéma relationnel et les clés étrangères.

### En cas de problème

| Symptôme | Solution |
|---|---|
| phpMyAdmin ne s'ouvre pas | Apache n'est pas démarré dans XAMPP |
| `zitoun_bank` absente de phpMyAdmin | Importer `database/schema.sql` (onglet **Importer**) |
| La nouvelle ligne n'apparaît pas | Actualiser phpMyAdmin (**F5**) ; vérifier que l'action a affiché une notification de succès dans l'application |
| « Le serveur ne répond pas » dans l'application | L'API n'est pas lancée (`npm run dev` dans `backend/`) |
| Colonne `latitude` absente de `parcelles` | Réimporter `database/schema.sql` : la mise à jour ajoute la colonne sans perte de données |

Pour revenir à l'état de départ après la démonstration : `npm run seed` dans `backend/`.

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
