# DSA Revision Tracker

React (Vite) frontend + Node/Express backend. Locally it stores data in
`backend/data.json`. Hosted, it works the same way, deployed as two separate
services: backend on Render, frontend on Vercel.

## Folder structure

```
dsa-tracker/
  backend/         Express API, stores data in backend/data.json
  frontend/        React app (Vite)
  render.yaml       Optional Render blueprint
```

## Run it locally

**Terminal 1 — backend**
```
cd dsa-tracker/backend
npm install
npm run dev
```
Runs on http://localhost:4000

**Terminal 2 — frontend**
```
cd dsa-tracker/frontend
npm install
npm run dev
```
Runs on http://localhost:5173 — open that in your browser. In dev, Vite
proxies `/api` to the backend automatically, so you don't need to set any
env vars locally.

---

## Deploying (Render + Vercel)

You need a GitHub account (free) — both Render and Vercel deploy from a git
repo.

### 1. Push this folder to GitHub

```
cd dsa-tracker
git init
git add .
git commit -m "DSA revision tracker"
```
Create a new empty repo on github.com (no README/gitignore, you already have
one), then:
```
git remote add origin https://github.com/<your-username>/dsa-tracker.git
git branch -M main
git push -u origin main
```

### 2. Deploy the backend on Render

1. Go to render.com → sign in with GitHub → **New → Web Service**.
2. Pick your `dsa-tracker` repo.
3. Set **Root Directory** to `backend`.
4. Build command: `npm install`. Start command: `npm start`.
5. Instance type: Free is fine to start.
6. Deploy. Once live, copy the URL Render gives you, e.g.
   `https://dsa-tracker-backend.onrender.com`.

Note: on Render's free tier the service spins down after inactivity (first
request after a while takes ~30s to wake up) and `data.json` persists across
normal restarts but resets on a fresh deploy. Fine for personal use; upgrade
to a paid instance + persistent disk, or swap in a real database, if you
want stronger guarantees later.

### 3. Deploy the frontend on Vercel

1. Go to vercel.com → sign in with GitHub → **Add New → Project**.
2. Pick your `dsa-tracker` repo.
3. Set **Root Directory** to `frontend`.
4. Framework preset: Vite (auto-detected).
5. Add an environment variable:
   - `VITE_API_URL` = the Render URL from step 2 (e.g.
     `https://dsa-tracker-backend.onrender.com`)
6. Deploy. Vercel gives you a URL like `https://dsa-tracker.vercel.app`.

### 4. Lock down CORS (recommended)

Back in Render, add an environment variable to the backend service:
- `FRONTEND_URL` = your Vercel URL (e.g. `https://dsa-tracker.vercel.app`)

Redeploy the backend. Now it only accepts requests from your deployed
frontend instead of any origin.

### 5. Use it

Open your Vercel URL from any device/browser — it's now a real hosted app,
no local servers needed. Every change still saves to `data.json` on the
Render server.

---

## Updating the app later

Edit files locally → `git add . && git commit -m "..." && git push` → both
Render and Vercel auto-redeploy on push. Just remember: a fresh backend
deploy resets `data.json` on the free tier (see note above), so back up that
file first if you've got important data and are about to redeploy the
backend specifically.
