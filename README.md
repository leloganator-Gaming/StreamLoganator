# StreamLoganator

Studio web de préparation d'une diffusion multi-plateforme.

## État du projet

- `index.html` : interface du studio et aperçu caméra local.
- Supabase : projet `StreamLoganator` en région Europe (`eu-west-1`).
- Base de données : profils, sessions de direct et destinations, avec Row Level Security activée.
- Le relais vidéo multi-destination n'est pas encore installé. Le bouton de lancement du direct reste volontairement désactivé.

## Publication GitHub Pages

Le workflow `.github/workflows/pages.yml` déploie automatiquement le contenu du dépôt sur GitHub Pages à chaque mise à jour de `main`.

Dans GitHub, ouvrez **Settings → Pages** et sélectionnez **GitHub Actions** comme source de publication si ce n'est pas déjà fait. Ensuite, consultez **Actions** pour suivre le déploiement.

## Sécurité

Ne placez jamais de clé Supabase secrète, de clé de service, ni de clé de diffusion RTMP dans le code du navigateur. Les clés des plateformes devront être conservées côté serveur, dans un composant sécurisé.

## Architecture prévue

1. GitHub Pages : interface web statique.
2. Supabase Auth et Postgres : comptes, profils, sessions et destinations.
3. Service de relais vidéo séparé : réception du flux et redistribution vers les plateformes sélectionnées.
