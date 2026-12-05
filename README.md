# Kayeli's King Net — maquette du site vitrine

Site une page, HTML/CSS/JS sans build. Animations : GSAP + ScrollTrigger, Lenis (défilement fluide), Three.js (couronne 3D), chargés depuis un CDN.

## Lancer en local

```bash
npm start
```

Puis ouvrir http://localhost:3000.

## Mettre en ligne sur Railway

1. Pousser ce dossier sur un dépôt GitHub.
2. Railway → New Project → Deploy from GitHub repo → choisir le dépôt.
3. Railway détecte Node et lance `npm start` (le serveur lit la variable `PORT`).
4. Settings → Networking → Generate Domain pour obtenir le lien à envoyer.

Pas de dépendance à installer, pas de variable d'environnement.

## Structure

- `server.js` : petit serveur statique Node.
- `public/index.html` : contenu de la page.
- `public/css/style.css` : styles.
- `public/js/main.js` : preloader, défilement, animations, formulaire.
- `public/js/crown.js` : couronne 3D.
- `public/js/fog.js` : buée à essuyer dans le hero.

La page est en `noindex` (c'est une maquette). À retirer pour la version finale.
Le formulaire ouvre la messagerie du visiteur avec la demande pré-remplie vers kayelisknet@gmail.com (pas de serveur d'envoi).
