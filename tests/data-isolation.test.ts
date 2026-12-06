import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { io as createClient, Socket } from 'socket.io-client';

process.env.ZENITH_TEST = '1';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-isolated-jwt-secret-key-2026';

let baseUrl = '';
let serverMod: any;

before(async () => {
  serverMod = await import('../api/server');
  await new Promise<void>((resolve) => {
    serverMod.httpServer.listen(0, '127.0.0.1', () => {
      const addr = serverMod.httpServer.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (serverMod?.io) {
    await new Promise<void>((resolve) => serverMod.io.close(() => resolve()));
  }
  if (serverMod?.httpServer?.listening) {
    await new Promise<void>((resolve) => serverMod.httpServer.close(() => resolve()));
  }
});

const signUserToken = (payload: { id: number; email: string; role: string; name: string }) => {
  return jwt.sign(payload, serverMod.JWT_SECRET, { expiresIn: '1h' });
};

test('Unauthenticated requests are blocked from customer and admin protected routes', async () => {
  const protectedPaths = [
    '/api/orders',
    '/api/auth/me',
    '/api/admin/orders',
    '/api/admin/users',
    '/api/admin/accts',
    '/api/admin/txns',
    '/api/admin/monitoring',
    '/api/admin/analytics',
  ];

  for (const p of protectedPaths) {
    const res = await fetch(`${baseUrl}${p}`);
    assert.equal(res.status, 401, `Expected 401 Unauthorized for ${p}, got ${res.status}`);
  }
});

test('Customer JWT is strictly forbidden (403) from all admin endpoints', async () => {
  const customerAToken = signUserToken({
    id: 101,
    email: 'customer.a@example.com',
    role: 'customer',
    name: 'Customer A',
  });

  const adminRoutes: Array<{ method: string; path: string; body?: any }> = [
    { method: 'GET', path: '/api/admin/orders' },
    { method: 'GET', path: '/api/admin/users' },
    { method: 'GET', path: '/api/admin/accts' },
    { method: 'GET', path: '/api/admin/txns' },
    { method: 'GET', path: '/api/admin/monitoring' },
    { method: 'GET', path: '/api/admin/analytics' },
    { method: 'POST', path: '/api/admin/monitoring/test-alert', body: {} },
    { method: 'PUT', path: '/api/admin/exchange-rate', body: { exchange_rate: '1500' } },
  ];

  for (const route of adminRoutes) {
    const res = await fetch(`${baseUrl}${route.path}`, {
      method: route.method,
      headers: {
        Authorization: `Bearer ${customerAToken}`,
        'Content-Type': 'application/json',
      },
      body: route.body ? JSON.stringify(route.body) : undefined,
    });
    assert.equal(res.status, 403, `Expected 403 Forbidden for customer accessing ${route.method} ${route.path}, got ${res.status}`);
  }
});

test('Tampered JWT tokens are rejected with 403', async () => {
  const forgedToken = jwt.sign(
    { id: 1, email: 'attacker@example.com', role: 'super_admin', name: 'Forged Admin' },
    'wrong-secret-key',
    { expiresIn: '1h' }
  );

  const res = await fetch(`${baseUrl}/api/admin/orders`, {
    headers: { Authorization: `Bearer ${forgedToken}` },
  });
  assert.equal(res.status, 403);
});

test('Google OAuth enforces exact redirect URIs and validates state parameter', async () => {
  const allowlist: string[] = serverMod.getAllowedOAuthRedirectUris();
  assert.ok(Array.isArray(allowlist) && allowlist.length > 0);
  for (const uri of allowlist) {
    assert.equal(uri.includes('*'), false, `Redirect URI must not contain wildcards: ${uri}`);
    assert.ok(uri.endsWith('/api/auth/google/callback'), `Unexpected callback path in ${uri}`);
  }

  // Missing state parameter -> rejected before code exchange
  const missingStateRes = await fetch(`${baseUrl}/api/auth/google/callback?code=fake_code`);
  assert.ok(missingStateRes.status === 400 || missingStateRes.status === 500 || missingStateRes.status === 403);

  // Forged state parameter -> rejected with 400/403 (never 200)
  const forgedStateRes = await fetch(`${baseUrl}/api/auth/google/callback?code=fake_code&state=forged_state_value`);
  assert.notEqual(forgedStateRes.status, 200);
});

test('Form validation rejects typo emails and spam honeypot submissions', async () => {
  assert.equal(serverMod.isValidEmail('valid.customer@gmail.com'), true);
  assert.equal(serverMod.isValidEmail('typo@gmial.com'), false);
  assert.equal(serverMod.isValidEmail('invalid-email'), false);

  const typoNewsletter = await fetch(`${baseUrl}/api/newsletter`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'customer@gmial.com' }),
  });
  assert.equal(typoNewsletter.status, 400);

  const spamNewsletter = await fetch(`${baseUrl}/api/newsletter`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'bot@example.com', website: 'http://spam-bot.example' }),
  });
  assert.equal(spamNewsletter.status, 400);

  const spamRegister = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'bot@example.com',
      password: 'Password123',
      name: 'Bot User',
      website: 'filled-by-bot',
    }),
  });
  assert.equal(spamRegister.status, 400);
});

