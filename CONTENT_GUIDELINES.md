# 📝 VHR DASHBOARD - Content Guidelines & Brand Voice

## Espace officiel VHR Seniors

Sources préparées le 11 décembre 2026. La publication du site ne vaut pas soumission ou approbation Meta.

| URL canonique sur `https://www.vhr-dashboard-site.com` | Source | Statut |
| --- | --- | --- |
| `/vhr-seniors` | [Présentation FR](site-vitrine/vhr-seniors.html) | Nouvelle page |
| `/vhr-seniors/en` | [Présentation EN](site-vitrine/vhr-seniors-en.html) | Nouvelle page ; le jeu reste en français |
| `/support-vhr-seniors` | [Assistance](site-vitrine/support-vhr-seniors.html) | Nouvelle page ; procédure de signalement à valider |
| `/privacy-vhr-seniors` | [Confidentialité](site-vitrine/privacy-vhr-seniors.html) | Adresse conservée, révision à valider |
| `/terms-vhr-seniors` | [Conditions](site-vitrine/terms-vhr-seniors.html) | Projet visible comme tel, `noindex, nofollow`, hors sitemap |

Les [routes publiques](services/seo.js) servent uniquement ces documents nommés. Les alias `.html`, `site-vitrine/*.html` et les barres finales redirigent vers les URL canoniques. Les pages Seniors sont volontairement séparées de `PUBLIC_PAGES`, qui active le GTM des pages Dashboard. Aucun script, formulaire, stockage navigateur, police distante, chatbot, publicité ou paiement n'est ajouté. Les pages restent lisibles sans JavaScript.

La [feuille de style](public/vhr-seniors/seniors.css) et les images sont sous `public/vhr-seniors`, seul dossier d'actifs ajouté. Le serveur principal, les API, les comptes, les abonnements Dashboard, Stripe, la base de données, la CSP existante, Docker et Render restent inchangés. Ne jamais exposer la racine du projet Seniors ou un dossier Build via un middleware statique.

### Navigation commune Dashboard / Seniors

L'espace Seniors fait partie du site vitrine existant : ce n'est pas un deuxième site ou service Render.

- Les neuf pages de navigation actives de la vitrine (accueil, fonctionnalités, tarifs, contact, conditions, mentions, deux guides et compte vitrine) affichent un lien natif **VHR Seniors** vers `/vhr-seniors`, mis en évidence après Accueil. Le menu reste visible et revient à la ligne sur mobile, sans dépendance JavaScript ni menu caché.
- L'accueil présente les deux solutions distinctes du même éditeur **VHR Dashboard**, avec le véritable logo, une illustration et le bouton **Découvrir VHR Seniors**. Les parcours existants Dashboard ne sont pas remplacés.
- Les cinq pages Seniors, dont la version anglaise, proposent **Retour à VHR Dashboard** dès l'en-tête et identifient le même éditeur. Les liens de retour pointent sur `/`, sur le même domaine. Les produits et abonnements restent distincts.
- `public/vhr-seniors/images/presentation-1.9.17.jpg` est une déclinaison web de l'illustration universelle déjà livrée dans `Publication Meta - VHR Seniors/01 - Element universel/VHR-Seniors-Element-Universel-2560x1440.png` : JPEG 1200 × 675, qualité 88, sans recadrage. La composition utilise les rendus Unity réels `town-square.png`, `beach-promenade.png`, `forest-trail-eye.png` du contenu 1.9.17 et le logo officiel. Sa légende ne la présente pas comme une capture enregistrée dans un casque.

Ce complément ne modifie que les documents et styles de la vitrine, cette illustration, le test de navigation et cette documentation. Aucun changement de route, d'API, de compte, de paiement, de base de données, de logiciel ou de configuration Render n'est nécessaire. Les anciennes copies `.clean.html` et `.bak` ne sont pas les pages canoniques et restent inchangées.

