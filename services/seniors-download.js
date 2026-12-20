'use strict';

const DOWNLOAD_ROUTE = '/download/vhr-seniors-pilotage';
const INSTALLER_NAME = 'VHR-Seniors-Pilotage-1.9.17-C-Setup-SIGNED.exe';
const INSTALLER_URL = `https://github.com/regatpeter-source/vhr-dashboard-site/releases/download/vhr-seniors-pilotage-1.9.17-c/${INSTALLER_NAME}`;

function installSeniorsDownloadRoute(app) {
  app.get(DOWNLOAD_ROUTE, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.redirect(302, INSTALLER_URL);
  });
}

module.exports = { installSeniorsDownloadRoute, DOWNLOAD_ROUTE, INSTALLER_NAME, INSTALLER_URL };
