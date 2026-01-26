# Release Notes - Version 0.6.0

**Date**: 2026-01-25
**Type**: Minor Release (New Feature)

## 🎯 Error as Data Pattern

Cette release introduit le pattern **"Error as Data"** pour les opérations de lecture `getDossier` et `getDemarche`. Au lieu de bloquer le workflow avec une exception, ces opérations retournent maintenant des **items d'erreur** qui permettent le routing conditionnel.

### Problème Résolu

Avant cette version :
- ❌ Dossier non trouvé = workflow bloqué
- ❌ Impossible de traiter les autres dossiers
- ❌ Pas de routing conditionnel possible
- ❌ Retry complexe à implémenter

Après cette version :
- ✅ Erreurs retournées comme items de données
- ✅ Workflow continue avec tous les items (succès + erreurs)
- ✅ Routing avec IF nodes basé sur `_error: true`
- ✅ Retry facile avec `requestedNumber`
- ✅ Logging et monitoring granulaires

### Exemple de Workflow

```
[Loop Over Items]
    ↓
[getDossier]
    ↓
[IF Node: item._error === true]
    ├─ True → [Log Error & Retry Logic]
    └─ False → [Process Valid Dossier]
```

### Structure d'Item d'Erreur

```json
{
  "_error": true,
  "_errorType": "not_found",
  "operation": "getDossier",
  "requestedNumber": 999999,
  "message": "Dossier 999999 non trouvé ou non accessible",
  "graphqlErrors": [
    {
      "message": "No such dossier",
      "extensions": { "code": "not_found" }
    }
  ],
  "timestamp": "2026-01-25T18:30:00.000Z"
}
```

### Structure d'Item de Succès (inchangée)

```json
{
  "number": 597084,
  "state": "en_construction",
  "champs": [...],
  "annotations": [...]
}
```

## 📦 What's Changed

### Added
- **Error as Data pattern** pour `getDossier` et `getDemarche`
- Items d'erreur avec structure normalisée (`_error`, `_errorType`, `operation`, `requestedNumber`, etc.)
- Support du routing conditionnel dans les workflows
- 8 nouveaux tests couvrant tous les scénarios d'erreur
- Documentation complète dans `tests/error-as-data.test.ts`

### Changed
- `getDossier()` retourne un item d'erreur au lieu de throw quand le dossier n'existe pas ou n'est pas accessible
- `getDemarche()` retourne un item d'erreur au lieu de throw quand la démarche n'existe pas ou n'est pas accessible

### Unchanged
- Les **mutations** continuent à throw des exceptions (comportement normal) :
  - `envoyerMessage`
  - `modifierAnnotation`
  - `modifierStatutDossier`
  - `handleError`

## 🧪 Testing

- ✅ 8 nouveaux tests pour Error as Data pattern
- ✅ 32 tests au total, tous passing
- ✅ Build successful
- ✅ Couverture complète des scénarios :
  - Dossier non trouvé
  - Démarche non trouvée
  - Permission denied
  - Workflow filtering (IF nodes)
  - Error type routing
  - Retry logic preservation

## 📚 Use Cases

### 1. Batch Processing avec Gestion d'Erreurs

Traiter 100 dossiers : si 3 sont inaccessibles, les 97 autres sont quand même traités.

### 2. Conditional Routing

```
IF(_error === true && _errorType === "not_found")
  → Create Notification
ELSE IF(_error === true && _errorType === "unauthorized")
  → Escalate to Admin
ELSE
  → Process Normally
```

### 3. Retry Logic

```javascript
// L'item d'erreur contient requestedNumber
if (item._error) {
  // Retry avec le numéro original
  retryLater(item.requestedNumber);
}
```

### 4. Monitoring & Alerting

```
Filter: _error === true
  → Send Slack Alert with error details
  → Log to monitoring system
```

## 🚀 Installation

### npm
```bash
npm install n8n-nodes-mes-demarches@0.6.0
```

### n8n Community Nodes
1. Settings → Community Nodes
2. Install: `n8n-nodes-mes-demarches`
3. Version: 0.6.0 will be selected automatically

## 🔄 Upgrade Notes

This is a **backwards-compatible** feature addition with **behavioral changes** for `getDossier` and `getDemarche`.

### Migration Impact

**Before (v0.5.x):**
```javascript
// getDossier would throw on missing dossier
try {
  const result = await getDossier(999999);
  // result is always a valid dossier
} catch (error) {
  // Handle error here
}
```

**After (v0.6.0):**
```javascript
// getDossier returns error item instead of throwing
const result = await getDossier(999999);

if (result._error) {
  // Handle error as data
  console.log(result.message);
  console.log(result.requestedNumber);
} else {
  // Process valid dossier
  console.log(result.number);
}
```

### Recommended Workflow Pattern

Add an **IF node** after `getDossier`/`getDemarche`:
- **Condition**: `{{ $json._error }} === true`
- **True branch**: Error handling (logging, retry, notification)
- **False branch**: Normal processing

### Breaking Changes

**None** - This is additive. However, if your workflow relied on exceptions being thrown for flow control, you'll need to update to check the `_error` field instead.

## 🙏 Contributors

- **Chris** - Architectural direction and requirements
- Claude Sonnet 4.5 - Implementation

## 📊 Stats

- **Files changed**: 2
- **Insertions**: ~60
- **New tests**: 8
- **Total tests**: 32 (all passing)

## 🔗 Related

- See `GRAPHQL-PARTIAL-ERRORS.md` for GraphQL partial errors handling (v0.5.1)
- See `tests/error-as-data.test.ts` for comprehensive test examples

---

**Full Changelog**: https://github.com/maatinito/n8n-nodes-mes-demarches/compare/v0.5.1...v0.6.0
