/**
 * Vanya Living - Unified Cloud Firestore Data Layer
 * Connected Project: vanyaven-4984f
 */

window.VANYA_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAUZ3wdYhGCGHC-At2HQ7_RtWnskzz617g",
  authDomain: "vanyaliving-8a633.firebaseapp.com",
  projectId: "vanyaliving-8a633",
  storageBucket: "vanyaliving-8a633.firebasestorage.app",
  messagingSenderId: "912019339731",
  appId: "1:912019339731:web:e5246e946d4c86a1159726",
  measurementId: "G-34980T8HVM"
};

(function () {
  'use strict';

  const STORE_KEY = 'vl_products';
  let db = null;
  let isFirestoreReady = false;

  function initFirebase() {
    try {
      if (typeof firebase !== 'undefined' && window.VANYA_FIREBASE_CONFIG && window.VANYA_FIREBASE_CONFIG.apiKey) {
        if (!firebase.apps.length) {
          firebase.initializeApp(window.VANYA_FIREBASE_CONFIG);
        }
        db = firebase.firestore();
        isFirestoreReady = true;
        console.log('[VanyaDB] Cloud Firestore connected successfully to project:', window.VANYA_FIREBASE_CONFIG.projectId);
      } else {
        console.warn('[VanyaDB] Firebase SDK not loaded, operating in offline fallback mode.');
      }
    } catch (err) {
      console.error('[VanyaDB] Firestore init error:', err);
      isFirestoreReady = false;
    }
  }

  function getLocalProducts() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveLocalProducts(products) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(products));
      window.vl_products = products;
    } catch (e) {
      console.warn('[VanyaDB] LocalStorage save warning:', e);
    }
  }

  // Pre-populate in-memory cache
  window.vl_products = getLocalProducts();

  const vanyaDB = {
    isReady: () => isFirestoreReady,

    // Fetch all products directly from Cloud Firestore
    async getProducts() {
      if (!isFirestoreReady) initFirebase();
      if (isFirestoreReady && db) {
        try {
          const snapshot = await db.collection('products').get();
          const list = [];
          snapshot.forEach(doc => {
            const data = doc.data();
            data.id = doc.id;
            list.push(data);
          });
          saveLocalProducts(list);
          return list;
        } catch (e) {
          console.error('[VanyaDB] Firestore fetch error:', e);
        }
      }
      return getLocalProducts();
    },

    // Save a product document to Cloud Firestore
    async saveProduct(prod) {
      const id = String(prod.id || ('VL-' + Date.now()));
      prod.id = id;
      const cleanProd = JSON.parse(JSON.stringify(prod));

      // 1. Update local storage & memory first
      let local = getLocalProducts();
      const existingIdx = local.findIndex(p => String(p.id) === id);
      if (existingIdx >= 0) {
        local[existingIdx] = cleanProd;
      } else {
        local.unshift(cleanProd);
      }
      saveLocalProducts(local);

      // 2. Save to Cloud Firestore
      if (!isFirestoreReady) initFirebase();
      if (isFirestoreReady && db) {
        try {
          await db.collection('products').doc(id).set(cleanProd, { merge: true });
          console.log('[VanyaDB] Successfully saved product to Firestore:', id);
        } catch (e) {
          console.error('[VanyaDB] Firestore save error:', e);
          throw e;
        }
      }
      return cleanProd;
    },

    // Batch save products (e.g. sample seeder or multiple items)
    async setProducts(arr) {
      const cleanArr = JSON.parse(JSON.stringify(arr || []));
      saveLocalProducts(cleanArr);
      if (!isFirestoreReady) initFirebase();
      if (isFirestoreReady && db) {
        for (const p of cleanArr) {
          const id = String(p.id || Date.now());
          p.id = id;
          try {
            await db.collection('products').doc(id).set(p, { merge: true });
          } catch (e) {
            console.error('[VanyaDB] Firestore doc sync error for', id, e);
          }
        }
        console.log('[VanyaDB] All products synced to Cloud Firestore.');
      }
      return true;
    },

    // Delete a product from Cloud Firestore
    async deleteProduct(id) {
      id = String(id);
      let local = getLocalProducts().filter(p => String(p.id) !== id);
      saveLocalProducts(local);

      if (!isFirestoreReady) initFirebase();
      if (isFirestoreReady && db) {
        try {
          await db.collection('products').doc(id).delete();
          console.log('[VanyaDB] Deleted product from Firestore:', id);
        } catch (e) {
          console.error('[VanyaDB] Firestore delete error:', e);
          throw e;
        }
      }
      return true;
    },

    // Real-time synchronization subscription
    subscribe(onChange) {
      if (!isFirestoreReady) initFirebase();
      if (isFirestoreReady && db) {
        return db.collection('products').onSnapshot(snapshot => {
          const list = [];
          snapshot.forEach(doc => {
            const data = doc.data();
            data.id = doc.id;
            list.push(data);
          });
          saveLocalProducts(list);
          if (typeof onChange === 'function') onChange(list);
        }, err => {
          console.warn('[VanyaDB] Snapshot error:', err);
        });
      }
      return null;
    }
  };

  initFirebase();
  window.vanyaDB = vanyaDB;
})();
