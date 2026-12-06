# 🇨🇲 Cursor Cameroun — Site Officiel

Plateforme communautaire officielle de Cursor Cameroun





## Table des matières

- [Aperçu](#aperçu)
- [Stack technique](#stack-technique)
- [Charte graphique](#charte-graphique)
- [Fonctionnalités](#fonctionnalités)
- [Démarrage rapide](#démarrage-rapide)
- [Variables d'environnement](#variables-denvironnement)
- [Structure du projet](#structure-du-projet)
- [Conformité CDC](#conformité-cdc)
- [Aperçus visuels](#aperçus-visuels)
- [Contribution](#contribution)
- [Auteur](#auteur)

---

## Aperçu

**Cursor Cameroun** est la communauté officielle des développeurs camerounais utilisant [Cursor](https://cursor.sh/) — l'éditeur de code assisté par IA. Ce site centralise les événements, la galerie de projets, la roadmap communautaire et les ressources pour rejoindre la communauté.

> Projet né lors du **Mini Hackathon #1** de Cursor Cameroun.

---

## Stack technique

| Technologie | Version | Usage |
| --- | --- | --- |
| **Next.js** (App Router) | 16.2.5 | Framework fullstack |
| **TypeScript** | 5.x | Typage statique |
| **Tailwind CSS** | 4.x | Styling utilitaire |
| **next-intl** | 4.x | Internationalisation FR/EN |
| **Framer Motion** | 12.x | Animations |
| **React Leaflet** | 5.x | Carte interactive Cameroun |
| **React Hook Form** + **Zod** | — | Formulaires et validation |
| **Resend** | — | Envoi d'emails transactionnels |

---

## Charte graphique

La palette est **Noir / Blanc / Gris uniquement**, conforme au cahier des charges officiel.

Les tokens CSS sont définis dans [src/app/globals.css](src/app/globals.css).

- Thème **sombre par défaut**
- Thème clair disponible via le sélecteur intégré

---

## Fonctionnalités

- [x] Pages principales : Home, Events, Gallery, Roadmap, Community, Partners
- [x] Navigation responsive avec CTA, sélecteur de langue et de thème
- [x] Internationalisation FR / EN (`next-intl`, messages centralisés)
- [x] Galerie avec filtre événement/date, lightbox et lazy-loading
- [x] Carte Cameroun interactive (Leaflet)
- [x] Gestion d'états d'événements : `upcoming`, `ongoing`, `past`
- [x] SEO : sitemap dynamique + robots.txt
- [x] Metadata optimisée sur toutes les pages principales
- [x] Intégration des liens officiels (WhatsApp / GitHub org / LinkedIn)
- [x] Migration images WebP/AVIF (en cours sur certaines sources)
- [x] Carte Cameroun — enrichissement "10 régions" à finaliser

---

## Démarrage rapide

### Prérequis

- Node.js ≥ 18
- npm ≥ 9

### Installation

```bash
# Cloner le dépôt
git clone https://github.com/cursor-cameroun/cursor-cameroun.git
cd cursor-cameroun

# Installer les dépendances
npm install

# Copier les variables d'environnement
cp .env.example .env

# Lancer en développement
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000) dans le navigateur.

### Commandes disponibles

```bash
npm run dev      # Serveur de développement (hot reload)
npm run build    # Build de production
npm run start    # Lancer le build de production
npm run lint     # Vérification du code (ESLint)
npm test         # Tests unitaires (schéma, échappement, débit, envoi, empreinte admin)
```

---

## Variables d'environnement

Copier `.env.example` en `.env`. Le fichier `.env` ne se commite pas. `.env.example` ne contient aucune valeur réelle.

| Variable | Description |
| --- | --- |
| `RESEND_API_KEY` | Clé API [Resend](https://resend.com). Vide : l'envoi est simulé **uniquement** avec `npm run dev`. En production, l'absence de clé répond `503`. |
| `RESEND_FROM` | Expéditeur vérifié chez Resend, par exemple `Cursor Cameroun <contact@example.com>`. Obligatoire dès qu'une clé est définie. Remplace l'ancien expéditeur codé en dur. |
| `CONTACT_EMAIL` | Destinataire des messages du formulaire. Le `replyTo` reste l'adresse de la personne qui écrit. |
| `NEXT_PUBLIC_SITE_URL` | URL publique du site, utilisée par le sitemap et `robots.txt`. |
| `AUTH_SECRET` | Secret de signature des sessions admin (`src/lib/auth.ts`). À défaut, `ADMIN_PASSWORD` signe le cookie. |
| `ADMIN_PASSWORD` | Mot de passe du tableau de bord, en clair. S'il est défini, la connexion l'accepte comme avant. Sert aussi de repli si `AUTH_SECRET` est vide. |
| `ADMIN_PASSWORD_HASH` | Empreinte scrypt. Vide : on utilise celle du dépôt (`src/lib/auth/default-admin-password-hash.ts`). Une valeur ici la remplace. La connexion réussit si le mot de passe correspond à `ADMIN_PASSWORD` ou à cette empreinte. |
| `CARD_STORE` | `disk` ou `blob`. Vide : disque en local, Blob dès que `BLOB_STORE_ID` ou `BLOB_READ_WRITE_TOKEN` est présent. |
| `CARD_DATA_DIR` | Sous-dossier de `data/cards/` (pas un chemin absolu). Défaut : la racine de ce dossier, ignorée par git. |
| `BLOB_STORE_ID` | Store Vercel Blob privé, posé par l'intégration Blob avec l'accès OIDC. |
| `BLOB_READ_WRITE_TOKEN` | Jeton d'un store Blob public. À éviter : les PNG contiennent des photos. |
| `BLOB_ACCESS` | `private` (recommandé) ou `public`. Déduit du jeton si la variable est vide. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Clé site Cloudflare Turnstile (widget **Invisible**). |
| `TURNSTILE_SECRET_KEY` | Secret serveur Turnstile. La vérification n'est active que si **les deux** clés sont définies. Une seule des deux est une erreur de configuration (`503`). |
| `DATABASE_URL` | Postgres des événements. Les formulaires ne s'en servent pas, mais le client est importé au démarrage : sans cette variable, `next build` s'arrête. |
| `POSTGRES_URL` | Alias poolé de la base, posé par l'intégration Vercel / Neon. Utilisé si `DATABASE_URL` est vide (`src/db/index.ts`). |
| `POSTGRES_URL_NON_POOLING` | Alias de la connexion directe (hors pooler). Équivalent de `DATABASE_URL_UNPOOLED`. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Cloud name Cloudinary pour l'upload d'images d'événements dans l'admin. L'upload est ignoré si la variable est vide. |
| `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Upload preset Cloudinary (non signé). Doit être défini avec le cloud name. Aucun secret ici : la valeur est exposée au navigateur. |

### Mot de passe admin

Le fichier `src/lib/auth/default-admin-password-hash.ts` contient une empreinte scrypt, pas le mot de passe. Dès que ce code est déployé, `/login` (donc `/admin/cards` et le reste de l'admin) accepte :

- `ADMIN_PASSWORD`, si la variable est déjà définie sur le serveur ;
- le mot de passe qui correspond à `ADMIN_PASSWORD_HASH`, ou à l'empreinte du dépôt si cette variable est vide.

Aucun changement de variable n'est nécessaire sur le VPS pour ce déploiement. Plus tard, on peut y définir `ADMIN_PASSWORD_HASH` : elle remplace l'empreinte commitée. Le cookie de session reste signé par `AUTH_SECRET`, ou par `ADMIN_PASSWORD` si `AUTH_SECRET` est vide : laisser ces variables en place.

Format de l'empreinte : `scrypt$N$r$p$<sel base64>$<empreinte base64>`, avec N=16384, r=8, p=1 et une empreinte de 64 octets. La vérification utilise `crypto.scrypt` et `timingSafeEqual`. Ces paramètres demandent environ 16 Mio ; `maxmem` est passé explicitement, à au moins 32 Mio (OpenSSL refuse un plafond collé à 128·N·r).

Générer une nouvelle empreinte. Le mot de passe est le dernier argument : ne pas le coller dans le dépôt.

```bash
node -e 'const {scryptSync,randomBytes}=require("node:crypto"); const pw=process.argv[1]; if(!pw){console.error("Indiquer le mot de passe en argument."); process.exit(1)} const N=16384,r=8,p=1,keylen=64; const salt=randomBytes(16); const maxmem=Math.max(32*1024*1024,128*r*(N+p+2)); const hash=scryptSync(pw,salt,keylen,{N,r,p,maxmem}); console.log(`scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${hash.toString("base64")}`)' 'nouveau-mot-de-passe'
```

Coller la ligne affichée dans `ADMIN_PASSWORD_HASH` sur le serveur, ou remplacer la constante du dépôt puis redéployer.

### Formulaire de contact

`POST /api/send` et `POST /api/partners` valident les champs avec un schéma Zod partagé (`src/lib/schemas/contact.ts`, `src/lib/schemas/partner.ts`), échappent le HTML du mail, et appliquent une garde réutilisable (`src/lib/security/form-guard.ts`) : honeypot, limite de débit, Turnstile.

La limite est de **5 envois / 10 minutes / adresse IP / instance**, en mémoire, avec un seau distinct pour le contact et pour les partenaires. En serverless (Vercel), chaque instance a son propre compteur : la limite repart à zéro au cold start et n'est pas globale. Le proxy (`src/proxy.ts`) exclut `/api` et ne porte pas ce compteur. Un store partagé (Postgres) serait nécessaire pour une limite ferme entre instances.

Sur Vercel (`process.env.VERCEL`), la clé de débit est le premier saut de `x-forwarded-for`, en-tête écrasé par la plateforme. Hors Vercel, cet en-tête est ignoré : un client peut le forger. On retombe alors sur `x-real-ip`, puis sur un seau `unknown`.

Le formulaire partenaires envoie un message à `CONTACT_EMAIL`, puis un accusé au partenaire dans la langue de la page (délai de réponse et lien WhatsApp), seulement si l'envoi à l'équipe a réussi. Rien n'est écrit en base. En développement, sans `RESEND_API_KEY`, l'écran de succès s'affiche mais aucun e-mail ne part.

### Cartes « I will be here »

La page `/i-will-be-here` (et `/en/i-will-be-here`) prépare la carte du Grok Bot Meetup Douala. Le PNG 1080×1080 est dessiné dans le navigateur. `POST /api/cards` reprend le schéma Zod (`src/lib/schemas/card.ts`) et la garde des autres formulaires : honeypot, limite de débit (30 tentatives puis 6 enregistrements / 10 minutes / IP / instance), Turnstile si les deux clés sont définies.

En local les fichiers vont dans `data/cards/`. Sur Vercel, créer un store **privé** (`vercel blob create-store cartes-meetup --access private`), le relier au projet, et laisser Vercel poser `BLOB_STORE_ID`. Ne pas ajouter `BLOB_READ_WRITE_TOKEN` pour ce store : l'application lit et écrit avec `access: "private"`. Sans Blob, un déploiement Vercel refuse l'enregistrement (le disque de la fonction n'est pas conservé).

La page `/admin/cards` liste les cartes pour une session admin (`ADMIN_PASSWORD` ou l'empreinte scrypt). Elle propose le téléchargement d'une carte et une archive zip.

Le widget Turnstile doit être créé en mode Invisible dans Cloudflare. La page `/privacy` renvoie vers l'addendum Turnstile, exigé pour ce mode. Elle décrit aussi le formulaire partenaires. Elle contient des mentions **À confirmer** (responsable du traitement, durée de conservation, contact pour la suppression) à valider avant mise en production. Ces mentions ne sont pas remplies dans le dépôt.

---

## Structure du projet

```text
cursor-cameroun/
├── src/
│   ├── app/              # Routes App Router (layouts, pages, API)
│   ├── components/       # Composants réutilisables
│   ├── data/             # Données statiques (events, links…)
│   └── lib/              # Schémas, e-mail, garde anti-spam, auth
├── messages/             # Traductions FR / EN
├── public/               # Assets statiques (images, brand, gallery)
├── scripts/              # Scripts utilitaires
├── AGENT.md              # Règles d'usage Cursor (hackathon)
├── .cursorrules          # Règles projet Cursor AI
└── next.config.ts        # Configuration Next.js
```

---

## Conformité CDC

Conformité au Cahier des Charges officiel (v2.0) :

| Exigence | Statut |
| --- | --- |
| Pages obligatoires (Home, Events, Gallery, Roadmap, Community) | ✅ |
| Navigation responsive + CTA rejoindre | ✅ |
| i18n FR/EN | ✅ |
| Thème sombre par défaut + thème clair | ✅ |
| Sitemap + robots.txt | ✅ |
| Metadata SEO sur les pages principales | ✅ |
| Lazy-loading images | ✅ |
| Migration WebP/AVIF (toutes sources) | 🔄 |
| Carte Cameroun interactive | ✅ |
| Enrichissement carte (10 régions) | 🔄 |

---

## Aperçus visuels

### Édition du AGENT.md avec Cursor

![Agent MD](public/gallery/AGENT.png)

### Session de mise à jour du README

![README](public/gallery/README.png)

### Session de travail collaboratif

![Session de Travail](public/gallery/WORK.png)

---

## Contribution

Les contributions sont les bienvenues ! Voici comment participer :

1. **Fork** le dépôt
2. Créer une branche : `git checkout -b feat/ma-feature`
3. Committer les changements : `git commit -m "feat: description de la feature"`
4. Pousser la branche : `git push origin feat/ma-feature`
5. Ouvrir une **Pull Request** vers `main`

Merci de respecter la convention de commit [Conventional Commits](https://www.conventionalcommits.org/).

---

## Auteur

**Azangue Leonel** — Contributeur principal

[![GitHub](https://img.shields.io/badge/GitHub-Delmat237-181717?style=flat-square&logo=github)](https://github.com/Delmat237)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-leonel--azangue-0A66C2?style=flat-square&logo=linkedin)](https://www.linkedin.com/in/leonel-azangue)
[![Email](https://img.shields.io/badge/Email-azangueleonel9@gmail.com-EA4335?style=flat-square&logo=gmail)](mailto:azangueleonel9@gmail.com)
[![WhatsApp](https://img.shields.io/badge/WhatsApp-%2B237%2069%20477%203472-25D366?style=flat-square&logo=whatsapp)](https://wa.me/237694773472)

---

Fait avec ❤️ au Cameroun · Propulsé par [Cursor](https://cursor.sh/) & [Next.js](https://nextjs.org/)
