// Keep the existing collection so previous emas remain available without migration.
const config = {
        apiKey: "AIzaSyDnkGy9oon2bHsp5dHDR0UozhSZdV0mDnw",
        authDomain: "zuzunojinnja.firebaseapp.com",
        projectId: "zuzunojinnja",
        storageBucket: "zuzunojinnja.appspot.com",
        messagingSenderId: "1064706171598",
        appId: "1:1064706171598:web:04b302be4b50daf551a69f",
        measurementId: "G-6V3Z0R03VY"
      };
let connection;
export function connect() {
  if (!connection) connection = (async () => {
    const [{ initializeApp }, store] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js')
    ]);
    return { store, db: store.getFirestore(initializeApp(config)) };
  })().catch(error => { connection = null; throw error; });
  return connection;
}
export async function listEmas() {
  const { store, db } = await connect();
  const snapshot = await store.getDocs(store.collection(db, 'emas'));
  return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
}
export async function saveEma(payload) {
  const { store, db } = await connect();
  return store.addDoc(store.collection(db, 'emas'), { ...payload, createdAt: store.serverTimestamp() });
}
