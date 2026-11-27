# Syllabes et sonorités — Précisions

Ouvrez l’application en ligne ou décompressez le projet et ouvrez **downloads/syllaber.html** dans votre navigateur. Ce fichier autonome fonctionne hors ligne. Collez vos vers, puis cliquez sur **Analyser**. Une ligne vide marque le passage d’une strophe à la suivante.

Après modification du texte, cliquez de nouveau sur **Analyser** pour obtenir les résultats correspondants.

Sous **Analyser**, **Tout effacer** vide la zone de saisie. **Effacer la ligne** retire la ligne du curseur ou celle où commence la sélection. **Effacer la dernière ligne** retire la dernière ligne contenant du texte.

## Syllabes et rimes

- Les barres `/` indiquent les frontières proposées par Syllaber dans le texte écrit. **Syllabes** affiche ou masque les barres et le compte syllabique. **Rimes** commande les colonnes **Rime**, **Disposition** et **Richesse**, ainsi que les traits dorés des rimes internes.
- Une fourchette comme **4 à 6** indique plusieurs comptes possibles. Deux lectures d’un homographe ou une alternance entre **synérèse** (un seul noyau vocalique) et **diérèse** (deux noyaux) peuvent faire varier le compte. La segmentation affichée représente une seule lecture.
- **Fem.** et **Masc.** désignent le genre de la finale en versification. **F / M** indique une finale qui peut être féminine ou masculine selon la lecture. Par exemple, Syllaber laisse ouverte la lecture de la finale de « couvent ». La colonne indique le genre de la rime.

