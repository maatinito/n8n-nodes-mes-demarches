# Réduction de la taille de sortie en mode `complete`

**Version cible :** 0.8.0 (breaking change)
**Date :** 2026-05-24
**Statut :** approuvé (brainstorming)

## Contexte et problème

En mode debug, n8n persiste l'output JSON de chaque nœud sur le serveur. Pour `listDossiers` avec quelques dizaines de dossiers, l'output sérialisé chiffre en Mo, ce qui entraîne 3 à 10 s d'écriture pour un nœud qui s'exécute en 0,1 s.

L'analyse de `transformDossierData(...)` dans `nodes/MesDemarches/MesDemarches.node.ts` (mode `outputFormat: 'complete'`, lignes 1479–1590) révèle deux duplications systématiques et un bug latent :

1. **Hash + array.** Chaque dossier expose à la fois :
   - `dossier.champs` (objet indexé par label) — ~ligne 1531
   - `dossier.champsArray` (array contenant les mêmes objets référencés) — ~ligne 1532
   - Idem pour `annotations` / `annotationsArray`.
   - Lors de la sérialisation JSON, les références ne sont pas dédupliquées : la sortie contient deux fois le contenu.

2. **Spread redondant à l'intérieur de chaque entrée.** Aux lignes 1517–1524 :
   ```js
   champsObject[key] = {
     id: champ.id,
     label: champ.label,
     type: champ.__typename,
     value: champ.stringValue || champ.value,
     stringValue: champ.stringValue,
     ...champ,
   };
   ```
   `...champ` placé en fin ré-injecte `id`, `label`, `stringValue`, `__typename`, `champDescriptorId` et écrase les valeurs explicites. Résultat : les clés explicites sont mortes (overwritten), et le code paye le coût d'écriture sans bénéfice.

3. **Bug latent dans les blocs répétables.** Aux lignes 1508–1514 :
   ```js
   champsObject[key] = {
     id: champ.id,
     label: champ.label,
     type: champ.__typename,
     rows: transformedRows,
     ...champ,
   };
   ```
   Le `...champ` final **écrase** `rows: transformedRows` par `champ.rows` brut. Les rows transformées (hash par label) sont calculées puis jetées : le consommateur reçoit en fait l'array brute GraphQL. Décision utilisateur : on **fixe le bug** (livraison des rows transformées) ; les workflows existants qui contournent le bug seront mis à jour côté utilisateur.

Confirmé par l'utilisateur : **aucun workflow existant ne consomme `champsArray` ni `annotationsArray`**.

## Objectif

Réduire d'environ 50 % la taille de la sortie sérialisée en mode `complete` pour `listDossiers` et `getDossier`, sans changer le contrat de données utile (accès par label).

## Hors scope

