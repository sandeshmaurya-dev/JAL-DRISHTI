# Deploying JAL-DRISHTI online

The presentation is a static HTML file and can live on Netlify.
The **project** is a Python FastAPI application; it needs a host that runs Python.
Netlify cannot run it. Use one of the options below.

Everything needed is already in this repository:

| File | Purpose |
|---|---|
| `Procfile` | `web: uvicorn backend.app:app --host 0.0.0.0 --port $PORT` |
| `render.yaml` | One-click Render blueprint (free plan, Singapore, health check) |
| `Dockerfile` | Container image for Railway / Koyeb / Hugging Face Spaces |
| `requirements.txt` | Python dependencies |

The app reads `PORT` from the environment, serves the dashboard at `/`, and exposes
the API under `/api/*`. No database server is needed: `data/processed/jal_drishti.db`
is a plain SQLite file that ships with the repo.

---

## Option 1 - Render (recommended, free, permanent URL)

Render gives you a URL such as `https://jal-drishti.onrender.com`.

### 1. Put the code on GitHub

Create an empty repository at <https://github.com/new> (name it `jal-drishti`,
do **not** tick "Add a README"). Then run, from this folder:

```powershell
git init
git add .
git commit -m "JAL-DRISHTI groundwater platform"
git branch -M main
git remote add origin https://github.com/<your-username>/jal-drishti.git
git push -u origin main
```

GitHub asks for a password: paste a **personal access token**
(Settings > Developer settings > Personal access tokens > Tokens (classic) >
Generate new token, tick `repo`), not your account password.

### 2. Create the service

1. Sign up at <https://render.com> with "GitHub".
2. Dashboard > **New +** > **Blueprint**.
3. Pick the `jal-drishti` repository. Render reads `render.yaml` and fills everything in.
4. Click **Apply**. The first build takes 3-6 minutes (installing pandas / scikit-learn).
5. When the log says `Your service is live`, open the URL shown at the top.

If you prefer manual setup instead of a Blueprint:

- New + > Web Service > connect the repo
- Runtime: **Python 3**
- Build command: `pip install --upgrade pip && pip install -r requirements.txt`
- Start command: `uvicorn backend.app:app --host 0.0.0.0 --port $PORT`
- Instance type: **Free**
- Add environment variable `PYTHON_VERSION` = `3.11.9`

### Free-plan behaviour

- The service sleeps after 15 minutes of inactivity. The next visit takes
  30-60 seconds to wake, then it is fast.
- 512 MB RAM is enough for this app.
- Every `git push` to `main` redeploys automatically.

### Check that it works

Open these in order:

```
https://<your-app>.onrender.com/                 -> dashboard with map and charts
https://<your-app>.onrender.com/api/overview     -> JSON with 75 districts
https://<your-app>.onrender.com/api/alerts       -> 75 alerts
https://<your-app>.onrender.com/docs             -> interactive API documentation
```

---

## Option 2 - Railway (free trial credit, very fast)

```powershell
npm install -g @railway/cli
railway login
railway init
railway up
```

Railway detects the `Dockerfile`, builds it, and gives you a public domain under
Settings > Networking > Generate Domain.

---

## Option 3 - Hugging Face Spaces (free, no card, Docker)

1. <https://huggingface.co/new-space> > SDK: **Docker** > Blank.
2. Upload this folder (or push it with git).
3. Add to the Space's `README.md` header:

```yaml
---
title: JAL-DRISHTI
sdk: docker
app_port: 8000
---
```

4. In `Dockerfile`, change `ENV PORT=8000` to `ENV PORT=7860` and `EXPOSE 8000` to
   `EXPOSE 7860`, then set `app_port: 7860` above. Spaces only expose one port.

---

## Option 4 - Instant public link from your own PC (demo / viva)

No hosting account. Runs while your laptop is on and the server is running.

```powershell
# terminal 1 - start the platform
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000

# terminal 2 - expose it
winget install --id Cloudflare.cloudflared
cloudflared tunnel --url http://127.0.0.1:8000
```

`cloudflared` prints a public `https://....trycloudflare.com` URL that anyone can open.
The link dies when you close the window, so use it for a demo, not for a submission.

---

## Netlify: what to do with it

Keep Netlify for the presentation only (`JAL-DRISHTI_NETLIFY` folder).
A static host cannot execute `backend/app.py`, so the live map, alerts and the
`/api/predict` endpoint have no server to talk to there.
