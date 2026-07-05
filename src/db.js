const mongoose = require('mongoose');

async function connectDB() {
  let uri = process.env.MONGODB_URI;

  if (process.env.USE_MEMORY_DB === '1') {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mem = await MongoMemoryServer.create();
    uri = mem.getUri('lunchbill');
    console.warn('!!! USING IN-MEMORY DATABASE - ALL DATA IS LOST ON RESTART !!!');
    console.warn('!!! Set USE_MEMORY_DB=0 and a real MONGODB_URI in .env for production !!!');
  }

  if (!uri) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  }

  await mongoose.connect(uri);
  console.log('MongoDB connected');
  return mongoose.connection;
}

module.exports = { connectDB };