Contrôle ciblé : `node --test tests/site-maintenance.test.cjs tests/website-customer.test.cjs tests/runtime-policy.test.cjs`. Vérifier aussi les liens du menu et du bouton d'accueil vers Seniors, puis le retour Dashboard, en 320, 768 et 1440 px. Après déploiement, vérifier ces mêmes parcours en HTTPS sur le domaine public ; un test local ne prouve pas la publication.

### Provenance des contenus (sources Seniors en lecture seule)

- Logo : `operator-bridge/public/images/presentation/logo.png`, copié sans modification. Ce n'est pas un logo recréé ni la jaquette illustrative générée.
- Captures : `unity/Docs/Release-1.9.8/Captures-Windows-1.9.8`, sauf les vues de Saint-Malo et de la façade Saint-Jean provenant de `operator-bridge/public/images/presentation/{plage,lyon}.png`, également fournies dans le paquet officiel Windows code47. Images entières, redimensionnées à 1200 px et compressées en JPEG qualité 88, sans ajout visuel. Les provenances et la version Windows 1.9.8 sont indiquées : ne pas les présenter comme des captures Quest 1.9.17.
- Correspondances Windows 1.9.8 : `02-lyon-place-saint-jean` → `lyon.jpg`, `05-foret-fontainebleau` → `franchard.jpg`, `07-montagne` → `montagne.jpg`, `08-village-rochetaillee` → `rochetaillee.jpg`, `09-bridge` → `bridge.jpg`, `10-paires-animaux` → `memoire.jpg`, `11-cinema` → `cinema.jpg`, `14-pilotage-joueur-pc-connecte` → `pilotage.jpg`, `15-boulanger-demarrage-solo` → `aventure.jpg`. Vues du pilotage : `lyon.png` → `saint-jean.jpg`, `plage.png` → `saint-malo.jpg`.
- Lieux, compagnons et réglages audio : `operator-bridge/server.js:60` (catalogue et paramètres). Interface et contenus français : `unity/Assets/Scripts/VhrInGameMenu.cs:104`, `StreamingAssets/narration-text-fr.json:2`. Les deux langues du site ne promettent pas un jeu anglais.
- Enquêtes actuelles : titres dans `operator-bridge/adventures/enquetes/{Boulanger,Saone,Navigateur,Franchard,Refuge}.json:4`. Les cinq fichiers ont le même SHA-256 que leurs équivalents du paquet officiel Windows code47 ; leur présence commerciale est ainsi vérifiée sans recompiler ni lancer les applications.
- Meta : `unity/Assets/Scripts/VhrMetaSubscriptionAccess.cs:202` (habilitation, compte, achats), `:262` (droits et expiration), `:320` (offre et prix), `:346` (achat), `:381` (marqueur persistant). `VhrMetaSubscriptionConfig.cs` ne prouve ni le prix public ni l'essai réellement configuré chez Meta : aucun montant ni durée d'essai affiché.
- Association et transport : `operator-bridge/server.js:21` et `:505`, `headset-auth.js`, `security.js` ; côté Quest `VhrSecureBridge.cs`, `VhrBridgeCredentials.cs`. Le guide `SECURITE.md` décrit aussi le modèle de confiance. La mention 1.9.6 « sans TLS » est remplacée.
- Sauvegardes : `operator-bridge/server.js:36`, `adventure-save.js:6`, `unity/Assets/Scripts/VhrInGameAdventure.cs:197` et `:275`. L'édition officielle utilise par défaut `VHR Seniors Officiel`, pas seulement l'ancien dossier `VHR Seniors`.
- Signalement : aucun branchement de signalement Meta identifié dans les scripts applicatifs examinés. Le site propose seulement un contact e-mail existant, sans prétendre implémenter l'API de signalement Meta ni une modération en temps réel. Faire confirmer les exigences du Store et le dispositif réel séparément, sans modifier l'application dans cette tâche.

### Validations indispensables avant déploiement

