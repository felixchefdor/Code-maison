# La Caisse du marché

Petite application web installable conçue pour encaisser rapidement au marché. Les produits (photo, nom, prix de vente et coût d’achat facultatif) sont enregistrés dans le stockage local du navigateur. Pour fonctionner hors ligne et être installée, ouvrez-la depuis une adresse HTTPS ou depuis localhost.

## Utilisation

1. Appuyer sur « Étal » et ajouter les références. « Terminer » revient à la caisse.
2. Choisir un produit au kilo, saisir son poids en grammes (par exemple 1578 pour 1 578 g) : le prix est calculé avec le tarif au kilo. Pour un produit à l’unité ou à la botte, saisir le nombre voulu ou utiliser les boutons + et −. Le prix est arrondi au multiple de 10 centimes le plus proche.
3. Ajouter les lignes au panier. Ajuster leur quantité ou les supprimer.
4. À l’ouverture de l’application, choisir un lieu de marché déjà enregistré ou en créer un, puis appuyer sur « Ouvrir le marché ». Cette étape est obligatoire pour accéder à la caisse. La date et l’heure sont enregistrées automatiquement. Associer les produits vendus à cet endroit. Le total apparaît sous le panier ; appuyer sur « Client suivant » enregistre la vente et prépare la suivante.

À la clôture du marché, le récapitulatif s’ouvre automatiquement. Il affiche le nombre de clients servis (une vente encaissée compte pour un client), le chiffre d’affaires, les quantités vendues et des classements par chiffre d’affaires, volume et marge brute. La marge brute nécessite un coût d’achat renseigné pour chaque produit ; elle ne tient pas compte des frais fixes. Les ventes enregistrées avant la saisie des poids conservent leurs données historiques. Le compte rendu affiche aussi la météo horaire observée à la station Météo-France de Rennes-Saint-Jacques, près de Bruz (température, précipitations, couverture nuageuse et vent), et ces champs sont inclus dans le CSV. Le bouton « Historique » réunit tous les marchés et toutes les ventes, avec accès au bilan de chaque marché. Les bilans comprennent des graphiques du chiffre d’affaires par légume et par heure. Le bilan d’un marché et tout l’historique peuvent être exportés en CSV, ouvrable dans Excel. Les ventes sont conservées localement sur le téléphone et ne font pas partie du fichier de partage des étals. Une vente peut être annulée depuis son bilan.

Le panier et la quantité en cours sont sauvegardés automatiquement sur le téléphone. Si tu quittes la page avec un marché ouvert ou un panier en cours, le navigateur affiche sa confirmation standard ; si tu quittes, le brouillon sera restauré à la prochaine ouverture. Tu peux aussi vider le panier avant de quitter.

## Publications

Chaque révision publiée reçoit un dossier d’URL distinct, `caisse-marche-<empreinte-du-contenu>`, et un cache PWA qui lui est propre. Les anciennes révisions restent en place pour que leurs liens ne soient pas remplacés. L’adresse stable https://felixchefdor.github.io/Code-maison/caisse-marche/ sert toujours la dernière version publiée ; utilise cette adresse pour installer l’application sur chaque téléphone. Le service worker vérifie les mises à jour à l’ouverture et installe automatiquement le nouveau code. Les données de l’application sont conservées indépendamment du code. L’adresse exacte de chaque révision reste affichée dans les journaux de l’action GitHub « Publish Caisse du marché ».


## Plusieurs étals

Les produits et photos existants sont repris automatiquement dans « Mon étal » à la première ouverture de cette version. Dans le bouton « Étal », tu peux enregistrer ou renommer l’étal actif, en créer un autre et charger un étal déjà enregistré. Les étals sont conservés sur ce téléphone et restent disponibles lorsque l’application change de version. Les ventes et les marchés sont également enregistrés séparément sur chaque téléphone ; il faut configurer une base en ligne partagée pour les centraliser.


Dans « Étal », les boutons d’export et d’import permettent de garder une copie JSON de tous les étals et de leurs photos, ou de la restaurer sur ce téléphone. Sur téléphone, le partage du fichier permet de choisir une destination disponible dans le menu système.