test('Webhook URL validation blocks private networks and non-HTTPS targets', () => {
  assert.equal(serverMod.isSafeWebhookUrl('https://hooks.example.com/alerts'), true);
  assert.equal(serverMod.isSafeWebhookUrl('http://hooks.example.com/alerts'), false);
  assert.equal(serverMod.isSafeWebhookUrl('https://localhost/alerts'), false);
  assert.equal(serverMod.isSafeWebhookUrl('https://127.0.0.1/alerts'), false);
  assert.equal(serverMod.isSafeWebhookUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(serverMod.isSafeWebhookUrl('https://192.168.1.50/alerts'), false);
  assert.equal(serverMod.isSafeWebhookUrl('https://10.0.0.5/alerts'), false);
});

test('Socket.IO rooms strictly isolate customer A, customer B, and admin traffic', async () => {
  const tokenA = signUserToken({ id: 101, email: 'a@example.com', role: 'customer', name: 'User A' });
  const tokenB = signUserToken({ id: 202, email: 'b@example.com', role: 'customer', name: 'User B' });

  const connectClient = (token?: string): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const client = createClient(baseUrl, {
        transports: ['websocket'],
        auth: token ? { token } : undefined,
      });
      const timer = setTimeout(() => {
        client.close();
        reject(new Error('Socket connect timeout'));
      }, 4000);
      client.on('connect', () => {
        clearTimeout(timer);
        resolve(client);
      });
      client.on('connect_error', (err) => {
        clearTimeout(timer);
        client.close();
        reject(err);
      });
    });

  const clientA = await connectClient(tokenA);
  const clientB = await connectClient(tokenB);
  const clientAnon = await connectClient();

  const receivedA: string[] = [];
  const receivedB: string[] = [];
  const receivedAnon: string[] = [];

  for (const evt of ['orderStatusUpdate', 'orderAdded', 'monitoringAlert', 'deliveryStatusUpdate']) {
    clientA.on(evt, () => receivedA.push(evt));
    clientB.on(evt, () => receivedB.push(evt));
    clientAnon.on(evt, () => receivedAnon.push(evt));
  }

  // Emit admin-only event + customer A private order update
  serverMod.io.to('admin_room').emit('orderAdded', { orderId: 999, total: 50000 });
  serverMod.io.to('admin_room').emit('monitoringAlert', { id: 'a1', level: 'warning' });
  serverMod.io.to('user_101').emit('orderStatusUpdate', { orderId: 501, status: 'Processing' });

  await new Promise((r) => setTimeout(r, 250));

  clientA.close();
  clientB.close();
  clientAnon.close();

  assert.deepEqual(receivedA, ['orderStatusUpdate'], 'Customer A should only receive user_101 private event');
  assert.deepEqual(receivedB, [], 'Customer B must NOT receive Customer A or admin events');
  assert.deepEqual(receivedAnon, [], 'Anonymous client must NOT receive Customer A or admin events');
});

