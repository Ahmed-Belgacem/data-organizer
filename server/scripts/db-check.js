#!/usr/bin/env node
/** Quick MongoDB Atlas connectivity check (no server start). */
require('dotenv').config();
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('Missing MONGODB_URI (server/.env).');
  process.exit(1);
}

(async () => {
  const t0 = Date.now();
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    await mongoose.connection.db.admin().ping();
    console.log(`OK  connected to "${mongoose.connection.name}" in ${Date.now() - t0} ms`);
    const cols = await mongoose.connection.db.listCollections().toArray();
    console.log('collections:', cols.map((c) => c.name).join(', ') || '(none)');
  } catch (err) {
    console.error('FAIL', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
