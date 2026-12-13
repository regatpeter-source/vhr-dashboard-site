'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const DOWNLOAD_ROUTE = '/download/vhr-seniors-pilotage';
const INSTALLER_NAME = 'VHR-Seniors-Centre-Pilotage-Setup-1.9.17.exe';

function installSeniorsDownloadRoute(app, { root, authenticate, installerPath, logger = console }) {
  const configuredPath = installerPath || process.env.VHR_SENIORS_INSTALLER_PATH
    || path.join(root, 'private-downloads', 'vhr-seniors', INSTALLER_NAME);

  app.get(DOWNLOAD_ROUTE, (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return authenticate(req, res, next, () => {
      const destination = req.query.lang === 'en' ? '/vhr-seniors/en#control-centre' : '/vhr-seniors#pilotage';
      res.redirect(302, '/site-vitrine/account.html?action=seniors_download&redirect=' + encodeURIComponent(destination));
    });
  }, async (_req, res) => {
    try {
      const file = await fs.realpath(configuredPath);
      for (const directory of ['public', 'assets', 'site-vitrine']) {
        let publicRoot = path.resolve(root, directory);
        try {
          publicRoot = await fs.realpath(publicRoot);
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
        const relative = path.relative(publicRoot, file);
        if (!relative || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep))) {
          throw new Error('The Seniors installer must be stored outside public directories.');
        }
      }
      const stat = await fs.stat(file);
      if (!stat.isFile() || stat.size === 0) throw new Error('The Seniors installer is missing or empty.');

      res.download(file, INSTALLER_NAME, {
        headers: {
          'Cache-Control': 'private, no-store',
          'Content-Type': 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff'
        }
      }, error => {
        if (!error) return;
        logger.error('[seniors-download] Transfer failed:', error.code || error.message);
        if (!res.headersSent) res.status(503).type('text/plain').send('Le téléchargement est momentanément indisponible. Merci de réessayer ou de contacter l’assistance.');
      });
    } catch (error) {
      logger.error('[seniors-download] Installer unavailable:', error.code || error.message);
      res.status(503).type('text/plain').send('Le téléchargement est momentanément indisponible. Merci de réessayer ou de contacter l’assistance.');
    }
  });
}

module.exports = { installSeniorsDownloadRoute, DOWNLOAD_ROUTE, INSTALLER_NAME };
