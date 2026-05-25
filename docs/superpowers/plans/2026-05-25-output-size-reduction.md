# 0.8.0 — Réduction taille sortie mode `complete` — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Réduire d'environ 50 % la taille de la sortie JSON sérialisée en mode `complete` de `transformDossierData`, fixer un bug latent sur les `RepetitionChamp`, et embarquer le null guard de `modifierAnnotation` déjà appliqué — le tout livré comme `0.8.0` (breaking change).

**Architecture:** Le changement est circonscrit à `nodes/MesDemarches/MesDemarches.node.ts`, fonction `transformDossierData`, branche `outputFormat === 'complete'`. On supprime `champsArray` / `annotationsArray`, on ré-ordonne le spread dans les entrées (objet) et dans les sous-champs (`RepetitionChamp.rows`). Le ré-ordonnage côté `RepetitionChamp` fixe au passage le bug qui jetait les rows transformées. Pour permettre des tests unitaires propres, on exporte `transformDossierData`.

**Tech Stack:** TypeScript 5.x, Node 18.10+, Jest, n8n-workflow. Build via `tsc` + Gulp. Tests via `npm test`.

**Spec source :** `docs/superpowers/specs/2026-05-24-output-size-reduction-design.md`.

---

## File Structure

- **Modifier** `nodes/MesDemarches/MesDemarches.node.ts`
  - Ligne 1470 : ajouter `export` devant `function transformDossierData`
  - Lignes 1479–1590 : supprimer `champsArray` / `annotationsArray` + ré-ordonner le spread dans les 4 emplacements (2 pour `champs`, 2 pour `annotations`)
- **Créer** `tests/transformDossierData.test.ts` — tests unitaires sur la fonction exportée
- **Modifier** `CHANGELOG.md` — entrée `[0.8.0]`
- **Modifier** `package.json` — `version: "0.7.1"` → `"0.8.0"`

Le null guard `modifierAnnotation` (déjà en place dans le working tree, lignes 1828–1854) n'est pas modifié, juste embarqué dans le commit final.

---

## Task 1: Exposer `transformDossierData` pour les tests

**Files:**
- Modify: `nodes/MesDemarches/MesDemarches.node.ts:1470`

- [ ] **Step 1: Ajouter `export` à la fonction**

Remplacer la ligne 1470 :

```typescript
function transformDossierData(
```

par :

```typescript
export function transformDossierData(
```

- [ ] **Step 2: Vérifier que la compilation TypeScript passe**

Run: `npx tsc --noEmit`
Expected: aucune sortie (succès silencieux).

- [ ] **Step 3: Vérifier que les tests existants passent toujours**

Run: `npm test`
Expected: tous les tests passent (rien ne devrait avoir changé fonctionnellement).

- [ ] **Step 4: Pas de commit ici — on commit en fin de cycle.**

---

## Task 2: Écrire les tests qui échouent (TDD)

**Files:**
- Create: `tests/transformDossierData.test.ts`

- [ ] **Step 1: Créer le fichier de test avec les fixtures et les assertions**

Créer `tests/transformDossierData.test.ts` avec le contenu suivant :

