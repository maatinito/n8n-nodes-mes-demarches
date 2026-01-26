# Gestion des Erreurs GraphQL Partielles

## 🎯 Problème Résolu

Lorsqu'un champ de type "Lien vers dossier" (`DossierLinkChamp`) pointe vers un dossier inaccessible (permissions), la requête GraphQL retournait une erreur qui faisait échouer toute la récupération des dossiers, alors que **GraphQL est conçu pour retourner des données partielles**.

### Exemple d'erreur

```json
{
  "errors": [
    {
      "message": "An object of type Dossier was hidden due to permissions",
      "path": ["demarche", "dossiers", "nodes", 3, "champs", 0, "dossier"],
      "extensions": { "code": "unauthorized" }
    }
  ],
  "data": {
    "demarche": {
      "dossiers": {
        "nodes": [ /* tous les dossiers avec leurs champs accessibles */ ]
      }
    }
  }
}
```

## ✅ Solution Implémentée

### 1. Nouvelle fonction `injectGraphQLErrors()`

**Fichier**: `nodes/MesDemarches/MesDemarches.node.ts:1521`

Cette fonction :
- Parse le `path` de chaque erreur GraphQL
- Navigue dans l'arbre des données jusqu'au parent de l'élément en erreur
- Injecte un champ `_graphqlErrors` contenant les détails de l'erreur
- Retourne les erreurs non-injectables en fallback

**Résultat** : Les erreurs sont attachées au bon contexte dans les données.

### 2. Modification de `makeStoredQueryRequest()`

**Fichier**: `nodes/MesDemarches/MesDemarches.node.ts:1550`

Au lieu de rejeter systématiquement les erreurs GraphQL :
```typescript
// AVANT (❌ mauvais)
if (response.errors) {
  throw new NodeOperationError(...); // Tout rejeter !
}

// APRÈS (✅ bon)
if (response.errors) {
  const { injected, fallbackErrors } = injectGraphQLErrors(response);

  if (response.data) {
    return { ...response, partialErrors: fallbackErrors };
  }

  // Throw uniquement si vraiment pas de données
  throw new NodeOperationError(...);
}
```

### 3. Propagation dans `getPagedDossiers()` et `getDossier()`

Les erreurs partielles remontent à travers la chaîne d'appels.

### 4. Gestion dans `handleListDossiersExecution()`

**Fichier**: `nodes/MesDemarches/MesDemarches.node.ts:1215`

Si des erreurs non-injectables existent, un item warning est inséré en premier pour informer l'utilisateur.

## 📦 Format des Données Retournées

### Dossier avec erreur sur un champ

```json
{
  "number": 602741,
  "champs": [
    {
      "label": "Fiche association",
      "stringValue": "602311",
      "dossier": null,
      "_graphqlErrors": [
        {
          "field": "dossier",
          "message": "An object of type Dossier was hidden due to permissions",
          "fullPath": "demarche > dossiers > nodes > 3 > champs > 0 > dossier"
        }
      ]
    }
  ]
}
```

### Item warning pour erreurs non-injectables

```json
{
  "_type": "graphql_partial_errors",
  "_warning": "Erreurs GraphQL partielles : certains champs inaccessibles (permissions)",
  "errors": [
    {
      "message": "...",
      "path": "...",
      "extensions": { "code": "unauthorized" }
    }
  ],
  "dossiers_count": 4,
  "info": "Les dossiers ci-dessous contiennent les données accessibles..."
}
```

## 🧪 Tests

**Fichier**: `tests/graphql-error-injection.test.ts`

5 tests couvrent :
1. ✅ Injection d'erreur sur champ inaccessible + préservation données valides
2. ✅ Erreurs au niveau racine (fallback)
3. ✅ Erreurs sans path (fallback)
4. ✅ Path cassé (fallback)
5. ✅ Erreurs multiples sur différents dossiers

**Résultat** : 24/24 tests passent ✅

## 💡 Avantages de cette Approche

1. **Pas de perte de données** : Les dossiers accessibles sont récupérés même si certains liens sont cassés
2. **Contexte précis** : L'erreur est attachée exactement où elle se produit
3. **Traçabilité** : Le `fullPath` permet de déboguer facilement
4. **Compatibilité n8n** : Tous les items restent homogènes, pas de traitement spécial nécessaire
5. **Respect de GraphQL** : Exploite la capacité native de GraphQL à retourner des données partielles

## 🔄 Flux de Traitement

```
1. Requête GraphQL stockée
   ↓
2. Réponse avec errors + data partielle
   ↓
3. injectGraphQLErrors()
   ├─ Injecte _graphqlErrors sur les champs problématiques
   └─ Retourne fallbackErrors si injection impossible
   ↓
4. getPagedDossiers() propage partialErrors
   ↓
5. handleListDossiersExecution()
   ├─ Insère warning si partialErrors existe
   └─ Retourne tous les dossiers (avec _graphqlErrors injectés)
```

## 📝 Notes Importantes

- **Format simplifié vs complet** : L'injection se fait AVANT la transformation (ligne 1331), donc fonctionne pour les deux formats
- **Annotations** : La même logique s'applique aux annotations avec champs liés
- **Backwards compatible** : Si pas d'erreurs, comportement identique à avant

## 🚀 Utilisation dans n8n

L'utilisateur peut :
1. Filtrer les items par `_type === 'graphql_partial_errors'` pour gérer les warnings
2. Vérifier `_graphqlErrors` sur chaque champ pour identifier les problèmes
3. Continuer le workflow normalement avec les données valides
4. Logger ou notifier les erreurs de permissions si nécessaire

## 📊 Exemple Réel (Production)

**Démarche 3399** : 4 dossiers dont 1 avec lien cassé
- ✅ Dossiers 597084, 600109, 596221 : liens accessibles
- ⚠️ Dossier 602741 : lien vers 602311 inaccessible
- **Résultat** : 4 dossiers retournés, le dernier avec `_graphqlErrors` sur le champ problématique

## 🔗 Références

- [GraphQL Spec - Errors](https://spec.graphql.org/June2018/#sec-Errors)
- Issue originale : Champ "Lien vers dossier" inaccessible bloquait toute la requête
- Commit : Gestion intelligente des erreurs GraphQL partielles
