'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { pipeline } = require('node:stream/promises');

const APK_TYPE = 'application/vnd.android.package-archive';
const MAX_BYTES = 8 * 1024 ** 3;
const PUSH_TIMEOUT = 30 * 60 * 1000;
const INSTALL_TIMEOUT = 15 * 60 * 1000;

function apkError(err, upload) {
  const output = `${err.message}\n${err.stdout || ''}`;
  if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE|INSTALL_PARSE_FAILED_INCONSISTENT_CERTIFICATES|signatures? do not match/i.test(output)) {
    return 'Signature Android incompatible. Application existante conservée, aucune désinstallation.';
  }
  if (/INSTALL_FAILED_VERSION_DOWNGRADE/.test(output)) return 'Une version plus récente est déjà installée.';
  if (err.code === 'ENOSPC') return 'Espace insuffisant sur le PC pour le fichier temporaire.';
  if (/INSTALL_FAILED_INSUFFICIENT_STORAGE|No space left on device/.test(output)) return 'Espace insuffisant sur le casque.';
  if (/unauthorized/.test(output)) return 'Casque non autorisé : acceptez le débogage USB dans le casque.';
  if (/offline|device .*not found|no devices/i.test(output)) return 'Casque déconnecté ou hors ligne. Vérifiez USB ou Wi-Fi.';
  if (/timed out/.test(output)) return 'Délai ADB dépassé. Vérifiez le casque avant de réessayer.';
  const code = output.match(/\bINSTALL_(?:PARSE_)?FAILED_[A-Z_]+/);
  if (code) return `Installation refusée par Android : ${code[0]}`;
  return upload ? 'Transfert APK interrompu. Vérifiez ADB et l’espace libre.' : 'Installation non confirmée par ADB. Vérifiez le casque.';
}

