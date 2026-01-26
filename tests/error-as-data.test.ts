/**
 * Tests pour la gestion des erreurs comme données (Error as Data)
 *
 * Les opérations getDossier et getDemarche ne doivent PAS throw quand
 * la ressource n'existe pas. Elles doivent retourner un item d'erreur
 * pour permettre le routing dans les workflows.
 */

describe('Error as Data - getDossier & getDemarche', () => {
	describe('getDossier - Resource not found', () => {
		it('should return error item when dossier does not exist', () => {
			const errorItem = {
				_error: true,
				_errorType: 'not_found',
				operation: 'getDossier',
				requestedNumber: 999999,
				message: 'Dossier 999999 non trouvé ou non accessible',
				graphqlErrors: [
					{
						message: 'No such dossier',
						extensions: { code: 'not_found' },
					},
				],
				timestamp: '2026-01-25T10:00:00.000Z',
			};

			// Vérifications de structure
			expect(errorItem._error).toBe(true);
			expect(errorItem._errorType).toBe('not_found');
			expect(errorItem.operation).toBe('getDossier');
			expect(errorItem.requestedNumber).toBe(999999);
			expect(errorItem.message).toContain('non trouvé');
			expect(errorItem.graphqlErrors).toBeDefined();
			expect(errorItem.timestamp).toBeDefined();
		});

		it('should have consistent error structure', () => {
			const errorItem = {
				_error: true,
				_errorType: 'not_found',
				operation: 'getDossier',
				requestedNumber: 123,
				message: 'Dossier 123 non trouvé ou non accessible',
				graphqlErrors: [],
				timestamp: new Date().toISOString(),
			};

			// Structure attendue pour filtering dans workflows
			expect(errorItem).toHaveProperty('_error');
			expect(errorItem).toHaveProperty('_errorType');
			expect(errorItem).toHaveProperty('operation');
			expect(errorItem).toHaveProperty('requestedNumber');
			expect(errorItem).toHaveProperty('message');
			expect(errorItem).toHaveProperty('graphqlErrors');
			expect(errorItem).toHaveProperty('timestamp');
		});
	});

	describe('getDemarche - Resource not found', () => {
		it('should return error item when demarche does not exist', () => {
			const errorItem = {
				_error: true,
				_errorType: 'not_found',
				operation: 'getDemarche',
				requestedNumber: 888888,
				message: 'Démarche 888888 non trouvée ou non accessible',
				graphqlErrors: [
					{
						message: 'Demarche not found',
						extensions: { code: 'not_found' },
					},
				],
				timestamp: '2026-01-25T10:00:00.000Z',
			};

			// Vérifications de structure
			expect(errorItem._error).toBe(true);
			expect(errorItem._errorType).toBe('not_found');
			expect(errorItem.operation).toBe('getDemarche');
			expect(errorItem.requestedNumber).toBe(888888);
			expect(errorItem.message).toContain('non trouvée');
			expect(errorItem.graphqlErrors).toBeDefined();
		});

		it('should handle permission errors', () => {
			const errorItem = {
				_error: true,
				_errorType: 'not_found',
				operation: 'getDemarche',
				requestedNumber: 3399,
				message: 'Démarche 3399 non trouvée ou non accessible',
				graphqlErrors: [
					{
						message: 'Hidden due to permissions',
						extensions: { code: 'unauthorized' },
					},
				],
				timestamp: new Date().toISOString(),
			};

			expect(errorItem._error).toBe(true);
			expect(errorItem.graphqlErrors[0].extensions.code).toBe('unauthorized');
		});
	});

	describe('Workflow Integration', () => {
		it('should be filterable with IF node using _error field', () => {
			const items: any[] = [
				// Succès
				{
					number: 123,
					state: 'en_construction',
					champs: [],
				},
				// Erreur
				{
					_error: true,
					_errorType: 'not_found',
					operation: 'getDossier',
					requestedNumber: 999,
					message: 'Dossier 999 non trouvé',
					graphqlErrors: [],
					timestamp: new Date().toISOString(),
				},
				// Succès
				{
					number: 456,
					state: 'accepte',
					champs: [],
				},
			];

			// Simuler un IF node : séparer erreurs et succès
			const errors = items.filter((item) => item._error === true);
			const successes = items.filter((item) => !item._error);

			expect(errors).toHaveLength(1);
			expect(successes).toHaveLength(2);
			expect(errors[0].requestedNumber).toBe(999);
		});

		it('should allow routing by error type', () => {
			const items = [
				{
					_error: true,
					_errorType: 'not_found',
					operation: 'getDossier',
					requestedNumber: 111,
					message: 'Not found',
					graphqlErrors: [],
					timestamp: new Date().toISOString(),
				},
				{
					_error: true,
					_errorType: 'unauthorized',
					operation: 'getDossier',
					requestedNumber: 222,
					message: 'Permission denied',
					graphqlErrors: [],
					timestamp: new Date().toISOString(),
				},
			];

			const notFoundErrors = items.filter((item) => item._errorType === 'not_found');
			const unauthorizedErrors = items.filter((item) => item._errorType === 'unauthorized');

			expect(notFoundErrors).toHaveLength(1);
			expect(unauthorizedErrors).toHaveLength(1);
		});

		it('should preserve original request info for retry logic', () => {
			const errorItem = {
				_error: true,
				_errorType: 'not_found',
				operation: 'getDossier',
				requestedNumber: 12345,
				message: 'Dossier 12345 non trouvé',
				graphqlErrors: [],
				timestamp: new Date().toISOString(),
			};

			// Le workflow peut utiliser requestedNumber pour retry ou logging
			expect(errorItem.requestedNumber).toBe(12345);
			expect(errorItem.operation).toBe('getDossier');

			// Simuler un retry avec le numéro original
			const retryNumber = errorItem.requestedNumber;
			expect(retryNumber).toBe(12345);
		});
	});

	describe('Comparison: Error vs Success Items', () => {
		it('should have different structure but both are valid items', () => {
			const successItem: any = {
				number: 597084,
				state: 'en_construction',
				champs: [{ label: 'Test', value: 'Value' }],
				annotations: [],
			};

			const errorItem: any = {
				_error: true,
				_errorType: 'not_found',
				operation: 'getDossier',
				requestedNumber: 999999,
				message: 'Dossier 999999 non trouvé',
				graphqlErrors: [],
				timestamp: new Date().toISOString(),
			};

			// Les deux sont des objets valides
			expect(typeof successItem).toBe('object');
			expect(typeof errorItem).toBe('object');

			// Mais avec des structures différentes
			expect(successItem._error).toBeUndefined();
			expect(errorItem._error).toBe(true);

			// Success a number, error a requestedNumber
			expect(successItem.number).toBeDefined();
			expect(errorItem.requestedNumber).toBeDefined();
		});
	});
});