1. **Confidentialité** : confirmer l'identité du responsable, les bases légales, le prestataire de messagerie Namecheap déjà cité dans la politique publiée, les transferts, les accès et l'application effective des 12 mois de conservation du support. Définir la procédure, les destinataires et la conservation des signalements. Retirer l'encart de révision seulement après validation et dater la politique définitive.
2. **Conditions** : confirmer les coordonnées reprises des mentions existantes, les licences collectives et droits par compte/casque, les garanties légales, la rétractation, la médiation et l'entrée en vigueur. Les mentions générales existantes comportent encore des champs d'hébergement à compléter par l'éditeur ; elles n'ont pas été modifiées dans cette tâche. Ne pas annoncer une conformité juridique ou une approbation Meta.
3. **Boutique** : fournir et contrôler en navigation non connectée le vrai lien public Meta. Confirmer le tarif, la période, l'essai et les appareils compatibles dans la configuration commerciale, pas à partir d'un SKU ou de souvenirs. Remplacer les deux boutons Meta FR/EN seulement après ce contrôle. Ne pas utiliser un lien de canal privé ni un identifiant d'application comme preuve d'une fiche publique.
4. **Captures** : confirmer que les illustrations historiques représentent convenablement le produit commercial ; idéalement fournir des captures actuelles du Quest et du pilotage officiel, sans noms de résidents ni informations de compte. Il manque notamment une capture commerciale dédiée de la salle de lumière ; elle est décrite sans image de substitution. Aucune recompilation Unity n'est nécessaire à la préparation du site.

### Distribution Windows : téléchargement public durable

Le nouvel installateur autonome est construit par [Build-Installer.ps1](tools/seniors-pilotage-installer/Build-Installer.ps1) à partir du paquet local officiel `VHR-Seniors-1.9.17-Windows-OFFICIEL-code47`. Les 106 fichiers commerciaux nécessaires sont copiés et contrôlés par SHA-256, sans recompilation du pilotage ou du jeu. L'ancien installateur imposant le jeu, `Jouer`, les APK et les données utilisateur ne sont pas distribués. Seuls l'enveloppe NSIS et son auxiliaire de maintenance sont compilés.

Le paquet inclut le serveur local, Node.js, ses dépendances de production, les ressources et licences, ainsi que les installateurs hors ligne Microsoft .NET Framework 4.8 et WebView2 Evergreen x64. Leur signature Microsoft est vérifiée avant assemblage. Windows 10/11 x64 est requis. L'installation est par utilisateur ; .NET, s'il manque, demande une élévation Windows explicite. Les composants Microsoft partagés ne sont pas désinstallés avec le pilotage.

Le dossier stable par défaut est `%LOCALAPPDATA%\Programs\VHR Seniors Centre de pilotage`. Les raccourcis du bureau/menu Démarrer et l'entrée de désinstallation sont propres à ce produit. Les mises à jour et la désinstallation ne touchent pas au profil `%LOCALAPPDATA%\VHR Seniors Officiel\Pilotage`, aux sauvegardes des jeux ou aux fichiers personnels ajoutés. La désinstallation utilise une liste de fichiers possédés, jamais une suppression récursive du profil. Une mise à jour silencieuse refuse d'arrêter une séance active sans accord.

Le contrôle local du 13 décembre 2026 constate **NotSigned** pour le pilotage, l'ancien installateur, le jeu Windows et le nouvel installateur. Node.js est signé par OpenJS Foundation ; les composants Microsoft vérifiés sont valides. Le ZIP n'est pas un exécutable Authenticode. L'identité exacte du fichier actuellement téléversé chez Meta reste à confirmer : ne pas confondre un paquet local avec une preuve de soumission.

#### Téléchargement gratuit, sans compte

La demande du 13 décembre 2026 rend explicitement ce téléchargement public, sans connexion. Elle remplace la restriction précédente aux comptes Dashboard.

