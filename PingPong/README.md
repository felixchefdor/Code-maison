# Ping-Pong — La Table

Mini-jeu en ligne à deux joueurs, contrôlé au doigt ou à la souris. Le créateur de la partie joue en bas du terrain, l’invité en haut. Le premier à marquer cinq points gagne.

Le créateur de la salle héberge l’état de jeu ; la position de la balle, les raquettes et le score sont synchronisés sur le canal pair à pair. La connexion utilise PeerJS et son service public de signalisation. Une version pérenne demanderait un service de signalisation/relais maîtrisé et une reprise de connexion.
