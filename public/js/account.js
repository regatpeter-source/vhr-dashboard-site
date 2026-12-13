// Account page client script (moved from inline to comply with CSP)
(function(){
    const OFFICIAL_HOSTS = ['www.vhr-dashboard-site.com', 'vhr-dashboard-site.com'];
    const BILLING_URL = 'https://www.vhr-dashboard-site.com/pricing.html#checkout';
    const PROD_API = 'https://www.vhr-dashboard-site.com';
      const API_BASE = window.location.origin;
    const AUTH_TOKEN_STORAGE_KEY = 'vhr_auth_token';
    const DEFAULT_DEMO_DAYS = 7;

  // --- Token bootstrap via querystring (to support redirection depuis le site https) ---
  const params = new URLSearchParams(window.location.search || '');
  const qsToken = params.get('token') || params.get('vhr_token');
  if (qsToken) {
    saveAuthToken(qsToken);
    // Nettoyer l'URL pour éviter de laisser le token dans l'historique
    try {
      params.delete('token');
      params.delete('vhr_token');
      const newQuery = params.toString();
      const cleanUrl = window.location.pathname + (newQuery ? '?' + newQuery : '') + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    } catch (e) {
      console.warn('[account] Impossible de nettoyer le token dans l’URL', e);
    }
  }

  function getStoredToken() {
    try {
      return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function saveAuthToken(token) {
    try {
      if (token && token.trim()) {
        localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token.trim());
        return token.trim();
      }
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    } catch (e) {}
    return '';
  }

  function clearAuthToken() {
    saveAuthToken('');
  }

  function isOfficialHost() {
    // Gardé pour la logique de facturation; n'affecte plus le routage API
    return OFFICIAL_HOSTS.includes(window.location.hostname);
  }
  // Toggle password visibility
  document.addEventListener('DOMContentLoaded', () => {
    const toggleButtons = document.querySelectorAll('.togglePassword');
    toggleButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = btn.getAttribute('data-target');
        const input = document.getElementById(targetId);
        if (input.type === 'password') {
          input.type = 'text';
          btn.textContent = 'Masquer';
          btn.title = 'Masquer le mot de passe';
        } else {
          input.type = 'password';
          btn.textContent = 'Afficher';
          btn.title = 'Afficher le mot de passe';
        }
      });
    });
  });

  async function api(path, opts = {}) {
    opts = Object.assign({ credentials: 'include' }, opts);
    const storedToken = getStoredToken();
    if (storedToken) {
      opts.headers = Object.assign({}, opts.headers || {}, { Authorization: 'Bearer ' + storedToken });
    }
    try { 
      const url = API_BASE + path;
      const res = await fetch(url, opts); 
      if (!res.ok) {
        console.warn(`[API ${url}] Response status: ${res.status}`);
      }
      const data = await res.json();
      return data;
    } catch(e){ 
      console.error(`[API ${path}] Error:`, e);
      return { ok: false, error: e.message }; 
    }
  }

  function toFriendlyError(input, fallback = 'Une erreur est survenue. Merci de réessayer.') {
    const text = typeof input === 'string' ? input.trim() : '';
    if (!text) return fallback;

    const technicalPattern = /smtp|nodemailer|credential|transporter|eauth|econn|dns|socket|timeout|configuration/i;
    if (technicalPattern.test(text)) {
      return 'Impossible d\'envoyer l\'email pour le moment. Merci de réessayer dans quelques minutes.';
    }

    return text;
  }

  const loginForm = document.getElementById('loginForm');
  const redirectParam = (() => {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const redir = params.get('redirect');
      // Accept only same-origin relative paths
      if (redir && redir.startsWith('/')) {
        const destination = new URL(redir, window.location.origin);
        if (destination.origin === window.location.origin) {
          return destination.pathname + destination.search + destination.hash;
        }
        console.warn('[redirect] Destination extérieure refusée');
      }
    } catch (e) {
      console.warn('[redirect] Destination invalide', e);
    }
    return null;
  })();
  const loggedInBox = document.getElementById('loggedInBox');
  const loggedOutBox = document.getElementById('loggedOutBox');
  const loginMessage = document.getElementById('loginMessage');
  const accountName = document.getElementById('accountName');
  const accountRole = document.getElementById('accountRole');
  const logoutBtn = document.getElementById('logoutBtn');
  const emailVerificationAlert = document.getElementById('emailVerificationAlert');
  const resendVerificationFromBanner = document.getElementById('resendVerificationFromBanner');
  const verificationBannerMessage = document.getElementById('verificationBannerMessage');
  const trialStatusSection = document.getElementById('trialStatusSection');
  const trialStatusContent = document.getElementById('trialStatusContent');
  let pendingVerificationEmail = '';
  let hasRedirected = false;
  let currentUser = null;
  const seniorsReturn = /^\/vhr-seniors(?:\/en)?(?:[?#]|$)/.test(redirectParam || '');
  if (seniorsReturn) {
    const notice = document.getElementById('seniorsDownloadNotice');
    const link = document.getElementById('seniorsReturnLink');
    if (notice) notice.hidden = false;
    if (link) link.href = redirectParam;
  }

  function safeRedirect(target) {
    if (hasRedirected) return;
    // Éviter les boucles si déjà sur la page cible
    if (target && window.location.pathname !== target) {
      // Injecter le token dans l'URL de redirection si disponible pour le transfert vers localhost/LAN
      const token = getStoredToken();
      let url = target;
      if (token && !seniorsReturn) {
        try {
          const u = new URL(target, window.location.origin);
          if (!u.searchParams.get('token') && !u.searchParams.get('vhr_token')) {
            u.searchParams.set('token', token);
          }
          url = u.pathname + (u.search ? u.search : '') + (u.hash || '');
        } catch (e) {
          console.warn('[redirect] Impossible d’attacher le token au redirect', e);
        }
      }
      hasRedirected = true;
      window.location.href = url;
    }
  }

  function renderVerificationPrompt(emailHint, { emailSent = true } = {}) {
    const guessedEmail = (emailHint || pendingVerificationEmail || document.getElementById('signupEmail')?.value || '').trim();
    pendingVerificationEmail = guessedEmail;
    if (!loginMessage) return;

    loginMessage.innerHTML = `
      <div style="background:#fff4e5;border-left:4px solid #f5a524;padding:12px;border-radius:6px;">
        <strong>Confirmez votre email${guessedEmail ? ' : ' + guessedEmail : ''}</strong>
        <p style="margin:6px 0 8px;">${emailSent ? 'Vérifiez votre boîte de réception et cliquez sur le lien de validation.' : 'Votre compte est créé, mais l’email n’a pas pu être envoyé. Vous pouvez réessayer ci-dessous.'}</p>
        <button id="resendVerificationBtn" class="cta-secondary">Renvoyer l'email</button>
      </div>`;

    const resendBtn = document.getElementById('resendVerificationBtn');
    if (resendBtn) {
      resendBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        await resendVerification(undefined, loginMessage);
      });
    }
  }

  async function resendVerification(emailOverride, messageTarget) {
    let targetEmail = (emailOverride || pendingVerificationEmail || document.getElementById('signupEmail')?.value || document.getElementById('profileEmail')?.value || '').trim();
    if (!targetEmail) {
      targetEmail = prompt('Indiquez votre email d\'inscription pour renvoyer la vérification :') || '';
      targetEmail = targetEmail.trim();
    }
    if (!targetEmail) {
      if (messageTarget) messageTarget.textContent = 'Email requis pour renvoyer la vérification';
      return;
    }

    pendingVerificationEmail = targetEmail;
    const res = await api('/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: targetEmail })
    });

    const ok = res && res.ok;
    const apiError = toFriendlyError((res && res.error) || '');
    const msg = ok
      ? `Email de vérification renvoyé à ${targetEmail}`
      : `Erreur: ${apiError || 'Impossible d\'envoyer l\'email'}`;
    if (messageTarget) messageTarget.textContent = msg;
    if (verificationBannerMessage) verificationBannerMessage.textContent = msg;
    loginMessage.textContent = msg;
    return res;
  }

  function toggleEmailVerificationBanner(user) {
    if (!emailVerificationAlert) return;
    const verified = user && (user.emailVerified === true || user.emailVerified === 1);
    if (!user || verified) {
      emailVerificationAlert.style.display = 'none';
      if (verificationBannerMessage) verificationBannerMessage.textContent = '';
      return;
    }
    pendingVerificationEmail = user.email || pendingVerificationEmail;
    emailVerificationAlert.style.display = 'block';
  }

  if (resendVerificationFromBanner) {
    resendVerificationFromBanner.addEventListener('click', async (e) => {
      e.preventDefault();
      await resendVerification(currentUser?.email || pendingVerificationEmail || undefined, verificationBannerMessage);
    });
  }

  async function redirectIfAuthenticated() {
    if (!redirectParam || hasRedirected) return;
    try {
      const res = await api('/api/check-auth');
      if (res && res.ok && res.authenticated) {
        safeRedirect(redirectParam);
      }
    } catch (e) {
      console.warn('[redirect] check-auth failed, staying on account page');
    }
  }

  function setToken(t) { /* no-op: httpOnly cookie is used */ }
  function getToken() { return null; }

  async function loadMe() {
    try {
      const res = await api('/api/me');
      if (!res || !res.ok) { showLoggedOut(); return; }
      showLoggedIn(res.user);
      loadSubscription();
      loadBilling();
      loadTrialStatus();
      // Si l'utilisateur est déjà connecté et qu'une redirection est demandée, l'appliquer immédiatement
      if (redirectParam) {
        safeRedirect(redirectParam);
      }
    } catch (e) { showLoggedOut(); }
  }

  function showLoggedIn(user) {
    currentUser = user || null;
    pendingVerificationEmail = (user && user.email) || pendingVerificationEmail;
    loggedOutBox.style.display = 'none';
    loggedInBox.style.display = 'block';
    accountName.textContent = user.username || '(inconnu)';
    accountRole.textContent = user.role || '(-- )';
    // populate forms
    document.getElementById('profileUsername').value = user.username || '';
    document.getElementById('profileEmail').value = user.email || '';
    if (trialStatusSection) trialStatusSection.style.display = 'block';
    toggleEmailVerificationBanner(user);
  }
  function showLoggedOut() {
    currentUser = null;
    pendingVerificationEmail = '';
    clearAuthToken();
    loggedOutBox.style.display = 'block';
    loggedInBox.style.display = 'none';
    if (trialStatusContent) trialStatusContent.innerHTML = '<p>Connectez-vous pour suivre votre essai gratuit.</p>';
    if (trialStatusSection) trialStatusSection.style.display = 'none';
  }

  let loginInProgress = false;
  if (loginForm) loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (loginInProgress) return;
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    
    if (!username || !password) {
      loginMessage.textContent = 'Erreur: Veuillez remplir tous les champs';
      return;
    }
    
    loginInProgress = true;
    const submitButton = loginForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    loginMessage.textContent = 'Connexion en cours...';
    console.log('[LOGIN] Attempting login for:', username);
    
    try {
      const res = await api('/api/login', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ username, password }) 
      });
      
      if (res && res.ok) { 
        if (res.token) saveAuthToken(res.token);
        loginMessage.textContent = 'Connexion réussie ✓'; 
        await new Promise(r => setTimeout(r, 500));
        // Redirection immédiate si demandée, même avant le rafraîchissement du profil
        if (redirectParam) {
          safeRedirect(redirectParam);
        }
        await loadMe(); 
        // Rediriger vers la cible si fournie (ex: retour vers le dashboard)
        if (redirectParam) {
          safeRedirect(redirectParam);
          return;
        }
      } else { 
        if (res && res.code === 'email_not_verified') {
          clearAuthToken();
          await api('/api/logout', { method: 'POST' });
          renderVerificationPrompt(res.email);
        } else if (res && res.code === 'secondary_electron_only') {
          loginMessage.textContent = 'Compte secondaire non autorisé sur le site vitrine.';
        } else {
          const errorMsg = toFriendlyError(res && res.error, 'Erreur inconnue');
          console.error('[LOGIN] Error:', errorMsg);
          loginMessage.textContent = 'Erreur: ' + errorMsg; 
        }
      }
    } catch (err) {
      console.error('[LOGIN] Exception:', err);
      loginMessage.textContent = 'Erreur: ' + toFriendlyError(err && err.message, 'Erreur réseau');
    } finally {
      loginInProgress = false;
      if (submitButton) submitButton.disabled = false;
    }
  });

  const signupForm = document.getElementById('signupForm');
  if (signupForm) signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('signupUsername').value;
    const email = document.getElementById('signupEmail').value;
    const p1 = document.getElementById('signupPassword').value;
    const p2 = document.getElementById('signupPasswordConfirm').value;
    if (!username || !p1) return alert('Nom d\'utilisateur et mot de passe requis');
    if (p1 !== p2) return alert('Les mots de passe ne correspondent pas');
    loginMessage.textContent = 'Création du compte...';
    const res = await api('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: p1, email }) });
    if (res && res.ok) { 
      if (res.token) saveAuthToken(res.token);
      if (res.verificationRequired && !res.autoLogin) {
        clearAuthToken();
        await api('/api/logout', { method: 'POST' });
        pendingVerificationEmail = email;
        renderVerificationPrompt(email, { emailSent: res.verificationEmailSent !== false });
        return;
      }
      loginMessage.textContent = 'Compte créé ✓ Vous êtes connecté(e).'; 
      if (redirectParam) {
        safeRedirect(redirectParam);
        return;
      }
      await loadMe(); 
      // Pour les admins éventuels, rediriger vers l’admin; sinon rester dans l’espace compte sécurisé
      const role = (res.user && res.user.role) || res.role || res.userRole || 'user';
      setTimeout(() => {
        if (role === 'admin') {
          window.location.href = '/admin-dashboard.html';
        } else {
          window.location.href = '/account.html?action=welcome';
        }
      }, 1200);
    }
    else if (res && res.code === 'email_verification_pending') {
      renderVerificationPrompt(email, { emailSent: true });
    } else { loginMessage.textContent = 'Erreur: ' + toFriendlyError(res && res.error, 'Erreur inconnue'); }
  });

  if (logoutBtn) logoutBtn.addEventListener('click', async () => { setToken(null); await api('/api/logout', { method: 'POST' }); showLoggedOut(); });

  // Profile update
  if (logoutBtn) logoutBtn.addEventListener('click', async () => { clearAuthToken(); setToken(null); await api('/api/logout', { method: 'POST' }); showLoggedOut(); });
  const passwordForm = document.getElementById('passwordForm');
  if (profileForm) profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('profileUsername').value;
    const email = document.getElementById('profileEmail').value;
    const res = await api('/api/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, email }) });
    const msg = document.getElementById('profileMessage');
    if (res && res.ok) { msg.textContent = 'Profil mis à jour'; await loadMe(); } else { msg.textContent = 'Erreur: ' + (res && res.error ? res.error : 'inconnue'); }
  });
  if (passwordForm) passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const oldPassword = document.getElementById('oldPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const res = await api('/api/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oldPassword, newPassword }) });
    const msg = document.getElementById('passwordMessage');
    if (res && res.ok) { msg.textContent = 'Mot de passe changé'; } else { msg.textContent = 'Erreur: ' + (res && res.error ? res.error : 'inconnue'); }
  });

  // Billing section
  async function loadBilling(){
    try {
      // Si hors domaine officiel, proposer un lien vers la page billing officielle plutôt que d'appeler l'API locale
      if (!isOfficialHost()) {
        const box = document.getElementById('billingBox');
        box.innerHTML = `
          <h3>Factures & Paiements</h3>
          <p>Pour consulter vos factures et gérer vos moyens de paiement, rendez-vous sur la page sécurisée :</p>
          <p><a class="cta" href="${BILLING_URL}" target="_blank" rel="noopener">Gérer ma facturation</a></p>
        `;
        return;
      }

      const r = await api('/api/billing/invoices');
      const invoices = (r && r.invoices) || [];
      const box = document.getElementById('billingBox');
      
      let html = '<h3>Factures</h3>';
      
      if (invoices.length === 0) {
        html += '<p>Aucune facture pour le moment.</p>';
      } else {
        html += '<ul style="list-style: none; padding: 0;">';
        invoices.forEach(inv => {
          const date = new Date(inv.created * 1000).toLocaleDateString('fr-FR');
          const amount = inv.amount_paid ? (inv.amount_paid / 100) : (inv.amount_due / 100);
          const currency = inv.currency ? inv.currency.toUpperCase() : 'EUR';
          const status = inv.status || 'unknown';
          const statusColor = status === 'paid' ? '#4CAF50' : '#ff9800';
          
          html += `<li style="padding: 12px; margin: 8px 0; background: white; border-left: 4px solid ${statusColor}; border-radius: 4px;">
            <strong>Facture #${inv.number || inv.id}</strong> - ${date}<br>
            Montant: ${amount} ${currency} <span style="color: ${statusColor}; font-weight: bold;">(${status})</span>
            ${inv.hosted_invoice_url ? `<br><a href="${inv.hosted_invoice_url}" target="_blank" style="color: #2196F3; text-decoration: none;">Voir la facture →</a>` : ''}
          </li>`;
        });
        html += '</ul>';
      }

      // Ajouter un bouton vers le portail de facturation (Stripe Customer Portal)
      html += `<p><button id="billingPortalBtn" class="cta-secondary">Gérer paiements / moyens de paiement</button></p>`;
      
      box.innerHTML = html;

      const portalBtn = document.getElementById('billingPortalBtn');
      if (portalBtn) {
        portalBtn.addEventListener('click', async (e) => {
          e.preventDefault();
          portalBtn.disabled = true;
          portalBtn.textContent = 'Ouverture du portail...';
          const res = await api('/api/billing/portal', { method: 'POST' });
          portalBtn.disabled = false;
          portalBtn.textContent = 'Gérer paiements / moyens de paiement';
          if (res && res.ok && res.url) {
            window.open(res.url, '_blank');
          } else {
            alert('Erreur lors de l\'ouverture du portail de facturation');
          }
        });
      }
    } catch(e) {
      console.error('[Billing] Error loading invoices:', e);
      const box = document.getElementById('billingBox');
      box.innerHTML = '<h3>Factures</h3><p>Erreur lors du chargement des factures</p>';
    }
  }

  // Load subscription info
  async function loadSubscription() {
    try {
      const subscriptionContent = document.getElementById('subscriptionContent');
      if (!subscriptionContent) {
        console.warn('[loadSubscription] subscriptionContent introuvable dans le DOM');
        return;
      }
      // Si hors domaine officiel, rediriger l'utilisateur vers la page billing du site vitrine
      if (!isOfficialHost()) {
        subscriptionContent.innerHTML = `
          <p>Pour gérer votre abonnement, annuler ou mettre à jour vos moyens de paiement, utilisez la page sécurisée :</n>
          <p><a class="cta" href="${BILLING_URL}" target="_blank" rel="noopener">Gérer mon abonnement</a></p>
        `;
        return;
      }

      const res = await api('/api/subscriptions/my-subscription');
      if (!res || !res.ok) {
        subscriptionContent.innerHTML = '<p>Pas d\'abonnement actif actuellement.</p>';
        return;
      }
      
      const sub = res.subscription || {};

      const normalizedStatus = String(sub.status || '').trim().toLowerCase();
      const inactiveStatuses = ['canceled', 'cancelled', 'refunded', 'inactive', 'expired'];
      const statusOk = ['active', 'trialing'].includes(normalizedStatus);
      const isActive = Boolean(sub.isActive !== false && statusOk) && !inactiveStatuses.includes(normalizedStatus);

      if (!isActive) {
        let trialHtml = ['past_due', 'unpaid', 'incomplete', 'incomplete_expired'].includes(normalizedStatus)
          ? '<p>Accès suspendu : le paiement de l’abonnement n’est pas actif. Aucune période de grâce n’est configurée.</p>'
          : '<p>Pas d\'abonnement actif actuellement.</p>';
        try {
          const demoRes = await api('/api/demo/status');
          if (demoRes && demoRes.ok && demoRes.demo) {
            const demoEnd = demoRes.demo.demoEndDate || demoRes.demo.expirationDate || null;
            const endLabel = demoEnd ? new Date(demoEnd).toLocaleDateString('fr-FR') : '—';
            trialHtml = `
              <div style="background: white; padding: 12px; border-radius: 4px; margin-bottom: 12px;">
                <p><strong>Plan:</strong> Sans abonnement</p>
                <p><strong>Statut:</strong> Inactif</p>
                <p><strong>Fin de l'essai prévue le:</strong> ${endLabel}</p>
              </div>
            `;
          }
        } catch (e) {}
        subscriptionContent.innerHTML = trialHtml;
        return;
      }

      if (trialStatusSection) trialStatusSection.style.display = 'none';
      
      const planName = sub.currentPlan ? sub.currentPlan.name : 'Abonnement actif';
      const planPrice = sub.currentPlan?.price;
      const priceLine = typeof planPrice === 'number' && Number.isFinite(planPrice)
        ? `<p><strong>Tarif:</strong> ${planPrice.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € TTC/${sub.currentPlan.billingPeriod === 'year' ? 'an' : 'mois'}</p>`
        : '';
      const startDate = sub.startDate ? new Date(sub.startDate).toLocaleDateString('fr-FR') : '—';
      const renewalDateSource = sub.nextBillingDate || sub.endDate || null;
      const endDate = renewalDateSource ? new Date(renewalDateSource).toLocaleDateString('fr-FR') : '—';
      const rawDaysUntilRenewal = sub.daysUntilRenewal;
      const hasNumericDaysUntilRenewal = rawDaysUntilRenewal !== null
        && rawDaysUntilRenewal !== undefined
        && rawDaysUntilRenewal !== ''
        && Number.isFinite(Number(rawDaysUntilRenewal));
      const daysLeftValue = hasNumericDaysUntilRenewal ? Number(rawDaysUntilRenewal) : null;
      const statusColor = daysLeftValue == null
        ? '#4CAF50'
        : (daysLeftValue > 14 ? '#4CAF50' : daysLeftValue > 0 ? '#ff9800' : '#dc2626');
      const daysLeftLine = daysLeftValue == null
        ? ''
        : `<p><strong>Jours restants:</strong> <span style="color: ${statusColor}; font-weight: bold;">${daysLeftValue} jours</span></p>`;
      
      const cancelNotice = sub.cancelAtPeriodEnd
        ? `<p role="status">Résiliation programmée à la fin de la période. L’accès reste disponible jusqu’au ${endDate}.</p>`
        : `<div id="cancelSubscriptionBox" style="margin-top: 12px;">
          <button id="cancelSubscriptionBtn" class="cta-secondary" style="background-color: #ff9800; color: white; padding: 10px 16px; border: none; border-radius: 4px; cursor: pointer;">Annuler mon abonnement</button>
          <div id="cancelSubscriptionMessage" style="margin-top: 12px;"></div>
        </div>`;
      let html = `
        <div style="background: white; padding: 12px; border-radius: 4px; margin-bottom: 12px;">
          <p><strong>Plan actuel:</strong> ${planName}</p>
          ${priceLine}
          <p><strong>Début:</strong> ${startDate}</p>
          <p><strong>Renouvellement:</strong> ${endDate}</p>
          ${daysLeftLine}
        </div>
        ${cancelNotice}
      `;
      subscriptionContent.innerHTML = html;
      
      // Attach cancel button handler
      const cancelBtn = document.getElementById('cancelSubscriptionBtn');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', async (e) => {
          e.preventDefault();
          
          if (!confirm('Êtes-vous sûr de vouloir annuler votre abonnement?\n\nVous conserverez l\'accès jusqu\'à la date de renouvellement.')) {
            return;
          }
          
          const msgDiv = document.getElementById('cancelSubscriptionMessage');
          msgDiv.textContent = 'Annulation en cours...';
          msgDiv.style.color = '#ff9800';
          
          try {
            const cancelRes = await api('/api/subscriptions/cancel', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });
            
            if (cancelRes && cancelRes.ok) {
              const accessUntil = cancelRes.accessUntil
                ? new Date(cancelRes.accessUntil).toLocaleDateString('fr-FR')
                : 'la fin de la période en cours';
              msgDiv.textContent = `✓ Résiliation programmée. Votre accès reste actif jusqu’au ${accessUntil}.`;
              msgDiv.style.color = '#4CAF50';
              document.getElementById('cancelSubscriptionBtn').disabled = true;
              document.getElementById('cancelSubscriptionBtn').style.opacity = '0.5';
              setTimeout(() => { loadSubscription(); }, 2000);
            } else {
              msgDiv.textContent = 'Erreur: ' + (cancelRes && cancelRes.error ? cancelRes.error : 'Impossible d\'annuler l\'abonnement');
              msgDiv.style.color = '#d32f2f';
            }
          } catch (err) {
            msgDiv.textContent = 'Erreur: ' + err.message;
            msgDiv.style.color = '#d32f2f';
          }
        });
      }
    } catch (e) {
      console.error('[loadSubscription] error:', e);
      const subscriptionContent = document.getElementById('subscriptionContent');
      if (subscriptionContent) {
        subscriptionContent.innerHTML = '<p>Erreur lors du chargement de l\'abonnement.</p>';
      }
    }
  }

  function normalizeDemoStatus(payload) {
    if (!payload || typeof payload !== 'object') return null;
    const info = { ...payload };
    const totalDays = Number(info.totalDays) || DEFAULT_DEMO_DAYS;
    const remainingDays = typeof info.remainingDays === 'number'
      ? Math.max(0, info.remainingDays)
      : Math.max(0, totalDays - (typeof info.demoUsedDays === 'number' ? info.demoUsedDays : 0));
    const demoUsedDays = typeof info.demoUsedDays === 'number'
      ? info.demoUsedDays
      : Math.max(0, totalDays - remainingDays);
    const demoProgressPercent = typeof info.demoProgressPercent === 'number'
      ? Math.min(100, Math.max(0, Math.round(info.demoProgressPercent)))
      : totalDays > 0
        ? Math.min(100, Math.max(0, Math.round((demoUsedDays / totalDays) * 100)))
        : 100;
    return {
      ...info,
      totalDays,
      remainingDays,
      demoUsedDays,
      demoProgressPercent
    };
  }

  function renderTrialProgressBar(info) {
    if (!info) return '';
    const percent = typeof info.demoProgressPercent === 'number' ? info.demoProgressPercent : 0;
    const used = Number.isFinite(info.demoUsedDays) ? info.demoUsedDays : 0;
    const total = Number.isFinite(info.totalDays) ? info.totalDays : DEFAULT_DEMO_DAYS;
    return `
      <div style="margin-top:12px;">
        <div style="height:8px;border-radius:999px;background:#e5e7eb;border:1px solid rgba(15,23,42,0.2);overflow:hidden;">
          <div style="width:${percent}%;height:100%;background:linear-gradient(90deg,#22c55e,#16a34a);"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#475569;margin-top:6px;">
          <span>${used}/${total} jour(s) utilisés</span>
          <span>${percent}%</span>
        </div>
      </div>
    `;
  }

  function buildTrialStatusHtml(info) {
    if (!info) return '<p>Statut de l\'essai indisponible.</p>';
    const hasSubscription = Boolean(info.hasValidSubscription);
    const isTrialActive = !hasSubscription && !info.demoExpired && info.remainingDays > 0;
    const remainingDays = Number.isFinite(Number(info.remainingDays)) ? Math.max(0, Number(info.remainingDays)) : 0;
    const remainingDaysColor = remainingDays > 3 ? '#16a34a' : remainingDays > 0 ? '#f59e0b' : '#dc2626';
    const statusLabel = isTrialActive
      ? `Essai gratuit : ${info.remainingDays} jour(s) restants`
      : hasSubscription
        ? 'Abonnement actif'
        : 'Essai expiré';
    const infoMessage = info.message || (isTrialActive
      ? 'Profitez d’un accès complet pendant la période d’essai de 7 jours.'
      : hasSubscription
        ? 'Votre abonnement est actif.'
        : 'L’essai est terminé, abonnez-vous pour continuer.');
    const expiration = info.expirationDate ? new Date(info.expirationDate).toLocaleDateString('fr-FR') : '—';
    const actionButton = (isTrialActive || !hasSubscription)
      ? `<a class="cta" href="${BILLING_URL}" target="_blank" rel="noopener">Découvrir les offres</a>`
      : '<span style="color:#16a34a;font-weight:bold;">Merci pour votre confiance !</span>';
    return `
      <p style="margin:4px 0;font-size:16px;font-weight:bold;">${statusLabel}</p>
      <p style="margin:4px 0 8px 0;color:#475569;">${infoMessage}</p>
      <p style="margin:4px 0 8px 0;"><strong>Jours restants :</strong> <span style="color:${remainingDaysColor};font-weight:700;">${remainingDays} jour(s)</span></p>
      ${renderTrialProgressBar(info)}
      <p style="margin:8px 0 0 0;font-size:12px;color:#64748b;">Expiration : ${expiration}</p>
      <div style="margin-top:12px;">${actionButton}</div>
    `;
  }

  async function loadTrialStatus() {
    if (!trialStatusContent) return;
    trialStatusContent.innerHTML = '<p>Chargement des informations d\'essai…</p>';
    if (trialStatusSection) trialStatusSection.style.display = 'block';
    try {
      const res = await api('/api/demo/status');
      if (!res || !res.ok || !res.demo) {
        throw new Error(res && res.error ? res.error : 'Impossible de récupérer le statut de l\'essai');
      }
      const info = normalizeDemoStatus(res.demo);
      trialStatusContent.innerHTML = buildTrialStatusHtml(info);
      if (trialStatusSection) trialStatusSection.style.display = 'block';
    } catch (err) {
      trialStatusContent.innerHTML = `<p style="color:#d32f2f;">${err.message || 'Erreur lors du chargement du statut de l\'essai.'}</p>`;
      if (trialStatusSection) trialStatusSection.style.display = 'block';
    }
  }

  // Delete account handler
  const deleteAccountBtn = document.getElementById('deleteAccountBtn');
  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      
      // Confirmation dialog
      if (!confirm('ATTENTION: Êtes-vous sûr de vouloir supprimer votre compte?\n\nCette action est IRRÉVERSIBLE et toutes vos données seront perdues.')) {
        return;
      }
      
      // Second confirmation with typing
      const confirmPassword = prompt('Pour confirmer, veuillez entrer votre mot de passe:');
      if (!confirmPassword) {
        return;
      }
      
      const msg = document.getElementById('deleteAccountMessage');
      msg.textContent = 'Suppression en cours...';
      msg.style.color = '#ff6b6b';
      
      try {
        const res = await api('/api/users/self', { 
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: confirmPassword })
        });
        
        if (res && res.ok) {
          msg.textContent = '✓ Compte supprimé. Redirection...';
          msg.style.color = '#4CAF50';
          setTimeout(() => {
            window.location.href = '/account.html';
          }, 2000);
        } else {
          msg.textContent = 'Erreur: ' + (res && res.error ? res.error : 'Impossible de supprimer le compte');
          msg.style.color = '#d32f2f';
        }
      } catch (err) {
        msg.textContent = 'Erreur: ' + err.message;
        msg.style.color = '#d32f2f';
      }
    });
  }

  // Check URL parameters for specific actions
  const urlParams = new URLSearchParams(window.location.search);
  const action = urlParams.get('action');

  // Load user information on start
  document.addEventListener('DOMContentLoaded', () => {
    // Vérifier d'abord si une session valide existe déjà pour appliquer la redirection sans attendre
    redirectIfAuthenticated();
    loadMe();
    
    // Show message based on action parameter
    if (action === 'demo_required') {
      const msg = document.getElementById('loginMessage');
      msg.innerHTML = '<div style="background: #e3f2fd; border: 1px solid #2196F3; color: #0d47a1; padding: 12px; border-radius: 4px; margin-bottom: 16px;"><strong>Créez un compte pour accéder à la démo</strong><br>Vous pouvez vous inscrire gratuitement et accéder à une démo gratuite de 7 jours !</div>';
    } else if (action === 'subscription_required') {
      const msg = document.getElementById('loginMessage');
      msg.innerHTML = '<div style="background: #e8f5e9; border: 1px solid #4CAF50; color: #1b5e20; padding: 12px; border-radius: 4px; margin-bottom: 16px;"><strong>Créez un compte pour gérer vos abonnements</strong><br>Connexion sécurisée requise pour accéder à votre espace client.</div>';
    } else if (action === 'launch_required') {
      const msg = document.getElementById('loginMessage');
      msg.innerHTML = '<div style="background: #fff8e1; border: 1px solid #fbc02d; color: #7c4a00; padding: 12px; border-radius: 4px; margin-bottom: 16px;"><strong>Créez votre compte avant de lancer le dashboard</strong><br>Inscrivez-vous ou connectez-vous ici, puis vous serez redirigé automatiquement vers le lancement.</div>';
    } else if (action === 'admin_required') {
      const msg = document.getElementById('loginMessage');
      msg.innerHTML = '<div style="background: #f3e5f5; border: 1px solid #9c27b0; color: #4a148c; padding: 12px; border-radius: 4px; margin-bottom: 16px;"><strong>Accès administrateur requis</strong><br>Connectez-vous avec un compte administrateur pour ouvrir le tableau de bord admin. Une fois connecté, vous serez automatiquement redirigé.</div>';
    }
  });

})();
