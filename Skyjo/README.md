# SKYJO — table en ligne

Prototype web mobile pour jouer à deux autour d’une même partie en temps réel.

## Jouer

Publier ce dossier sur un hébergement HTTPS. Le premier joueur crée une table et partage le code à 5 caractères. Le deuxième ouvre la même page et rejoint la table.

Chaque personne retourne deux cartes de sa grille au début. À son tour, elle prend la carte visible de la défausse et la remplace par une carte de sa grille, ou pioche une carte cachée puis choisit de l’échanger ou de la défausser pour retourner une carte de sa grille. Trois cartes de même valeur dans une colonne sont retirées. Quand une grille est révélée, l’autre personne joue un dernier tour. Les scores des manches s’additionnent jusqu’à ce qu’une personne atteigne 100 points ; le plus petit total gagne.

La manche suit la notice officielle de SKYJO publiée par Magilano. Il s’agit d’un prototype indépendant, sans éléments graphiques officiels. La connexion passe par PeerJS et son service public de signalisation ; les actions sont ensuite échangées en pair à pair. Une version pérenne demanderait un service de connexion et de relais maîtrisé, ainsi qu’une gestion de reconnexion.
