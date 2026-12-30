# ⚡ Word Strike

A vibrant Yellow & Violet glossy arcade browser game played on a **5 × 5 grid**. Drop letters on any empty tile or strike scattered letters to form words and score **1 point per letter**!

## How to Play
1. **5×5 Shared Grid:** Players take turns on the board.
2. **Drop a Letter:** Click any empty tile and pick a letter A–Z (or press any letter key on your keyboard).
3. **Strike a Word:** On your turn, instead of dropping, tap any **scattered filled tiles** in sequence to spell a valid English word, then click **STRIKE!** (or press `Enter`).
4. **Score:** Each letter in a struck word gives **1 point** (e.g., `CAT` = 3 pts, `STRIKE` = 6 pts) and **+2 coins** per letter to spend in the **Power-Up Shop**! Struck tiles vanish so the board opens up again.

## Game Modes
- **Points Goal:** First player to reach 15, 25, 40, or 60 points wins!
- **Timed Match:** 1, 2, 3, or 5 minutes — highest score when time runs out wins!
- **Multiplayer Options:**
  - **Local Pass & Play** (2–4 players on one screen)
  - **Solo vs Smart AI Bot** (Chill, Clever, or Master)
  - **Online Rooms** (4-letter room codes over WebSocket)

## Power-Ups (Optional)
- **Magnet Hint:** Highlights a valid word hiding on the grid.
- **Bomb Blast:** Removes any 1 tile from the grid.
- **Rocket Swap:** Transforms any tile into a new letter.

## Running the Game

### Instant Offline Play (Local & vs AI)
Simply open [`index.html`](index.html) in any modern browser!

### Local Online Multiplayer (LAN / Same Wi-Fi)
Requires Node.js 18+ (zero npm packages needed):

```bash
npm start
# or: node server.js
```

Then open `http://localhost:3000` in multiple browser tabs or on phones connected to the same Wi-Fi network.

### Deploying Online (Play With Friends Anywhere)
Because live multiplayer uses WebSockets (`/ws`), deploy the whole project to a **persistent Node.js host** (static-only hosts like GitHub Pages or Netlify won't run `server.js`):

- **Requirements:** Node.js `>=18`, WebSocket support, HTTPS (`wss://` auto-detected by `js/network.js`), Start Command `npm start`, Health Check `/health`.
- **Recommended hosts:** Render (Web Service), Railway, or Fly.io.
- **Included for mobile & deployment:** `package.json`, `manifest.json` (Add to Home Screen PWA support), `0.0.0.0:$PORT` binding, `/health` endpoint, 25s WebSocket heartbeat keepalive, server-side turn guard, and shareable `?room=CODE` invite links.
