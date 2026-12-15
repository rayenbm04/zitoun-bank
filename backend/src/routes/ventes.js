const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const { route, dateValide } = require('../outils');

const router = express.Router();
// Toutes les requêtes filtrent sur user_id : chaque agriculteur ne voit que ses propres données.
router.use(requireAuth);

const QUALITES = ['Extra vierge', 'Vierge', 'Ordinaire'];
// Une vente avance toujours dans le même sens : en attente, puis livrée, puis payée.
const STATUT_PRECEDENT = { Livrée: 'En attente', Payée: 'Livrée' };

function versVente(row) {
  return {
    id: row.id,
    date: row.date,
    acheteur: row.acheteur,
    qualite: row.qualite,
    quantiteL: row.quantite_l,
    prixParL: row.prix_par_l,
    statut: row.statut,
  };
}

/** Huile disponible pour une qualité = huile pressée − huile vendue. */
async function stockHuile(userId, qualite) {
  const [[r]] = await pool.query(
    `SELECT (SELECT COALESCE(SUM(huile_l), 0) FROM pressages WHERE user_id = ? AND qualite = ?)
          - (SELECT COALESCE(SUM(quantite_l), 0) FROM ventes WHERE user_id = ? AND qualite = ?) AS stock`,
    [userId, qualite, userId, qualite]
  );
  return Number(r.stock);
}

router.get('/', route(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM ventes WHERE user_id = ? ORDER BY date, id', [req.userId]);
  res.json(rows.map(versVente));
}));

router.post('/', route(async (req, res) => {
  const acheteur = String(req.body.acheteur || '').trim();
  const date = String(req.body.date || '');
  const qualite = String(req.body.qualite || '');
  const quantiteL = Number(req.body.quantiteL);
  const prixParL = Number(req.body.prixParL);

  if (!acheteur || acheteur.length > 100) return res.status(400).json({ message: 'Indiquez l’acheteur (100 caractères au maximum).' });
  if (!dateValide(date)) return res.status(400).json({ message: 'Date invalide.' });
  if (!QUALITES.includes(qualite)) return res.status(400).json({ message: 'Qualité inconnue.' });
  if (!(quantiteL > 0 && quantiteL <= 100000)) return res.status(400).json({ message: 'La quantité doit être supérieure à 0 L.' });
  if (!(prixParL > 0 && prixParL <= 100)) return res.status(400).json({ message: 'Le prix par litre doit être compris entre 0 et 100 TND.' });

  const stock = await stockHuile(req.userId, qualite);
  if (quantiteL > stock) {
    return res.status(400).json({
      message: `Stock insuffisant : ${stock.toLocaleString('fr-FR')} L d’huile ${qualite.toLowerCase()} disponibles.`,
    });
  }

  const [result] = await pool.query(
    'INSERT INTO ventes (user_id, date, acheteur, qualite, quantite_l, prix_par_l) VALUES (?, ?, ?, ?, ?, ?)',
    [req.userId, date, acheteur, qualite, quantiteL, prixParL]
  );
  const [rows] = await pool.query('SELECT * FROM ventes WHERE id = ?', [result.insertId]);
  res.status(201).json(versVente(rows[0]));
}));

/** Fait avancer le statut d’une vente (livrée, puis payée) ; la quantité et le prix ne changent pas. */
router.patch('/:id', route(async (req, res) => {
  const id = Number(req.params.id);
  const statut = String(req.body.statut || '');
  if (!Number.isInteger(id) || id < 1) return res.status(404).json({ message: 'Vente introuvable.' });
  if (!STATUT_PRECEDENT[statut]) return res.status(400).json({ message: 'Statut inconnu.' });

  const [ventes] = await pool.query('SELECT statut FROM ventes WHERE id = ? AND user_id = ?', [id, req.userId]);
  if (ventes.length === 0) return res.status(404).json({ message: 'Vente introuvable.' });
  if (ventes[0].statut !== STATUT_PRECEDENT[statut]) {
    return res.status(400).json({ message: `Une vente « ${ventes[0].statut.toLowerCase()} » ne peut pas passer à « ${statut.toLowerCase()} ».` });
  }

  await pool.query('UPDATE ventes SET statut = ? WHERE id = ? AND user_id = ?', [statut, id, req.userId]);
  const [rows] = await pool.query('SELECT * FROM ventes WHERE id = ?', [id]);
  res.json(versVente(rows[0]));
}));

module.exports = router;