```typescript
import { transformDossierData } from '../nodes/MesDemarches/MesDemarches.node';

// Fixture représentative d'un dossier renvoyé par le serveur (raw GraphQL).
function makeDossierFixture() {
	return {
		__typename: 'Dossier',
		id: 'RG9zc2llci03NTM=',
		number: 753,
		state: 'en_construction',
		champs: [
			{
				id: 'Q2hhbXAtNzIy',
				champDescriptorId: 'Q2hhbXAtNzIy',
				__typename: 'TextChamp',
				label: 'IBAN',
				stringValue: 'FR7630006000011234567890189',
				updatedAt: '2026-04-30T14:43:47-10:00',
				prefilled: false,
			},
			{
				id: 'Q2hhbXAtNzMw',
				champDescriptorId: 'Q2hhbXAtNzMw',
				__typename: 'CheckboxChamp',
				label: 'Engagement',
				stringValue: 'true',
				checked: true,
				updatedAt: '2026-04-30T14:48:30-10:00',
				prefilled: false,
			},
			{
				id: 'Q2hhbXAtOTk5',
				champDescriptorId: 'Q2hhbXAtOTk5',
				__typename: 'RepetitionChamp',
				label: 'Membres',
				rows: [
					{
						champs: [
							{
								id: 'Q2hhbXAtMTAwMA==',
								champDescriptorId: 'Q2hhbXAtMTAwMA==',
								__typename: 'TextChamp',
								label: 'Nom',
								stringValue: 'Dupont',
							},
							{
								id: 'Q2hhbXAtMTAwMQ==',
								champDescriptorId: 'Q2hhbXAtMTAwMQ==',
								__typename: 'TextChamp',
								label: 'Prénom',
								stringValue: 'Jean',
							},
						],
					},
				],
			},
		],
		annotations: [
			{
				id: 'Q2hhbXAtNTAw',
				champDescriptorId: 'Q2hhbXAtNTAw',
				__typename: 'TextChamp',
				label: 'Note interne',
				stringValue: 'OK',
				updatedAt: '2026-04-30T14:48:30-10:00',
				prefilled: false,
			},
		],
	};
}

describe('transformDossierData — mode complete', () => {
	it('does not emit champsArray', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'complete');
		expect(result.champsArray).toBeUndefined();
	});

	it('does not emit annotationsArray', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'complete');
		expect(result.annotationsArray).toBeUndefined();
	});

	it('exposes champs as a hash indexed by label', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'complete');
		expect(result.champs).toBeDefined();
		expect(result.champs['IBAN']).toBeDefined();
		expect(result.champs['IBAN'].id).toBe('Q2hhbXAtNzIy');
	});

	it('adds normalized type alias on each champ entry', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'complete');
		expect(result.champs['IBAN'].type).toBe('TextChamp');
		expect(result.champs['Engagement'].type).toBe('CheckboxChamp');
	});

	it('adds normalized value alias (falls back to stringValue when value absent)', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'complete');
		expect(result.champs['IBAN'].value).toBe('FR7630006000011234567890189');
		expect(result.champs['Engagement'].value).toBe('true');
	});

	it('does not duplicate keys when serialized', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'complete');
		const ibanJson = JSON.stringify(result.champs['IBAN']);
		const idMatches = ibanJson.match(/"id"\s*:/g) || [];
		const labelMatches = ibanJson.match(/"label"\s*:/g) || [];
		const stringValueMatches = ibanJson.match(/"stringValue"\s*:/g) || [];
		expect(idMatches).toHaveLength(1);
		expect(labelMatches).toHaveLength(1);
		expect(stringValueMatches).toHaveLength(1);
	});

	it('transforms RepetitionChamp.rows into hash-by-label (fixes latent bug)', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'complete');
		const membres = result.champs['Membres'];
		expect(membres.type).toBe('RepetitionChamp');
		expect(Array.isArray(membres.rows)).toBe(true);
		expect(membres.rows).toHaveLength(1);

		const firstRow = membres.rows[0];
		expect(Array.isArray(firstRow)).toBe(false);
		expect(firstRow['Nom']).toBeDefined();
		expect(firstRow['Nom'].value).toBe('Dupont');
		expect(firstRow['Nom'].type).toBe('TextChamp');
		expect(firstRow['Prénom'].value).toBe('Jean');
	});

	it('applies the same shape to annotations', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'complete');
		expect(result.annotationsArray).toBeUndefined();
		expect(result.annotations['Note interne']).toBeDefined();
		expect(result.annotations['Note interne'].type).toBe('TextChamp');
		expect(result.annotations['Note interne'].value).toBe('OK');
	});
});

describe('transformDossierData — mode simplified (must remain unchanged)', () => {
	it('exposes champs as label → value', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'simplified');
		expect(result.champs['IBAN']).toBe('FR7630006000011234567890189');
		expect(result.champs['Engagement']).toBe('true');
	});

	it('exposes RepetitionChamp.rows as array of label → value objects', () => {
		const result = transformDossierData(makeDossierFixture(), 'original', 'simplified');
		const membres = result.champs['Membres'];
		expect(Array.isArray(membres)).toBe(true);
		expect(membres[0]['Nom']).toBe('Dupont');
		expect(membres[0]['Prénom']).toBe('Jean');
	});
});
```

