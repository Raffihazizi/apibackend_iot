// db.js
const mysql = require('mysql2/promise');

const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'dbpompa', // ganti dengan nama database kamu
});

module.exports = db;
