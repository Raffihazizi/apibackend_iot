const express = require('express');
const router = express.Router();
const db = require('../db');

// ✅ GET semua pompa dan status terakhir
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT p.id, p.nama, s.status, s.waktu_update
            FROM pompa p
            LEFT JOIN (
                SELECT sp1.*
                FROM status_pompa sp1
                INNER JOIN (
                    SELECT pompa_id, MAX(waktu_update) as max_waktu
                    FROM status_pompa
                    GROUP BY pompa_id
                ) sp2 ON sp1.pompa_id = sp2.pompa_id AND sp1.waktu_update = sp2.max_waktu
            ) s ON s.pompa_id = p.id
            ORDER BY p.id
        `);
        res.json(rows);
    } catch (err) {
        console.error("Error GET /pompa:", err);
        res.status(500).json({ error: err.message });
    }
});

router.get('/status', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT sp.pompa_id, p.nama, sp.status, sp.waktu_update
            FROM status_pompa sp
            JOIN (
                SELECT pompa_id, MAX(id) AS max_id
                FROM status_pompa
                GROUP BY pompa_id
            ) latest ON sp.pompa_id = latest.pompa_id 
            AND sp.id = latest.max_id
            JOIN pompa p ON p.id = sp.pompa_id
            ORDER BY sp.pompa_id;
        `);

        res.json(rows);
    } catch (err) {
        console.error("Error GET /pompa/status:", err);
        res.status(500).json({ error: err.message });
    }
});



// ✅ POST tambah pompa baru (tidak perlu dipakai jika sudah fix 3 pompa)
router.post('/', async (req, res) => {
    const { nama } = req.body;
    if (!nama) {
        return res.status(400).json({ error: "Field 'nama' diperlukan." });
    }

    try {
        const [result] = await db.query(
            "INSERT INTO pompa (nama) VALUES (?)",
            [nama]
        );
        res.json({ success: true, id: result.insertId });
    } catch (err) {
        console.error("Error POST /pompa:", err);
        res.status(500).json({ error: err.message });
    }
});

// POST untuk mengubah status pompa
router.post('/status', async (req, res) => {
    let { pompa_id, status } = req.body;

    // Validasi pompa_id
    if (!pompa_id) {
        return res.status(400).json({ error: "Field 'pompa_id' diperlukan." });
    }

    // Konversi status ke string
    if (typeof status === 'boolean') {
        status = status ? 'hidup' : 'mati';
    } else if (typeof status === 'string') {
        status = status.toLowerCase();
    } else {
        return res.status(400).json({ error: "Status harus 'hidup', 'mati', true, atau false." });
    }

    // Validasi status final
    if (!['hidup', 'mati'].includes(status)) {
        return res.status(400).json({ error: "Status harus 'hidup' atau 'mati'." });
    }

    try {
        await db.query(`
            INSERT INTO status_pompa (pompa_id, status, waktu_update)
            VALUES (?, ?, NOW())
            ON DUPLICATE KEY UPDATE
                status = VALUES(status),
                waktu_update = VALUES(waktu_update)
        `, [pompa_id, status]);

        res.json({ success: true });
    } catch (err) {
        console.error("Error POST /pompa/status:", err);
        res.status(500).json({ error: err.message });
    }
});


// Misal sudah ada setup Express dan koneksi db

router.put('/status', async (req, res) => {
    try {
        const { id_pompa, status } = req.body;

        if (![1, 2, 3].includes(id_pompa)) {
            return res.status(400).json({ error: "id_pompa harus 1, 2, atau 3" });
        }

        if (typeof status !== 'boolean') {
            return res.status(400).json({ error: "status harus boolean true atau false" });
        }

        const statusStr = status ? 'hidup' : 'mati'; // ✅ simpan string

        const [updateResult] = await db.query(
            `UPDATE status_pompa SET status = ?, waktu_update = NOW() WHERE pompa_id = ?`,
            [statusStr, id_pompa]
        );

        if (updateResult.affectedRows === 0) {
            await db.query(
                `INSERT INTO status_pompa (pompa_id, status, waktu_update) VALUES (?, ?, NOW())`,
                [id_pompa, statusStr]
            );
        }

        res.json({ message: `Pompa ${id_pompa} berhasil diupdate ke status ${statusStr}` });
    } catch (err) {
        console.error("Error PUT /pompa/status:", err);
        res.status(500).json({ error: err.message });
    }
});



