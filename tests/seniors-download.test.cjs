'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const { createRequire } = require('node:module');
const { installSeniorsDownloadRoute, DOWNLOAD_ROUTE, INSTALLER_URL } = require('../services/seniors-download');

const root = path.join(__dirname, '..');
const serverFile = path.join(root, 'server.js');
const source = fs.readFileSync(serverFile, 'utf8');
const verification = source.match(/function verifySessionToken\(token\) \{[\s\S]*?\n\}/)[0];
const authentication = source.slice(source.indexOf('async function authMiddleware('), source.indexOf('async function requireDashboardAccess('));
const accountSource = fs.readFileSync(path.join(root, 'public', 'js', 'account.js'), 'utf8');

test('Seniors download is public and independent of Render files and account state', async t => {
  const secret = crypto.randomBytes(32).toString('hex');
  const users = new Map([
    ['free', { username: 'free', role: 'user', subscriptionStatus: 'none', demoStartDate: '2020-01-01', emailVerified: true }],
    ['paid', { username: 'paid', role: 'user', subscriptionStatus: 'active', emailVerified: true }],
    ['disabled', { username: 'disabled', disabled: true }]
  ]);
  let accountLookups = 0;
  const authenticate = vm.runInNewContext(`${verification}\n${authentication}\nauthMiddleware`, {
    jwt, JWT_SECRET: secret, require: createRequire(serverFile), EFFECTIVE_ADMIN_ALLOWLIST: [],
    findUserByUsernameAsync: async username => {
      accountLookups++;
      return users.get(username);
    },
    isUsernameDeleted: username => username === 'deleted',
    isUserDeletedOrDisabled: user => user.disabled === true,
    elevateAdminIfAllowlisted: user => user,
    updateUserActivity: async () => {},
    console
  });
  const app = express();
  app.use(cookieParser());
  installSeniorsDownloadRoute(app);
  app.get('/existing-authenticated-route', authenticate, (req, res) => res.json({ username: req.user.username }));
  const listener = await new Promise(resolve => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
  t.after(() => new Promise(resolve => listener.close(resolve)));
  const base = `http://127.0.0.1:${listener.address().port}`;
  const token = (username, expiresIn = '5m') => jwt.sign({ username, role: 'user' }, secret, { expiresIn });
  const request = (route, value, extra = {}) => fetch(base + route, {
    redirect: 'manual', ...extra,
    headers: { ...(value ? { Cookie: `vhr_token=${value}` } : {}), ...extra.headers }
  });

  for (const [name, value] of [
    ['anonymous', null], ['free account', token('free')], ['paid account', token('paid')],
    ['expired session', token('free', -1)], ['invalid session', 'invalid'], ['deleted account', token('deleted')]
  ]) {
    await t.test(name + ' can download without authentication or a local installer', async () => {
      const response = await request(DOWNLOAD_ROUTE, value);
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('location'), INSTALLER_URL);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(response.headers.get('set-cookie'), null);
      assert.equal(accountLookups, 0);
    });
  }
  await t.test('anonymous HEAD and range requests point to the same durable asset', async () => {
    for (const options of [{ method: 'HEAD' }, { headers: { Range: 'bytes=0-7' } }]) {
      const response = await request(DOWNLOAD_ROUTE, null, options);
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('location'), INSTALLER_URL);
    }
  });
  await t.test('language and untrusted query parameters do not change the asset or forward tokens', async () => {
    const response = await request(DOWNLOAD_ROUTE + '?lang=en&token=synthetic-token&redirect=https://example.test/');
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), INSTALLER_URL);
    assert.equal(accountLookups, 0);
  });
  await t.test('authentication of existing Dashboard routes remains unchanged', async () => {
    for (const name of ['disabled', 'deleted']) {
      const response = await request('/existing-authenticated-route', token(name));
      assert.equal(response.status, 403);
      assert.equal((await response.json()).code, 'account_deleted');
    }
    const denied = await request('/existing-authenticated-route');
    assert.equal(denied.status, 401);
    assert.equal((await denied.json()).error, 'Token manquant');
    assert.equal((await request('/existing-authenticated-route', token('free'))).status, 200);
    assert.equal((await request('/existing-authenticated-route', token('free', -1))).status, 401);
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