- `/download/vhr-seniors-pilotage` renvoie une redirection 302 vers l'asset versionné `https://github.com/regatpeter-source/vhr-dashboard-site/releases/download/vhr-seniors-pilotage-1.9.17/VHR-Seniors-Centre-Pilotage-Setup-1.9.17.exe`. Aucun JWT, compte ou abonnement n'est consulté. Les autres routes Dashboard conservent leur authentification.
- Le fichier n'est plus recherché dans le conteneur Render. L'ancien défaut était `/usr/src/app/private-downloads/vhr-seniors/VHR-Seniors-Centre-Pilotage-Setup-1.9.17.exe`, absent de l'image Docker car non versionné. `VHR_SENIORS_INSTALLER_PATH` n'est plus utilisé pour cette route.
- Le stockage GitHub Releases du dépôt existant conserve le fichier indépendamment des redéploiements Render. Aucun disque Render, abonnement ou service Azure supplémentaire n'est nécessaire. Ne pas supprimer ni remplacer cet asset versionné lors d'un déploiement.
- La redirection utilise `Cache-Control: no-store` et `Referrer-Policy: no-referrer`. Les paramètres de requête et les jetons ne sont pas transmis à GitHub.
- Publier les releases Seniors avec `make_latest: false` : elles ne doivent pas remplacer la dernière release VHR Dashboard utilisée par ses téléchargements existants.
- Fichier officiel inchangé : **522 461 659 octets**, SHA-256 **F5528CD6C7F63D02492404C05103EBB52D5B247F953382C162EB88DDA9B68223**. Le fichier `.sha256` joint à la release permet de vérifier le téléchargement. Le nouvel installateur reste non signé ; la validation Azure en cours ne bloque pas cette distribution et sa configuration n'est pas modifiée.

Avant de changer le lien versionné, publier et vérifier l'asset correspondant. Après déploiement, télécharger le fichier complet depuis l'URL du site sans cookie ni authentification et comparer sa taille et son SHA-256 ; un simple statut 302 ne prouve pas la disponibilité du fichier.

Les boutons Meta restent désactivés tant que la fiche publique n'est pas confirmée. Les images du site sont inchangées ; leur provenance reste documentée ici, mais leurs légendes publiques ne contiennent plus de versions ni de commentaires de fabrication.

Le test [Test-Installer.ps1](tools/seniors-pilotage-installer/Test-Installer.ps1) exige un dossier temporaire neuf et l'absence des raccourcis/entrée de ce produit. Il crée puis supprime ces éléments : obtenir l'accord de l'utilisateur avant de l'exécuter sur sa machine. Il vérifie installation, 110 fichiers, raccourcis, serveur officiel isolé en boucle locale, réinstallation, conservation des données et désinstallation. Il exige les prérequis déjà présents ; il ne valide pas leur installation sur une machine vierge.

### Contrôles et déploiement

Commande ciblée : `node --test tests/seniors-download.test.cjs tests/site-maintenance.test.cjs tests/website-customer.test.cjs tests/runtime-policy.test.cjs`. Les tests HTTP chargent les routes publiques, l'authentification existante et la CSP dans un serveur éphémère, avec des comptes de test en mémoire, sans lancer la base, Stripe ou les équipements. Ils vérifient le téléchargement public sans fichier local, même avec une session expirée, les requêtes HEAD/Range, l'absence de transmission des jetons et le maintien des contrôles d'accès des autres routes.

Résultats de préparation du 11 décembre 2026, avant publication Git/Render :

