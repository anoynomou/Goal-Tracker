// ---------------------------------------------------------------------------
// Firebase web config
//
// When the site runs on Firebase Hosting (or `firebase emulators:start`),
// the config is loaded automatically from /__/firebase/init.json — you do NOT
// need to fill this in.
//
// Only fill it in if you want to run the site from another static server.
// Find the values in: Firebase console → Project settings → Your apps → Web app.
// ---------------------------------------------------------------------------
export const firebaseConfig = {
  apiKey: "AIzaSyDyVPXxOtlKDQKupN8M3b3CddnUYq6LavM",
  authDomain: "task-tracker-64be4.firebaseapp.com",
  projectId: "task-tracker-64be4",
  storageBucket: "task-tracker-64be4.firebasestorage.app",
  messagingSenderId: "1066059268783",
  appId: "1:1066059268783:web:230e69e50e662a5d0c4a5a"
};

// ---------------------------------------------------------------------------
// App Check (required because Firestore enforcement is ON)
// siteKey:  the reCAPTCHA site key you registered in App Check → Apps.
// provider: "enterprise" for reCAPTCHA Enterprise, "v3" for reCAPTCHA v3.
// debugToken: optional — paste a registered debug token for localhost.
// ---------------------------------------------------------------------------
export const appCheckConfig = {
  siteKey: "6Lc84EYuAAAAAHSrf1JbXR6cQJd5A340bmwiuSUI",
  provider: "enterprise",
  debugToken: "",
};
