// Launch Dashboard Script
// Now downloads the Windows installer for VHR Dashboard

const INSTALLER_URL = '/download/client-full';

function launchDashboard() {
    const btn = document.getElementById('launchBtn');
    const successMsg = document.getElementById('successMsg');

    btn.disabled = true;
    btn.classList.add('loading');
    btn.textContent = '⏳ Téléchargement...';
    successMsg.classList.remove('show');

    // Ouvre le téléchargement dans un nouvel onglet pour éviter les blocages navigateur
    window.open(INSTALLER_URL, '_blank');

    successMsg.classList.add('show');
    btn.textContent = '✓ Téléchargement lancé';

    setTimeout(() => {
        btn.disabled = false;
        btn.classList.remove('loading');
        btn.textContent = '🚀 Télécharger l\'installateur';
    }, 3000);
}

document.addEventListener('DOMContentLoaded', () => {
    const launchBtn = document.getElementById('launchBtn');
    if (launchBtn) {
        launchBtn.addEventListener('click', launchDashboard);
    }
});
