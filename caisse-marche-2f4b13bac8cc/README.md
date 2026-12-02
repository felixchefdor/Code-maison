# La Caisse du marché

Petite application web installable conçue pour encaisser rapidement au marché. Les produits (photo, nom, prix de vente et coût d’achat facultatif) sont enregistrés dans le stockage local du navigateur. Pour fonctionner hors ligne et être installée, ouvrez-la depuis une adresse HTTPS ou depuis localhost.

## Utilisation

1. Appuyer sur « Étal » et ajouter les références. « Terminer » revient à la caisse.
2. Choisir un produit au kilo, saisir son poids en grammes (par exemple 1578 pour 1 578 g) : le prix est calculé avec le tarif au kilo. Pour un produit à l’unité ou à la botte, saisir le nombre voulu ou utiliser les boutons + et −. Le prix est arrondi au multiple de 10 centimes le plus proche.
3. Ajouter les lignes au panier. Ajuster leur quantité ou les supprimer.
4. Ouvrir un marché et lui donner un nom. Saisir le montant remis par le client ; la monnaie est calculée automatiquement. Valider « Vente encaissée · client suivant » pour enregistrer la vente.

La monnaie est rendue en billets de 50 €, 20 €, 10 €, 5 € et en pièces de 2 €, 1 €, 50 c, 20 c, 10 c, 5 c, 2 c et 1 c. À la clôture du marché, le récapitulatif s’ouvre automatiquement. Il affiche le nombre de clients servis (une vente encaissée compte pour un client), le chiffre d’affaires, les quantités vendues et des classements par chiffre d’affaires, volume et marge brute. La marge brute nécessite un coût d’achat renseigné pour chaque produit ; elle ne tient pas compte des frais fixes. Les ventes enregistrées avant la saisie des poids conservent leurs données historiques. Le bilan peut être exporté en CSV. Les ventes sont conservées localement sur le téléphone et ne font pas partie du fichier de partage des étals. Une vente peut être annulée depuis son bilan.

## Publications

Chaque révision publiée reçoit un dossier d’URL distinct, `caisse-marche-<empreinte-du-contenu>`, et un cache PWA qui lui est propre. Les anciennes révisions restent en place pour que leurs liens ne soient pas remplacés. L’adresse exacte de chaque publication est affichée dans les journaux de l’action GitHub « Publish Caisse du marché ».


## Plusieurs étals

Les produits et photos existants sont repris automatiquement dans « Mon étal » à la première ouverture de cette version. Dans le bouton « Étal », tu peux enregistrer ou renommer l’étal actif, en créer un autre et charger un étal déjà enregistré. Les étals sont conservés sur ce téléphone et restent disponibles lorsque l’application change de version.


Dans « Étal », les boutons d’export et d’import permettent de garder une copie JSON de tous les étals et de leurs photos, ou de la restaurer sur ce téléphone. Sur téléphone, le partage du fichier permet de choisir une destination disponible dans le menu système.
