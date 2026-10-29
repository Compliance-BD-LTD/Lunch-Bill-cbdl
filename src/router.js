const express = require('express');

// Express 4 does not forward rejected async handlers to the error middleware.
function createRouter() {
  const router = express.Router();
  for (const method of ['get', 'post', 'put', 'delete', 'use']) {
    const original = router[method].bind(router);
    router[method] = (...args) => original(...args.map((arg) => typeof arg === 'function'
      ? (req, res, next) => Promise.resolve().then(() => arg(req, res, next)).catch(next)
      : arg));
  }
  return router;
}
module.exports = { createRouter };
