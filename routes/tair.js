const express = require('express');
const router = express.Router();
const db = require('../db');

// GET semua data air
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM dbair.tair");
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST data baru
router.post('/', async (req, res) => {
    const { tinggi_air, banyak_air } = req.body;
    try {
        const [result] = await db.query(
            "INSERT INTO dbair.tair (tinggi_air, banyak_air, waktu) VALUES (?, ?, CURRENT_TIMESTAMP)",
            [tinggi_air, banyak_air]
        );
        res.json({ success: true, id: result.insertId });
    } catch (err) {
        console.error("Error inserting into tair:", err); // Tambahkan ini
        res.status(500).json({ error: err.message });
    }
});



module.exports = router;
