# Goal Tracker
# link : https://task-tracker-64be4.web.app/
Track goals as a path of steps on a zoomable, dotted canvas. Each goal is a card with a line of steps. The step you're on is shown as a large "You are here" card.

- **Vertical / horizontal layouts.** Toggle in the top bar or press `L`.
- **Pan and zoom.** Drag to move. Use the scroll wheel, trackpad pinch or touch pinch to zoom. Use the `+` / `−` buttons, press `F` to fit everything, or press `0` for 100%.
- **Goals.** Each goal has a title, colour, optional deadline, notes and an ordered list of steps.
- **Steps.** Each step has a title, done state, optional deadline and notes. Click a circle to mark a step done. Click a step's title to open the editor.
- **Up next panel** (`U`). Shows the current step of every goal, sorted by nearest deadline.
- **Storage and sign-in.** Data is saved in Cloud Firestore under each user's own account. Sign in with email/password, Google or Apple.
- **Themes and devices.** Works in light or dark mode and on mobile. Changes save automatically, and steps you delete can be undone.

No build step is needed. It's plain HTML, CSS and JS, and it loads the Firebase SDK from Google's CDN.

```
public/
  index.html
  css/styles.css
  js/app.js               UI, canvas, rendering
  js/firebase.js          Firebase init (auto-config on Firebase Hosting)
  js/firebase-config.js   optional manual config
firestore.rules           each user can only read/write their own data
firebase.json             hosting + firestore config
```

## Deploy

1. **Log in again.** Your saved CLI login has expired.
   ```bash
   firebase login --reauth
   ```
2. **Link this folder to your Firebase project.** Pick the "TASK tracker" project.
   ```bash
   firebase use --add
   ```
3. **Create the Firestore database** if you haven't already. Go to Firebase console → Firestore Database → Create database. Production mode is fine because the rules below lock it down.
4. **Deploy the security rules and the site:**
   ```bash
   firebase deploy --only firestore:rules,hosting
   ```
   Then open `https://<project-id>.web.app`.

You don't need to paste a config. On Firebase Hosting the app reads it from `/__/firebase/init.json`.

### Run locally

```bash
firebase emulators:start --only hosting
```
Then open http://localhost:5000. This uses your real Auth and Firestore. `localhost` is already an authorized domain.

To serve the site some other way, fill in `public/js/firebase-config.js` with your web app config (Project settings → Your apps).

## Sign-in provider notes

- **Google / email.** These work as soon as they're enabled.
- **Apple.** Apple needs an Apple Developer account. Set up a Services ID, a Sign in with Apple key, and this return URL: `https://<project-id>.firebaseapp.com/__/auth/handler`. Then enter those details in Firebase → Authentication → Sign-in method → Apple. Until that's done, the Apple button shows an error.
- **Custom domain.** If you add one, also add it under Authentication → Settings → Authorized domains.

## Data model

```
users/{uid}                 { layout }
users/{uid}/goals/{goalId}  { title, color, deadline, notes, order, createdAt, updatedAt,
                              steps: [{ id, title, done, doneAt, deadline, notes }] }
```
A goal's current step is its first step that isn't done.
