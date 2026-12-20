'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const express = require('express');
const access = require('../dist-client/services/account-access');
const { mountHeadsetApk, APK_TYPE } = require('../dist-client/services/headset-apk');

test('website and packaged desktop use identical customer validation and payment policies', () => {
  assert.equal(
    fs.readFileSync(path.join(__dirname, '..', 'dist-client', 'services', 'customer-policy.js'), 'utf8'),
    fs.readFileSync(path.join(__dirname, '..', 'services', 'customer-policy.js'), 'utf8')
  );
});

test('desktop subscriptions accept only current active or trialing entitlements', () => {
  const now = Date.parse('2026-10-25T12:00:00Z');
  for (const subscriptionStatus of ['active', 'trialing']) {
    assert.equal(access.subscriptionGrantsAccess({ subscriptionStatus }, now), true);
    assert.equal(access.subscriptionGrantsAccess({ subscriptionStatus, subscriptionExpiresAt: '2026-10-26' }, now), true);
    assert.equal(access.subscriptionGrantsAccess({ subscriptionStatus, subscriptionExpiresAt: '2026-10-24' }, now), false);
    assert.equal(access.subscriptionGrantsAccess({ subscriptionStatus, subscriptionExpiresAt: 'invalid' }, now), false);
  }
  for (const subscriptionStatus of ['past_due', 'unpaid', 'incomplete', 'incomplete_expired', 'canceled', 'cancelled', 'none']) {
    assert.equal(access.subscriptionGrantsAccess({ subscriptionStatus }, now), false);
  }
});

test('disabled desktop identities are recognized independently of token claims', () => {
  for (const user of [{ status: 'DISABLED' }, { status: 'deleted' }, { isDeleted: true },
    { isDisabled: true }, { disabledAt: '2026-10-25' }, { deletedAt: '2026-10-25' }]) {
    assert.equal(access.isDisabled(user), true);
  }
  assert.equal(access.isDisabled({ status: 'active' }), false);
});

async function apkServer(t, adb) {
  const app = express();
  app.use(express.json());
  mountHeadsetApk(app, (req, res, next) => {
    req.user = { username: 'fixture' };
    next();
  }, (_req, _res, next) => next(), adb);
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  return (route, body, type = 'application/json', accept = 'application/json') =>
    fetch(`http://127.0.0.1:${server.address().port}/api/${route}`, {
      method: 'POST', headers: { 'Content-Type': type, accept }, body
    });
}

test('APK upload checks the selected Wi-Fi target and remote size before pm install -r confirms success', async t => {
  const serial = '192.0.2.1:5555';
  const apk = Buffer.from('PK\x03\x04fixture');
  let remote, partial;
  const commands = [];
  const post = await apkServer(t, async (target, args) => {
    if (args[0] === 'devices') return { stdout: `USB\tdevice\n${serial}\tdevice\n` };
    commands.push([target, ...args]);
    if (args[0] === 'push') {
      assert.deepEqual(fs.readFileSync(args[1]), apk);
      partial = args[2];
    }
    if (args[1] === 'stat') return { stdout: String(apk.length) };
    if (args[1] === 'mv') remote = args[3];
    if (args[1] === 'ls') return { stdout: path.posix.basename(remote) };
    if (args[1] === 'pm') return { stdout: 'Success\r\n', stderr: '' };
    return { stdout: '' };
  });
  const stream = 'application/x-ndjson';
  const upload = await post(`upload-dev-game?serial=${encodeURIComponent(serial)}`, apk, APK_TYPE, stream);
  assert.deepEqual((await upload.text()).trim().split('\n').map(line => JSON.parse(line)), [
    { stage: 'push', bytes: 0 }, { ok: true, bytes: apk.length }
  ]);
  const install = await post('install-dev-game', JSON.stringify({ serial }), 'application/json', stream);
  assert.deepEqual((await install.text()).trim().split('\n').map(line => JSON.parse(line)), [
    { stage: 'install' }, { ok: true, confirmed: true }
  ]);
  assert.ok(commands.every(([id]) => id === serial));
  assert.deepEqual(commands.slice(1), [
    [serial, 'shell', 'stat', '-c', '%s', partial],
    [serial, 'shell', 'mv', partial, remote],
    [serial, 'shell', 'ls', '/data/local/tmp'],
    [serial, 'shell', 'pm', 'install', '-r', remote],
    [serial, 'shell', 'rm', '-f', remote]
  ]);
});

