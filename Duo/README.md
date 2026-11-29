# DUO — prototype de table partagée

Prototype web mobile pour explorer une partie à deux en temps réel.

## Démarrer

Ouvrir `index.html` pour parcourir l’interface. Pour la connexion entre deux téléphones, publier le dossier sur un hébergement HTTPS statique.

1. Le premier joueur crée une table et partage le code à 5 caractères.
2. Le deuxième joueur saisit ce code dans « Rejoindre ».
3. Chaque personne peut jouer son pion au centre et piocher une couleur.

La connexion s’appuie sur PeerJS et son service public de signalisation. Les données de partie passent ensuite par un canal de données pair à pair. La page charge PeerJS et les polices depuis des CDN, donc une connexion Internet est nécessaire. Pour une vraie version de jeu, il faudra choisir un serveur de signalisation / relais maîtrisé et définir la persistance, la reconnexion et les règles de confidentialité.