router.get('/status-terbaru', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT sp.pompa_id, p.nama, sp.status, sp.waktu_update
            FROM status_pompa sp
            JOIN (
                SELECT pompa_id, MAX(id) AS max_id
                FROM status_pompa
                GROUP BY pompa_id
            ) latest ON sp.pompa_id = latest.pompa_id 
            AND sp.id = latest.max_id
            JOIN pompa p ON p.id = sp.pompa_id
            ORDER BY sp.pompa_id;
        `);

        res.json(rows);
    } catch (err) {
        console.error('Query Error:', err);
        res.status(500).json({ error: err.message });
    }
});


// ✅ POST untuk menyimpan status SEMUA pompa sekaligus
router.post('/status-semua', async (req, res) => {
    const { status } = req.body;

    if (!status || !['hidup', 'mati'].includes(status.toLowerCase())) {
        return res.status(400).json({ error: "Field 'status' ('hidup' atau 'mati') diperlukan." });
    }

    try {
        const [pompaList] = await db.query("SELECT id FROM pompa");
        const values = pompaList.map(p => [p.id, status.toLowerCase()]);

        // Batch insert
        if (values.length > 0) {
            await db.query(`
                INSERT INTO status_pompa (pompa_id, status, waktu_update)
                VALUES ${values.map(() => '(?, ?, NOW())').join(', ')}
            `, values.flat());
        }

        res.json({ success: true, total: values.length });
    } catch (err) {
        console.error("Error POST /pompa/status-semua:", err);
        res.status(500).json({ error: err.message });
    }
});


// ✅ GET status terakhir satu pompa (untuk ESP32)
router.get('/kontrol/:id', async (req, res) => {
    const pompaId = req.params.id;
    try {
        const [rows] = await db.query(`
            SELECT status
            FROM status_pompa
            WHERE pompa_id = ?
            ORDER BY waktu_update DESC
            LIMIT 1
        `, [pompaId]);

        if (rows.length === 0) {
            return res.status(404).json({ status: 'UNKNOWN' });
        }

        res.json({ status: rows[0].status }); // hasilnya "hidup" atau "mati"
    } catch (err) {
        console.error("Error GET /pompa/kontrol/:id:", err);
        res.status(500).json({ error: err.message });
    }
});

// ✅ GET mode pompa
router.get('/mode', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT mode, waktu_update 
            FROM mode_pompa 
            ORDER BY waktu_update DESC 
            LIMIT 1
        `);

        if (rows.length > 0) {
            res.json(rows[0]);
        } else {
            res.json({ mode: 'otomatis', waktu_update: null });
        }
    } catch (err) {
        console.error("Error GET /pompa/mode:", err);
        res.status(500).json({ error: err.message });
    }
});

// ✅ UPDATE mode pompa
router.put('/mode', async (req, res) => {
    try {
        const { mode } = req.body;

        if (!['otomatis', 'manual'].includes(mode)) {
            return res.status(400).json({ error: "Mode harus 'otomatis' atau 'manual'" });
        }

        await db.query(`
            INSERT INTO mode_pompa (mode) VALUES (?)
        `, [mode]);

        res.json({ message: `Mode berhasil diubah menjadi ${mode}` });
    } catch (err) {
        console.error("Error PUT /pompa/mode:", err);
        res.status(500).json({ error: err.message });
    }
});


module.exports = router;
