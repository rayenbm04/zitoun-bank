SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS zitoun_bank
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE zitoun_bank;

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom           VARCHAR(80)  NOT NULL,
  prenom        VARCHAR(80)  NOT NULL,
  email         VARCHAR(160) NOT NULL,
  telephone     VARCHAR(20)  NULL,
  region        VARCHAR(80)  NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS parcelles (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  nom           VARCHAR(80)  NOT NULL,
  region        VARCHAR(40)  NOT NULL,
  superficie_ha DECIMAL(8,2) NOT NULL,
  variete       VARCHAR(40)  NOT NULL,
  nb_oliviers   INT UNSIGNED NOT NULL,
  etat          VARCHAR(20)  NOT NULL DEFAULT 'Bon',
  latitude      DECIMAL(9,6) NULL,
  longitude     DECIMAL(9,6) NULL,
  PRIMARY KEY (id),
  KEY idx_parcelles_user (user_id),
  CONSTRAINT fk_parcelles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Mise à jour d'une base existante : ajoute la position des parcelles si elle manque (MySQL et MariaDB).
SET @manque = (SELECT COUNT(*) = 0 FROM information_schema.COLUMNS
               WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'parcelles' AND COLUMN_NAME = 'latitude');
SET @sql = IF(@manque,
  'ALTER TABLE parcelles ADD COLUMN latitude DECIMAL(9,6) NULL, ADD COLUMN longitude DECIMAL(9,6) NULL',
  'DO 0');
PREPARE etape FROM @sql;
EXECUTE etape;
DEALLOCATE PREPARE etape;

CREATE TABLE IF NOT EXISTS recoltes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  parcelle_id INT UNSIGNED NULL,
  date        DATE         NOT NULL,
  quantite_kg INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_recoltes_user (user_id),
  CONSTRAINT fk_recoltes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_recoltes_parcelle FOREIGN KEY (parcelle_id) REFERENCES parcelles (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pressages (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id   INT UNSIGNED NOT NULL,
  date      DATE         NOT NULL,
  moulin    VARCHAR(100) NOT NULL,
  olives_kg INT UNSIGNED NOT NULL,
  huile_l   DECIMAL(9,1) NOT NULL,
  qualite   VARCHAR(20)  NOT NULL,
  PRIMARY KEY (id),
  KEY idx_pressages_user (user_id),
  CONSTRAINT fk_pressages_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Offres des acheteurs : données de référence communes à tous, recréées à chaque import
-- (prix de la campagne 2026-2027 : 9 à 12 TND/L sur le marché national, 7 à 9,5 TND/L à la sortie des huileries).
DROP TABLE IF EXISTS offres;
CREATE TABLE offres (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  acheteur       VARCHAR(100) NOT NULL,
  type           VARCHAR(20)  NOT NULL,
  region         VARCHAR(40)  NOT NULL,
  qualite        VARCHAR(20)  NOT NULL,
  prix_par_l     DECIMAL(6,2) NOT NULL,
  quantite_max_l INT UNSIGNED NOT NULL,
  date           DATE         NOT NULL,
  latitude       DECIMAL(9,6) NOT NULL,
  longitude      DECIMAL(9,6) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

INSERT INTO offres (acheteur, type, region, qualite, prix_par_l, quantite_max_l, date, latitude, longitude)
  SELECT 'Med Olive Export' AS acheteur, 'Exportateur' AS type, 'Sousse' AS region, 'Extra vierge' AS qualite, 11.40 AS prix_par_l, 1000 AS quantite_max_l, CURDATE() AS date, 35.842000 AS latitude, 10.605000 AS longitude
  UNION ALL SELECT 'Monastir Oils', 'Exportateur', 'Monastir', 'Extra vierge', 11.10, 800, CURDATE() - INTERVAL 1 DAY, 35.764000, 10.811000
  UNION ALL SELECT 'Coopérative Ennour', 'Coopérative', 'Sfax', 'Extra vierge', 10.60, 600, CURDATE(), 34.762000, 10.730000
  UNION ALL SELECT 'Huilerie El Amal', 'Moulin', 'Sfax', 'Vierge', 8.90, 300, CURDATE() - INTERVAL 2 DAY, 34.705000, 10.690000
  UNION ALL SELECT 'Huilerie Ezzitouna', 'Moulin', 'Sfax', 'Extra vierge', 10.20, 1500, CURDATE(), 34.830000, 10.620000
  UNION ALL SELECT 'Sfax Export Olive', 'Exportateur', 'Sfax', 'Extra vierge', 11.00, 2500, CURDATE() - INTERVAL 1 DAY, 34.730000, 10.770000
  UNION ALL SELECT 'SMSA El Baraka', 'Coopérative', 'Mahdia', 'Vierge', 8.70, 500, CURDATE() - INTERVAL 1 DAY, 35.490000, 11.030000
  UNION ALL SELECT 'Moulin Chebba', 'Moulin', 'Mahdia', 'Extra vierge', 9.80, 700, CURDATE() - INTERVAL 2 DAY, 35.237000, 11.115000
  UNION ALL SELECT 'Grossiste Kairouan', 'Grossiste', 'Kairouan', 'Ordinaire', 6.40, 2000, CURDATE() - INTERVAL 3 DAY, 35.680000, 10.080000
  UNION ALL SELECT 'Coopérative Oueslatia', 'Coopérative', 'Kairouan', 'Vierge', 8.20, 900, CURDATE() - INTERVAL 1 DAY, 35.845000, 9.590000
  UNION ALL SELECT 'Huilerie Sidi Bouzid', 'Moulin', 'Sidi Bouzid', 'Extra vierge', 9.40, 1200, CURDATE(), 35.038000, 9.485000
  UNION ALL SELECT 'Coopérative Regueb', 'Coopérative', 'Sidi Bouzid', 'Vierge', 8.10, 800, CURDATE() - INTERVAL 2 DAY, 34.860000, 9.790000
  UNION ALL SELECT 'Moulin El Feriana', 'Moulin', 'Kasserine', 'Vierge', 7.90, 400, CURDATE() - INTERVAL 3 DAY, 35.170000, 8.830000
  UNION ALL SELECT 'Huilerie Zarzis', 'Moulin', 'Médenine', 'Extra vierge', 9.60, 600, CURDATE() - INTERVAL 1 DAY, 33.504000, 11.112000
  UNION ALL SELECT 'Grossiste Médenine', 'Grossiste', 'Médenine', 'Ordinaire', 6.10, 1800, CURDATE() - INTERVAL 2 DAY, 33.355000, 10.505000
  UNION ALL SELECT 'Coopérative El Hamma', 'Coopérative', 'Gabès', 'Vierge', 8.00, 700, CURDATE() - INTERVAL 1 DAY, 33.890000, 9.796000
  UNION ALL SELECT 'Moulin Tataouine', 'Moulin', 'Tataouine', 'Ordinaire', 6.30, 500, CURDATE() - INTERVAL 4 DAY, 32.930000, 10.450000
  UNION ALL SELECT 'Huilerie Gafsa Sud', 'Moulin', 'Gafsa', 'Vierge', 7.80, 450, CURDATE() - INTERVAL 2 DAY, 34.425000, 8.784000
  UNION ALL SELECT 'Coopérative Testour', 'Coopérative', 'Béja', 'Extra vierge', 10.40, 800, CURDATE(), 36.553000, 9.444000
  UNION ALL SELECT 'Huilerie Téboursouk', 'Moulin', 'Béja', 'Extra vierge', 10.10, 600, CURDATE() - INTERVAL 1 DAY, 36.457000, 9.248000
  UNION ALL SELECT 'Moulin Jendouba', 'Moulin', 'Jendouba', 'Vierge', 8.80, 500, CURDATE() - INTERVAL 2 DAY, 36.501000, 8.780000
  UNION ALL SELECT 'Coopérative Le Kef', 'Coopérative', 'Le Kef', 'Vierge', 8.60, 600, CURDATE() - INTERVAL 3 DAY, 36.174000, 8.705000
  UNION ALL SELECT 'Huilerie Siliana', 'Moulin', 'Siliana', 'Extra vierge', 9.90, 500, CURDATE() - INTERVAL 1 DAY, 36.084000, 9.370000
  UNION ALL SELECT 'Domaine Zaghouan', 'Exportateur', 'Zaghouan', 'Extra vierge', 11.20, 1200, CURDATE(), 36.402000, 10.143000
  UNION ALL SELECT 'Cap Bon Olive', 'Exportateur', 'Nabeul', 'Extra vierge', 11.30, 1500, CURDATE() - INTERVAL 1 DAY, 36.456000, 10.735000
  UNION ALL SELECT 'Huilerie Menzel Bouzelfa', 'Moulin', 'Nabeul', 'Vierge', 9.10, 600, CURDATE() - INTERVAL 2 DAY, 36.680000, 10.585000
  UNION ALL SELECT 'Coopérative Mateur', 'Coopérative', 'Bizerte', 'Extra vierge', 10.30, 700, CURDATE() - INTERVAL 1 DAY, 37.040000, 9.665000
  UNION ALL SELECT 'Tunis Olive Trading', 'Exportateur', 'Tunis', 'Extra vierge', 11.50, 3000, CURDATE(), 36.806000, 10.181000
  UNION ALL SELECT 'Grossiste Ben Arous', 'Grossiste', 'Ben Arous', 'Ordinaire', 6.80, 2500, CURDATE() - INTERVAL 2 DAY, 36.747000, 10.230000
  UNION ALL SELECT 'Marché de gros Manouba', 'Grossiste', 'Manouba', 'Vierge', 8.40, 2000, CURDATE() - INTERVAL 1 DAY, 36.810000, 10.097000
  UNION ALL SELECT 'Épicerie fine Ariana', 'Grossiste', 'Ariana', 'Extra vierge', 10.80, 300, CURDATE() - INTERVAL 3 DAY, 36.866000, 10.195000
  UNION ALL SELECT 'Grossiste Sousse', 'Grossiste', 'Sousse', 'Ordinaire', 6.60, 2200, CURDATE() - INTERVAL 1 DAY, 35.810000, 10.590000;

CREATE TABLE IF NOT EXISTS ventes (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  date       DATE         NOT NULL,
  acheteur   VARCHAR(100) NOT NULL,
  qualite    VARCHAR(20)  NOT NULL,
  quantite_l DECIMAL(9,1) NOT NULL,
  prix_par_l DECIMAL(6,2) NOT NULL,
  statut     VARCHAR(20)  NOT NULL DEFAULT 'En attente',
  PRIMARY KEY (id),
  KEY idx_ventes_user (user_id),
  CONSTRAINT fk_ventes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS taches (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NOT NULL,
  parcelle_id INT UNSIGNED NULL,
  date        DATE         NOT NULL,
  type        VARCHAR(20)  NOT NULL,
  note        VARCHAR(80)  NOT NULL DEFAULT '',
  faite       TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_taches_user (user_id),
  CONSTRAINT fk_taches_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_taches_parcelle FOREIGN KEY (parcelle_id) REFERENCES parcelles (id) ON DELETE SET NULL
) ENGINE=InnoDB;
