const express = require('express');
const bodyParser = require('body-parser');

const app = express();
const PORT = 3000;

// Middleware
app.use(bodyParser.json());

// Route
app.use('/api/air', require('./routes/tair'));
app.use('/api/jernihair', require('./routes/tjernihair'));
app.use('/api/pompa', require('./routes/tpompa'));

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