- 22 tests ciblés réussis ; syntaxe de `services/seo.js` et `git diff --check` valides.
- Navigateur : les cinq pages en 320, 768 et 1440 px (15 combinaisons) renvoient 200, sans débordement horizontal, image manquante, script, erreur JavaScript ou requête tierce. Bascule FR/EN, accès clavier au contenu et accordéons d'assistance vérifiés.
- Contraste calculé des textes HTML sur leurs fonds CSS : minimum 5,64:1 sur les cinq pages, aucun échec aux seuils 4,5:1 (texte courant) / 3:1 (grand texte). Ce contrôle ciblé ne constitue pas une certification d'accessibilité.
- Logo et onze captures optimisées : environ 1,8 Mo au total. Les sources des vues Saint-Jean/Saint-Malo correspondent aussi, par SHA-256, aux fichiers du paquet officiel.
- Domaine existant : redirection HTTP vers HTTPS vérifiée, certificat accepté par curl sans désactiver la vérification. L'ancienne confidentialité renvoie 200 ; les quatre nouvelles URL renvoient encore 404 avant déploiement, comme attendu.
- Liens externes Meta (aide et confidentialité), Microsoft WebView2 et CNIL : 200 après redirection éventuelle. Le lien Namecheap déjà publié renvoie 403 aux deux contrôles automatisés : accès à confirmer manuellement avec le prestataire, sans le présenter comme vérifié.

Déployer uniquement les modifications Seniors autorisées sur le dépôt web existant. **Ne pas inclure les fichiers de travail préexistants non liés.** Le `render.yaml` existant déploie automatiquement `main` ; un push peut donc publier immédiatement. La correction du téléchargement public est autorisée par la demande du 13 décembre. Elle conserve les encarts de validation juridique et le bouton Meta désactivé ; aucune approbation de Meta n'est revendiquée.

Après les validations, utiliser le processus habituel du dépôt et de Render. Après déploiement, contrôler les cinq URL en HTTPS sans connexion, les statuts 200, le contenu attendu (pas seulement le statut), les liens et images, FR/EN, mobile/tablette/ordinateur, l'absence de traceurs Seniors et les redirections d'alias. La réussite des tests locaux ne prouve pas la publication. Pour le retour arrière, rétablir uniquement ce lot web via le processus normal du dépôt, en conservant l'URL historique de confidentialité.

Si les conditions sont approuvées, retirer leurs avertissements de projet, leur méta `noindex`, le drapeau `draft` dans `SENIORS_PAGES`, ajouter leur URL au sitemap et adapter le test d'exclusion. Ne pas les rendre indexables avant validation.

## Brand Identity

### Mission
Rendre la formation VR accessible et efficace pour les entreprises et centres de formation, grâce à une plateforme de gestion simplifiée.

### Vision
Être la plateforme #1 de gestion VR pour les formations professionnelles en Europe.

### Values
1. **Innovation** - Toujours à la pointe de la technologie VR
2. **Accessibilité** - Facile à utiliser, pas de complexité inutile
3. **Efficacité** - ROI mesurable, résultats concrets
4. **Sécurité** - Protection des données stricte, conformité garantie
5. **Support** - Excellence client, réponse rapide

---

## Brand Voice & Tone

### General Principles
- **Professionnel mais accessible** - Pas de jargon inutile
- **Data-driven** - Toujours soutenir avec des chiffres
- **Action-oriented** - Appels à action clairs
- **Optimiste mais réaliste** - Solutions concrètes, pas de promesses exagérées
- **Respectueux** - Reconnaître les challenges, pas minimiser

### Tone Examples

**❌ À ÉVITER:**
- "VR revolutionnera complètement l'éducation"
- "C'est facile comme bonjour"
- Jargon technique excessif
- Langage trop formel/distant

**✅ À FAIRE:**
- "VR peut réduire votre temps de formation de 60%"
- "Mise en place simple: 5 minutes par casque"
- Expliquer la tech avec des analogies
- Conversationnel mais professionnel

---

## Content Pillars

### 1️⃣ **Education** (40% du contenu)
**Objectif:** Éduquer le marché sur la VR et ses usages

**Types de contenu:**
- Guides pratiques (ex: "Comment gérer 50 casques")
- Tutoriels (ex: "Setup initial en 5 minutes")
- Explainers (ex: "Qu'est-ce que MDM?")
- Comparaisons (ex: "Quest 3 vs HTC Vive")
- Tendances (ex: "Tendances VR 2025")