- [ ] **Step 2: Lancer les tests pour confirmer les échecs attendus**

Run: `npm test -- transformDossierData.test.ts`

Expected: les tests `does not emit champsArray`, `does not emit annotationsArray`, `does not duplicate keys when serialized`, `transforms RepetitionChamp.rows into hash-by-label`, et `applies the same shape to annotations` **échouent**. Les tests `simplified` doivent passer.

- [ ] **Step 3: Pas de commit ici — on commit en fin de cycle.**

---

## Task 3: Implémenter la transformation cible

**Files:**
- Modify: `nodes/MesDemarches/MesDemarches.node.ts:1479-1590`

- [ ] **Step 1: Remplacer le bloc complet de la branche `outputFormat === 'complete'`**

Remplacer **intégralement** les lignes 1479 à 1590 (du `if (outputFormat === 'complete') {` jusqu'au `return transformed;` inclus dans cette branche, **avant** le `// Format simplifié`) par le code suivant :

```typescript
	if (outputFormat === 'complete') {
		// Format complet : objets GraphQL complets indexés par libellé formaté
		if (dossier.champs) {
			const champsObject: any = {};

			dossier.champs.forEach((champ: any) => {
				const key = formatAttributeName(champ.label, attributeFormat);

				if (champ.__typename === 'RepetitionChamp' && champ.rows) {
					const transformedRows = champ.rows.map((row: any) => {
						if (!row.champs) return {};

						const rowObject: any = {};
						row.champs.forEach((subChamp: any) => {
							const subKey = formatAttributeName(subChamp.label, attributeFormat);
							rowObject[subKey] = {
								...subChamp,
								type: subChamp.__typename,
								value: subChamp.stringValue || subChamp.value,
							};
						});
						return rowObject;
					});

					champsObject[key] = {
						...champ,
						type: champ.__typename,
						rows: transformedRows,
					};
				} else {
					champsObject[key] = {
						...champ,
						type: champ.__typename,
						value: champ.stringValue || champ.value,
					};
				}
			});

			transformed.champs = champsObject;
		}

		if (dossier.annotations) {
			const annotationsObject: any = {};

			dossier.annotations.forEach((annotation: any) => {
				const key = formatAttributeName(annotation.label, attributeFormat);

				if (annotation.__typename === 'RepetitionChamp' && annotation.rows) {
					const transformedRows = annotation.rows.map((row: any) => {
						if (!row.champs) return {};

						const rowObject: any = {};
						row.champs.forEach((subChamp: any) => {
							const subKey = formatAttributeName(subChamp.label, attributeFormat);
							rowObject[subKey] = {
								...subChamp,
								type: subChamp.__typename,
								value: subChamp.stringValue || subChamp.value,
							};
						});
						return rowObject;
					});

					annotationsObject[key] = {
						...annotation,
						type: annotation.__typename,
						rows: transformedRows,
					};
				} else {
					annotationsObject[key] = {
						...annotation,
						type: annotation.__typename,
						value: annotation.stringValue || annotation.value,
					};
				}
			});

			transformed.annotations = annotationsObject;
		}

		return transformed;
	}
```

**Note importante :** ne PAS toucher au code qui suit (`// Format simplifié : transformer en objets libellé → valeur` lignes 1592+). Cette branche reste exactement comme avant.

- [ ] **Step 2: Vérifier que la compilation TypeScript passe**

Run: `npx tsc --noEmit`
Expected: aucune sortie (succès silencieux).

- [ ] **Step 3: Lancer les tests de la Task 2**

Run: `npm test -- transformDossierData.test.ts`
Expected: tous les tests passent (8 dans `mode complete` + 2 dans `mode simplified`).

- [ ] **Step 4: Lancer la suite complète**

Run: `npm test`
Expected: toutes les suites passent (incluant `MesDemarches.node.test.ts`, `MesDemarchesApi.credentials.test.ts`, `error-as-data.test.ts`, `graphql-error-injection.test.ts`).

- [ ] **Step 5: Lancer le lint**

Run: `npm run lint`
Expected: aucune erreur ESLint.

- [ ] **Step 6: Pas de commit ici — on commit en fin de cycle.**

---

## Task 4: Bump version `0.7.1` → `0.8.0`

**Files:**
- Modify: `package.json:3`

- [ ] **Step 1: Mettre à jour la version**

Remplacer la ligne 3 de `package.json` :

```json
  "version": "0.7.1",
```

par :

```json
  "version": "0.8.0",
```

- [ ] **Step 2: Vérifier le diff**

Run: `git diff package.json`
Expected: une seule ligne change : `"version": "0.7.1"` → `"version": "0.8.0"`.

- [ ] **Step 3: Pas de commit ici — on commit en fin de cycle.**

---

## Task 5: Documenter dans le CHANGELOG

**Files:**
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Ajouter l'entrée 0.8.0 en haut du CHANGELOG**

Insérer le bloc suivant **juste après** la ligne `## [0.6.1] - 2026-01-25` … fin de section (donc en haut de la liste des versions, immédiatement après l'en-tête de fichier et avant la première entrée existante).

Concrètement, ouvrir `CHANGELOG.md`, repérer la première ligne `## [` (l'entrée la plus récente), et insérer **avant** elle :

```markdown
## [0.8.0] - 2026-05-25

### Changed (BREAKING)
- **Sortie `outputFormat: complete` allégée** : la taille du JSON sérialisé est réduite d'environ 50 %. Motivation : en mode debug, n8n persiste l'output de chaque nœud sur le serveur, ce qui faisait passer un nœud `listDossiers` de 0,1 s d'exécution à 3-10 s de sauvegarde dès une cinquantaine de dossiers.
  - **Suppression de `dossier.champsArray` et `dossier.annotationsArray`** : ces arrays dupliquaient le contenu déjà disponible via `dossier.champs` / `dossier.annotations` (hash indexé par label).
  - **Réordonnancement du spread** dans chaque entrée : `id`, `label`, `stringValue`, `__typename`, `champDescriptorId` ne sont plus dupliqués.
  - Les clés exposées dans chaque entrée restent les mêmes : `id`, `label`, `type`, `value`, `stringValue`, `__typename`, `champDescriptorId`, `updatedAt`, `prefilled`, plus les champs spécifiques au type.

### Fixed
- **Bug `RepetitionChamp` en mode `complete`** : les rows transformées (hash par label) étaient calculées puis écrasées par les rows brutes GraphQL à cause d'un `...champ` mal placé. Désormais `champs[key].rows[i]` est bien un objet indexé par label de sous-champ (et chaque sous-champ a ses alias `type` et `value`). Les workflows qui consommaient les rows brutes doivent être adaptés.
- **Null guard sur `modifierAnnotation`** : les paramètres `demarcheNumber`, `dossierNumber`, `instructeurIdOrEmail`, `annotationIdOrName` et `annotationValue` sont validés en début d'opération. Si une expression n8n résout à `null`/`undefined`/chaîne vide, on lève maintenant une `NodeOperationError` claire en français au lieu du `TypeError: Cannot read properties of null (reading 'includes')` opaque.

### Migration
- Si un workflow itérait sur `$json.champsArray` ou `$json.annotationsArray` : remplacer par `Object.values($json.champs)` / `Object.values($json.annotations)`.
- Si un workflow consommait `$json.champs["Mon Bloc"].rows[0].champs` (array brut) en mode `complete` : remplacer par `$json.champs["Mon Bloc"].rows[0]["Nom du sous-champ"]` (accès direct par label).
```

- [ ] **Step 2: Vérifier le diff**

Run: `git diff CHANGELOG.md`
Expected: insertion en tête de fichier, aucune autre modification.

- [ ] **Step 3: Pas de commit ici — on commit en fin de cycle.**

---

## Task 6: Build complet et commit final

**Files:**
- All previously modified files.

- [ ] **Step 1: Build complet (TypeScript + Gulp)**

Run: `npm run build`
Expected: build complet sans erreur, `dist/` à jour.

- [ ] **Step 2: Re-vérifier les tests sur le code compilé**

Run: `npm test`
Expected: toutes les suites passent.

- [ ] **Step 3: Vérifier que rien d'inattendu n'est dans le diff**

Run: `git status` puis `git diff --stat`

Expected : les fichiers modifiés doivent être exactement :
- `nodes/MesDemarches/MesDemarches.node.ts` (export + transformDossierData + null guard déjà appliqué)
- `tests/transformDossierData.test.ts` (nouveau)
- `package.json` (bump version)
- `CHANGELOG.md` (entrée 0.8.0)

**Note :** `dist/` ne doit PAS être commité (cf. `.gitignore` du projet ; vérifier que c'est bien le cas avec `git check-ignore dist`).

- [ ] **Step 4: Stager les fichiers**

Run:
```bash
git add nodes/MesDemarches/MesDemarches.node.ts tests/transformDossierData.test.ts package.json CHANGELOG.md
```

- [ ] **Step 5: Vérifier le contenu staged**

Run: `git diff --cached --stat`

Expected : 4 fichiers modifiés/ajoutés.

- [ ] **Step 6: Créer le commit**

Run:
```bash
git commit -m "$(cat <<'EOF'
✨ Version 0.8.0: sortie complete allégée + null guard modifierAnnotation

BREAKING: champsArray/annotationsArray supprimés ; rows de RepetitionChamp
désormais indexées par label (fixe un bug latent qui livrait les rows
brutes). Réordonnancement du spread dans transformDossierData
pour éliminer la duplication interne des clés. Sortie sérialisée en
mode complete réduite d'environ 50 %.

Embarque aussi le null guard sur modifierAnnotation qui remplace le
TypeError opaque par une NodeOperationError explicite quand un
paramètre obligatoire arrive null/undefined depuis une expression n8n.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

- [ ] **Step 7: Vérifier le commit**

Run: `git log -1 --stat`
Expected : le commit `0.8.0` apparaît avec les 4 fichiers attendus.

---

## Self-Review

**Spec coverage :**
- Spec §3 Change 1 (`*Array` removed) → Task 3 step 1, Task 2 tests
- Spec §3 Change 2 (spread reorder) → Task 3 step 1, Task 2 tests
- Spec §3 Change 3 (rows sub-champs) → Task 3 step 1, Task 2 tests
- Spec §3 Change 4 (RepetitionChamp + fix bug) → Task 3 step 1, Task 2 tests (`hash-by-label`)
- Spec §4 Breaking changes → Task 4 (version bump), Task 5 (CHANGELOG)
- Spec §5 Tests → Tasks 1+2
- Spec §6 Documentation → Tasks 4+5
- Null guard `modifierAnnotation` (déjà appliqué dans le working tree) → Task 6 step 4 (embarqué dans le commit)

**Placeholder scan :** aucun TBD/TODO/«handle edge cases»/«implement later». Tous les blocs de code sont complets.

**Type consistency :** `transformDossierData(dossier, attributeFormat, outputFormat)` est appelé avec la même signature partout (3 args, l'ordre matche la définition `(dossier, attributeFormat = 'original', outputFormat = 'simplified')`). Les noms `type` et `value` sont cohérents entre champs simples et sous-champs de répétition.
