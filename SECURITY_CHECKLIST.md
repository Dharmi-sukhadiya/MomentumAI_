# Momentum AI: Production Security Checklist

Implementing strict security policies protects user data and ensures compliance with enterprise specifications. Follow this checklist when configuring and deploying the production environment.

---

## 1. Credentials & Secret Management
*   [ ] **Never Hardcode Secrets**: Under no circumstances should `GEMINI_API_KEY` or personal firebase keys be committed to source control or `.env` files.
*   [ ] **Use Google Secret Manager**: Deploy Secret Manager credentials to Google Cloud Run container instances. Mount the secret securely so it is visible only as an environment variable (`GEMINI_API_KEY`) inside the runtime, avoiding logging risks.
*   [ ] **Set Firebase Admin Default Credentials**: Do not include raw JSON credentials files in the build. Production Cloud Run services should use the default service account with appropriate IAM permissions (e.g., `Cloud Datastore User` for Firestore Access).

---

## 2. Container and OS Hardening
*   [ ] **Run as Non-Root User**: Verified. The `Dockerfile` compiles using a multi-stage builder and drops privileges to the lightweight `node:node` Alpine user before starting.
*   [ ] **Read-Only Root Filesystem**: Configure Cloud Run to run with a read-only container file system. All persistent logs should write to standard output / GCP logging streams.
*   [ ] **Minimize Attack Surface**: Verified. Dev dependencies are entirely stripped from the runner container stage using `npm ci --omit=dev`, preventing runtime execution of test suites or typescript compilation engines.

---

## 3. API & Network Security (CORS)
*   [ ] **Strict CORS Origins**: In your Cloud Run instance, avoid leaving `ALLOWED_ORIGINS` as `*`. Explicitly bind it to your actual hosting domain (e.g., `https://momentum-ai.web.app` or your custom domain).
*   [ ] **Secure Headers**: Implement security middleware on Express (like `helmet`) to prevent XSS injection, Clickjacking, and specify strict transport security (HSTS) headers.
*   [ ] **Rate Limiting**: Apply express rate-limiting middlewares on `/api/coach` and other AI endpoints to prevent brute-force abuse or server resource depletion.

---

## 4. Firestore Rules Enforcement
*   [ ] **Owner-Isolation**: Verified. The production `firestore.rules` enforces that `request.auth.uid == userId` for all users and daily schedule modifications.
*   [ ] **Strict Schema Assertions**: Verified. `firestore.rules` validates incoming fields (e.g., maximum string sizes, specific boolean flags, precise list access limits) preventing bad state injections.
*   [ ] **Default-Deny Catch-All**: Verified. `match /{document=**} { allow read, write: if false; }` is active at the top of the security rules file.
*   [ ] **Document ID Integrity Checks**: Verified. Custom document and collection IDs are limited to 128 characters and checked against safe alphanumeric patterns (`^[a-zA-Z0-9_\-]+$`) to prevent path traversal vectors.

---

## 5. Production Optimizations Checklist
*   [ ] **Stateless Containers**: Do not write persistent state to local disks. While `src/db/db.ts` supports local file fallback, ensure it is configured to use standard Firestore Cloud integration for zero data-loss across container restarts.
*   [ ] **Gzip / Compression**: Enable gzip compression for API routes to speed up large transfer payloads.
*   [ ] **Vite Bundler Tree Shaking**: The Vite builder runs in production mode, which optimizes, minifies, and tree-shakes static code. Verify that final code size is small and static assets use long-term hash caching.
*   [ ] **Node Performance Flag**: Set container `NODE_ENV` to `production` to activate fast caching paths in Express.
