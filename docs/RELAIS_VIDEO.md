# Étape suivante — moteur de relais vidéo

## Objectif

Une seule source vidéo/audio doit être reçue une fois, puis redistribuée vers les destinations sélectionnées (YouTube Live, Twitch, Kick et Facebook Live). La page GitHub Pages reste l'interface de contrôle ; Supabase conserve les comptes, profils et paramètres. Le transport vidéo continu doit être assuré par un service média séparé.

## Architecture cible

1. **Navigateur** : demande l'accès caméra/micro après une action explicite de l'utilisateur, affiche l'aperçu local et transmet le flux à un point d'ingestion sécurisé.
2. **Serveur média** : reçoit le flux entrant, le valide, puis le relaie vers chaque destination activée. Il doit gérer les erreurs par destination, les reconnexions et l'arrêt propre du direct.
3. **API de contrôle** : authentifie l'utilisateur, vérifie qu'il possède la session et ses destinations, puis autorise le serveur média à démarrer/arrêter la diffusion.
4. **Supabase** : conserve les métadonnées et l'état de session. Les clés de diffusion ne doivent jamais être renvoyées au navigateur ni enregistrées dans une table lisible par les clients.
5. **Interface** : affiche l'état réel du relais (connexion, diffusion, erreur, arrêt) à partir de réponses serveur vérifiées, et non d'un simple changement visuel.

## Conditions de sécurité

- Ne jamais stocker de clé RTMP dans `index.html`, le stockage local du navigateur, les journaux ou les tables accessibles aux utilisateurs.
- Utiliser des secrets serveur et des autorisations courtes, limitées à l'utilisateur et à la session.
- Appliquer une vérification de propriété sur chaque action de démarrage, d'arrêt et de modification de destination.
- Ne pas exposer de point d'ingestion public sans authentification ou jeton temporaire.
- Limiter le nombre de destinations et la durée des sessions selon les capacités du serveur.
- Demander le consentement avant d'activer caméra et microphone ; afficher clairement quand la capture est active.

## Choix technique recommandé pour le premier prototype

- **Serveur média : MediaMTX.** Il sait recevoir plusieurs protocoles de publication, notamment RTMP et WebRTC, puis transférer un flux vers des destinations externes RTMP. Le protocole d'entrée peut être différent du protocole de sortie.
- **Entrée navigateur : WebRTC/WHIP**, après consentement explicite à la caméra et au microphone. Une entrée RTMP depuis OBS pourra servir de solution de test alternative.
- **Sorties : RTMP/RTMPS** vers les destinations autorisées. Le transfert natif de MediaMTX est à privilégier lorsqu'il suffit ; FFmpeg ne sera ajouté que si un format, un codec ou un traitement l'exige.
- **Encodage :** si FFmpeg est requis pour plusieurs sorties, son muxer `tee` permet de réutiliser un seul encodage au lieu d'encoder séparément pour chaque plateforme. Le mode FIFO peut isoler les sorties et mieux absorber les différences de latence.
- **Contrôle :** une API de relais distincte authentifie l'utilisateur, vérifie la propriété de la session et configure les destinations à la demande. Les clés ne doivent jamais être dans le navigateur, les journaux ou les fichiers de configuration publics.
- **Déploiement :** GitHub Pages reste l'interface et Supabase l'authentification/la base. Aucun des deux ne remplace un serveur média persistant. Le premier test sera local et privé ; aucun hébergement payant ne sera activé sans estimation et validation du coût.

Références techniques : [MediaMTX — Forward streams](https://mediamtx.org/docs/features/forward), [FFmpeg — Tee muxer](https://www.ffmpeg.org/ffmpeg-formats.html).

## Ordre de réalisation

1. Comparer les solutions compatibles et vérifier leurs coûts réels, limites et conditions.
2. Choisir une solution sans engager de dépense sans validation préalable.
3. Déployer un relais de test privé, sans diffusion publique.
4. Tester une seule destination avec un compte de test.
5. Ajouter les autres sorties et les mécanismes de reprise.
6. Connecter les boutons de l'interface au véritable état du serveur.
7. Réaliser un audit de sécurité et un test de charge avant ouverture.

## Prototype local préparé

Le dépôt contient maintenant `docker-compose.yml`, `mediamtx.yml` et le guide `docs/PROTOCOLE_TEST_LOCAL.md`. Ils démarrent MediaMTX en local avec seulement WHIP/WebRTC activé et des ports liés à `127.0.0.1`. Le serveur n'est pas public, n'est pas hébergé en continu et n'envoie aucun flux aux plateformes. L'interface web n'est pas encore reliée à cette entrée WHIP.

## État actuel

Le relais multi-plateformes n'est pas déployé. L'aperçu caméra actuel reste local au navigateur. Les boutons de diffusion ne doivent pas prétendre qu'un direct est lancé tant que le serveur média ne confirme pas son démarrage.
