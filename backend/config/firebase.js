/**
 * Firebase Admin SDK initialization.
 * 
 * To enable Firestore persistence:
 * 1. Go to Firebase Console → Project Settings → Service Accounts
 * 2. Generate a new private key (JSON)
 * 3. Save it as backend/config/serviceAccountKey.json
 * 4. Update FIREBASE_PROJECT_ID in backend/.env
 * 
 * Until credentials are provided, the module exports a mock Firestore
 * that logs operations without failing.
 */
const admin = require('firebase-admin');
const path = require('path');
const config = require('./index');

let db = null;
let isFirestoreReady = false;

try {
  const serviceAccountPath = path.resolve(__dirname, '../', config.firebase.serviceAccountPath);
  const fs = require('fs');

  if (fs.existsSync(serviceAccountPath) && config.firebase.projectId !== 'your-firebase-project-id') {
    const serviceAccount = require(serviceAccountPath);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: config.firebase.projectId,
    });
    db = admin.firestore();
    isFirestoreReady = true;
    console.log('🔥 Firestore connected successfully');
  } else {
    console.log('⚠️  Firestore credentials not found — running with mock persistence');
    console.log('   → Place serviceAccountKey.json in backend/config/ and update .env');
  }
} catch (err) {
  console.log('⚠️  Firestore init failed — running with mock persistence:', err.message);
}

/**
 * Mock Firestore for development without credentials.
 * Logs writes to console and returns empty reads.
 */
const mockDb = {
  collection: (name) => ({
    doc: (id) => ({
      set: async (data) => {
        console.log(`  [mock-firestore] SET ${name}/${id}:`, JSON.stringify(data).slice(0, 120));
        return { writeTime: new Date() };
      },
      get: async () => ({ exists: false, data: () => null }),
      update: async (data) => {
        console.log(`  [mock-firestore] UPDATE ${name}/${id}:`, JSON.stringify(data).slice(0, 120));
      },
      collection: (subName) => mockDb.collection(`${name}/${id}/${subName}`),
    }),
    add: async (data) => {
      const id = `mock_${Date.now()}`;
      console.log(`  [mock-firestore] ADD ${name}/${id}:`, JSON.stringify(data).slice(0, 120));
      return { id };
    },
    where: () => ({
      orderBy: () => ({
        limit: () => ({
          get: async () => ({ docs: [], empty: true }),
        }),
        get: async () => ({ docs: [], empty: true }),
      }),
      get: async () => ({ docs: [], empty: true }),
    }),
    orderBy: () => ({
      limit: () => ({
        get: async () => ({ docs: [], empty: true }),
      }),
      get: async () => ({ docs: [], empty: true }),
    }),
    get: async () => ({ docs: [], empty: true }),
  }),
};

module.exports = {
  db: isFirestoreReady ? db : mockDb,
  isFirestoreReady,
};