- Mode `simplified` : déjà compact, pas touché.
- Élagage des `columns` côté plugin : noté pour une phase ultérieure (les `columns` viennent du serveur et répètent souvent `stringValue`).
- Modification de la requête stockée `ds-query-v2` côté serveur.
- Aucune mesure avant/après automatisée (à la demande de l'utilisateur).

## Changements

### Fichier touché

`nodes/MesDemarches/MesDemarches.node.ts`, fonction `transformDossierData`, branche `outputFormat === 'complete'` uniquement.

### Change 1 — supprimer `champsArray` et `annotationsArray`

- Supprimer la déclaration `const champsArray: any[] = []` et l'appel `champsArray.push(...)` dans la boucle `champs`.
- Supprimer l'affectation `transformed.champsArray = champsArray;`.
- Mêmes suppressions symétriques côté `annotations` (`annotationsArray`).

### Change 2 — réordonner le spread dans chaque entrée

Pour chaque entrée champ ou annotation (cas standard, non-`RepetitionChamp`), remplacer :

```js
{
  id: champ.id,
  label: champ.label,
  type: champ.__typename,
  value: champ.stringValue || champ.value,
  stringValue: champ.stringValue,
  ...champ,
}
```

par :

```js
{
  ...champ,
  type: champ.__typename,
  value: champ.stringValue || champ.value,
}
```

Justification :
- `...champ` apporte déjà `id`, `label`, `stringValue`, `__typename`, `champDescriptorId`, `updatedAt`, `prefilled`, et tous les champs spécifiques au type (`checked`, `address`, `commune`, `columns`, etc.).
- `type` est conservé comme alias canonique de `__typename`.
- `value` est conservé comme fallback (`CheckboxChamp` n'a pas de `value` natif mais a `stringValue`).

### Change 3 — même traitement dans les `RepetitionChamp.rows`

Aux lignes 1494–1503 (champs) et 1548–1557 (annotations), les sous-champs des lignes répétables suivent le même pattern et reçoivent la même transformation :

```js
{
  ...subChamp,
  type: subChamp.__typename,
  value: subChamp.stringValue || subChamp.value,
}
```

### Change 4 — bloc `RepetitionChamp` parent (fixe aussi le bug)

Aux lignes 1508–1514 (champs) et 1562–1568 (annotations) :

```js
{
  ...champ,
  type: champ.__typename,
  rows: transformedRows,
}
```

`rows: transformedRows` doit rester **après** `...champ` pour écraser l'array brute par l'array transformée. C'est ce changement d'ordre qui fixe le bug latent décrit dans le contexte (point 3).

Résultat fonctionnel : pour un `RepetitionChamp`, chaque entrée de `rows` est désormais un objet indexé par label de sous-champ (et plus un array GraphQL brut).

## Breaking changes

- `dossier.champsArray` : supprimé.
- `dossier.annotationsArray` : supprimé.
- **`RepetitionChamp.rows`** : la forme change. Avant : array d'objets `{ champs: [...] }` (rows GraphQL brutes, conséquence du bug). Après : array d'objets indexés par label de sous-champ (chaque sous-champ étant lui-même transformé selon le pattern du Change 2). Les workflows existants utilisant des blocs répétables doivent être adaptés.
- L'ordre d'insertion des clés à l'intérieur des entrées peut changer (les consommateurs JSON ne doivent pas s'y fier).
- Les clés exposées dans chaque entrée restent les mêmes : `id`, `label`, `type`, `value`, `stringValue`, `__typename`, `champDescriptorId`, `updatedAt`, `prefilled`, plus les champs spécifiques au type.

Justifie le bump `0.7.1` → `0.8.0` selon SemVer.

## Tests

- Faire passer la suite Jest existante (`tests/MesDemarches.node.test.ts`). Adapter ou supprimer les assertions qui dépendent de `champsArray` / `annotationsArray` si elles existent.
- Ajouter des régressions :
  - `expect(result.champsArray).toBeUndefined()`
  - `expect(result.annotationsArray).toBeUndefined()`
  - Pour une entrée donnée, vérifier que les clés `id`, `label`, `stringValue` ne sont présentes qu'une fois dans le JSON sérialisé (`JSON.stringify(entry)`).
  - Vérifier qu'une entrée garde bien les alias `type` et `value` corrects après transformation.
  - **`RepetitionChamp`** : pour une fixture contenant un bloc répétable, vérifier que `result.champs[key].rows[0]` est un objet indexé par label (pas un array) et que les sous-champs ont aussi les alias `type` et `value`.

## Documentation et publication

- `CHANGELOG.md` : entrée 0.8.0 listant le breaking change avec la motivation perf.
- `package.json` : bump version `0.7.1` → `0.8.0`.
- `CLAUDE.md` : pas de mise à jour nécessaire (architecture décrite reste valide).

## Risques

- **Faible :** la signature publique du hash par label est inchangée, et l'utilisateur a confirmé que les `*Array` ne sont consommés nulle part.
- **Vigilance :** si des tests assertent la présence de `champsArray`, les supprimer / mettre à jour explicitement avec une référence au breaking change.
