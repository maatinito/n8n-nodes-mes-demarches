import { transformDossierData } from '../nodes/MesDemarches/MesDemarches.node';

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

	it('adds value alias (prefers stringValue; falls back to native value field)', () => {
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
		expect(membres.value).toBeUndefined(); // RepetitionChamp has no scalar value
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
