/**
 * Tests pour l'injection des erreurs GraphQL partielles
 *
 * Ce test simule le cas réel où un champ "Lien vers dossier" pointe
 * vers un dossier inaccessible (permissions).
 */

describe('GraphQL Partial Errors - DossierLinkChamp', () => {
	// Fonction utilitaire pour injecter les erreurs GraphQL dans les données
	function injectGraphQLErrors(response: any): { injected: number; fallbackErrors: any[] } {
		if (!response.errors) return { injected: 0, fallbackErrors: [] };

		const fallbackErrors: any[] = [];
		let injected = 0;

		for (const error of response.errors) {
			const path = error.path;

			// Erreurs sans path ou au niveau racine → fallback
			if (!path || path.length <= 1) {
				fallbackErrors.push(error);
				continue;
			}

			// Naviguer jusqu'au parent du champ en erreur
			try {
				let current = response.data;
				for (let i = 0; i < path.length - 1; i++) {
					current = current[path[i]];
					if (!current) throw new Error('Path broken');
				}

				// Ajouter _graphqlErrors au parent
				if (!current._graphqlErrors) {
					current._graphqlErrors = [];
				}
				current._graphqlErrors.push({
					field: path[path.length - 1],
					message: error.message,
					fullPath: path.join(' > '),
				});
				injected++;
			} catch {
				// Si on ne peut pas injecter (path cassé), fallback
				fallbackErrors.push(error);
			}
		}

		return { injected, fallbackErrors };
	}

	it('should inject error on inaccessible DossierLinkChamp and preserve valid data', () => {
		// Réponse GraphQL réelle avec erreur partielle
		const mockResponse: any = {
			errors: [
				{
					message: 'An object of type Dossier was hidden due to permissions',
					locations: [{ line: 474, column: 7 }],
					path: ['demarche', 'dossiers', 'nodes', 3, 'champs', 0, 'dossier'],
					extensions: { code: 'unauthorized' },
				},
			],
			data: {
				demarche: {
					id: 'UHJvY2VkdXJlLTMzOTk=',
					number: 3399,
					dossiers: {
						pageInfo: {
							hasPreviousPage: false,
							hasNextPage: false,
						},
						nodes: [
							// Dossier 1 - OK, avec lien accessible
							{
								__typename: 'Dossier',
								id: 'RG9zc2llci01OTcwODQ=',
								number: 597084,
								champs: [
									{
										id: 'Q2hhbXAtMTQ3Njc5',
										__typename: 'DossierLinkChamp',
										label: 'Fiche association',
										stringValue: '597070',
										dossier: {
											id: 'RG9zc2llci01OTcwNzA=',
											number: 597070,
											state: 'en_construction',
										},
									},
								],
							},
							// Dossier 2 - OK, avec lien accessible
							{
								__typename: 'Dossier',
								id: 'RG9zc2llci02MDAxMDk=',
								number: 600109,
								champs: [
									{
										id: 'Q2hhbXAtMTQ3Njc5',
										__typename: 'DossierLinkChamp',
										label: 'Fiche association',
										stringValue: '600110',
										dossier: {
											id: 'RG9zc2llci02MDAxMTA=',
											number: 600110,
											state: 'en_construction',
										},
									},
								],
							},
							// Dossier 3 - OK, avec lien accessible
							{
								__typename: 'Dossier',
								id: 'RG9zc2llci01OTYyMjE=',
								number: 596221,
								champs: [
									{
										id: 'Q2hhbXAtMTQ3Njc5',
										__typename: 'DossierLinkChamp',
										label: 'Fiche association',
										stringValue: '595710',
										dossier: {
											id: 'RG9zc2llci01OTU3MTA=',
											number: 595710,
											state: 'en_construction',
										},
									},
								],
							},
							// Dossier 4 - ERREUR, lien vers dossier inaccessible
							{
								__typename: 'Dossier',
								id: 'RG9zc2llci02MDI3NDE=',
								number: 602741,
								champs: [
									{
										id: 'Q2hhbXAtMTQ3Njc5',
										__typename: 'DossierLinkChamp',
										label: 'Fiche association',
										stringValue: '602311',
										dossier: null, // <- Inaccessible à cause de permissions
									},
								],
							},
						],
					},
				},
			},
		};

		// Injecter les erreurs
		const result = injectGraphQLErrors(mockResponse);

		// Vérifications
		expect(result.injected).toBe(1);
		expect(result.fallbackErrors).toHaveLength(0);

		// Vérifier que l'erreur a été injectée au bon endroit
		const problematicChamp = mockResponse.data.demarche.dossiers.nodes[3].champs[0];
		expect(problematicChamp._graphqlErrors).toBeDefined();
		expect(problematicChamp._graphqlErrors).toHaveLength(1);
		expect(problematicChamp._graphqlErrors[0]).toEqual({
			field: 'dossier',
			message: 'An object of type Dossier was hidden due to permissions',
			fullPath: 'demarche > dossiers > nodes > 3 > champs > 0 > dossier',
		});

		// Vérifier que les autres dossiers n'ont PAS d'erreurs
		expect(mockResponse.data.demarche.dossiers.nodes[0].champs[0]._graphqlErrors).toBeUndefined();
		expect(mockResponse.data.demarche.dossiers.nodes[1].champs[0]._graphqlErrors).toBeUndefined();
		expect(mockResponse.data.demarche.dossiers.nodes[2].champs[0]._graphqlErrors).toBeUndefined();

		// Vérifier que les données valides sont préservées
		expect(mockResponse.data.demarche.dossiers.nodes[0].champs[0].dossier.number).toBe(597070);
		expect(mockResponse.data.demarche.dossiers.nodes[1].champs[0].dossier.number).toBe(600110);
		expect(mockResponse.data.demarche.dossiers.nodes[2].champs[0].dossier.number).toBe(595710);
		expect(mockResponse.data.demarche.dossiers.nodes[3].champs[0].dossier).toBeNull();
	});

	it('should handle errors at root level as fallback', () => {
		const mockResponse: any = {
			errors: [
				{
					message: 'Authentication required',
					path: ['demarche'],
					extensions: { code: 'unauthenticated' },
				},
			],
			data: null,
		};

		const result = injectGraphQLErrors(mockResponse);

		expect(result.injected).toBe(0);
		expect(result.fallbackErrors).toHaveLength(1);
		expect(result.fallbackErrors[0].message).toBe('Authentication required');
	});

	it('should handle errors without path as fallback', () => {
		const mockResponse: any = {
			errors: [
				{
					message: 'Internal server error',
					extensions: { code: 'internal_error' },
				},
			],
			data: { demarche: { id: '123' } },
		};

		const result = injectGraphQLErrors(mockResponse);

		expect(result.injected).toBe(0);
		expect(result.fallbackErrors).toHaveLength(1);
	});

	it('should handle broken path gracefully', () => {
		const mockResponse: any = {
			errors: [
				{
					message: 'Field error',
					path: ['demarche', 'nonExistent', 'field'],
				},
			],
			data: { demarche: { id: '123' } },
		};

		const result = injectGraphQLErrors(mockResponse);

		expect(result.injected).toBe(0);
		expect(result.fallbackErrors).toHaveLength(1);
	});

	it('should handle multiple errors on different dossiers', () => {
		const mockResponse: any = {
			errors: [
				{
					message: 'Permission denied on dossier 1',
					path: ['demarche', 'dossiers', 'nodes', 0, 'champs', 0, 'dossier'],
				},
				{
					message: 'Permission denied on dossier 2',
					path: ['demarche', 'dossiers', 'nodes', 1, 'champs', 0, 'dossier'],
				},
			],
			data: {
				demarche: {
					dossiers: {
						nodes: [
							{
								number: 1,
								champs: [{ label: 'Link1', dossier: null }],
							},
							{
								number: 2,
								champs: [{ label: 'Link2', dossier: null }],
							},
						],
					},
				},
			},
		};

		const result = injectGraphQLErrors(mockResponse);

		expect(result.injected).toBe(2);
		expect(result.fallbackErrors).toHaveLength(0);
		expect(mockResponse.data.demarche.dossiers.nodes[0].champs[0]._graphqlErrors).toHaveLength(1);
		expect(mockResponse.data.demarche.dossiers.nodes[1].champs[0]._graphqlErrors).toHaveLength(1);
	});
});
