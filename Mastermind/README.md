# Mastermind — La Table

Version web mobile à deux joueurs. Chaque joueur crée un code de quatre couleurs puis tente de deviner celui de l’autre en dix propositions maximum. Les couleurs peuvent être répétées. Les indices indiquent le nombre de couleurs bien placées et le nombre de bonnes couleurs mal placées.

Les rôles s’inversent après la première manche. La personne qui trouve son code en moins d’essais gagne la partie ; un code non trouvé compte comme onze essais. La logique suit les règles classiques de Mastermind.

La connexion s’appuie sur PeerJS et son service public de signalisation, puis utilise un canal pair à pair. Pour une version pérenne, prévoir un service de signalisation/relais maîtrisé et une reprise de connexion.
