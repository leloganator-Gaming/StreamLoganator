# StreamLoganator

Studio web de gestion des configurations de diffusion multi-plateforme.

## Déjà opérationnel

- Interface web responsive en français, thème noir et or.
- Création de compte et connexion par e-mail avec Supabase Auth.
- Confirmation d'adresse e-mail et demande de réinitialisation de mot de passe.
- Profils utilisateurs avec nom affiché et photo facultative.
- Stockage privé des photos dans Supabase Storage, avec règles par utilisateur.
- Création, modification, sélection et suppression de configurations de direct.
- Choix des destinations YouTube Live, Twitch, Kick et Facebook Live.
- Politiques Row Level Security sur les données personnelles.
- Aperçu caméra local dans le navigateur. Aucun flux n'est envoyé ou enregistré par l'aperçu.

## Infrastructure

- Frontend : GitHub Pages.
- Base de données et Auth : Supabase, région Europe `eu-west-1`.
- Projet Supabase : `zmxbbiyqkdzvkhnxevjh`.
- Bucket Storage privé : `stream-assets`.
- Tables : `profiles`, `stream_sessions`, `stream_destinations`.

## Publication GitHub Pages

Le workflow `.github/workflows/pages.yml` déploie le site à chaque push sur `main`.

Dans GitHub, vérifiez **Settings → Pages → Build and deployment → Source: GitHub Actions**. Consultez ensuite l'onglet **Actions** pour voir l'état du dernier déploiement.

## Configuration Supabase Auth

Dans Supabase, ouvrez **Authentication → URL Configuration** et ajoutez l'URL GitHub Pages du site dans **Site URL** et **Redirect URLs**. Le flux de confirmation d'e-mail et de réinitialisation utilise l'URL actuelle du site.

## Limite actuelle : relais vidéo

La sélection des plateformes et la sauvegarde des configurations fonctionnent, mais le relais vidéo multi-RTMP n'est pas encore installé. Le navigateur ne peut pas, à lui seul, redistribuer un flux vers plusieurs plateformes. Supabase Edge Functions ne sont pas un serveur média RTMP adapté à un flux vidéo continu.

Pour activer le direct réel, il faudra un serveur média/relay dédié et des identifiants OAuth ou clés de diffusion fournis par chaque plateforme. Les clés doivent rester côté serveur, jamais dans le JavaScript public. Aucun service payant n'a été activé ni aucun coût supplémentaire engagé dans cette étape.

## Sécurité

- Les clés de diffusion et secrets ne sont pas intégrés au dépôt.
- Le navigateur utilise uniquement une clé Supabase publishable, conçue pour être publique.
- Les accès aux profils, sessions, destinations et fichiers sont contrôlés par l'authentification et RLS.
