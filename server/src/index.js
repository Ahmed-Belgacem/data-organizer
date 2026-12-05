require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { connect } = require('./db');
const apiRoutes = require('./routes/api');

const PORT = process.env.PORT || 4000;
const MONGODB_URI = process.env.MONGODB_URI;

async function main() {
  if (!MONGODB_URI) {
    console.error('Missing MONGODB_URI. Copy server/.env.example to server/.env and fill it in.');
    process.exit(1);
  }

  await connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', apiRoutes);

  app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
