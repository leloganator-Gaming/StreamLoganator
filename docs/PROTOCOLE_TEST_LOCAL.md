# Prototype vidéo local — StreamLoganator

## But de cette étape

Démarrer un serveur MediaMTX sur le PC de développement pour valider la réception WebRTC/WHIP avant tout hébergement. Ce prototype ne diffuse vers aucune plateforme et ne transmet rien sur Internet. Il n'y a pas de serveur public ni de coût d'hébergement engagé.

## Prérequis

- Docker Desktop installé et démarré.
- Le dépôt StreamLoganator téléchargé sur le PC.

## Démarrage sous Windows PowerShell

Dans le dossier du dépôt :

```powershell
docker compose up -d
docker compose ps
docker compose logs -f mediamtx
```

Arrêt :

```powershell
docker compose down
```

## Points d'écoute

- WHIP/WebRTC : `http://127.0.0.1:8889`
- Transport média ICE : UDP `127.0.0.1:8189`

Les ports sont explicitement liés à l'interface locale `127.0.0.1`. Ne les remplacez pas par `0.0.0.0` et ne les ouvrez pas dans le routeur. Cette configuration de test n'est pas adaptée à un serveur public.

## Limites du prototype

- L'interface GitHub Pages n'envoie pas encore son flux caméra vers WHIP.
- Aucun flux n'est redirigé vers YouTube, Twitch, Kick ou Facebook.
- Aucun identifiant ou clé de diffusion de plateforme n'est nécessaire pour cette étape.
- Le service n'est pas hébergé en continu : il tourne uniquement quand Docker Desktop fonctionne sur le PC.
- La configuration locale ne remplace pas l'authentification, les jetons temporaires, TLS et le contrôle de session requis avant une mise en production.

## Étapes de validation

1. Vérifier que le conteneur démarre et reste actif.
2. Ajouter un client WHIP au frontend et tester une source locale avec consentement caméra/micro.
3. Vérifier la stabilité du flux et la fermeture correcte de la session.
4. Concevoir ensuite l'API de contrôle sécurisée et le relais multi-sorties.
5. Avant tout serveur distant, comparer les coûts et obtenir une validation explicite.

## Référence

MediaMTX recommande son image Docker `bluenviron/mediamtx:1`. La configuration WHIP/WebRTC est documentée dans le guide officiel : https://mediamtx.org/docs/forward/webrtc et https://mediamtx.org/docs/references/configuration-file.
