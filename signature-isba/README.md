# Générateur de signatures mail — Institut Sainte-Begge d'Andenne

Petit outil web (une seule page HTML, aucune dépendance) qui permet à chaque membre du personnel de créer sa signature mail officielle : on remplit, on copie, on colle dans Outlook ou Gmail.

## Contenu du dépôt

| Fichier | Rôle |
| --- | --- |
| `index.html` | Le générateur (formulaire, aperçu clair/sombre, copie, téléchargement `.htm`, guide d'installation) |
| `logo_ISBA_signature.png` | Logo allégé (240 × 240 px, ±8 Ko) inséré dans les signatures |
| `separateur.png` | Barre verticale arrondie (dégradé bleu ciel → bleu marine) placée entre le logo et le texte |
| `favicon.png` | Icône de l'onglet du navigateur |

## La signature

Logo centré à gauche, barre arrondie en dégradé, puis nom, fonction, nom de l'école en petites capitales, implantation, et coordonnées alignées avec des étiquettes (TÉL, GSM, MAIL, WEB). Le GSM et le mail sont facultatifs : leur ligne disparaît s'ils sont vides.

La barre arrondie est une image : c'est la seule façon d'obtenir des bouts arrondis dans Outlook classique, qui ignore `border-radius`.

## Mise en ligne sur GitHub Pages

1. Créez un dépôt (ex. `signature-isba`) et déposez-y les fichiers, à la racine.
2. **Settings › Pages** › Source : *Deploy from a branch* › branche `main`, dossier `/ (root)` › **Save**.
3. Après une minute, l'outil est en ligne à l'adresse `https://<compte>.github.io/signature-isba/`.

Le logo est cherché automatiquement à côté de `index.html` : rien à régler. Si la page affiche un bandeau orange « Logo introuvable », vérifiez que `logo_ISBA_signature.png` est bien publié.

> Ouvert en local (double-clic sur le fichier), l'outil fonctionne mais affiche un bandeau « Mode test » : le logo des signatures copiées ne serait pas visible chez les destinataires. Diffusez toujours l'adresse GitHub Pages.

## Personnaliser

Tout se règle dans le bloc `CONFIG` en haut du script de `index.html` :

- `implantations` : nom, adresse et téléphone de chaque site (Site du Chapitre, Sainte-Begge Pro, CEFA) ;
- `labelGsm` : étiquette du second numéro (« GSM » par défaut) ;
- `reseaux` : liste vide par défaut (ligne masquée). Exemple : `{ nom: "Facebook", url: "https://www.facebook.com/..." }` ;
- `logoUrl` : à remplir seulement pour héberger le logo ailleurs (adresse absolue) ;
- `site`, `siteLabel`, `nomFichierHtm`.

Couleurs de la charte (extraites du logo) : bleu marine `#2B4C77`, bleu ciel `#53C2EC`, crème `#FDFCF9`.

## Confidentialité

Aucune donnée n'est envoyée nulle part : les champs sont mémorisés uniquement dans le navigateur de la personne (localStorage) pour qu'elle retrouve sa saisie.
