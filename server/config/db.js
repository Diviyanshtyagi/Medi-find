import mongoose from 'mongoose';

let memoryServer = null;

export async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/medifind';

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log(`MongoDB connected: ${mongoUri}`);
    return { isInMemory: false };
  } catch (err) {
    if (process.env.NODE_ENV === 'production') {
      console.error('MongoDB connection error:', err.message);
      throw err;
    }

    console.warn(
      `Local MongoDB unavailable at ${mongoUri} (${err.message}). Starting in-memory MongoDB for development...`
    );

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`In-memory MongoDB connected: ${memUri}`);
    return { isInMemory: true };
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
