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

## Choix techniques à faire avant le déploiement

- Mode d'ingestion : WebRTC ou RTMP depuis un logiciel externe.
- Serveur média : solution auto-hébergée ou service géré.
- Sorties : RTMP/RTMPS pour les plateformes qui le prennent en charge.
- Gestion des clés : stockage secret côté serveur, avec procédure de révocation.
- Surveillance : état de chaque sortie, débit, erreurs et durée de diffusion.

## Ordre de réalisation

1. Comparer les solutions compatibles et vérifier leurs coûts réels, limites et conditions.
2. Choisir une solution sans engager de dépense sans validation préalable.
3. Déployer un relais de test privé, sans diffusion publique.
4. Tester une seule destination avec un compte de test.
5. Ajouter les autres sorties et les mécanismes de reprise.
6. Connecter les boutons de l'interface au véritable état du serveur.
7. Réaliser un audit de sécurité et un test de charge avant ouverture.

## État actuel

Le relais vidéo n'est pas déployé. L'aperçu caméra actuel reste local au navigateur. Les boutons de diffusion ne doivent pas prétendre qu'un direct est lancé tant que le serveur média ne confirme pas son démarrage.
