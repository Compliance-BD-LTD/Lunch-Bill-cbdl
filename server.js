require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const { connectDB } = require('./src/db');
const { router } = require('./src/routes');
const { startAutoEmail } = require('./src/autoEmail');

function createApp() {
  const app = express();
  app.use(express.json());

  app.use(
    session({
      secret: process.env.SESSION_SECRET || 'lunch-bill-secret',
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({ client: mongoose.connection.getClient() }),
      cookie: { httpOnly: true, sameSite: 'lax' },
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
    const status = err.code === 11000 ? 409 : ['ValidationError', 'CastError'].includes(err.name) ? 400 : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: err.code === 11000 ? 'This username already exists.' : status === 400 ? 'Invalid input. Check the entered values.' : 'Server error. Please try again.' });
  });

  return app;
}

async function main() {
  await connectDB();
  const app = createApp();

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`Lunch Bill app running at http://localhost:${port}`));
  startAutoEmail();
}

if (require.main === module) main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});

module.exports = { createApp };
