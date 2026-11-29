# Puissance 4 — La Table

Version web mobile à deux joueurs, avec un code de salle à partager. Chaque coup est vérifié par le joueur qui a créé la partie ; la grille et le tour courant sont synchronisés en direct.

La règle suit le principe classique de Hasbro : aligner quatre pions horizontalement, verticalement ou en diagonale. La partie s’achève aussi en match nul si la grille est pleine.

La connexion s’appuie sur PeerJS et son service public de signalisation, puis utilise un canal pair à pair. Pour une version pérenne, prévoir un service de signalisation/relais maîtrisé et une reprise de connexion.
