const express = require('express');
const router = express.Router();
const db = require('../db');

// GET semua data kejernihan air
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query("SELECT * FROM dbjernihair.tjernihair");
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST data kejernihan air
router.post('/', async (req, res) => {
    const { kejernihan_air } = req.body;
    try {
        const [result] = await db.query(
            "INSERT INTO dbjernihair.tjernihair (kejernihan_air, waktu) VALUES (?, CURRENT_TIMESTAMP)",
            [kejernihan_air]
        );
        res.json({ success: true, id: result.insertId });
    } catch (err) {
        console.error("Error inserting into tjernihair:", err); // Tambahkan ini
        res.status(500).json({ error: err.message });
    }
});



module.exports = router;
