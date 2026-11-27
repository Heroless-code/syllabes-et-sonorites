# Syllaber — Syllabes et sonorités

**Sonorités par strophe.** Après l’analyse, descendez à **Sonorités remarquables**. Son sélecteur **Vers / Strophes** modifie uniquement ce récapitulatif ; l’analyse principale garde ses inventaires par vers. En **Strophes**, cliquer sur les sons remarquables cumule leurs surbrillances dans les vers du groupe et y ramène directement. Recliquez sur un son pour masquer sa couleur, puis la rétablir. La version autonome `downloads/syllaber.html` fonctionne hors ligne. Un aperçu de développement local se lance avec `npm run preview` à l’adresse `http://127.0.0.1:8767/`. Les résultats des contrôles figurent dans [validation/validation-locale.json](validation/validation-locale.json), avec les [captures ordinateur](validation/stanza-desktop.png) et [mobile](validation/stanza-mobile.png).

**Compteur de syllabes et analyse des rimes, sonorités et césures de la poésie française. Gratuit, sans compte, avec une version autonome hors ligne.**<br>
**A free French syllable counter and poetry analysis tool for rhymes, sound patterns and estimated caesuras, with a self-contained offline version.**

[**Ouvrir l’application · Open the app**](https://heroless-code.github.io/syllabes-et-sonorites/) · [Télécharger le projet · Download](https://github.com/Heroless-code/syllabes-et-sonorites/archive/refs/heads/main.zip)

[<img src="docs/assets/fr.svg" width="22" alt="France"> Français](#français) · [<img src="docs/assets/gb.svg" width="22" alt="United Kingdom"> English](#english)

![Résultats de l’analyse avec syllabes, sonorités, césure et rimes](docs/screenshots/desktop.jpg)

<a id="français"></a>
## <img src="docs/assets/fr.svg" width="24" alt="France"> Français

Collez un poème et cliquez sur **Analyser**. Activez les outils qui vous intéressent pour explorer le texte dans une seule vue.

Le texte d’exemple est **Le Bateau ivre**, d’Arthur Rimbaud, dans l’édition des *Œuvres complètes* de 1942 sur Wikisource. [Copier les 100 vers](docs/examples/le-bateau-ivre.txt) · [Lire la source](https://fr.wikisource.org/wiki/%C5%92uvres_compl%C3%A8tes_%28Rimbaud%29/Bateau_ivre)

| Fonction | Dans l’application |
| --- | --- |
| **Syllabes** | Affiche les frontières / et le compte par vers, avec une fourchette lorsque plusieurs comptes sont possibles. |
| **Rimes** | Affiche le genre **Fem. / Masc.**, la lettre de chaque famille, la disposition et la richesse. |
| **Disposition** | Reconnaît les rimes plates, croisées, embrassées et redoublées. Les lettres restent cohérentes dans tout le poème. |
| **Richesse** | Distingue les rimes pauvres, suffisantes et riches grâce à des couleurs. |
| **Sonorités** | L’analyse principale reste par vers ; **×1** y ajoute les sons uniques de chaque vers. Dans **Sonorités remarquables**, choisissez **Vers** (par défaut) ou **Strophes**. Seuls les sons remarquables des strophes renvoient au texte principal pour y isoler leurs occurrences. **Tous les sons** ouvre l’inventaire complet du groupe dans le récapitulatif. |
| **Césure** | Propose des coupes en // bleu clair et écrit le découpage au-dessus, comme 6/6 ou 4/4/4. En dernier recours, elle choisit la frontière entre mots la plus proche de la moitié. |
| **Rimes internes** | Indique **Interne** et trace du doré au-dessus des lettres qui portent les sons communs à deux césures, dans une fenêtre de huit vers d’une strophe. |
| **Règle classique** | Affiche une coche ou une croix pour les deux contrôles définis dans la notice, concernant les finales en **-ées** et le **e muet après voyelle**. |
| **Strophes et mobile** | Une ligne vide sépare les strophes. Sur téléphone, les mesures passent sous chaque vers. |

### Utilisation

1. [Ouvrez l’application](https://heroless-code.github.io/syllabes-et-sonorites/) ou téléchargez le projet.
2. Pour une utilisation locale, décompressez le ZIP et ouvrez **downloads/syllaber.html** dans un navigateur récent. Ce fichier HTML contient tous les moteurs et lexiques nécessaires.
3. Collez vos vers, puis cliquez sur **Analyser** ou utilisez **Ctrl + Entrée**.

Le texte et les lexiques sont traités sur votre appareil. Le HTML local fonctionne sans installation et sans connexion. Les options se combinent librement.

Les césures, les prononciations et certains comptes sont des propositions de lecture. La **Règle classique** applique les deux critères documentés. Une vérification littéraire du poème reste à la charge du lecteur.

### Sur téléphone

| Saisie | Résultats |
| --- | --- |
| <img src="docs/screenshots/mobile-input.jpg" width="275" alt="Saisie du texte sur mobile"> | <img src="docs/screenshots/mobile-results.jpg" width="275" alt="Résultats de l’analyse sur mobile"> |

[Lire les précisions en français](docs/precisions.fr.md) · [Consulter l’audit des *Contemplations*](docs/audit-contemplations.fr.md)

<a id="english"></a>
## <img src="docs/assets/gb.svg" width="24" alt="United Kingdom"> English

Paste a French poem and select **Analyser**. Combine the tools to explore syllables, rhymes and repeated sounds in the same text. The application interface is in French.

The example poem is **Le Bateau ivre** by Arthur Rimbaud, from the 1942 edition of his *Œuvres complètes* on Wikisource. [Copy the complete 100-line poem](docs/examples/le-bateau-ivre.txt) · [Read the source](https://fr.wikisource.org/wiki/%C5%92uvres_compl%C3%A8tes_%28Rimbaud%29/Bateau_ivre)

| Feature | What it shows |
| --- | --- |
| **Syllables** | / syllable boundaries and a count for each line, including a range when multiple counts are possible. |
| **Rhymes** | **Fem. / Masc.** endings, rhyme-family letters, rhyme schemes and rhyme richness. |
| **Rhyme schemes** | Paired, alternating, enclosed and repeated rhymes. Family letters remain consistent throughout the poem. |
| **Rhyme richness** | Colour-coded poor, sufficient and rich rhymes, based on shared final sounds. |
| **Sound patterns** | The main analysis stays per verse; **×1** adds each verse’s unique sounds. The bottom summary has a **Vers / Strophes** selector, defaulting to **Vers**. Only remarkable stanza sounds navigate to and isolate occurrences in the main text. **Tous les sons** opens the full stanza inventory within the summary. |
| **Caesura** | Estimated light-blue // cuts with the chosen division above them, such as 6/6 or 4/4/4. When the estimate is uncertain, the nearest word boundary to the midpoint is used. |
| **Internal rhymes** | An **Interne** label and gold marks over matching letters at caesuras in two different lines, within an eight-line window in a stanza. |
| **Classical checks** | A tick or cross for the two documented checks involving **-ées** endings and a **mute e after a vowel**. |
| **Stanzas and mobile** | Blank lines separate stanzas. On phones, measurements move below each line. |

### Getting started

1. [Open the application](https://heroless-code.github.io/syllabes-et-sonorites/) or download the project.
2. For offline use, unzip the project and open **downloads/syllaber.html** in a recent browser. This single HTML file includes all engines and dictionaries.
3. Paste your poem and select **Analyser**, or press **Ctrl + Enter**.

Text processing and dictionaries stay on your device. The local HTML works without installation or an internet connection. Caesuras, pronunciations and some counts are reading suggestions that benefit from human review.

### Screenshots

![Desktop analysis with syllables, rhymes and estimated caesuras](docs/screenshots/desktop.jpg)

<img src="docs/screenshots/mobile-results.jpg" width="275" alt="Mobile analysis with measurements below each line">

[Read the English notes](docs/precisions.en.md)

## Development

Node.js 22 or later is used to build and test the project.

<pre><code>node scripts/build.mjs
node tests/regression.mjs
node tests/regression.mjs --standalone</code></pre>

The project uses bundled sources and standard Node.js modules. **index.html** is the hosted entry point, with local scripts in **assets/**. The build splits the existing phonetic dictionary into JavaScript modules below 2 MB each, keeping the public HTML small and crawlable. **downloads/syllaber.html** is the complete single-file offline build. Edit the sources in **src/**, then rebuild. Both distributions run the same engines and regression checks.

### Référencement / Search visibility

Le site se présente sous le nom **Syllaber**. Le titre, la description, l’URL canonique, les informations de partage et les données structurées décrivent son usage réel. Les explications sont présentes dans le HTML, même sans JavaScript. Le fichier [sitemap.xml](https://heroless-code.github.io/syllabes-et-sonorites/sitemap.xml) contient la page principale ; la copie autonome porte `noindex` pour éviter les doublons.

Pour demander l’indexation avec le compte Google du propriétaire :

1. Ouvrir [Google Search Console](https://search.google.com/search-console/) et ajouter une propriété **Préfixe de l’URL** : `https://heroless-code.github.io/syllabes-et-sonorites/`.
2. Choisir la vérification par fichier HTML, déposer le fichier fourni à la racine du dépôt, puis valider dans Search Console. Conserver ce fichier lors des publications suivantes.
3. Soumettre `sitemap.xml` dans **Sitemaps**, inspecter l’URL principale et demander son indexation.
4. Suivre les impressions et les clics pour la requête **syllaber**, puis améliorer les contenus en fonction des recherches observées.

Google décide de l’indexation et du classement. Aucun rang ni délai n’est garanti. Un nom de domaine propre peut être envisagé ensuite ; aucun achat n’est nécessaire pour cette publication. [Guide officiel Google](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl?hl=fr).

The site uses **Syllaber** consistently in its title, visible content and metadata. Its owner can verify the URL-prefix property in Google Search Console, submit the sitemap and request indexing. Search inclusion and ranking remain Google's decision; no first-place guarantee is made.

The regression suite covers source-text preservation, independent controls, rhyme schemes, richness, internal-rhyme alignment, short and odd-length lines, caesura divisions, and changed-input handling. Both distributions were also tested on 11,216 lines from 158 poetic texts in Victor Hugo’s *Les Contemplations*. [Read the audit in French](docs/audit-contemplations.fr.md).

## Sources

The linguistic data include Lexique 4.1 and a selected part of GLÀFF 1.2.2. Attribution and data licences are detailed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and inside the application.
