'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const { createRequire } = require('node:module');
const { installSeniorsDownloadRoute, DOWNLOAD_ROUTE, INSTALLER_NAME } = require('../services/seniors-download');

const root = path.join(__dirname, '..');
const serverFile = path.join(root, 'server.js');
const source = fs.readFileSync(serverFile, 'utf8');
const verification = source.match(/function verifySessionToken\(token\) \{[\s\S]*?\n\}/)[0];
const authentication = source.slice(source.indexOf('async function authMiddleware('), source.indexOf('async function requireDashboardAccess('));
const accountSource = fs.readFileSync(path.join(root, 'public', 'js', 'account.js'), 'utf8');

test('Seniors download uses existing sessions, admits free/paid users and never exposes the private file', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vhr-seniors-download-'));
  for (const name of ['public', 'site-vitrine', 'private-downloads']) fs.mkdirSync(path.join(directory, name));
  const installer = path.join(directory, 'private-downloads', INSTALLER_NAME);
  const bytes = Buffer.from('MZ - synthetic installer fixture, never a distributable binary');
  fs.writeFileSync(installer, bytes);
  const secret = crypto.randomBytes(32).toString('hex');
  const users = new Map([
    ['free', { username: 'free', role: 'user', subscriptionStatus: 'none', demoStartDate: '2020-01-01', emailVerified: true }],
    ['paid', { username: 'paid', role: 'user', subscriptionStatus: 'active', emailVerified: true }],
    ['disabled', { username: 'disabled', disabled: true }]
  ]);
  const logs = [];
  const authenticate = vm.runInNewContext(`${verification}\n${authentication}\nauthMiddleware`, {
    jwt, JWT_SECRET: secret, require: createRequire(serverFile), EFFECTIVE_ADMIN_ALLOWLIST: [],
    findUserByUsernameAsync: async username => users.get(username),
    isUsernameDeleted: username => username === 'deleted',
    isUserDeletedOrDisabled: user => user.disabled === true,
    elevateAdminIfAllowlisted: user => user,
    updateUserActivity: async () => {},
    console
  });
  const app = express();
  app.use(cookieParser());
  installSeniorsDownloadRoute(app, {
    root: directory, authenticate, installerPath: installer,
    logger: { error: (...values) => logs.push(values.join(' ')) }
  });
  app.get('/existing-authenticated-route', authenticate, (req, res) => res.json({ username: req.user.username }));
  app.use(express.static(path.join(directory, 'public')));
  const listener = await new Promise(resolve => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
  t.after(async () => {
    await new Promise(resolve => listener.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${listener.address().port}`;
  const token = (username, expiresIn = '5m') => jwt.sign({ username, role: 'user' }, secret, { expiresIn });
  const request = (route, value, extra = {}) => fetch(base + route, {
    redirect: 'manual', ...extra,
    headers: { ...(value ? { Cookie: `vhr_token=${value}` } : {}), ...extra.headers }
  });

  for (const [name, value] of [
    ['anonymous', null], ['expired', token('free', -1)], ['invalid', 'invalid'],
    ['unknown account', token('missing')]
  ]) {
    await t.test(name + ' is redirected to the existing account page', async () => {
      const response = await request(DOWNLOAD_ROUTE, value);
      assert.equal(response.status, 302);
      assert.match(response.headers.get('cache-control'), /private, no-store/);
      assert.equal(response.headers.get('content-disposition'), null);
      const location = new URL(response.headers.get('location'), base);
      assert.equal(location.pathname, '/site-vitrine/account.html');
      assert.equal(location.searchParams.get('redirect'), '/vhr-seniors#pilotage');
      assert.ok(!Buffer.from(await response.arrayBuffer()).equals(bytes));
    });
  }
  for (const name of ['free', 'paid']) {
    await t.test(name + ' account receives the exact attachment without a paid entitlement check', async () => {
      const response = await request(DOWNLOAD_ROUTE, token(name));
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-disposition'), new RegExp(`attachment; filename="${INSTALLER_NAME.replaceAll('.', '\\.')}"`));
      assert.equal(response.headers.get('content-type'), 'application/octet-stream');
      assert.match(response.headers.get('cache-control'), /private, no-store/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
    });
  }
  await t.test('direct files, HEAD and range requests cannot bypass authentication', async () => {
    for (const url of [`/private-downloads/${INSTALLER_NAME}`, `/vhr-seniors/${INSTALLER_NAME}`, `/assets/${INSTALLER_NAME}`]) {
      assert.equal((await request(url)).status, 404, url);
    }
    assert.equal((await request(DOWNLOAD_ROUTE, null, { method: 'HEAD' })).status, 302);
    assert.equal((await request(DOWNLOAD_ROUTE, null, { headers: { Range: 'bytes=0-7' } })).status, 302);
    const range = await request(DOWNLOAD_ROUTE, token('free'), { headers: { Range: 'bytes=0-7' } });
    assert.equal(range.status, 206);
    assert.deepEqual(Buffer.from(await range.arrayBuffer()), bytes.subarray(0, 8));
  });
  await t.test('disabled/deleted users remain denied, English returns to English, existing JSON auth is unchanged', async () => {
    for (const name of ['disabled', 'deleted']) {
      const response = await request(DOWNLOAD_ROUTE, token(name));
      assert.equal(response.status, 403);
      assert.equal((await response.json()).code, 'account_deleted');
    }
    const english = await request(DOWNLOAD_ROUTE + '?lang=en');
    assert.equal(new URL(english.headers.get('location'), base).searchParams.get('redirect'), '/vhr-seniors/en#control-centre');
    const denied = await request('/existing-authenticated-route');
    assert.equal(denied.status, 401);
    assert.equal((await denied.json()).error, 'Token manquant');
    assert.equal((await request('/existing-authenticated-route', token('free'))).status, 200);
  });
  await t.test('a missing installer fails explicitly after authentication, not as a successful download', async () => {
    fs.unlinkSync(installer);
    assert.equal((await request(DOWNLOAD_ROUTE)).status, 302);
    const missing = await request(DOWNLOAD_ROUTE, token('free'));
    assert.equal(missing.status, 503);
    assert.match(await missing.text(), /momentanément indisponible/);
    assert.match(logs.pop(), /Installer unavailable: ENOENT/);
  });
});

test('Seniors return paths do not leak tokens, registration preserves the return and verification remains required', async () => {
  for (const destination of ['/vhr-seniors#pilotage', '/vhr-seniors/en#control-centre', '/vhr-seniors']) {
    const elements = new Map();
    let submit;
    let defaultRedirects = 0;
    let verificationShown = false;
    let registration = { ok: true, autoLogin: true, token: 'synthetic-token' };
    const form = { addEventListener: (_event, handler) => { submit = handler; } };
    const element = id => {
      if (id === 'signupForm') return form;
      if (!elements.has(id)) elements.set(id, { value: id.includes('Password') ? 'synthetic-password' : 'fixture', hidden: true });
      return elements.get(id);
    };
    const context = {
      URL, URLSearchParams, console,
      document: { getElementById: element },
      window: { location: { origin: 'https://example.test', pathname: '/site-vitrine/account.html', search: '?redirect=' + encodeURIComponent(destination) } },
      getStoredToken: () => 'synthetic-token',
      saveAuthToken() {}, clearAuthToken() {},
      api: async route => route === '/api/register' ? registration : { ok: true },
      loadMe: async () => { throw new Error('Registration should return directly to the requested page.'); },
      renderVerificationPrompt: () => { verificationShown = true; },
      setTimeout: () => { defaultRedirects++; },
      alert: message => { throw new Error(message); }
    };
    vm.createContext(context);
    vm.runInContext(
      accountSource.slice(accountSource.indexOf('const redirectParam'), accountSource.indexOf('  function renderVerificationPrompt'))
      + '\n' + accountSource.slice(accountSource.indexOf('  const signupForm'), accountSource.indexOf('  if (logoutBtn)')),
      context
    );
    assert.equal(element('seniorsDownloadNotice').hidden, false);
    assert.equal(element('seniorsReturnLink').href, destination);
    await submit({ preventDefault() {} });
    assert.equal(context.window.location.href, destination);
    assert.equal(defaultRedirects, 0);

    context.window.location.href = '/site-vitrine/account.html';
    registration = { ok: true, verificationRequired: true, autoLogin: false };
    await submit({ preventDefault() {} });
    assert.equal(verificationShown, true);
    assert.equal(context.window.location.href, '/site-vitrine/account.html');
    assert.equal(defaultRedirects, 0);
  }
});
