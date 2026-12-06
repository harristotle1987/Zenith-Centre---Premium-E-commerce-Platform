# Zenith Centre – Production Incident Response & Operational Runbook

Use this runbook when alerted at 2:00 AM by automated health checks, `ALERT_WEBHOOK_URL` notifications, or the Admin **Health & Alerts** dashboard.

---

## 1. Quick Health Triage Endpoints

| Check | Endpoint | Healthy Response |
| --- | --- | --- |
| App & Schema Status | `GET /api/health` | `200 OK` with `"status": "ok"`, `"db_ready": true` |
| Database Connectivity | `GET /api/db-health` | `200 OK` with `"database": "connected"` |
| Admin Monitoring Telemetry | `GET /api/admin/monitoring` (requires `super_admin` or `manager` JWT) | `metrics.dbStatus === "ok"`, zero unresolved `critical` alerts |

---

## 2. Failure Scenarios & Recovery Steps

### A. Database Connectivity Error or High Latency (`db_connectivity` / `db_latency`)
**Symptoms:** `/api/db-health` returns `500`, `dbStatus === "error"` or `"degraded"`, products/orders fail to load.
1. Check Neon / PostgreSQL dashboard for service status, compute suspension, or data transfer quota limits.
2. Verify `DB_URL` environment variable is set and uses SSL (`sslmode=require`).
3. Inspect database connection pooling / long-running queries; restart serverless instances or Node process (`npm run start`) if pool sockets stalled.
4. Once recovered, verify `/api/db-health` returns `200 OK` and click **Resolve** on the alert inside Admin -> Health & Alerts.

### B. Repeated Login Failures or Brute-Force Spike (`auth_spike` / `rate_limit`)
**Symptoms:** Warning alerts showing `>= 5` failed logins in 5 minutes or `429 Too Many Requests` spikes.
1. Check Admin -> Activities and Health & Alerts for target email / IP patterns.
2. Confirm rate limiting (`authRateLimiter`: 25 req / 15 min per IP) is actively blocking automated attempts.
3. If an admin credential was accidentally shared or exposed, rotate the affected password via Account Settings and rotate `JWT_SECRET` in production environment variables (invalidates all existing tokens immediately).

### C. Google OAuth Failures (`oauth_redirect` / `oauth_state`)
**Symptoms:** Users see `OAuth redirect URI is not registered` or `403 Invalid or expired OAuth state parameter`.
1. Verify `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL`, and `GOOGLE_REDIRECT_URI` match the exact Authorized Redirect URIs in Google Cloud Console (no wildcards).
2. Confirm HTTPS is enforced (`x-forwarded-proto: https`) so `zenith_oauth_state` cookies (`SameSite=None; Secure`) are preserved across the callback.
3. Verify the browser allows first-party/partitioned cookies for the popup window.

### D. HTTP 5xx Server Error Spike (`http_5xx`) or High Memory (`memory_pressure`)
**Symptoms:** `error5xxCount` rising, heap utilization > 90%.
1. Inspect server logs filtered by `[MONITORING][CRITICAL]` or uncaught exceptions.
2. Check `/api/admin/monitoring` memory telemetry (`rssMb`, `heapUsedMb`).
3. Trigger a clean process restart on hosting platform (`pm2` / Render / Vercel redeploy) and check for oversized file uploads or runaway Socket.IO reconnect loops.

### E. Paystack Payment Initialization Failure (`payment_init`)
**Symptoms:** Card checkout fails before opening modal or `/api/paystack/initialize` returns `500`.
1. Confirm `PAYSTACK_SECRET_KEY` (server-side) and `VITE_PAYSTACK_PUBLIC_KEY` (frontend) belong to the same Paystack environment (Live vs Test).
2. Verify outbound HTTPS access to `https://api.paystack.co`.
3. Cross-check pending orders with `AWAITING_CONFIRMATION` in Admin -> Pending Orders against Paystack dashboard settlement logs before manually marking as `PAID`.

### F. Low Inventory Alert (`low_stock`)
**Symptoms:** Warning triggered after checkout stock deduction drops at or below `minStockThreshold`.
1. Open Admin -> Health & Alerts -> Low Stock Watchlist (or Products tab).
2. Restock inventory count via **Update Stock** or temporarily set stock to `0` to prevent overselling.

---

## 3. Required Production Environment Variables
- `DB_URL`: Neon PostgreSQL connection string (keep secret, server-side only)
- `JWT_SECRET`: Strong random 64-character hex string (minimum 32 bytes)
- `APP_URL`: Exact HTTPS production origin (e.g. `https://zenithcentre.com`)
- `ALLOWED_ORIGINS`: Comma-separated exact origins allowed for CORS & Socket.IO
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`: Google OAuth credentials & exact callback URL
- `PAYSTACK_SECRET_KEY` & `VITE_PAYSTACK_PUBLIC_KEY`: Paystack keys
- `ALERT_WEBHOOK_URL` (optional): HTTPS Slack/Discord/PagerDuty webhook for real-time warnings & critical alerts