**Format:** Articles blog, vidéos tutoriels, webinaires

**Tone:** Informatif, utile, encourageant

---

### 2️⃣ **Social Proof** (30% du contenu)
**Objectif:** Montrer la valeur réelle à travers des exemples concrets

**Types de contenu:**
- Cas d'études détaillés (ROI, métriques, timeline)
- Testimonials clients (vidéos, quotes)
- Success metrics (80% reduction, 1000+ users, etc.)
- Before/After comparisons
- Industry awards/recognitions

**Format:** Case studies, vidéos testimonials, infographics, blog posts

**Tone:** Inspirant, crédible, concret

---

### 3️⃣ **Thought Leadership** (20% du contenu)
**Objectif:** Établir expertise et vision de l'industrie

**Types de contenu:**
- Articles opinions ("Pourquoi MDM VR est essentiel")
- Prédictions futures ("L'avenir de la formation immersive")
- Critiques constructives ("Ce qu'on fait mal en VR formation")
- Interviews experts
- Research/data reports

**Format:** Blog longs, medium, LinkedIn articles, podcasts

**Tone:** Confiant, visionnaire, respectueux des autres points de vue

---

### 4️⃣ **Community & Engagement** (10% du contenu)
**Objectif:** Construire une communauté engagée

**Types de contenu:**
- Questions/réponses
- Polls et discussions
- User-generated content
- Events et webinaires
- Behind-the-scenes

**Format:** Social media, forums, email, webinaires

**Tone:** Amical, encourageant, inclusif

---

## Content Best Practices

### Headlines (Titres)

**Formulas qui marchent:**
- **How-to:** "Comment [résultat] en [temps/étapes]"
  - Exemple: "Comment gérer 100 casques VR en 1 heure"
  
- **Number-based:** "[Nombre] [résultats] via [méthode]"
  - Exemple: "5 Erreurs qui Réduisent votre ROI VR"
  
- **Question:** "Avez-vous [problème]?"
  - Exemple: "Vos formations VR ne donnent pas de résultats?"
  
- **Bold claim:** "[Affirmation] + [preuve]"
  - Exemple: "Gestion VR Simplifiée: 10 entreprises réussissent"

**Caractéristiques:**
- 50-60 caractères ideally
- Include keyword when possible
- Emotional trigger + logical benefit
- Use numbers and specific details

---

### Body Copy (Corps du texte)

**Structure AIDA:**
1. **Attention** - Hook strong (1ère phrase)
2. **Interest** - Benefit principal (2-3 lignes)
3. **Desire** - Details et social proof (body paragraphs)
4. **Action** - CTA clair et urgent (fin)

**Rules:**
- Paragraphes courts (3-5 lignes max)
- Phrases courtes et directes
- One idea per paragraph
- Use subheadings frequently
- Listes à puces pour readability
- Active voice preferred
- Jargon → explication simple

**Example (BAD):**
> La plateforme VHR DASHBOARD utilise la technologie cloud-based pour la gestion décentralisée des assets VR.

**Example (GOOD):**
> VHR DASHBOARD gère tous vos casques depuis une seule interface. Pas besoin de configurations complexes sur chaque casque.

---

### CTAs (Calls-to-Action)

**Strong CTAs:**
- "Demander une démo" (primary CTA)
- "Commencer gratuit" (freemium)
- "Lire le cas d'étude" (content)
- "S'inscrire à la newsletter" (email)
- "Contactez notre équipe" (support)
- "Voir les tarifs" (pricing)

**Weak CTAs to avoid:**
- "Click here"
- "Learn more" (trop vague)
- "Submit" (passive)

**CTA Best Practices:**
- Use action verbs
- Create urgency when appropriate ("Limité: 10 places")
- Multiple CTAs per long page
- Mobile-friendly buttons
- Contrasting colors

---

### Keywords Strategy

