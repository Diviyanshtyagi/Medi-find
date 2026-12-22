import mongoose from 'mongoose';

let memoryServer = null;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return { isInMemory: Boolean(memoryServer) };
  }

  const isServerlessOrProd =
    process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const configuredUri = (process.env.MONGO_URI || '').trim();
  const mongoUri = configuredUri || 'mongodb://localhost:27017/medifind';

  if (
    isServerlessOrProd &&
    (!configuredUri || /^mongodb:\/\/(localhost|127\.0\.0\.1)/i.test(configuredUri))
  ) {
    throw new Error(
      'MONGO_URI is not configured for production. Add your MongoDB Atlas connection string in Vercel Project Settings -> Environment Variables.'
    );
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: isServerlessOrProd ? 5000 : 3000,
    });
    console.log(`MongoDB connected: ${mongoUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@')}`);
    return { isInMemory: false };
  } catch (err) {
    if (isServerlessOrProd) {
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
