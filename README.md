# Fermi League

A private leaderboard for daily [fermi.gg](https://fermi.gg) estimation results.

Each day, players paste their fermi.gg share text (or type their three multipliers by hand). The board ranks everyone by the geometric mean of their three multipliers, where lower is better. As on fermi.gg, each multiplier is capped at 1000× before averaging. Daily placings earn rank points, which are summed into a weekly table (Monday to Sunday) and an all-time table.

Anyone with a join code can get in. Typing a code nobody has used yet offers to create a new league, and whoever creates it becomes that league's admin.

## How it's built

- Plain static HTML, CSS and JavaScript. No build step, no dependencies to install. Parser tests run on plain Node (see Tests).
- Hosted on GitHub Pages straight from this repository.
- Backend is Firebase: anonymous Authentication plus Cloud Firestore, loaded from the Firebase compat SDK (10.14.1) via `<script>` tags.

| File | What it does |
| --- | --- |
| `index.html`, `gate.js` | Join-code gate. Signs in anonymously, checks the code, then sends you to the board. |
| `board.html`, `app.js` | The leaderboard: score entry, daily/weekly/all-time tables, admin tools. |
| `parse.js` | Parses fermi.gg share text and computes the capped geometric mean. |
| `tests/` | Node tests for `parse.js` (sample pastes in `tests/pastes.js`); Firestore rules tests in `tests/rules/`. |
| `shared.js` | Firebase setup and league helpers shared by both pages. |
| `firebase-config.js` | The Firebase web app config for the `fermi-league` project. |
| `style.css` | All styling. |
| `firestore.rules` | Firestore security rules (see the comments at the top of the file for the security model). |
| `firebase.json`, `.firebaserc` | Lets the Firebase CLI deploy `firestore.rules` from this repo. |

### Data layout

- **Legacy league** (the original one) lives at the database root: `meta/league` (join code, name, `adminUids`), `players/{uid}` and `scores/{date~uid}`.
- **Every other league** lives under `leagues/{CODE}`, where the document id is the join code uppercased with everything but letters and digits removed. It holds `adminUids` and `name`, with `players` and `scores` subcollections in the same shape as the legacy ones.
- Player names are unique per league, ignoring case, enforced by a `names/{key}` index next to `players/` (at the root for the legacy league).
- A player doc's `linkedUids` lists every device (anonymous auth uid) allowed to play as that player, so one person can merge several browsers into one identity.
- Adding a new device to an existing player needs that player's PIN. `pins/{playerId}` holds a SHA-256 hash of it that no client can read; the new device writes the same hash to its own `claims/{authUid}` doc in the same batch as the merge, and the rules compare them. A player without a PIN can't be taken over from a new device. Players set or change their PIN with the lock button next to their name. A league admin can reset any player's PIN from the Admin button at the bottom of the board (it sets a new PIN the admin chooses, which the player then uses on their new device); the rules allow an admin to write `pins/{playerId}` and flip `hasPin` to true, nothing else on the player doc.

## Running locally

Because it's all static files, any local web server works:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly from disk (`file://`) won't work, since Firebase Auth needs a real origin. If you serve from a new hostname, add it under Firebase console > Authentication > Settings > Authorized domains (`localhost` is allowed by default).

Local runs talk to the real `fermi-league` Firestore database, so anything you submit shows up on the live board.

## Tests

The share-text parser (`parse.js`) has tests that need no install or build. From the repo root, with Node 18 or newer:

```sh
node --test
```

To cover a new paste, add it to `tests/pastes.js`.

The Firestore security rules have their own tests in `tests/rules/`, which run against the local Firestore emulator. They need Java 11 or newer and an npm install:

```sh
cd tests/rules
npm ci
npm test
```

Both suites run automatically on GitHub (`.github/workflows/tests.yml`) on every push and pull request.

## Firebase configuration

`firebase-config.js` holds the web app config. These values identify the Firebase project; they are not secrets, and it's normal for them to be public. Access control is handled entirely by `firestore.rules`.

To point the app at a different Firebase project:

1. Create a project in the [Firebase console](https://console.firebase.google.com/).
2. Enable **Authentication > Sign-in method > Anonymous**.
3. Create a **Firestore** database.
4. Under **Project settings > General > Your apps**, add a Web app and copy its config object into `firebase-config.js`.
5. Add your site's domain (for example `yourname.github.io`) to **Authentication > Settings > Authorized domains**.
6. Deploy the rules (below), changing the project id in `.firebaserc` first.

## Deploying

### The site

Push to `main`. GitHub Pages serves the repository root, so changes go live within a minute or two. The pages load scripts with a cache-busting query string, so visitors pick up new JS without a hard refresh.

### Firestore rules

Rules are deployed from `firestore.rules` with the Firebase CLI, instead of pasting them into the console.

One-time setup:

```sh
npm install -g firebase-tools
firebase login
```

Then, from the repo root:

```sh
firebase deploy --only firestore:rules
```

`.firebaserc` already points at the `fermi-league` project. To check the rules compile without deploying, run `firebase deploy --only firestore:rules --dry-run`.

The rules check that each score matches what the app writes, so deploy them together with any client change that alters the score or player document shape.

Once rules are deployed from the repo, avoid editing them in the console: the next CLI deploy will overwrite console edits. If you do change them in the console, copy the result back into `firestore.rules`.

## Admin tasks

- **League admins** are the uids in a league's `adminUids`. Admins can delete score entries and rename their league from the board. The founder of a new league is added automatically.
- **Adding another admin** is done by hand in the Firestore console: add the person's uid to `adminUids` on `leagues/{CODE}` (or `meta/league` for the legacy league).
- **Changing the legacy league's join code**: edit the `joinCode` field on `meta/league` in the console. Other leagues' codes are their document ids and can't be changed in place.