function mountHeadsetApk(app, authenticate, checkAccess, adb) {
  const busy = new Set();
  function handler(upload) {
    return async (req, res) => {
      if (process.env.NO_ADB === '1') return res.status(503).json({ ok: false, error: 'ADB désactivé' });
      const serial = upload ? req.query.serial : req.body?.serial;
      if (typeof serial !== 'string' || !/^[a-zA-Z0-9_.:[\]-]{1,128}$/.test(serial) || serial.startsWith('-')) {
        return res.status(400).json({ ok: false, error: 'Casque non valide' });
      }
      const size = Number(req.get('content-length'));
      if (upload && !req.is(APK_TYPE)) return res.status(415).json({ ok: false, error: 'Fichier APK attendu' });
      if (upload && (!Number.isSafeInteger(size) || size < 4)) return res.status(400).json({ ok: false, error: 'Taille APK invalide' });
      if (upload && size > MAX_BYTES) return res.status(413).json({ ok: false, error: 'APK limité à 8 Gio' });
      const key = createHash('sha256').update(JSON.stringify([req.user.username, serial])).digest('hex');
      if (busy.has(key) || busy.size >= 8) return res.status(409).json({ ok: false, error: 'Transfert déjà en cours, veuillez réessayer' });
      busy.add(key);
      const remote = `/data/local/tmp/vhr-${key}.apk`;
      let tmp, partial, timer;
      // Les clients sans suivi (notamment les sessions distantes) gardent la réponse JSON.
      const stream = req.get('accept') === 'application/x-ndjson';
      function progress(stage, bytes) {
        if (!stream || res.destroyed || res.writableEnded) return;
        if (!res.headersSent) res.type('application/x-ndjson');
        res.write(JSON.stringify({ stage, bytes }) + '\n');
      }
      function finish(status, data) {
        if (res.destroyed) return;
        if (res.headersSent) return res.end(JSON.stringify(data) + '\n');
        return res.status(status).json(data);
      }
      async function reportPush() {
        const file = partial;
        try {
          const stat = await adb(serial, ['shell', 'stat', '-c', '%s', file], 5000);
          const bytes = Number(stat.stdout.trim());
          if (partial === file && Number.isSafeInteger(bytes) && bytes > 0 && bytes <= size) progress('push', bytes);
        } catch (err) {
          if (partial === file) console.warn('[headset-apk] suivi du transfert:', err.message);
        }
        if (partial === file && !res.destroyed) timer = setTimeout(reportPush, 2000);
      }
      try {
        res.setTimeout((upload ? PUSH_TIMEOUT : INSTALL_TIMEOUT) + 60000);
        const { stdout } = await adb(null, ['devices'], 10000);
        const device = stdout.split(/\r?\n/).map(line => line.trim().split(/\s+/)).find(([id]) => id === serial);
        if (device?.[1] !== 'device') {
          const error = device?.[1] === 'unauthorized' ? 'Acceptez l’autorisation de débogage USB dans le casque.' : 'Casque absent ou hors ligne. Vérifiez USB ou Wi-Fi.';
          return res.status(409).json({ ok: false, error });
        }
        if (upload) {
          tmp = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'vhr-apk-'));
          const local = path.join(tmp, 'upload.apk');
          await pipeline(req, fs.createWriteStream(local, { flags: 'wx', mode: 0o600 }));
          const f = await fs.promises.open(local, 'r');
          const magic = Buffer.alloc(4);
          try { await f.read(magic, 0, 4, 0); } finally { await f.close(); }
          if ((await fs.promises.stat(local)).size !== size || magic.readUInt32LE() !== 0x04034b50) {
            return res.status(400).json({ ok: false, error: 'Fichier incomplet ou format APK invalide' });
          }
          partial = `${remote}.${randomUUID()}.part`;
          progress('push', 0);
          if (stream) timer = setTimeout(reportPush, 2000);
          await adb(serial, ['push', local, partial], PUSH_TIMEOUT);
          const stat = await adb(serial, ['shell', 'stat', '-c', '%s', partial], 15000);
          if (Number(stat.stdout.trim()) !== size) return finish(502, { ok: false, error: 'Transfert incomplet sur le casque.' });
          await adb(serial, ['shell', 'mv', partial, remote], 15000);
          partial = null;
          return finish(200, { ok: true, bytes: size });
        }
        const listing = await adb(serial, ['shell', 'ls', '/data/local/tmp'], 15000);
        if (!listing.stdout.split(/\s+/).includes(path.posix.basename(remote))) {
          return res.status(409).json({ ok: false, error: 'Envoyez d’abord un APK sur ce casque' });
        }
        progress('install');
        const result = await adb(serial, ['shell', 'pm', 'install', '-r', remote], INSTALL_TIMEOUT);
        if (result.stdout.trim() !== 'Success' || /Failure|INSTALL_FAILED/.test(result.stderr)) {
          throw new Error(`${result.stdout}\n${result.stderr}`);
        }
        console.info('[headset-apk] pm install -r : Success');
        await adb(serial, ['shell', 'rm', '-f', remote], 15000)
          .catch(err => console.warn('[headset-apk] nettoyage après installation:', err.message));
        return finish(200, { ok: true, confirmed: true });
      } catch (err) {
        const error = apkError(err, upload);
        console.warn('[headset-apk]', error, err.message);
        return finish(502, { ok: false, error });
      } finally {
        clearTimeout(timer);
        const unfinished = partial;
        partial = null;
        busy.delete(key);
        try {
          if (unfinished) await adb(serial, ['shell', 'rm', '-f', unfinished], 10000);
        } catch (err) { console.warn('[headset-apk] nettoyage casque:', err.message); }
        if (tmp) await fs.promises.rm(tmp, { recursive: true, force: true }).catch(err => console.warn('[headset-apk] nettoyage PC:', err.message));
      }
    };
  }
  app.post('/api/upload-dev-game', authenticate, checkAccess, handler(true));
  app.post('/api/install-dev-game', authenticate, checkAccess, handler(false));
}
module.exports = { mountHeadsetApk, APK_TYPE };