**Primary Keywords (high priority):**
- formation VR
- gestion casques VR
- MDM VR
- plateforme VR entreprise
- supervision casques VR

**Secondary Keywords (medium priority):**
- training VR
- Meta Quest gestion
- HTC Vive management
- apprentissage immersif
- simulation VR

**Long-tail Keywords (easy wins):**
- comment gérer 50 casques VR
- logiciel formation Meta Quest
- plateforme streaming VR
- formation VR sécurité industrielle

**Keyword Guidelines:**
- 1 primary keyword per page
- 3-5 secondary keywords per page
- Include variants (singulier/pluriel, accents)
- Natural placement - never force
- Use in: Title, H1, H2s, intro, meta description

---

## Content Calendar Example

### Week Structure
- **Monday:** Blog post publication (1500+ words)
- **Wednesday:** Short-form content (LinkedIn, Twitter)
- **Friday:** Video/podcast content or case study

### Monthly Structure
- **Week 1:** Educational content
- **Week 2:** Social proof (case studies, testimonials)
- **Week 3:** Thought leadership
- **Week 4:** Community engagement + promotion

### Annual Structure
- **Q1:** Foundations + education (set expectations)
- **Q2:** Case studies + social proof (build credibility)
- **Q3:** Expansion + new verticals (growth)
- **Q4:** Consolidation + retrospectives (year-end)

---

## Visual Content Guidelines

