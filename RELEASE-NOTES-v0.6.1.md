# Release Notes - Version 0.6.1

**Date**: 2026-01-25
**Type**: Patch (Critical Bug Fix)

## 🐛 Critical Bug Fix

Cette release corrige un bug critique dans la version 0.6.0 où le pattern "Error as Data" ne fonctionnait pas correctement pour les ressources vraiment inexistantes.

### Problème Résolu (v0.6.0)

Dans la version 0.6.0, malgré l'implémentation du pattern Error as Data :
- ❌ `getDossier(999999)` throwait `NodeOperationError` au lieu de retourner un error item
- ❌ La fonction `makeStoredQueryRequest()` throwait quand `response.data === null`
- ❌ Le workflow s'arrêtait au lieu de continuer avec un error item
- ❌ Impossible de router les erreurs "not found" dans les workflows

**Réponse GraphQL typique pour dossier inexistant :**
```json
{
  "errors": [
    {
      "message": "Dossier not found",
      "path": ["dossier"],
      "extensions": { "code": "not_found" }
    }
  ],
  "data": null
}
```

Cette réponse déclenchait un throw à la ligne 1675 de `makeStoredQueryRequest()`.

### Après v0.6.1

- ✅ `getDossier(999999)` retourne un error item avec `_error: true`
- ✅ `makeStoredQueryRequest()` retourne toujours la réponse (même avec `data: null`)
- ✅ Les fonctions `getDossier()` et `getDemarche()` décident de créer un error item
- ✅ Le workflow continue et peut router les erreurs avec IF nodes

**Item d'erreur retourné :**
```json
{
  "_error": true,
  "_errorType": "not_found",
  "operation": "getDossier",
  "requestedNumber": 999999,
  "message": "Dossier 999999 non trouvé ou non accessible",
  "graphqlErrors": [
    {
      "message": "Dossier not found",
      "path": ["dossier"],
      "extensions": { "code": "not_found" }
    }
  ],
  "timestamp": "2026-01-25T18:30:00.000Z"
}
```

## 📦 What's Changed

### Fixed
- `makeStoredQueryRequest()` ne throw plus quand `response.data` est `null`
- Le pattern Error as Data fonctionne maintenant correctement pour toutes les erreurs "not found"
- Les réponses GraphQL avec `data: null` sont propagées aux fonctions appelantes

### Unchanged
- Les mutations continuent à throw comme prévu (`makeMutationRequest()` non affecté)
- Les erreurs GraphQL partielles (v0.5.1) continuent de fonctionner
- Tous les tests existants passent

## 🧪 Testing

- ✅ 32 tests passing (aucune régression)
- ✅ Build successful
- ✅ Testé avec réponse GraphQL réelle : `{"errors": [...], "data": null}`

## 🔄 Migration from v0.6.0

Si vous avez installé la v0.6.0 :

```bash
npm install n8n-nodes-mes-demarches@0.6.1
```

Ou dans n8n Community Nodes :
1. Settings → Community Nodes
2. Update `n8n-nodes-mes-demarches` to 0.6.1

**Aucun changement de workflow nécessaire** - c'est un bug fix transparent.

## ⚠️ v0.6.0 Deprecation

La version 0.6.0 est maintenant considérée comme buggy. Utilisez 0.6.1+ à la place.

## 🚀 Installation

### npm
```bash
npm install n8n-nodes-mes-demarches@0.6.1
```

### n8n Community Nodes
1. Settings → Community Nodes
2. Install: `n8n-nodes-mes-demarches`
3. Version: 0.6.1 sera sélectionnée automatiquement

## 🙏 Contributors

- **Chris** - Testing and bug report
- Claude Sonnet 4.5 - Implementation

## 📊 Stats

- **Files changed**: 1
- **Lines removed**: 14 (throw logic)
- **Lines added**: 7 (return logic)
- **Tests**: 32 passing

## 🔗 Technical Details

### Code Change

**Before (v0.6.0) - lines 1674-1678:**
```typescript
// Si pas de données du tout, c'est une vraie erreur
throw new NodeOperationError(
  this.getNode(),
  `Erreur GraphQL: ${response.errors.map((e: any) => e.message).join(', ')}`,
);
```

**After (v0.6.1):**
```typescript
// Toujours retourner la réponse avec les erreurs, même si data est null
// Les fonctions appelantes (getDossier, getDemarche) décideront si c'est
// un error item ou un vrai throw
return {
  ...response,
  partialErrors: fallbackErrors.length > 0 ? fallbackErrors : undefined,
};
```

---

**Full Changelog**: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.6.0...v0.6.1
