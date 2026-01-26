# Release Notes - Version 0.5.1

**Date**: 2026-01-25
**Type**: Bug Fix (Patch)

## 🐛 Critical Bug Fix

### GraphQL Partial Errors Handling

Cette release corrige un bug critique où les champs "Lien vers dossier" (`DossierLinkChamp`) pointant vers des dossiers inaccessibles bloquaient la récupération de **tous les dossiers**.

#### Problème Résolu

Avant cette version :
- ❌ Un seul champ inaccessible = erreur complète
- ❌ Aucun dossier n'était retourné
- ❌ Perte de toutes les données valides

Après cette version :
- ✅ GraphQL retourne des données partielles
- ✅ Les erreurs sont contextualisées dans `_graphqlErrors`
- ✅ Toutes les données valides sont préservées
- ✅ Un warning optionnel informe des erreurs non-injectables

#### Exemple Concret

```json
// Dossier avec lien inaccessible
{
  "number": 602741,
  "champs": [{
    "label": "Fiche association",
    "stringValue": "602311",
    "dossier": null,
    "_graphqlErrors": [{
      "field": "dossier",
      "message": "An object of type Dossier was hidden due to permissions",
      "fullPath": "demarche > dossiers > nodes > 3 > champs > 0 > dossier"
    }]
  }]
}
```

## 📦 What's Changed

### Fixed
- GraphQL partial errors for inaccessible `DossierLinkChamp` fields
- Data preservation when permission errors occur on linked dossiers
- Proper error context with full path to problematic fields

### Added
- `injectGraphQLErrors()` function for intelligent error handling
- `_graphqlErrors` field on objects with inaccessible sub-fields
- Comprehensive test suite (5 scenarios, 24 total tests passing)
- `GRAPHQL-PARTIAL-ERRORS.md` technical documentation
- `CHANGELOG.md` for version history tracking

## 🧪 Testing

- ✅ All 24 tests passing
- ✅ Build successful
- ✅ Tested with real production data from démarche 3399

## 📚 Documentation

See `GRAPHQL-PARTIAL-ERRORS.md` for detailed technical explanation of the implementation.

## 🚀 Installation

### npm
```bash
npm install n8n-nodes-mes-demarches@0.5.1
```

### n8n Community Nodes
1. Settings → Community Nodes
2. Install: `n8n-nodes-mes-demarches`
3. Version: 0.5.1 will be selected automatically

## 🔄 Upgrade Notes

This is a **backwards-compatible** bug fix. No breaking changes.

Existing workflows will continue to work, but will now:
- Receive more data (previously blocked by errors)
- Have access to error details via `_graphqlErrors` field
- Can filter/handle errors contextually instead of failing completely

## 🙏 Contributors

- **Chris** - Bug report and testing with production data
- Claude Sonnet 4.5 - Implementation

## 📊 Stats

- **Files changed**: 6
- **Insertions**: 654
- **Deletions**: 15
- **New tests**: 5
- **Total tests**: 24

---

**Full Changelog**: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.5.0...v0.5.1
