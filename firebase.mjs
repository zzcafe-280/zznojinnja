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
function withTimeout(promise, ms = 15000) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('通信がタイムアウトしました')), ms);
  })]).finally(() => clearTimeout(timer));
}
export async function listEmas({ onPage } = {}) {
  const { store, db } = await withTimeout(connect());
  const items = [];
  let cursor;
  // Document ID ordering includes legacy records without createdAt/seasonYear.
  while (true) {
    const constraints = [store.orderBy(store.documentId()), store.limit(6)];
    if (cursor) constraints.push(store.startAfter(cursor));
    const snapshot = await withTimeout(store.getDocs(store.query(store.collection(db, 'emas'), ...constraints)));
    items.push(...snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })));
    if (onPage) await onPage([...items]);
    if (snapshot.size < 6) break;
    cursor = snapshot.docs[snapshot.docs.length - 1];
  }
  return items;
}
export async function saveEma(payload) {
  const { store, db } = await connect();
  return store.addDoc(store.collection(db, 'emas'), { ...payload, createdAt: store.serverTimestamp() });
}