test('APK install never retries or uninstalls on signature conflict or missing ADB confirmation', async t => {
  const commands = [];
  let remote;
  const post = await apkServer(t, async (_serial, args) => {
    if (args[0] === 'devices') return { stdout: 'USB\tdevice\n' };
    if (args[1] === 'stat') return { stdout: '4' };
    if (args[1] === 'mv') remote = args[3];
    if (args[1] === 'ls') return { stdout: path.posix.basename(remote) };
    if (remote && args[1] !== 'mv') {
      commands.push(args);
      if (commands.length === 1) {
        throw Object.assign(new Error('adb exited with code 1'), { stdout: 'Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE]' });
      }
    }
    return { stdout: '' };
  });
  assert.equal((await post('upload-dev-game?serial=USB', 'PK\x03\x04', APK_TYPE)).status, 200);
  for (const message of [/Signature Android incompatible/, /non confirmée/]) {
    const install = await post('install-dev-game', JSON.stringify({ serial: 'USB' }));
    assert.equal(install.status, 502);
    assert.match((await install.json()).error, message);
  }
  assert.deepEqual(commands, Array(2).fill(['shell', 'pm', 'install', '-r', remote]));
});

test('APK upload rejects unauthorized devices and truncated transfers without targeting another headset', async t => {
  const commands = [];
  const post = await apkServer(t, async (serial, args) => {
    if (args[0] === 'devices') return { stdout: 'USB\tunauthorized\nOTHER\tdevice\n' };
    commands.push([serial, ...args]);
    return { stdout: '2' };
  });
  const denied = await post('upload-dev-game?serial=USB', 'PK\x03\x04', APK_TYPE);
  assert.equal(denied.status, 409);
  assert.match((await denied.json()).error, /débogage USB/);
  assert.equal(commands.length, 0);
  const partial = await post('upload-dev-game?serial=OTHER', 'PK\x03\x04', APK_TYPE);
  assert.equal(partial.status, 502);
  assert.match((await partial.json()).error, /incomplet/);
  assert.deepEqual(commands.at(-1), ['OTHER', 'shell', 'rm', '-f', commands[0][3]]);
  assert.equal(commands.length, 3);
});

test('installed SQLite adapter preserves credentials, identity, metadata and subscription references', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vhr-desktop-regression-'));
  const electron = path.resolve(__dirname, '..', 'dist-client', 'node_modules', 'electron', 'dist', 'electron.exe');
  try {
    const script = `
      const assert = require('node:assert/strict');
      const path = require('node:path');
      const adapter = require(${JSON.stringify(path.resolve(__dirname, '..', 'dist-client', 'db.js'))});
      const file = path.join(${JSON.stringify(dir)}, 'users.db');
      assert.equal(adapter.initSqlite(file), true);
      adapter.addOrUpdateUser({ username: 'Original', email: 'Mixed@Example.invalid',
        passwordHash: 'preserved-hash', role: 'user', isPrimary: true, status: 'disabled',
        emailVerified: false, demoStartDate: '2026-10-01', subscriptionExpiresAt: '2026-11-01' });
      const original = adapter.findUserByUsername('original');
      assert.equal(adapter.findUserByEmail('  mixed@example.INVALID ').id, original.id);
      adapter.addSubscription({ username: 'Original', stripeSubscriptionId: 'sub_fixture', status: 'active' });
      assert.equal(adapter.updateUserFields('Original', { username: 'Renamed', emailVerified: true }), true);
      const renamed = adapter.findUserByUsername('RENAMED');
      assert.equal(adapter.findUserByUsername('Original'), null);
      assert.equal(renamed.id, original.id);
      assert.equal(renamed.passwordHash, 'preserved-hash');
      assert.equal(renamed.status, 'disabled');
      assert.equal(renamed.isPrimary, true);
      assert.equal(renamed.emailVerified, 1);
      assert.equal(renamed.subscriptionExpiresAt, '2026-11-01');
      assert.equal(adapter.getAllUsers().length, 1);
      assert.equal(adapter.getAllSubscriptions()[0].username, 'Renamed');
      adapter.addOrUpdateUser({ username: 'Other', email: 'other@example.invalid' });
      assert.throws(() => adapter.updateUserFields('Renamed', { username: 'Other' }), /already exists/);
      assert.equal(adapter.findUserByUsername('Renamed').id, original.id);
      assert.equal(adapter.getAllSubscriptions()[0].username, 'Renamed');
      adapter.addOrUpdateUser({ username: 'Renamed', role: 'user' });
      assert.equal(adapter.findUserByUsername('Renamed').passwordHash, 'preserved-hash');
    `;
    const result = spawnSync(electron, ['-e', script], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8', timeout: 20000, windowsHide: true
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr || result.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
