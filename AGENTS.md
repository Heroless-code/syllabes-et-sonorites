# Développement et versions locales de Syllaber

- Développer et tester les changements dans cette copie locale. Toute publication sur GitHub, création de pull request, mise à jour distante ou mise en ligne attend une demande explicite de l’utilisateur.
- Conserver les sources et notices de référence. Les fichiers synchronisés sous `sources/` du projet parent restent en lecture seule.
- Modifier les sources dans `src/`, puis reconstruire avec `node scripts/build.mjs`. Vérifier la version web et le HTML autonome `downloads/syllaber.html`.
- Chaque nouvelle livraison dont le HTML autonome a changé reçoit un ZIP numéroté. Lancer, après les tests, `node scripts/archive-local.mjs --note "Résumé de la livraison"`.
- Cette série commence par `Syllaber - Strophes - version locale 1.zip`, puis 2, 3, etc. Elle conserve son propre catalogue dans `versions.json` et son historique dans `HISTORIQUE_VERSIONS.md`.
- Ne jamais écraser une archive existante ni réutiliser un numéro déjà enregistré. L’utilisateur peut supprimer librement les ZIP. Une archive supprimée ne doit jamais être recréée automatiquement.
- Une génération donnant le même HTML autonome que la dernière livraison conserve le numéro existant, même si son ZIP a été supprimé. Le script d’archivage signale alors sa présence ou son absence.
- Préserver le catalogue et l’historique même lorsque les archives ont été supprimées. Le catalogue conserve les empreintes SHA-256 du HTML et du ZIP.
- Le ZIP comprend les sources, les distributions, les tests, la documentation, les rapports et les captures. Il écarte `.git`, les dépendances installées, les anciens ZIP et les copies temporaires de contrôle. Son manifeste `LIVRAISON_LOCALE.json` décrit les fichiers inclus et leurs empreintes. Il contient aussi des copies du catalogue et de l’historique, avec le numéro courant déjà réservé. Dans ce catalogue embarqué, `archive.bytes` et `archive.sha256` de la version courante restent nuls pour éviter une empreinte circulaire. Le catalogue principal extérieur au ZIP reçoit les valeurs finales après création. Les catalogues embarqués permettent de reprendre la numérotation après extraction.
- Avant la livraison, vérifier les empreintes du contenu du ZIP. Fournir à l’utilisateur le lien du ZIP et l’aperçu local. Attendre sa validation et sa demande explicite avant publication.
