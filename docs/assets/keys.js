// The shop's name, contact and signing key, kept in this browser. The private key can sign but can't be copied out.
const KEYS = (() => {
  function run(mode, action) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("second-life-passport", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("shop");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result, change = db.transaction("shop", mode), answer = action(change.objectStore("shop"));
        change.oncomplete = () => { db.close(); resolve(answer.result); };
        change.onerror = change.onabort = () => { db.close(); reject(change.error); };
      };
    });
  }
  return {
    load: async () => (await run("readonly", store => store.get("shop"))) || null,  // { name, contact, keys }
    save: async shop => { await run("readwrite", store => store.put(shop, "shop")); },
  };
})();
