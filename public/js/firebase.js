// Firebase initialisation (modular SDK loaded straight from Google's CDN — no build step).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js";
import { firebaseConfig as localConfig, appCheckConfig } from "./firebase-config.js";

async function loadConfig() {
  if (localConfig && localConfig.apiKey && !localConfig.apiKey.startsWith("YOUR_")) {
    return localConfig;
  }
  // Firebase Hosting serves the project's config at this reserved URL.
  try {
    const res = await fetch("/__/firebase/init.json");
    if (res.ok) return await res.json();
  } catch (_) {
    /* not on Firebase Hosting */
  }
  return null;
}

export const config = await loadConfig();
export let app = null;
export let auth = null;
export let db = null;

if (config) {
  app = initializeApp(config);

  // App Check: proves requests come from this site, so Firestore enforcement passes.
  const key = appCheckConfig?.siteKey;
  if (key && !key.startsWith("YOUR_")) {
    const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
    // On localhost reCAPTCHA can't attest, so use a debug token instead.
    // The first run prints a token in the console: add it in
    // Firebase console → App Check → Apps → ⋮ → Manage debug tokens.
    if (isLocal) self.FIREBASE_APPCHECK_DEBUG_TOKEN = appCheckConfig.debugToken || true;
    initializeAppCheck(app, {
      provider:
        appCheckConfig.provider === "v3" ? new ReCaptchaV3Provider(key) : new ReCaptchaEnterpriseProvider(key),
      isTokenAutoRefreshEnabled: true,
    });
  }

  auth = getAuth(app);
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch (_) {
    db = initializeFirestore(app, {});
  }
}

export {
  onAuthStateChanged,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  writeBatch,
};
