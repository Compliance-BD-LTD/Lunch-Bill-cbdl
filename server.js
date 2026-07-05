require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const { connectDB } = require('./src/db');
const { router } = require('./src/routes');
const { startAutoEmail } = require('./src/autoEmail');

async function main() {
  await connectDB();

  const app = express();
  app.use(express.json());

  app.use(
    session({
      secret: process.env.SESSION_SECRET || 'lunch-bill-secret',
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({ client: mongoose.connection.getClient() }),
      cookie: { maxAge: 1000 * 60 * 60 * 24 * 30, httpOnly: true, sameSite: 'lax' },
    })
  );

  app.use('/api', router);

  app.get('/', (req, res, next) => {
    if (!req.session.user) return res.redirect('/login.html');
    next();
  });
  app.use(express.static(path.join(__dirname, 'public')));

  // JSON error handler
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: err.message || 'Server error' });
  });

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`Lunch Bill app running at http://localhost:${port}`));
  startAutoEmail();
}

main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
