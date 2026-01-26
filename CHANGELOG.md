# Changelog

Toutes les modifications notables de ce projet seront documentées dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
et ce projet adhère au [Semantic Versioning](https://semver.org/lang/fr/).

## [0.6.1] - 2026-01-25

### Fixed
- **Bug critique dans makeStoredQueryRequest** : La fonction throwait encore une exception quand `response.data` était `null`, empêchant le pattern Error as Data de fonctionner correctement
  - Avant : `getDossier(999999)` → NodeOperationError thrown (même avec Error as Data)
  - Après : `getDossier(999999)` → retourne error item avec `_error: true`
  - La réponse est maintenant toujours retournée (même avec `data: null`) et les fonctions appelantes décident de créer un error item ou throw
  - Les mutations (`envoyerMessage`, `modifierAnnotation`, `modifierStatutDossier`) ne sont PAS affectées - elles utilisent `makeMutationRequest()` qui continue à throw
  - Thanks to **Chris** for testing and bug report

## [0.6.0] - 2026-01-25

### Added
- **Error as Data pattern** : Les opérations `getDossier` et `getDemarche` retournent maintenant des items d'erreur au lieu de throw quand la ressource n'existe pas
  - Permet le routing conditionnel dans les workflows (IF nodes)
  - Les items d'erreur contiennent : `_error: true`, `_errorType`, `operation`, `requestedNumber`, `message`, `graphqlErrors`, `timestamp`
  - Les workflows peuvent filtrer, router et retry les erreurs de manière granulaire
  - Les mutations continuent à throw (envoyerMessage, modifierAnnotation, modifierStatutDossier)
  - Thanks to **Chris** for the architectural direction

### Changed
- `getDossier()` : retourne item d'erreur au lieu de throw quand dossier non trouvé/inaccessible
- `getDemarche()` : retourne item d'erreur au lieu de throw quand démarche non trouvée/inaccessible

### Tests
- 8 nouveaux tests pour le pattern Error as Data
- Test de workflow integration (IF node filtering, routing by error type, retry logic)
- 32 tests au total, tous passing

## [0.5.1] - 2026-01-25

### Fixed
- **Gestion des erreurs GraphQL partielles** : Les champs "Lien vers dossier" (`DossierLinkChamp`) pointant vers des dossiers inaccessibles ne bloquent plus la récupération de tous les dossiers
  - GraphQL retourne maintenant des données partielles avec erreurs contextualisées
  - Les erreurs sont injectées dans un champ `_graphqlErrors` sur l'objet parent
  - Un item warning est ajouté pour les erreurs non-injectables
  - Préservation complète des données valides
  - Thanks to **Chris** for bug report and testing with production data

### Added
- Fonction `injectGraphQLErrors()` pour traitement intelligent des erreurs partielles
- Tests unitaires complets pour les erreurs GraphQL (5 scénarios)
- Documentation détaillée : `GRAPHQL-PARTIAL-ERRORS.md`
- CHANGELOG.md pour suivi des versions

## [0.5.0] - 2026-01-07

### Added
- Support des annotations de type `decimal_number` (nombres décimaux)
- Validation et conversion automatique pour les nombres décimaux

### Changed
- Amélioration de la gestion des types d'annotations

## [0.4.0] - 2026-01-06

### Added
- Multi-sélection pour les états de dossiers (meilleure UX)
- Amélioration de la sécurité de synchronisation

### Fixed
- Gestion des états de dossiers avec support multi-select
- Checkbox : gestion booléenne corrigée

## [0.3.0] - 2025-12-20

### Added
- Support des annotations `textarea`
- Architecture unifiée et améliorée

### Changed
- Refactoring majeur pour consolidation des paramètres
- Simplification du champ de valeur d'annotation

### Fixed
- Gestion correcte des booléens pour les checkboxes

## [0.2.4] - 2025-XX-XX

### Fixed
- Publication npm : ajout de `.npmignore`
- Correction de l'action GitHub

## [0.2.2] - 2025-XX-XX

### Fixed
- Publication npm : inclusion correcte du répertoire `dist/`
- Permissions GitHub Release

## [0.2.1] - 2025-XX-XX

### Fixed
- Script `prepublishOnly` : retrait du lint du répertoire dist

## [0.2.0] - 2025-XX-XX

### Added
- Version initiale du plugin n8n pour mes-démarches
- Support des opérations principales :
  - Lister les dossiers
  - Consulter une démarche
  - Consulter un dossier
  - Envoyer un message
  - Modifier une annotation
  - Modifier le statut d'un dossier
  - Gérer les erreurs de synchronisation
- Synchronisation intelligente avec état persistant
- Support des formats simplifié et complet

[0.6.1]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.2.4...v0.3.0
[0.2.4]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.2.2...v0.2.4
[0.2.2]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/maatinito/n8n-nodes-mes-demarches/releases/tag/v0.2.0
