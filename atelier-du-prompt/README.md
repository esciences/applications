# L'atelier du prompt

Transformer une demande vague en consigne utile pour une IA — un parcours interactif de 15 à 25 minutes, aligné sur le module **M1A** du Parcours Référent·e IA (TechnofuturTIC), à utiliser en formation ou en autonomie.

## 1. Ouvrir l'application localement

Aucune installation n'est nécessaire.

1. Téléchargez ou clonez ce dossier (`atelier-du-prompt/`).
2. Double-cliquez sur `index.html`, ou ouvrez-le depuis votre navigateur (Chrome, Firefox, Edge, Safari…) via `Fichier > Ouvrir`.
3. L'atelier fonctionne immédiatement, sans connexion Internet, sans compte et sans clé d'API.

Vous pouvez aussi le déposer sur un espace d'hébergement statique (site d'école, clé USB partagée, intranet) : il n'y a ni serveur ni base de données à configurer.

## 2. Structure des fichiers

```
atelier-du-prompt/
├── index.html      Structure des 5 étapes du parcours
├── styles.css       Palette, mise en page et responsive
├── script.js        Logique : navigation, sauvegarde, analyse locale
├── fonts/           Montserrat et Nunito auto-hébergées (licence OFL)
└── README.md        Ce document
```

Le parcours comporte 5 étapes définies dans `index.html` (une balise `<section class="step">` par étape) :

1. Accueil et découverte des 4 ingrédients d'un bon prompt (Rôle, Tâche, Contraintes, Format).
2. Observation d'une demande vague, ingrédients manquants et comparaison de deux formulations.
3. Construction guidée d'un prompt en 5 rubriques (Rôle, Contexte, Tâche, Contraintes, Format) et structuration en Markdown.
4. Trois techniques de prompting (zero-shot, few-shot, étape par étape) puis défi : améliorer un prompt vague, avec analyse locale.
5. Activité d'itération (ajuster un prompt après une réponse imparfaite), récupération du prompt final et checklist avant utilisation.

Cette structure reprend les repères enseignés dans le module M1A (cadre Rôle-Tâche-Contraintes-Format, méga-prompt en Markdown, techniques de base, principe d'itération), sans reprendre les sujets couverts ailleurs dans le module (choix d'un outil, sobriété énergétique, usages pédagogiques détaillés).

## 3. Modifier les exemples de prompts

Tous les textes d'exemple sont centralisés dans `script.js` :

- **Exemple complété (étape 3)** : objet `exampleCompletee`, en haut du fichier. Modifiez les cinq propriétés (`role`, `contexte`, `tache`, `contraintes`, `format`) pour proposer un autre exemple type.
- **Suggestions rapides (« Besoin d'une idée ? »)** : ce sont des boutons `<button class="chip">` dans `index.html`, à l'intérieur de chaque `<div class="chip-group">`. Ajoutez, modifiez ou supprimez ces boutons librement.
- **Défis de l'étape 4** : objet `challenges` dans `script.js`. Chaque défi a une demande de départ (`original`) et une piste d'amélioration (`piste`). Vous pouvez changer le texte, ou dupliquer un défi (n'oubliez pas d'ajouter la carte correspondante dans `index.html`, section `#challenge-picker`).
- **Techniques de prompting (étape 4)** : les 3 cartes et les 3 exemples à reconnaître sont dans `index.html` (`.technique-card` et `.technique-row`) ; les réponses attendues sont dans l'attribut `data-answer` de chaque `.technique-row`.
- **Demande vague et réponse simulée de l'étape 2** : directement dans `index.html`, sections `.prompt-sample` et `.ai-bubble`.
- **Activité d'itération (étape 5)** : prompt et réponse imparfaite directement dans `index.html`, section `#step-5` (avant la checklist finale) ; la piste correspondante est juste en dessous.

## 4. Modifier la palette de couleurs et la typographie

Toutes les couleurs sont définies comme variables CSS au début de `styles.css`, dans le bloc `:root` — la palette actuelle reprend la charte du support M1A :

```css
:root {
  --color-bg: #f4f4f4;        /* fond général, clair (« paper ») */
  --color-navy: #1f3440;      /* bleu nuit — titres, en-tête */
  --color-teal: #2c6566;      /* fond secondaire du dégradé d'en-tête */
  --color-turq: #1e9a8f;      /* couleur d'action principale */
  --color-gold: #c99a1f;      /* accent (liseré des citations) */
  --color-ok: #1f9d6b;        /* vert — validation, succès */
  ...
}
```

Changez ces valeurs pour adapter l'atelier à une autre charte graphique. Le reste de la feuille de style utilise ces variables : il n'est pas nécessaire de modifier chaque règle individuellement.

Les polices (Montserrat pour les titres, Nunito pour le texte) sont auto-hébergées dans `fonts/` sous licence OFL — aucune dépendance à un CDN. Pour changer de police, remplacez les fichiers `.woff2` et les règles `@font-face` en haut de `styles.css`.

## 5. Confidentialité et fonctionnement hors ligne

- **Aucune donnée n'est envoyée sur Internet.** L'application ne fait aucun appel réseau, ne contacte aucune IA et n'utilise aucune clé d'API.
- Vos réponses (textes saisis, choix effectués, progression) sont enregistrées uniquement dans le `localStorage` de votre navigateur, sur votre propre appareil. Elles ne sont ni transmises, ni partagées, ni consultées par un tiers.
- Le bouton « Recommencer » demande une confirmation avant d'effacer ces données locales.
- Aucune donnée personnelle d'élève n'est demandée ni stockée par l'application ; la checklist finale rappelle d'ailleurs de ne jamais transmettre d'informations identifiantes sur vos élèves à une IA.
- L'atelier fonctionne entièrement hors ligne une fois les fichiers chargés dans le navigateur.

## Limites à connaître

- Le cadre Rôle-Tâche-Contraintes-Format est un repère pédagogique, pas une formule universelle : il est présenté comme tel tout au long du parcours.
- L'« analyse locale » (étapes 3, 4 et 5) repère des mots-clés (rôle, contexte, tâche, contraintes, format) par expressions régulières simples. Elle ne comprend pas le sens du texte et ne remplace pas un jugement professionnel.
- Les réponses d'IA affichées aux étapes 2 et 5 sont des exemples rédigés à l'avance, pas de véritables réponses générées : c'est une simulation à but pédagogique, clairement annoncée comme telle dans l'interface.
- L'activité « techniques de prompting » (étape 4) a une correction automatique fiable (reconnaître zero-shot / few-shot / étape par étape est une question factuelle) ; l'activité d'itération (étape 5) n'en a pas et s'appuie sur une grille d'autoévaluation plutôt que sur une correction automatique.

