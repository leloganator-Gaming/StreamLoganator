# Connexion des plateformes — StreamLoganator

État : la fonction Supabase `platform-oauth` est déployée (version 8), le stockage chiffré des jetons est en place ; le callback utilise désormais le schéma `public` correspondant à la migration actuelle et l'interface GitHub Pages contient les commandes de connexion/déconnexion. Aucune application OAuth n'est encore enregistrée et aucun compte de plateforme n'est encore connecté.

## Architecture obligatoire

- Le navigateur ne reçoit jamais de client secret, de refresh token ou de clé de diffusion.
- Les démarrages OAuth et les échanges de codes doivent passer par une Supabase Edge Function.
- Utiliser Authorization Code + PKCE quand la plateforme le prend en charge, un paramètre `state` aléatoire à usage unique, une URI de redirection exacte et une validation côté serveur.
- Les jetons doivent être chiffrés avant stockage et accessibles uniquement par le serveur.
- Ne demander que les permissions indispensables et permettre la révocation/déconnexion.
- Une connexion de compte ne crée pas à elle seule un direct : le relais vidéo multi-destinations reste un composant séparé.

## URI de retour à enregistrer

`https://zmxbbiyqkdzvkhnxevjh.supabase.co/functions/v1/platform-oauth/callback`

Cette URI doit être identique caractère par caractère dans les réglages de chaque application développeur. Si le nom ou l'URL de la fonction change, il faudra aussi modifier les URI enregistrées.

## YouTube Live

### Configuration Google à faire en premier

- Dans Google Cloud Console, créez un projet dédié nommé `StreamLoganator` (ou sélectionnez le projet déjà prévu).
- Activez **YouTube Data API v3**. L'API Live Streaming utilise cette API.
- Dans Google Auth Platform, configurez l'écran de consentement. Pour les premiers essais, gardez l'application en mode **Testing** et ajoutez uniquement les comptes Google autorisés comme testeurs.
- Créez un identifiant OAuth de type **Web application**.
- Dans **Authorized redirect URIs**, ajoutez exactement l'URI ci-dessous. Le flux serveur n'a pas besoin d'une origine JavaScript autorisée.
- Copiez le Client ID et le Client Secret directement dans les secrets Supabase ; ne les transmettez pas dans le chat et ne les commitez pas dans GitHub.

URI de retour exacte :

`https://zmxbbiyqkdzvkhnxevjh.supabase.co/functions/v1/platform-oauth/callback`

Le premier raccordement demande uniquement `youtube.readonly` pour identifier la chaîne. C'est volontairement limité. La création et la gestion d'une diffusion YouTube nécessiteront une autorisation supplémentaire `https://www.googleapis.com/auth/youtube` au moment où cette fonctionnalité sera ajoutée ; cette permission plus large ne doit pas être demandée avant d'être utile. YouTube exige également que la chaîne soit activée et éligible au direct.

1. Créer/sélectionner un projet dans Google Cloud Console.
2. Activer YouTube Data API v3 (les méthodes Live Streaming sont exposées par cette API).
3. Configurer l'écran de consentement OAuth (nom StreamLoganator, e-mail d'assistance, domaine et politique de confidentialité).
4. Créer un identifiant OAuth de type application Web.
5. Ajouter l'URI de retour ci-dessus.
6. Le code actuel demande `youtube.readonly` pour identifier la chaîne et afficher son nom. L'API Live exigera ensuite un scope de gestion de chaîne adapté avant l'activation du relais. L'API Live exige OAuth utilisateur ; un compte de service ne convient pas pour agir sur une chaîne YouTube personnelle.

Console : https://console.cloud.google.com/apis/credentials
Documentation OAuth Live : https://developers.google.com/youtube/v3/live/authentication
Documentation identifiants : https://developers.google.com/youtube/data/live/registering_an_application