test('Static audit verifies data isolation queries, no hardcoded secrets, and clean UI/SEO files', () => {
  const serverSource = fs.readFileSync(path.join(process.cwd(), 'api/server.ts'), 'utf8');
  const viteSource = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');

  // Orders endpoint isolates customer queries by authenticated JWT user_id
  assert.ok(serverSource.includes('WHERE o.user_id = ${req.user.id}'));
  // Server-authoritative pricing helper exists
  assert.ok(serverSource.includes('resolveAuthoritativeOrderItems'));
  // Hardcoded fallback secrets removed
  assert.equal(serverSource.includes('zenith-secret-key-2026'), false);
  assert.equal(serverSource.includes('admin123'), false);
  // Gemini key is never exposed in Vite client bundle
  assert.equal(viteSource.includes('GEMINI_API_KEY'), false);

  // SEO and runbook files exist
  assert.equal(fs.existsSync(path.join(process.cwd(), 'public/robots.txt')), true);
  assert.equal(fs.existsSync(path.join(process.cwd(), 'public/sitemap.xml')), true);
  assert.equal(fs.existsSync(path.join(process.cwd(), 'RUNBOOK.md')), true);
});

test('Every catalog category has at least 20 unique valid items and fallback endpoints serve them', async () => {
  const catalog: Record<string, any[]> = serverMod.REAL_PRODUCTS;
  const categories = Object.keys(catalog);
  assert.ok(categories.length >= 20, `Expected full category catalog, got ${categories.length}`);

  for (const cat of categories) {
    const items = catalog[cat];
    assert.ok(items.length >= 20, `Category "${cat}" has only ${items.length} items (expected >= 20)`);
    const names = new Set<string>();
    for (const item of items) {
      assert.ok(typeof item.name === 'string' && item.name.trim().length > 0, `Invalid item name in "${cat}"`);
      assert.ok(typeof item.price === 'number' && item.price > 0, `Invalid price for "${item.name}" in "${cat}"`);
      assert.ok(typeof item.image === 'string' && item.image.startsWith('https://'), `Invalid image URL for "${item.name}"`);
      const lower = item.name.toLowerCase();
      assert.equal(names.has(lower), false, `Duplicate item "${item.name}" found in category "${cat}"`);
      names.add(lower);
    }
  }

  const deptsRes = await fetch(`${baseUrl}/api/departments`);
  assert.equal(deptsRes.status, 200);
  const depts = await deptsRes.json();
  for (const cat of categories) {
    assert.ok(depts.includes(cat), `Fallback /api/departments missing category "${cat}"`);
  }

  const prodsRes = await fetch(`${baseUrl}/api/products`);
  assert.equal(prodsRes.status, 200);
  const prods = await prodsRes.json();
  const countsByDept = new Map<string, number>();
  for (const p of prods) {
    countsByDept.set(p.department, (countsByDept.get(p.department) || 0) + 1);
  }
  for (const cat of categories) {
    assert.ok((countsByDept.get(cat) || 0) >= 20, `/api/products category "${cat}" returned fewer than 20 items`);
  }
});

test('Database reset endpoint enforces super_admin auth and password verification', async () => {
  const unauthReset = await fetch(`${baseUrl}/api/init-db?reset=true`, { method: 'POST' });
  assert.ok(unauthReset.status === 401 || unauthReset.status === 503);

  const adminSource = fs.readFileSync(path.join(process.cwd(), 'src/AdminDashboard.tsx'), 'utf8');
  assert.ok(adminSource.includes('Confirm Database Deletion'));
  assert.ok(adminSource.includes('reset-db-password'));

  const serverSource = fs.readFileSync(path.join(process.cwd(), 'api/server.ts'), 'utf8');
  const resetHandlerSlice = serverSource.slice(
    serverSource.indexOf("app.post('/api/init-db'"),
    serverSource.indexOf('async function logActivity')
  );
  assert.ok(resetHandlerSlice.includes('bcrypt.compare'));
  assert.ok(resetHandlerSlice.indexOf('bcrypt.compare') < resetHandlerSlice.indexOf('DROP TABLE IF EXISTS'));
});

