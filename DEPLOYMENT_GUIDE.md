# Momentum AI: Production Deployment Guide

This guide outlines the step-by-step procedures to build, optimize, and deploy **Momentum AI** in a high-velocity, production-ready environment.

---

## 1. Architectural Options

You can deploy Momentum AI using two distinct production topologies:

### Option A: Unified Full-Stack Deployment (Recommended)
Both the Express API server and the compiled React SPA are bundled together into a single container and deployed to **Google Cloud Run**. This eliminates cross-origin latency, avoids CORS setup, and manages a single unified service.

### Option B: Split-Tier Deployment (Frontend + Backend Separately)
- **Backend API**: Deployed to **Google Cloud Run** as a stateless API microservice.
- **Frontend SPA**: Deployed separately to a static hosting provider or CDN, such as **Firebase Hosting**, **Vercel**, or **Netlify**.

---

## 2. Environment Variables Reference

Ensure these environment variables are declared in your production environments (e.g., Google Cloud Secret Manager or your static hosting platform dashboard):

### Server-Side variables (Cloud Run)
| Variable | Required | Description | Example / Recommended Value |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | Runs server in performance optimized mode | `production` |
| `PORT` | No | Port the Express server binds to (default: 3000) | `8080` (Cloud Run default) |
| `GEMINI_API_KEY` | Yes | Secret API Key for the Gemini Cognitive Coach | *Store securely in Cloud Secret Manager* |
| `ALLOWED_ORIGINS` | No | Restricted origins for CORS. Required for Split Deployment | `https://momentum-ai.web.app` |

### Client-Side variables (Vite SPA)
| Variable | Required | Description | Example / Recommended Value |
| :--- | :--- | :--- | :--- |
| `VITE_API_URL` | No | Overrides absolute API routing (Required for Split Deployment) | `https://api-service-xyz.run.app` |

---

## 3. Option A: Step-by-Step Unified Deployment

### Step 1: Install Google Cloud CLI
Ensure you have the Google Cloud SDK installed and authenticated:
```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
```

### Step 2: Build and Deploy using Cloud Build and Cloud Run
Deploying is fully automated. Run the following command from the project root:
```bash
gcloud run deploy momentum-ai \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production \
  --update-secrets GEMINI_API_KEY=GEMINI_API_KEY_SECRET:latest
```
*Note: This command uses the bundled `Dockerfile` automatically to build a secure container inside Cloud Build and deploy it to Cloud Run.*

---

## 4. Option B: Step-by-Step Split Deployment

### Step 1: Deploy Backend to Cloud Run
To deploy only the backend API:
1. Ensure your CORS is configured by setting `ALLOWED_ORIGINS` to the URL where your separate frontend will be hosted.
2. Deploy the backend to Cloud Run:
```bash
gcloud run deploy momentum-ai-api \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production,ALLOWED_ORIGINS=https://momentum-ai.web.app \
  --update-secrets GEMINI_API_KEY=GEMINI_API_KEY_SECRET:latest
```
3. Take note of the deployed service URL (e.g., `https://momentum-ai-api-xyz-uc.a.run.app`).

### Step 2: Build and Deploy Frontend Separately
Configure Vite to point to your new backend URL and compile:

1. Build the production assets locally (or in your CI/CD pipeline):
```bash
# Inject the target Cloud Run backend URL
export VITE_API_URL="https://momentum-ai-api-xyz-uc.a.run.app"
npm run build
```
2. Your static SPA files are now located in `/dist`. You can deploy this folder directly to your hosting provider:
   - **Firebase Hosting**:
     ```bash
     firebase init hosting
     # Set public directory to "dist" and configure as a single-page app
     firebase deploy --only hosting
     ```
   - **Netlify / Vercel**: Import the repository, set the build command to `npm run build`, and configure the publish directory to `dist`. Ensure you add `VITE_API_URL` as a build environment variable.

---

## 5. Build and Test Scripts Reference

To test and verify the production build configuration locally before deploying:

1. **Clean prior builds**:
   ```bash
   npm run clean
   ```
2. **Execute production compilation**:
   ```bash
   npm run build
   ```
   *This performs `vite build` for the client, and uses `esbuild` to compile and bundle `server.ts` into a self-contained CJS bundle in `dist/server.cjs`.*
3. **Verify locally in production mode**:
   ```bash
   NODE_ENV=production PORT=3000 npm start
   ```