Secrets à configurer côté serveur : `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

## Twitch

1. Enregistrer StreamLoganator dans le portail développeur Twitch.
2. Ajouter l'URI de retour exacte.
3. Conserver le Client ID et le Client Secret uniquement dans les secrets Supabase.
4. Utiliser Authorization Code Grant avec PKCE S256, vérifier `state`, demander les scopes minimaux puis gérer l'expiration/révocation des jetons. L'API Helix `/users` permet de vérifier l'identité avec un jeton utilisateur ; aucun scope de lecture d'e-mail n'est demandé.

Portail : https://dev.twitch.tv/console/apps
Documentation OAuth : https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/

Secrets : `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`.

## Kick

1. Se connecter au compte Kick, activer l'authentification à deux facteurs, puis ouvrir Account Settings > Developer.
2. Créer une application et renseigner l'URI de retour exacte.
3. Utiliser OAuth 2.1 Authorization Code Grant avec PKCE S256 et un `state` aléatoire.
4. Demander seulement les scopes nécessaires. `user:read` et `channel:read` suffisent à identifier/lire le compte ; les scopes d'écriture ou `streamkey:read` ne doivent être demandés que si une fonction correspondante est réellement mise en œuvre et justifiée.

Portail : https://kick.com/settings/developer
Documentation officielle OAuth : https://github.com/KickEngineering/KickDevDocs/blob/main/getting-started/generating-tokens-oauth2-flow.md
Configuration d'application : https://github.com/KickEngineering/KickDevDocs/blob/main/getting-started/kick-apps-setup.md
Scopes : https://github.com/KickEngineering/KickDevDocs/blob/main/scopes/scopes.md

Secrets : `KICK_CLIENT_ID`, `KICK_CLIENT_SECRET`.

## Facebook Live

1. Créer une application Meta dans Meta for Developers et ajouter le produit/API Facebook Login adapté.
2. Configurer l'URL OAuth de redirection exacte et les domaines autorisés.
3. Demander les permissions Meta strictement nécessaires au type de destination (profil professionnel ou Page) et au niveau d'accès réellement pris en charge.
4. L'échange du code OAuth Meta est effectué côté serveur via l'endpoint de jeton Graph API ; le code envoie les paramètres d'échange en query string, comme attendu par cet endpoint.
5. Vérifier les exigences d'examen de l'application et d'accès avancé avant de promettre une disponibilité publique.
6. Les règles d'éligibilité du compte/Page peuvent limiter la création de directs.

Portail : https://developers.facebook.com/apps/
Documentation Live Videos : https://developers.facebook.com/docs/graph-api/reference/user/live_videos/

Secrets : `META_APP_ID`, `META_APP_SECRET`.

## Secrets communs à prévoir dans Supabase

- `APP_BASE_URL` : `https://leloganator-gaming.github.io/StreamLoganator/`.
- `OAUTH_CALLBACK_URL` : `https://zmxbbiyqkdzvkhnxevjh.supabase.co/functions/v1/platform-oauth/callback` (facultatif : cette valeur est déjà celle par défaut du code).
- `OAUTH_ENCRYPTION_KEY` : clé aléatoire de 32 octets encodée en base64, utilisée pour chiffrer les jetons avant stockage. À générer localement avec `openssl rand -base64 32` ou, sous Windows PowerShell : `[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))`.
- `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` pour YouTube.
- `TWITCH_CLIENT_ID` et `TWITCH_CLIENT_SECRET` pour Twitch.
- `KICK_CLIENT_ID` et `KICK_CLIENT_SECRET` pour Kick.
- `META_APP_ID` et `META_APP_SECRET` pour Facebook.
- `META_GRAPH_VERSION` : version Graph API approuvée par votre application Meta (facultatif ; valeur par défaut du code : `v25.0`).

### Où les ajouter

Dans Supabase : projet `StreamLoganator` → Edge Functions → Secrets. Ajouter les paires clé/valeur ci-dessus, puis enregistrer. Ces secrets ne doivent jamais être placés dans le dépôt GitHub. Les variables de plateforme sont nécessaires uniquement pour les plateformes que vous avez configurées ; la clé `OAUTH_ENCRYPTION_KEY` est indispensable au stockage sécurisé.

Après l'ajout des secrets, revenir sur le site, se connecter, puis utiliser le bouton « Connecter » de la plateforme voulue. L'interface affiche les comptes connectés et permet de les déconnecter.

Ne jamais placer ces valeurs dans `index.html`, GitHub, une issue, un chat public ou un journal de débogage. Ne jamais demander à un utilisateur de coller ici un Client Secret ou un jeton de compte.

## Limites fonctionnelles

OAuth relie et autorise un compte. Pour démarrer réellement un live, il faudra ensuite un moteur de relais vidéo et une intégration API/ingest compatible avec chaque plateforme. Ne pas afficher « connecté » avant validation du callback et du compte côté serveur ; ne pas afficher « en direct » avant confirmation du moteur vidéo.