### Blog Images
- **Dimensions:** 1200x630px (social), 1200x800px (blog)
- **Style:** Modern, professional, diverse faces/cultures
- **Brand colors:** Purple (#667eea), Green (#2ecc71), Dark (#1a1d24)
- **Tools:** Unsplash, Pexels for free + Figma for custom

### Infographics
- **Purpose:** Complex data made visual
- **Focus:** ROI, statistics, timelines, processes
- **Format:** PNG/SVG, high resolution
- **Branding:** Include logo, colors, fonts

### Videos
- **Length:** 30-60 sec (social), 5-15 min (tutorials), 30-45 min (webinars)
- **Intro:** Logo + title (2 sec)
- **Production:** Professional quality, good audio, English + French subtitles
- **Outro:** CTA + branding (3 sec)

---

## SEO Content Checklist

### On-Page SEO
- [ ] Primary keyword in title (60 chars max)
- [ ] Keyword in meta description (160 chars)
- [ ] Keyword in H1
- [ ] 2-3 secondary keywords in H2s
- [ ] Internal links (3-5 per article)
- [ ] External links (2-3 authority sources)
- [ ] Images with alt text
- [ ] Word count 1500+ words (blog articles)
- [ ] Mobile responsive
- [ ] Fast loading (< 3 sec)

### Link Building
- [ ] Relevant blog/industry directories
- [ ] Guest posting opportunities
- [ ] Resource page placements
- [ ] Broken link building
- [ ] Local business listings (Google My Business)

### Content Distribution
- [ ] Share on all social channels
- [ ] Add to email newsletter
- [ ] Internal linking from relevant pages
- [ ] Mention in next related article
- [ ] Submit to content aggregators

---

## Language & Terminology

### VR Industry Terms
- **Casque VR** = VR headset (never "casque de réalité virtuelle" - too long)
- **Plateforme de gestion** = Management platform (not "solution de gestion" - too corporate)
- **Formation immersive** = Immersive training
- **Supervision à distance** = Remote supervision
- **Streaming VR** = VR streaming (keep English for tech term)
- **MDM VR** = VR MDM (mobile device management adapted for VR)

### Terminology to Use
✅ "Centre de formation VR"
✅ "Simulations VR haute fidélité"
✅ "Apprentissage immersif"
✅ "Supervision centralisée"

### Terminology to Avoid
❌ "Casque de réalité virtuelle" (too long)
❌ "Solution logicielle innovante" (buzzword)
❌ "Technologie révolutionnaire" (overused)
❌ "Transformation digitale" (cliché)

---

## Messaging Framework

### For Different Audiences

#### 🎯 Entreprises de Formation
**Message Principal:** "Gérez 100+ casques depuis un dashboard. Temps de setup: 5 minutes par casque."
- **Pain Point:** Complexité, time-consuming setup
- **Value Prop:** Simplicité, scalabilité, support
- **Proof:** Cas d'études (EDF, Airbus, Total)

#### 🎯 Universités/Écoles
**Message Principal:** "Engagez vos étudiants avec l'apprentissage immersif. Analytics incluses."
- **Pain Point:** Engagement étudiant, mesure de succès
- **Value Prop:** Engagement, analytics, pedagogie
- **Proof:** 400+ étudiants, 87% réussite

#### 🎯 Secteur Médical/Chirurgical
**Message Principal:** "Formez 50+ chirurgiens en 6 mois avec 92% d'exactitude technique."
- **Pain Point:** Time constraints, safety, training quality
- **Value Prop:** Efficacité, sécurité, mesurable
- **Proof:** CHU case study, 35% improvement

#### 🎯 Grands Groupes/Enterprise
**Message Principal:** "Sécurité enterprise, scalabilité illimitée, support 24/7 dédié."
- **Pain Point:** Sécurité, conformité, support
- **Value Prop:** Enterprise features, SLA, dedicated support
- **Proof:** RGPD/HIPAA, 99.9% uptime, AWS

---

## Content Promotion Checklist

For every major content piece:

- [ ] **Title & Description optimisées**
  - Keyword in title
  - Benefit-focused description
  - Curiosity/urgency element

- [ ] **Blog Post**
  - Scheduled for Tuesday 10am CET
  - Internal linking done
  - Images optimized

- [ ] **Social Media (7-day push)**
  - Day 1: Twitter teaser
  - Day 2: LinkedIn full post
  - Day 3: Pinterest
  - Day 4: Twitter quote
  - Day 5: Instagram story
  - Day 6: Email newsletter
  - Day 7: LinkedIn article

- [ ] **Email Campaign**
  - Subject line A/B tested
  - Preview text engaging
  - CTA above the fold

- [ ] **Analytics Tracking**
  - UTM parameters added
  - Goal tracking setup
  - Social tracking enabled

---

## Measuring Success

### Content-Level Metrics
- **Pageviews:** 1000+ per article (target)
- **Time on page:** 2+ minutes average
- **Scroll depth:** 75%+ readers scroll to bottom
- **Bounce rate:** <50%
- **Shares:** 50+ social shares
- **Backlinks:** 5+ referring domains

### Campaign-Level Metrics
- **Blog traffic growth:** 20%+ monthly increase
- **Email subscribers:** 100+ new per month
- **Leads generated:** 50+ per month
- **Demo requests:** 10+ per month
- **Conversion rate:** 2%+ blog to demo request

### Business Metrics
- **Closed deals:** 5-10 per month
- **Customer acquisition cost (CAC):** <500€
- **Customer lifetime value (LTV):** 50,000€+
- **LTV/CAC ratio:** 100:1 (target)

---

## Tools & Resources

### Content Creation
- **Writing:** Google Docs, Grammarly
- **Images:** Canva, Figma
- **Videos:** ScreenFlow (Mac), Camtasia
- **Graphics:** Adobe Creative Cloud

### Distribution
- **Email:** Mailchimp, ConvertKit
- **Social:** Buffer, Hootsuite
- **Analytics:** Google Analytics, Hotjar
- **SEO:** SEMrush, Ahrefs

### Inspiration & Research
- **Trends:** Google Trends, BuzzSumo
- **Competitors:** Competitor websites, SEMrush
- **Audience:** Quora, Reddit, LinkedIn discussions
- **Industry:** VR industry blogs, EdTech publications

---

**Last Updated:** 2025-12-15
**Next Review:** 2026-01-15
**Owner:** Marketing Team
**Version:** 1.0
