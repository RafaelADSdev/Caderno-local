// Device storage for the library: covers, offline copies and the last folder listings.
// Keys start with the account id so two accounts on one device never share entries.
const stores = ['covers', 'files', 'listings'];
let opening;

function database() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('caderno-biblioteca', 1);
    request.onupgradeneeded = () => {
      for (const name of stores) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

async function run(store, mode, work) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = work(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error('Armazenamento indisponível.'));
  });
}

export function createLibraryStore(account) {
  const key = (id) => `${account}:${id}`;
  return {
    get: (store, id) => run(store, 'readonly', (objects) => objects.get(key(id))).catch(() => undefined),
    put: (store, id, value) => run(store, 'readwrite', (objects) => objects.put(value, key(id))),
    remove: (store, id) => run(store, 'readwrite', (objects) => objects.delete(key(id))),
    async entries(store) {
      const range = IDBKeyRange.bound(key(''), key('￿'));
      const [keys, values] = await Promise.all([
        run(store, 'readonly', (objects) => objects.getAllKeys(range)),
        run(store, 'readonly', (objects) => objects.getAll(range)),
      ]);
      return keys.map((value, index) => [value.slice(account.length + 1), values[index]]);
    },
    async clear() {
      for (const store of stores) {
        await run(store, 'readwrite', (objects) => objects.delete(IDBKeyRange.bound(key(''), key('￿'))));
      }
    },
  };
}

export async function storageEstimate() {
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    return { usage, quota };
  } catch {
    return { usage: 0, quota: 0 };
  }
}

export async function keepOfflineFiles() {
  try { return await navigator.storage.persist(); } catch { return false; }
}