Le compteur utilise aussi les formes verbales attestées dans le lexique local pour reconnaître la synérèse de la désinence « -ions », par exemple dans « pre/nions » et « chan/gions ». La diérèse s’applique après certains groupes de consonnes, comme dans « en/tri/ons », et pour des verbes en « -ier », comme dans « pri/ions ». [Quicherat, *Petit Traité de versification française*](https://fr.wikisource.org/wiki/Petit_Trait%C3%A9_de_versification_fran%C3%A7aise_(Quicherat))

## Disposition et richesse des rimes

La colonne **Disposition** donne une lettre à chaque finale. La même dernière voyelle prononcée, suivie des mêmes consonnes éventuelles, reçoit la même lettre dans tout le poème. Le calcul écarte le *e* caduc final. Après `Z`, les lettres continuent avec `AA`, `AB`, etc.

La comparaison des rimes ignore la durée des voyelles et réunit les deux prononciations traditionnelles de la famille « âme / flamme / dame / femme ». Les sonorités utilisent les phonèmes de la lecture poétique, avant ces ajustements de rime.

Pour certaines finales, le moteur peut retenir une variante documentée quand elle rapproche deux vers de la même strophe qui restent sans partenaire et que le rapprochement est unique. Il conserve les paires que la prononciation principale suffit à former. Dans *Le Bateau ivre*, cette règle permet notamment « zones / jaunes », « anses / Hanses », « flache / lâche » et « embaumé / mai ». [TLFi, « zone »](https://www.cnrtl.fr/lexicographie/zone) · [Usito, « mai »](https://usito.usherbrooke.ca/articles/m%C3%A9tadonn%C3%A9es/phonetiquePrincipes)

Le nom d’un motif apparaît au début du bloc où il est reconnu. Les rimes **plates** se suivent par paires (`A A B B`), les **croisées** alternent (`A B A B`), et les **embrassées** encadrent une paire (`A B B A`). La mention **Redoublées** figure au début d’une strophe dès qu’une même rime apparaît au moins trois fois dans cette strophe, y compris dans des blocs différents. Les lettres restent lisibles dans les passages où aucun de ces motifs ne se dégage.

La colonne **Richesse** compare en priorité les deux vers que le schéma de rimes plates, croisées ou embrassées associe, même si aucune ligne vide ne sépare les blocs. Une même lettre peut donc désigner plusieurs paires de richesse différente. Pour les vers sans paire reconnue, le moteur retient la plus longue suite finale de sons partagée avec un vers de même lettre dans la strophe, ou dans le poème si le vers est seul à porter sa lettre dans la strophe. La suite commune peut s’étendre sur plusieurs mots, comme dans « des marées / démarrées ».

Une rime **pauvre**, en mauve, partage une unité sonore. Une rime **suffisante**, en bleu, en partage deux, y compris deux voyelles successives comme /u.i/ dans « éblouies / inouïes ». Une rime **riche**, en vert, en partage au moins trois, comme « porte / morte ». Un tiret indique une rime sans partenaire ou une finale que le moteur ne peut pas identifier. [Laurent Jenny, *Versification*, Université de Genève](https://www.unige.ch/lettres/framo/enseignements/methodes/versification/vrintegr.html)

Syllaber compte les phonèmes, avec une exception pour « oi » (/wa/ ou /wɑ/) et « ui » (/ɥi/). Chacune de ces suites compte pour une seule unité quand elle est prononcée dans une syllabe. Ainsi, « parfois / toi » et « nuit / bruit » sont pauvres, tandis que « moi / émoi » est suffisante grâce au /m/ commun.

La lecture poétique privilégie la diérèse /u.i/ dans « inouï » et dans les formes comparables prises en charge, comme « évanoui » et « réjoui ». [Quicherat, *Petit Traité de versification française*](https://fr.wikisource.org/wiki/Petit_Trait%C3%A9_de_versification_fran%C3%A7aise_(Quicherat))

## Césure

Activez **Césure** pour afficher les coupes estimées en `//` bleu clair. Le découpage retenu est écrit en petit au-dessus de chaque `//`, par exemple `6/6` ou `4/4/4`. Les nombres donnent le nombre de syllabes de chaque segment dans la lecture utilisée. Cette option se combine avec **Syllabes**, **Sonorités** et **Règle classique**. Lorsqu’une coupe tombe sur une frontière de syllabe déjà affichée, le `//` remplace le `/`.

Le programme cherche des frontières entre les mots dans le découpage de Syllaber. Il tient compte de l’équilibre syllabique, de la ponctuation et de certains liens entre mots, notamment entre un déterminant et son nom. Dans un vers de 12 syllabes, le partage **6/6** est favorisé à indices comparables. Des pauses peuvent faire ressortir un autre partage, par exemple **4/8**, **4/4/4** ou **3/3/3/3**.

Les vers courts et impairs peuvent aussi recevoir une coupe. Les deux partages centraux d’un vers impair, comme **3/4** et **4/3**, sont évalués à égalité pour l’équilibre syllabique. La ponctuation et les liens entre les mots départagent les propositions. À indices égaux, une frontière centrale admissible est retenue de façon déterministe.

Un vers d’une seule syllabe reste sans césure. Les coupes passent entre les mots et laissent au moins une syllabe dans chaque segment. Si le compte est donné sous forme de fourchette, seules les positions du découpage fourni sont évaluées. Quand les indices sont faibles ou que plusieurs coupes se valent, le programme retient en dernier recours la frontière entre mots la plus proche de la moitié du compte. Un vers constitué d’un seul mot reste sans coupe.

Sur un écran large, les colonnes de mesures se placent à droite de la largeur réservée à la saisie et aux vers. Sur un écran plus étroit, elles passent sous chaque vers pour préserver la place du texte.

La mention **Interne** apparaît dans **Disposition** quand deux rimes se répondent à la césure de vers distincts. Les vers doivent appartenir à la même strophe et tenir dans une fenêtre de huit vers, les deux vers concernés inclus.

Le **trait doré** couvre les lettres associées aux phonèmes communs à la fin des deux segments, jusqu’à trois phonèmes. Par exemple, il couvre « on » dans « pont » et « fond ». Les lettres muettes et les correspondances incertaines restent sans trait. Le trait peut apparaître avec **Rimes** même si les `//` sont masqués.

## Sonorités

L’analyse principale conserve toujours ses inventaires **par vers**. Le sélecteur **Vers / Strophes**, placé sous le titre **Sonorités remarquables**, choisit uniquement le récapitulatif du bas. **Vers** est sélectionné au départ. Choisir **Strophes** ne remplace pas les inventaires des vers par un bandeau commun.

Dans le récapitulatif **Strophes**, cliquer sur l’un des sons remarquables ajoute ce son à la sélection dans tous les vers du groupe et ramène au premier vers. Plusieurs allitérations et assonances peuvent se cumuler. Un deuxième clic sur le même son masque sa couleur ; un troisième la rétablit avec les autres sons sélectionnés. Une pastille barrée indique une couleur masquée. Masquer le dernier son sélectionné laisse la strophe sans surbrillance, sans réafficher automatiquement les autres sons. Les autres strophes gardent leurs réglages. Le nom du groupe permet aussi de s’y rendre sans changer la sélection. En **Vers**, cliquer sur un son remarquable agit uniquement dans la copie du vers affichée dans le récapitulatif : cela ne modifie pas l’analyse principale.

**Tous les sons** ouvre dans le récapitulatif l’inventaire complet d’une strophe remarquable, y compris ses sons uniques. Cet inventaire partage les sélections et les masques du récapitulatif : premier clic pour ajouter le son, deuxième pour masquer, troisième pour rétablir sa couleur parmi les sons sélectionnés. Il affiche aussi le détail des occurrences, mots et lignes du dernier son choisi, disponible au toucher et au clavier. Les sélections par vers et par strophe restent mémorisées séparément lors du changement de récapitulatif. Un clic sur une pastille d’un vers pendant l’isolement d’une strophe rend la main aux réglages par vers de cette strophe.

Une ligne vide entre deux lignes de texte délimite une strophe. Les strophes explicites restent entières, même au-delà de dix lignes. Quand aucune séparation interne n’est présente, les lignes sont réparties en **passages de dix lignes au maximum**. Les lignes vides initiales et finales ne créent pas de strophes. Les retours visuels à la marge n’interviennent pas dans ce découpage. Un paragraphe saisi sur une seule ligne constitue un passage unique.

Le bouton **×1** du bandeau principal concerne toujours les sons uniques **par vers**. L’inventaire de **Tous les sons** contient indépendamment tous les sons du groupe, avec une teinte pâle pour ceux qui n’apparaissent qu’une fois dans le groupe entier. Un son présent une fois dans chacune de huit lignes vaut ×8 dans la strophe et son raccourci le repère dans toutes ces lignes même lorsque **×1** est désactivé. Les comptes sont indépendants des filtres et reposent sur les lectures déjà calculées pour chaque ligne. L’analyse des paragraphes conserve cette **lecture classique**.

Le résumé conserve le seuil de **4 occurrences par vers**. Pour une strophe ou un passage, un son devient candidat à partir de **8 occurrences dans au moins 4 mots graphiques**. Les groupes candidats sont présentés dans l’ordre du texte, avec leurs trois sons dominants et un accès à tous leurs sons. Les autres sons de chaque vers restent consultables dans l’analyse principale, y compris dans les groupes qui n’atteignent pas ces seuils. Ces seuils constituent un repérage exploratoire.

Les candidats d’un groupe sont classés avec l’indice `4 × densité dans la catégorie + 2 × proportion des mots concernés + proximité + étendue`. La proximité est l’inverse de l’écart phonétique moyen, bornée à 1. L’étendue est la distance entre la première et la dernière occurrence, rapportée à la longueur phonétique du groupe. Le schwa /ə/ reçoit un facteur de 0,70 et /ʁ/ un facteur de 0,85. Les totaux départagent les égalités. Cet indice aide à explorer les répétitions, sans mesurer une intention littéraire. Les limites des passages automatiques ne changent pas les résultats des rimes ou des césures.

- Une **allitération** répète un son consonantique. Une **assonance** répète un son vocalique. Les pastilles de l’analyse principale comptent toujours par vers ; celles de l’inventaire de strophe comptent tout le groupe. Un son peut se répéter dans un seul mot.
- Un clic sur une pastille ajoute le son à la sélection du vers. Plusieurs sons peuvent rester isolés ensemble. Un deuxième clic sur la même pastille masque sa couleur et un troisième la rétablit. **×1** ajoute les sons présents une seule fois dans une teinte discrète.
- Les sons sont comptés à partir de la prononciation proposée. Une liaison réalisée compte une fois. Un groupe de lettres peut porter plusieurs sons. Si l’association entre un son et les lettres est incertaine, l’occurrence peut être comptée sans être surlignée.
- Les parties d’un mot séparées par une apostrophe d’élision ou un trait d’union peuvent être regroupées pour le nombre de mots concernés. Deux apparitions d’un mot dans deux lignes restent deux mots graphiques.
- Les filtres globaux du bandeau principal agissent sur les vers ; leurs commandes locales concernent uniquement leur vers. Le changement **Vers / Strophes** conserve la phonétique, les comptes syllabiques, les rimes et les césures.

## Règle classique

Activez **Règle classique** pour afficher une coche dans la marge si le vers respecte les deux critères, ou une croix si l’un d’eux échoue.

1. Une finale en **-ées** est admise à la fin du vers. À l’intérieur du vers, elle donne une croix, même devant une voyelle.
2. À l’intérieur du vers, un **e muet après une voyelle prononcée**, comme dans « mélodie » ou « destinée », doit être suivi d’une initiale vocalique ou d’un h muet. Un h aspiré ou une initiale que le moteur ne peut pas confirmer donne une croix. La fin du vers est admise.

« Une mélodie douce » donne une croix, tandis que « Une mélodie enchantée » donne une coche. Dans « Une rose blanche », le e caduc de « rose » peut se prononcer en lecture classique devant la consonne. Il n’est pas visé par le deuxième critère. La coche porte sur ces deux critères.

## Lecture classique et incertitudes

Le moteur s’appuie sur un lexique de français moderne traditionnel et tient compte du contexte. Un mot inconnu reçoit une prononciation proposée par des règles. Un pointillé sous un mot ou sur une pastille indique que la lecture peut être incertaine.

Le moteur des sonorités omet le **e caduc** de fin de vers. À l’intérieur du vers, le e caduc libre peut s’élider devant une voyelle ou un h muet et se maintenir devant une consonne ou un h aspiré. Certaines finales en **-es** ou en **-ent** verbal suivent des règles de maintien et de jonction propres à la lecture classique. La ponctuation forte, un statut du h incertain ou une finale après voyelle peuvent demander une vérification à la lecture.

Pour des mots comme « duel » ou « nuage », la diction peut varier selon l’œuvre, l’époque ou le choix de lecture. Les pastilles et les rimes suivent la lecture proposée par le moteur des sonorités. Le compte de Syllaber reste calculé séparément et peut afficher une fourchette.

Les références du lexique et de la lecture classique figurent dans la rubrique **Sources linguistiques** au bas de l’application.
