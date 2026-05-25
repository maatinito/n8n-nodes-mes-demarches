import type {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	IRequestOptions,
} from 'n8n-workflow';
import { NodeConnectionType, NodeOperationError } from 'n8n-workflow';

export class MesDemarches implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Mes-Démarches',
		name: 'mesDemarches',
		icon: 'file:mes-demarches.svg',
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: "Interagit avec l'API mes-démarches (Polynésie française)",
		defaults: {
			name: 'Mes-Démarches',
		},
		inputs: [NodeConnectionType.Main],
		outputs: [
			{
				displayName: 'Main',
				type: NodeConnectionType.Main,
			},
		],
		credentials: [
			{
				name: 'mesDemarchesApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Opération',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Consulter Un Dossier',
						value: 'getDossier',
						description: "Récupérer les informations complètes d'un dossier",
						action: 'Consulter un dossier',
					},
					{
						name: 'Consulter Une Démarche',
						value: 'getDemarche',
						description: "Récupérer les informations d'une démarche",
						action: 'Consulter une démarche',
					},
					{
						name: 'Envoyer Un Message',
						value: 'envoyerMessage',
						description: "Envoyer un message à l'usager",
						action: "Envoyer un message à l'usager",
					},
					{
						name: "Gérer L'erreur",
						value: 'handleError',
						description:
							"Revient au timestamp précédent pour retraiter après échec (workflow d'erreur)",
						action: "Gérer l'erreur de synchronisation",
					},
					{
						name: 'Lister Les Dossiers',
						value: 'listDossiers',
						description: "Récupérer les dossiers d'une démarche avec synchronisation intelligente",
						action: "Lister les dossiers d'une démarche",
					},
					{
						name: 'Modifier Statut Dossier',
						value: 'modifierStatutDossier',
						description:
							"Changer l'état d'un dossier de manière dynamique (accepter, refuser, etc.)",
						action: "Modifier le statut d'un dossier",
					},
					{
						name: 'Modifier Une Annotation',
						value: 'modifierAnnotation',
						description: 'Modifier une annotation privée',
						action: 'Modifier une annotation privée',
					},
				],
				default: 'listDossiers',
			},
			// Paramètre unifié : Numéro de démarche (utilisé par plusieurs opérations) - PREMIER
			{
				displayName: 'Numéro De Démarche',
				name: 'demarcheNumber',
				type: 'number',
				displayOptions: {
					show: {
						operation: [
							'listDossiers',
							'getDemarche',
							'modifierAnnotation',
							'envoyerMessage',
							'modifierStatutDossier',
							'handleError',
						],
					},
				},
				default: '',
				placeholder: '123',
				description: 'Numéro de la démarche à consulter',
				required: true,
				typeOptions: {
					numberPrecision: 0,
				},
			},
			// Paramètre unifié : Numéro de dossier (utilisé par plusieurs opérations) - SECOND
			{
				displayName: 'Numéro De Dossier',
				name: 'dossierNumber',
				type: 'number',
				displayOptions: {
					show: {
						operation: [
							'getDossier',
							'modifierAnnotation',
							'envoyerMessage',
							'modifierStatutDossier',
						],
					},
				},
				default: '',
				placeholder: '456',
				description: 'Numéro du dossier',
				required: true,
			},
			// Paramètre unifié : Instructeur (utilisé par plusieurs opérations)
			{
				displayName: 'Instructeur Name or ID',
				name: 'instructeurIdOrEmail',
				type: 'options',
				typeOptions: {
					loadOptionsMethod: 'getInstructeurs',
					loadOptionsDependsOn: ['demarcheNumber'],
				},
				displayOptions: {
					show: {
						operation: ['modifierAnnotation', 'envoyerMessage', 'modifierStatutDossier'],
					},
				},
				default: '',
				description: 'Instructeur qui effectue l\'opération (liste chargée depuis la démarche). Vous pouvez aussi utiliser le mode Expression pour une valeur dynamique. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code-examples/expressions/">expression</a>.',
				required: true,
			},
			{
				displayName: 'Modifiés Depuis',
				name: 'modifiedSince',
				type: 'options',
				displayOptions: {
					show: {
						operation: ['listDossiers'],
					},
				},
				options: [
					{
						name: 'La Dernière Fois',
						value: 'last_run',
						description: 'Récupère les dossiers non encore traités (recommandé)',
					},
					{
						name: 'Cette Date',
						value: 'specific_date',
						description: 'Récupère depuis une date que je choisis',
					},
					{
						name: 'Le Début',
						value: 'beginning',
						description: 'Récupère tous les dossiers depuis le début',
					},
				],
				default: 'last_run',
			},
			{
				displayName: 'Date De Début',
				name: 'sinceDate',
				type: 'dateTime',
				displayOptions: {
					show: {
						operation: ['listDossiers'],
						modifiedSince: ['specific_date'],
					},
				},
				default: '',
				description: 'Récupérer les dossiers modifiés depuis cette date',
				required: true,
			},
			{
				displayName: 'États Des Dossiers',
				name: 'states',
				type: 'multiOptions',
				displayOptions: {
					show: {
						operation: ['listDossiers'],
					},
				},
				options: [
					{ name: 'Accepté', value: 'accepte' },
					{ name: 'Classé Sans Suite', value: 'sans_suite' },
					{ name: 'En Construction', value: 'en_construction' },
					{ name: 'En Instruction', value: 'en_instruction' },
					{ name: 'Refusé', value: 'refuse' },
				],
				default: [],
				description: 'Filtrer par un ou plusieurs états (vide = tous les états)',
			},
			{
				displayName: 'Format De Sortie',
				name: 'outputFormat',
				type: 'options',
				displayOptions: {
					show: {
						operation: ['listDossiers', 'getDossier'],
					},
				},
				options: [
					{
						name: 'Simplifié',
						value: 'simplified',
						description: 'Format aplati pour intégration (recommandé)',
					},
					{
						name: 'Complet',
						value: 'complete',
						description: 'Objets GraphQL complets avec métadonnées',
					},
				],
				default: 'simplified',
			},
			{
				displayName: 'Inclure',
				name: 'includeOptions',
				type: 'multiOptions',
				displayOptions: {
					show: {
						operation: ['listDossiers'],
					},
				},
				options: [
					{ name: 'Avis', value: 'avis' },
					{ name: 'Champs Et Annotations', value: 'champs' },
					{ name: 'Corrections', value: 'corrections' },
					{ name: 'Géométrie', value: 'geometry' },
					{ name: 'Instructeurs', value: 'instructeurs' },
					{ name: 'Messages', value: 'messages' },
					{ name: 'Traitements', value: 'traitements' },
				],
				default: ['champs'],
				description:
					'Données à inclure dans les dossiers. Les champs incluent automatiquement les annotations.',
			},
			{
				displayName: 'Inclure',
				name: 'includeOptions',
				type: 'multiOptions',
				displayOptions: {
					show: {
						operation: ['getDossier'],
					},
				},
				options: [
					{ name: 'Avis', value: 'avis' },
					{ name: 'Champs Et Annotations', value: 'champs' },
					{ name: 'Corrections', value: 'corrections' },
					{ name: 'Géométrie', value: 'geometry' },
					{ name: 'Instructeurs', value: 'instructeurs' },
					{ name: 'Messages', value: 'messages' },
					{ name: 'Traitements', value: 'traitements' },
				],
				default: ['champs'],
				description:
					'Données à inclure dans le dossier. Les champs incluent automatiquement les annotations.',
			},
			// Paramètres spécifiques pour modifierAnnotation
			{
				displayName: 'Motivation',
				name: 'motivation',
				type: 'string',
				displayOptions: {
					show: {
						operation: ['accepterDossier', 'refuserDossier', 'classerSansSuite'],
					},
				},
				default: '',
				placeholder: 'Dossier complet et conforme aux exigences',
				description: 'Motivation de la décision (obligatoire pour refus)',
			},
			{
				displayName: 'Désactiver La Notification',
				name: 'disableNotification',
				type: 'boolean',
				displayOptions: {
					show: {
						operation: [
							'accepterDossier',
							'refuserDossier',
							'classerSansSuite',
							'passerEnInstruction',
						],
					},
				},
				default: false,
				description: 'Whether to disable sending email notification to the user',
			},
			{
				displayName: 'Pièce Justificative',
				name: 'justificatif',
				type: 'string',
				displayOptions: {
					show: {
						operation: ['accepterDossier', 'refuserDossier', 'classerSansSuite'],
					},
				},
				default: '',
				placeholder: 'ID du blob de la pièce justificative',
				description: 'ID de la pièce justificative jointe à la décision',
			},
			// Paramètres spécifiques pour envoyerMessage
			{
				displayName: 'Message',
				name: 'messageBody',
				type: 'string',
				displayOptions: {
					show: {
						operation: ['envoyerMessage'],
					},
				},
				default: '',
				placeholder: "Votre message à l'usager...",
				description: 'Contenu du message à envoyer',
				required: true,
			},
			// TODO: Pièce Jointe - Nécessite 2 appels GraphQL (upload + mutation)
			// {
			//	displayName: 'Pièce Jointe',
			//	name: 'attachment',
			//	type: 'string',
			//	displayOptions: {
			//		show: {
			//			operation: ['envoyerMessage'],
			//		},
			//	},
			//	default: '',
			//	placeholder: 'ID du blob de la pièce jointe',
			//	description: 'ID de la pièce jointe au message',
			// },
			{
				displayName: 'Type De Correction',
				name: 'correction',
				type: 'options',
				displayOptions: {
					show: {
						operation: ['envoyerMessage'],
					},
				},
				options: [
					{ name: 'Aucune', value: '' },
					{ name: 'Incorrect', value: 'incorrect' },
					{ name: 'Incomplet', value: 'incomplete' },
				],
				default: '',
				description: 'Type de correction demandée',
			},
			// Paramètres spécifiques pour modifierAnnotation
			{
				displayName: 'Annotation Name or ID',
				name: 'annotationIdOrName',
				type: 'options',
				typeOptions: {
					loadOptionsMethod: 'getAnnotations',
					loadOptionsDependsOn: ['demarcheNumber'],
				},
				displayOptions: {
					show: {
						operation: ['modifierAnnotation'],
					},
				},
				default: '',
				description:
					'Annotation à modifier (liste chargée depuis la démarche). Vous pouvez aussi utiliser le mode Expression pour une valeur dynamique. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code-examples/expressions/">expression</a>.',
				required: true,
			},
			{
				displayName: 'Valeur',
				name: 'annotationValue',
				type: 'string',
				displayOptions: {
					show: {
						operation: ['modifierAnnotation'],
					},
				},
				default: '',
				placeholder: 'Nouvelle valeur (voir formats ci-dessous)',
				description: 'Nouvelle valeur pour l\'annotation sélectionnée. Formats acceptés: • Liste déroulante: saisir exactement une des valeurs proposées • Texte: saisir n\'importe quel texte • Entier: nombre entier (ex: 123) • Nombre décimal: nombre avec décimales (ex: 123.45) • Date: YYYY-MM-DD (ex: 2024-12-31) • Date-heure: YYYY-MM-DDTHH:MM:SS (ex: 2024-12-31T14:30:00) • Case à cocher: true, false, 1, 0 • Laissez vide pour effacer la valeur.',
			},
			// Paramètres spécifiques pour modifierStatutDossier
			{
				displayName: 'Action',
				name: 'actionStatut',
				type: 'options',
				displayOptions: {
					show: {
						operation: ['modifierStatutDossier'],
					},
				},
				options: [
					{
						name: 'Accepter',
						value: 'accepter',
					},
					{
						name: 'Classer Sans Suite',
						value: 'classer_sans_suite',
					},
					{
						name: 'Passer En Construction',
						value: 'passer_en_construction',
					},
					{
						name: 'Passer En Instruction',
						value: 'passer_en_instruction',
					},
					{
						name: 'Refuser',
						value: 'refuser',
					},
				],
				default: 'accepter',
				description: 'Action à effectuer sur le dossier',
				required: true,
			},
			{
				displayName: 'Motivation',
				name: 'motivationStatut',
				type: 'string',
				typeOptions: {
					rows: 3,
				},
				displayOptions: {
					show: {
						operation: ['modifierStatutDossier'],
						actionStatut: ['accepter', 'refuser', 'classer_sans_suite'],
					},
				},
				default: '',
				placeholder: 'Motivation de la décision...',
				description: 'Motivation de la décision (obligatoire pour refuser)',
			},
			// TODO: Justificatif - Nécessite 2 appels GraphQL (upload + mutation)
			// {
			//	displayName: 'Justificatif',
			//	name: 'justificatifStatut',
			//	type: 'string',
			//	displayOptions: {
			//		show: {
			//			operation: ['modifierStatutDossier'],
			//			actionStatut: ['accepter', 'refuser', 'classer_sans_suite'],
			//		},
			//	},
			//	default: '',
			//	placeholder: 'Fichier justificatif...',
			//	description: 'Justificatif de la décision (optionnel)',
			//	required: false,
			// },
			{
				displayName: 'Désactiver Notification',
				name: 'disableNotificationStatut',
				type: 'boolean',
				displayOptions: {
					show: {
						operation: ['modifierStatutDossier'],
					},
				},
				default: false,
				description: 'Whether to disable sending notification to the user',
			},
		],
	};

	// eslint-disable-next-line no-unused-vars
	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const operation = this.getNodeParameter('operation', 0) as string;

		// Pour listDossiers, gérer les sorties multiples
		if (operation === 'listDossiers') {
			return await handleListDossiersExecution.call(this, items);
		}

		// Pour les autres opérations, comportement standard avec une seule sortie
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				let result: any;

				switch (operation) {
					case 'getDemarche':
						result = await getDemarche.call(this, i);
						break;
					case 'getDossier':
						result = await getDossier.call(this, i);
						break;
					case 'envoyerMessage':
						result = await envoyerMessage.call(this, i);
						break;
					case 'modifierAnnotation':
						result = await modifierAnnotation.call(this, i);
						break;
					case 'modifierStatutDossier':
						result = await modifierStatutDossier.call(this, i);
						break;
					case 'handleError':
						result = await handleErrorSynchronization.call(this, i);
						break;
					default:
						throw new NodeOperationError(
							this.getNode(),
							`L'opération "${operation}" n'est pas supportée`,
						);
				}

				returnData.push({
					json: result,
					pairedItem: { item: i },
				});
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
				} else {
					throw error;
				}
			}
		}

		return [returnData]; // Une seule sortie pour toutes les opérations
	}

	methods = {
		loadOptions: {
			// eslint-disable-next-line no-unused-vars
			async getAnnotations(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const startTime = Date.now();
				const logId = Math.random().toString(36).substr(2, 9);
				console.log(`🔍 [${logId}] getAnnotations START`);

				try {
					const demarcheNumber = this.getNodeParameter('demarcheNumber') as number;
					console.log(`🔍 [${logId}] demarcheNumber: ${demarcheNumber}`);

					if (!demarcheNumber) {
						console.log(`🔍 [${logId}] No demarcheNumber, returning empty array`);
						return [];
					}

					// Validation : éviter les appels sur des numéros partiels
					const demarcheStr = String(demarcheNumber);
					if (demarcheStr.length < 4) {
						console.log(
							`🔍 [${logId}] Demarche number too short (${demarcheStr.length} chars), returning empty array`,
						);
						return [];
					}

					// Vérification avec retry pour les credentials + debounce
					let credentials;
					let retryCount = 0;
					const maxRetries = 5;

					console.log(`🔍 [${logId}] Starting credentials retry loop (max ${maxRetries})`);

					while (retryCount < maxRetries) {
						console.log(`🔍 [${logId}] Retry attempt ${retryCount + 1}/${maxRetries}`);

						try {
							credentials = (await this.getCredentials('mesDemarchesApi')) as {
								server: string;
								apiToken: string;
							};

							console.log(`🔍 [${logId}] getCredentials result:`, {
								hasCredentials: !!credentials,
								hasServer: !!credentials?.server,
								serverValue: credentials?.server,
								hasToken: !!credentials?.apiToken,
								tokenLength: credentials?.apiToken?.length || 0,
								tokenPrefix: credentials?.apiToken?.substring(0, 10) || 'none',
							});

							// Vérifier que les credentials sont valides ET non vides
							if (
								credentials &&
								credentials.apiToken &&
								credentials.apiToken.length > 10 && // Token doit être substantiel
								credentials.server &&
								credentials.server.startsWith('http')
							) {
								// URL valide
								console.log(`🔍 [${logId}] Credentials valid, breaking retry loop`);
								break;
							} else {
								console.log(`🔍 [${logId}] Credentials invalid, continuing retry`);
							}
						} catch (error) {
							console.log(
								`🔍 [${logId}] getCredentials error:`,
								error instanceof Error ? error.message : String(error),
							);
						}

						retryCount++;
						if (retryCount < maxRetries) {
							const delay = 200 * retryCount;
							console.log(`🔍 [${logId}] Waiting ${delay}ms before retry`);
							await new Promise((resolve) => setTimeout(resolve, delay));
						}
					}

					if (!credentials || !credentials.apiToken || !credentials.server) {
						console.log(`🔍 [${logId}] Final credentials check failed, returning loading message`);
						return [
							{
								name: '⏳ Chargement en cours...',
								value: '',
								description:
									'Credentials en cours de chargement. Si cela persiste, vérifiez la configuration des credentials MesDemarches.',
							},
						];
					}

					console.log(`🔍 [${logId}] Making GraphQL request to ${credentials.server}`);

					// Requête GraphQL pour récupérer les annotations disponibles dans la démarche
					const query = `
						query GetDemarche($demarcheNumber: Int!) {
							demarche(number: $demarcheNumber) {
								id
								annotationDescriptors {
									id
									label
									type
									... on DropDownListChampDescriptor {
										options
									}
								}
							}
						}
					`;

					const variables = { demarcheNumber };

					const requestOptions: IRequestOptions = {
						method: 'POST',
						headers: {
							Authorization: `Bearer ${credentials.apiToken}`,
							'Content-Type': 'application/json',
						},
						uri: `${credentials.server}/api/v2/graphql`,
						body: {
							query,
							variables,
						},
						json: true,
					};

					const response = await this.helpers.request(requestOptions);
					console.log(`🔍 [${logId}] GraphQL response received:`, {
						hasErrors: !!response.errors,
						errorCount: response.errors?.length || 0,
						hasData: !!response.data,
						hasDemarche: !!response.data?.demarche,
						annotationCount: response.data?.demarche?.annotationDescriptors?.length || 0,
					});

					if (response.errors) {
						console.log(`🔍 [${logId}] GraphQL errors:`, response.errors);

						// Gestion spéciale des erreurs de permissions
						const firstError = response.errors[0];
						if (
							firstError?.extensions?.code === 'unauthorized' ||
							firstError?.message?.includes('hidden due to permissions')
						) {
							return [
								{
									name: '🔒 Accès Refusé À Cette Démarche',
									value: '',
									description: `Votre token n'a pas accès à la démarche ${demarcheNumber}. Vérifiez vos permissions.`,
								},
							];
						}

						// Gestion des démarches inexistantes
						if (firstError?.message?.includes('not found')) {
							return [
								{
									name: '❓ Démarche Introuvable',
									value: '',
									description: "La démarche , n'existe pas",
								},
							];
						}

						throw new NodeOperationError(
							this.getNode(),
							`Erreur GraphQL lors de la récupération des annotations: ${
								firstError?.message || 'Erreur inconnue'
							}`,
						);
					}

					const annotations = response.data?.demarche?.annotationDescriptors || [];
					console.log(`🔍 [${logId}] Processing ${annotations.length} annotations`);

					// Filtrer uniquement les annotations modifiables par l'API
					const supportedTypes = [
						'text',
						'textarea',
						'drop_down_list',
						'integer',
						'integer_number',
						'decimal_number',
						'date',
						'datetime',
						'checkbox',
					];
					const modifiableAnnotations = annotations.filter((annotation: any) =>
						supportedTypes.includes(annotation.type),
					);

					console.log(
						`🔍 [${logId}] Filtered to ${modifiableAnnotations.length} modifiable annotations (from ${annotations.length} total)`,
					);

					// Si aucune annotation modifiable, retourner une liste vide
					if (modifiableAnnotations.length === 0) {
						const duration = Date.now() - startTime;
						console.log(`🔍 [${logId}] No modifiable annotations found in ${duration}ms`);
						return [];
					}

					// Convertir en options pour la liste déroulante
					const result = modifiableAnnotations.map((annotation: any) => {
						let description = `Type: ${annotation.type}`;

						// Ajouter les options pour les drop_down_list
						if (annotation.type === 'drop_down_list' && annotation.options) {
							console.log(
								`🔍 [${logId}] Dropdown annotation "${annotation.label}" has options:`,
								annotation.options,
							);
							description += ` - Options: ${annotation.options.join(', ')}`;
						}

						return {
							name: annotation.label, // Titre simplifié sans type
							value: annotation.id,
							description: description,
						};
					});

					const duration = Date.now() - startTime;
					console.log(
						`🔍 [${logId}] getAnnotations SUCCESS - ${result.length} options in ${duration}ms`,
					);
					return result;
				} catch (error) {
					const duration = Date.now() - startTime;
					console.log(
						`🔍 [${logId}] getAnnotations ERROR after ${duration}ms:`,
						error instanceof Error ? error.message : String(error),
					);

					// En cas d'erreur, retourner une option d'erreur plutôt que de throw
					return [
						{
							name: '❌ Erreur De Connexion',
							value: '',
							description: `Erreur: ${error instanceof Error ? error.message : String(error)}`,
						},
					];
				}
			},

			// eslint-disable-next-line no-unused-vars
			async getInstructeurs(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const logId = Math.random().toString(36).substr(2, 9);
				console.log(`👥 [${logId}] getInstructeurs START`);

				try {
					const demarcheNumber = this.getNodeParameter('demarcheNumber') as number;
					console.log(`👥 [${logId}] demarcheNumber: ${demarcheNumber}`);

					if (!demarcheNumber) {
						console.log(`👥 [${logId}] No demarcheNumber, returning empty array`);
						return [];
					}

					// Validation : éviter les appels sur des numéros partiels
					const demarcheStr = String(demarcheNumber);
					if (demarcheStr.length < 4) {
						console.log(
							`👥 [${logId}] Demarche number too short (${demarcheStr.length} chars), returning empty array`,
						);
						return [];
					}

					// Vérification avec retry pour les credentials + debounce
					let credentials;
					let retryCount = 0;
					const maxRetries = 5; // Augmenté

					while (retryCount < maxRetries) {
						try {
							credentials = (await this.getCredentials('mesDemarchesApi')) as {
								server: string;
								apiToken: string;
							};

							// Vérifier que les credentials sont valides ET non vides
							if (
								credentials &&
								credentials.apiToken &&
								credentials.apiToken.length > 10 && // Token doit être substantiel
								credentials.server &&
								credentials.server.startsWith('http')
							) {
								// URL valide
								break;
							}
						} catch (error) {
							// Ignorer l'erreur et retry
						}

						retryCount++;
						if (retryCount < maxRetries) {
							// Délai progressif : 200ms, 400ms, 600ms, 800ms
							await new Promise((resolve) => setTimeout(resolve, 200 * retryCount));
						}
					}

					if (!credentials || !credentials.apiToken || !credentials.server) {
						// Retourner une option par défaut pour indiquer que les credentials ne sont pas prêtes
						return [
							{
								name: '⏳ Chargement en cours...',
								value: '',
								description:
									'Credentials en cours de chargement. Si cela persiste, vérifiez la configuration des credentials MesDemarches.',
							},
						];
					}

					// Requête GraphQL pour récupérer les instructeurs de la démarche
					const query = `
						query GetDemarche($demarcheNumber: Int!) {
							demarche(number: $demarcheNumber) {
								id
								groupeInstructeurs {
									instructeurs {
										id
										email
									}
								}
							}
						}
					`;

					const variables = { demarcheNumber };

					const requestOptions: IRequestOptions = {
						method: 'POST',
						headers: {
							Authorization: `Bearer ${credentials.apiToken}`,
							'Content-Type': 'application/json',
						},
						uri: `${credentials.server}/api/v2/graphql`,
						body: {
							query,
							variables,
						},
						json: true,
					};

					const response = await this.helpers.request(requestOptions);

					if (response.errors) {
						throw new NodeOperationError(
							this.getNode(),
							`Erreur GraphQL lors de la récupération des instructeurs: ${
								response.errors[0]?.message || 'Erreur inconnue'
							}`,
						);
					}

					const groupes = response.data?.demarche?.groupeInstructeurs || [];
					const instructeurs: any[] = [];

					// Collecter tous les instructeurs de tous les groupes
					groupes.forEach((groupe: any) => {
						if (groupe.instructeurs) {
							instructeurs.push(...groupe.instructeurs);
						}
					});

					// Supprimer les doublons par email
					const uniqueInstructeurs = instructeurs.filter(
						(instructeur, index) =>
							instructeurs.findIndex((i) => i.email === instructeur.email) === index,
					);

					// Convertir en options pour la liste déroulante
					return uniqueInstructeurs.map((instructeur: any) => ({
						name: instructeur.email,
						value: instructeur.id,
						description: `ID: ${instructeur.id}`,
					}));
				} catch (error) {
					// En cas d'erreur, retourner une option d'erreur plutôt que de throw
					return [
						{
							name: '❌ Erreur De Connexion',
							value: '',
							description: `Erreur: ${error instanceof Error ? error.message : String(error)}`,
						},
					];
				}
			},

			// eslint-disable-next-line no-unused-vars
			async getDropdownValues(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const logId = Math.random().toString(36).substr(2, 9);
				console.log(`📋 [${logId}] getDropdownValues START`);

				try {
					const demarcheNumber = this.getNodeParameter('demarcheNumber') as number;
					const annotationId = this.getNodeParameter('annotationIdOrName') as string;

					console.log(
						`📋 [${logId}] demarcheNumber: ${demarcheNumber}, annotationId: ${annotationId}`,
					);

					if (!demarcheNumber || !annotationId) {
						console.log(`📋 [${logId}] Missing parameters, returning empty array`);
						return [];
					}

					// Validation : éviter les appels sur des numéros partiels
					const demarcheStr = String(demarcheNumber);
					if (demarcheStr.length < 4) {
						console.log(`📋 [${logId}] Demarche number too short, returning empty array`);
						return [];
					}

					// Récupérer les credentials
					let credentials;
					let retryCount = 0;
					const maxRetries = 5;

					while (retryCount < maxRetries) {
						try {
							credentials = (await this.getCredentials('mesDemarchesApi')) as {
								server: string;
								apiToken: string;
							};

							if (
								credentials &&
								credentials.apiToken &&
								credentials.apiToken.length > 10 &&
								credentials.server &&
								credentials.server.startsWith('http')
							) {
								break;
							}
						} catch (error) {
							// Ignorer l'erreur et retry
						}

						retryCount++;
						if (retryCount < maxRetries) {
							await new Promise((resolve) => setTimeout(resolve, 200 * retryCount));
						}
					}

					if (!credentials || !credentials.apiToken || !credentials.server) {
						console.log(`📋 [${logId}] No valid credentials, returning loading message`);
						return [];
					}

					// Requête pour récupérer les options de la dropdown
					const query = `
						query GetDemarche($demarcheNumber: Int!) {
							demarche(number: $demarcheNumber) {
								annotationDescriptors {
									id
									type
									... on DropDownListChampDescriptor {
										options
									}
								}
							}
						}
					`;

					const variables = { demarcheNumber };

					const requestOptions: IRequestOptions = {
						method: 'POST',
						headers: {
							Authorization: `Bearer ${credentials.apiToken}`,
							'Content-Type': 'application/json',
						},
						uri: `${credentials.server}/api/v2/graphql`,
						body: {
							query,
							variables,
						},
						json: true,
					};

					const response = await this.helpers.request(requestOptions);

					if (response.errors) {
						console.log(`📋 [${logId}] GraphQL errors:`, response.errors);
						return [];
					}

					const annotations = response.data?.demarche?.annotationDescriptors || [];
					const targetAnnotation = annotations.find((ann: any) => ann.id === annotationId);

					if (!targetAnnotation || targetAnnotation.type !== 'drop_down_list') {
						console.log(`📋 [${logId}] Annotation not found or not dropdown type`);
						return [];
					}

					const options = targetAnnotation.options || [];
					console.log(`📋 [${logId}] Found ${options.length} dropdown options`);

					// Ajouter l'option "Non renseigné" pour vider la valeur
					const dropdownOptions = [
						{
							name: '🗑️ Non Renseigné (Effacer La Valeur)',
							value: '', // Valeur vide pour effacer
						},
						...options.map((option: string) => ({
							name: option,
							value: option,
						})),
					];

					return dropdownOptions;
				} catch (error) {
					console.log(
						`📋 [${logId}] getDropdownValues ERROR:`,
						error instanceof Error ? error.message : String(error),
					);
					return [];
				}
			},
		},
	};
}

// Fonctions utilitaires pour la conversion des IDs
function numberToGraphQLId(type: string, number: number): string {
	return Buffer.from(`${type}-${number}`).toString('base64');
}

// Fonctions pour la gestion de l'état de synchronisation
const fs = require('fs');
const path = require('path');
const os = require('os');

async function getSinceTimestamp(demarcheNumber: number): Promise<string> {
	const stateFile = path.join(os.homedir(), '.n8n', 'mes-demarches-sync.json');

	try {
		const syncState = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
		const state = syncState[`demarche_${demarcheNumber}`];

		if (state) {
			// Nouveau format avec current/previous
			if (typeof state === 'object' && state.current) {
				return state.current;
			}
			// Ancien format (string) - migrer
			if (typeof state === 'string') {
				return state;
			}
		}
	} catch (error) {
		// Fichier inexistant, première exécution
	}

	// Première exécution : remonter suffisamment loin
	const date = new Date();
	date.setDate(date.getDate() - 90); // 3 mois par sécurité
	return date.toISOString();
}

async function checkErrorWorkflowWarning(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData | null> {
	const modifiedSince = this.getNodeParameter('modifiedSince', itemIndex) as string;

	if (modifiedSince === 'last_run') {
		// Vérifier si un workflow d'erreur est configuré
		// Note: Il n'y a pas d'API directe pour vérifier cela dans n8n
		// On peut juste afficher un warning informatif
		return {
			json: {
				warning: 'Mode automatique activé',
				recommendation:
					"Pour éviter les pertes de données en cas d'échec, configurez un workflow d'erreur avec l'action 'Gérer L'erreur'",
				info: "Si votre workflow échoue, utilisez l'action 'Gérer L'erreur' pour reprendre au bon endroit",
			},
			pairedItem: { item: itemIndex },
		};
	}

	return null;
}

async function updateSinceTimestamp(
	demarcheNumber: number,
	newestTimestamp: string,
	modifiedSince: string,
): Promise<void> {
	// Prochain since = plus récent + 1 seconde
	const nextSince = new Date(new Date(newestTimestamp).getTime() + 1000).toISOString();

	const stateFile = path.join(os.homedir(), '.n8n', 'mes-demarches-sync.json');

	let syncState: any = {};
	try {
		syncState = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
	} catch (error) {
		// Fichier inexistant
	}

	// Créer le répertoire si nécessaire
	const stateDir = path.dirname(stateFile);
	if (!fs.existsSync(stateDir)) {
		fs.mkdirSync(stateDir, { recursive: true });
	}

	const key = `demarche_${demarcheNumber}`;
	const currentState = syncState[key];

	// Obtenir le timestamp précédent
	let previousTimestamp: string | null = null;
	if (currentState) {
		if (typeof currentState === 'object' && currentState.current) {
			previousTimestamp = currentState.current;
		} else if (typeof currentState === 'string') {
			previousTimestamp = currentState;
		}
	}

	// Nouveau format avec current/previous
	syncState[key] = {
		current: nextSince,
		previous: previousTimestamp,
		updated_at: new Date().toISOString(),
		...(modifiedSince === 'beginning' && { initialized: true }),
	};

	fs.writeFileSync(stateFile, JSON.stringify(syncState, null, 2));
}

async function handleListDossiersExecution(
	this: IExecuteFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[][]> {
	const returnData: INodeExecutionData[] = [];
	let allSuccess = true;
	// Tracker uniquement le timestamp le plus récent par démarche (pas les dossiers)
	const newestTimestampByDemarche = new Map<number, string>();

	for (let i = 0; i < items.length; i++) {
		try {
			const demarcheNumber = this.getNodeParameter('demarcheNumber', i) as number;
			const states = this.getNodeParameter('states', i) as string[];

			// Vérifier et afficher le warning si nécessaire
			const warning = await checkErrorWorkflowWarning.call(this, i);
			if (warning) {
				returnData.push(warning);
			}

			// Si aucun état sélectionné = tous les états
			const statesToProcess = states.length === 0 ? [''] : states;

			// Boucler sur chaque état avec le même timestamp
			for (const state of statesToProcess) {
				const batchResult = await getPagedDossiers.call(this, i, undefined, state);

				// Si erreurs partielles non-injectables, créer un item de warning
				if (batchResult.partialErrors && batchResult.partialErrors.length > 0) {
					returnData.push({
						json: {
							_type: 'graphql_partial_errors',
							_warning:
								'Erreurs GraphQL partielles : certains champs inaccessibles (permissions)',
							errors: batchResult.partialErrors.map((err: any) => ({
								message: err.message,
								path: err.path?.join(' > '),
								extensions: err.extensions,
							})),
							dossiers_count: batchResult.dossiers.length,
							info: 'Les dossiers ci-dessous contiennent les données accessibles. Vérifiez les champs _graphqlErrors sur chaque dossier pour voir les erreurs spécifiques.',
						},
						pairedItem: { item: i },
					});
				}

				for (const dossier of batchResult.dossiers) {
					returnData.push({
						json: dossier,
						pairedItem: { item: i },
					});

					// Mettre à jour le timestamp le plus récent pour cette démarche
					const ts = dossier.dateDerniereModification;
					if (ts) {
						const current = newestTimestampByDemarche.get(demarcheNumber);
						if (!current || ts > current) {
							newestTimestampByDemarche.set(demarcheNumber, ts);
						}
					}
				}
			}
		} catch (error) {
			allSuccess = false;
			if (this.continueOnFail()) {
				returnData.push({
					json: { error: (error as Error).message },
					pairedItem: { item: i },
				});
			} else {
				throw error;
			}
		}
	}

	// SAUVEGARDER UNIQUEMENT si tout s'est bien passé — pour CHAQUE démarche
	if (allSuccess && newestTimestampByDemarche.size > 0) {
		const modifiedSince = this.getNodeParameter('modifiedSince', 0) as string;
		for (const [demarcheNumber, newestTimestamp] of newestTimestampByDemarche) {
			await updateSinceTimestamp(demarcheNumber, newestTimestamp, modifiedSince);
		}
	}

	return [returnData]; // Une seule sortie
}

async function getPagedDossiers(
	this: IExecuteFunctions,
	itemIndex: number,
	cursor?: string,
	stateOverride?: string,
): Promise<{
	dossiers: any[];
	hasMore: boolean;
	nextCursor?: string;
	pageSize: number;
	totalProcessed?: number;
	partialErrors?: any[];
}> {
	const demarcheNumber = this.getNodeParameter('demarcheNumber', itemIndex) as number;
	const modifiedSince = this.getNodeParameter('modifiedSince', itemIndex) as string;
	const outputFormat = this.getNodeParameter('outputFormat', itemIndex) as string;
	const includeOptions = this.getNodeParameter('includeOptions', itemIndex) as string[];

	// Utiliser stateOverride si fourni (depuis la boucle), sinon ignorer
	const state = stateOverride !== undefined ? stateOverride : '';

	// Paramètres techniques fixes
	const pageSize = 100; // Maximum mes-démarches
	const order = 'ASC'; // Obligatoire pour éviter perte de données

	// Logique métier : champs inclut automatiquement les annotations
	const includeChamps = includeOptions.includes('champs');
	const includeAnnotations = includeOptions.includes('champs'); // Inclus avec champs
	const includeTraitements = includeOptions.includes('traitements');
	const includeInstructeurs = includeOptions.includes('instructeurs');
	const includeMessages = includeOptions.includes('messages');
	const includeAvis = includeOptions.includes('avis');
	const includeCorrections = includeOptions.includes('corrections');
	const includeGeometry = includeOptions.includes('geometry');

	// Déterminer la date de début selon le mode
	let updatedSince: string | undefined;

	if (modifiedSince === 'specific_date') {
		const sinceDate = this.getNodeParameter('sinceDate', itemIndex) as string;
		updatedSince = sinceDate;
	} else if (modifiedSince === 'last_run') {
		updatedSince = await getSinceTimestamp(demarcheNumber);
	} else if (modifiedSince === 'beginning') {
		// Depuis le début : 1 an en arrière
		const oneYearAgo = new Date();
		oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
		updatedSince = oneYearAgo.toISOString();
	}

	// Construire les variables pour la requête GraphQL paginée
	const variables = {
		demarcheNumber,
		...(state && { state }),
		order,
		...(updatedSince && { updatedSince }),
		first: pageSize,
		...(cursor && { after: cursor }),
		includeDossiers: true,
		includeChamps,
		includeAnotations: includeAnnotations,
		includeTraitements,
		includeInstructeurs,
		includeAvis,
		includeMessages,
		includeCorrections,
		includeGeometry,
	};

	const response = await makeStoredQueryRequest.call(this, 'ds-query-v2', 'getDemarche', variables);

	if (!response.data?.demarche) {
		throw new NodeOperationError(
			this.getNode(),
			`Démarche ${demarcheNumber} non trouvée ou non accessible`,
		);
	}

	const demarche = response.data.demarche;
	const dossiers = demarche.dossiers.nodes;
	const pageInfo = demarche.dossiers.pageInfo;

	// Transformer les données selon le format demandé
	const transformedDossiers = dossiers.map((dossier: any) => {
		return transformDossierData(dossier, 'original', outputFormat);
	});

	return {
		dossiers: transformedDossiers,
		hasMore: pageInfo.hasNextPage,
		nextCursor: pageInfo.endCursor,
		pageSize,
		partialErrors: response.partialErrors, // Propager les erreurs non-injectables
	};
}

// L'ancienne fonction listDossiers n'est plus utilisée
// La logique a été déplacée vers handleListDossiersExecution

async function getDemarche(this: IExecuteFunctions, itemIndex: number): Promise<any> {
	const demarcheNumber = this.getNodeParameter('demarcheNumber', itemIndex) as number;
	const includeGroupeInstructeurs = true;
	const includeService = true;
	const includeRevision = false;

	// Utiliser la requête stockée getDemarche optimisée
	const variables = {
		demarcheNumber,
		includeGroupeInstructeurs,
		includeService,
		includeRevision,
		includeDossiers: false, // Ne pas inclure les dossiers pour cette opération
		includePendingDeletedDossiers: false,
		includeDeletedDossiers: false,
		includeChamps: false,
		includeAnotations: false,
		includeTraitements: false,
		includeInstructeurs: includeGroupeInstructeurs, // Utiliser la même valeur que les groupes
		includeAvis: false,
		includeMessages: false,
		includeCorrections: false,
		includeGeometry: false,
	};

	const response = await makeStoredQueryRequest.call(this, 'ds-query-v2', 'getDemarche', variables);

	// Si la démarche n'existe pas ou n'est pas accessible, retourner un item d'erreur
	if (!response.data?.demarche) {
		return {
			_error: true,
			_errorType: 'not_found',
			operation: 'getDemarche',
			requestedNumber: demarcheNumber,
			message: `Démarche ${demarcheNumber} non trouvée ou non accessible`,
			graphqlErrors: response.errors || [],
			timestamp: new Date().toISOString(),
		};
	}

	return response.data.demarche;
}

async function getDossier(this: IExecuteFunctions, itemIndex: number): Promise<any> {
	const dossierNumber = this.getNodeParameter('dossierNumber', itemIndex) as number;
	const outputFormat = this.getNodeParameter('outputFormat', itemIndex) as string;
	const includeOptions = this.getNodeParameter('includeOptions', itemIndex) as string[];

	// Logique métier : champs inclut automatiquement les annotations
	const includeChamps = includeOptions.includes('champs');
	const includeAnnotations = includeOptions.includes('champs'); // Inclus avec champs
	const includeTraitements = includeOptions.includes('traitements');
	const includeInstructeurs = includeOptions.includes('instructeurs');
	const includeMessages = includeOptions.includes('messages');
	const includeAvis = includeOptions.includes('avis');
	const includeCorrections = includeOptions.includes('corrections');
	const includeGeometry = includeOptions.includes('geometry');

	// Utiliser la requête stockée getDossier optimisée
	const variables = {
		dossierNumber,
		includeChamps,
		includeAnotations: includeAnnotations,
		includeTraitements,
		includeInstructeurs,
		includeMessages,
		includeAvis,
		includeCorrections,
		includeGeometry,
	};

	const response = await makeStoredQueryRequest.call(this, 'ds-query-v2', 'getDossier', variables);

	// Si le dossier n'existe pas ou n'est pas accessible, retourner un item d'erreur
	if (!response.data?.dossier) {
		return {
			_error: true,
			_errorType: 'not_found',
			operation: 'getDossier',
			requestedNumber: dossierNumber,
			message: `Dossier ${dossierNumber} non trouvé ou non accessible`,
			graphqlErrors: response.errors || [],
			timestamp: new Date().toISOString(),
		};
	}

	const dossier = response.data.dossier;
	const transformedDossier = transformDossierData(dossier, 'original', outputFormat);

	// Si erreurs partielles non-injectables, les ajouter au dossier
	if (response.partialErrors && response.partialErrors.length > 0) {
		transformedDossier._partialErrors = response.partialErrors.map((err: any) => ({
			message: err.message,
			path: err.path?.join(' > '),
			extensions: err.extensions,
		}));
	}

	return transformedDossier;
}

export function transformDossierData(
	dossier: any,
	attributeFormat: string = 'original',
	outputFormat: string = 'simplified',
): any {
	const transformed: any = {
		...dossier,
	};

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

	// Format simplifié : transformer en objets libellé → valeur
	if (dossier.champs) {
		const champsObject: any = {};
		dossier.champs.forEach((champ: any) => {
			const key = formatAttributeName(champ.label, attributeFormat);

			// Traitement spécial pour les blocs répétables
			if (champ.__typename === 'RepetitionChamp' && champ.rows) {
				const transformedRows = champ.rows.map((row: any) => {
					if (!row.champs) return {};

					const rowObject: any = {};
					row.champs.forEach((subChamp: any) => {
						const subKey = formatAttributeName(subChamp.label, attributeFormat);
						rowObject[subKey] = subChamp.stringValue || subChamp.value;
					});
					return rowObject;
				});

				champsObject[key] = transformedRows;
			} else {
				champsObject[key] = champ.stringValue || champ.value;
			}
		});
		transformed.champs = champsObject;
	}

	// Transformer les annotations
	if (dossier.annotations) {
		const annotationsObject: any = {};
		dossier.annotations.forEach((annotation: any) => {
			const key = formatAttributeName(annotation.label, attributeFormat);

			// Traitement spécial pour les blocs répétables
			if (annotation.__typename === 'RepetitionChamp' && annotation.rows) {
				const transformedRows = annotation.rows.map((row: any) => {
					if (!row.champs) return {};

					const rowObject: any = {};
					row.champs.forEach((subChamp: any) => {
						const subKey = formatAttributeName(subChamp.label, attributeFormat);
						rowObject[subKey] = subChamp.stringValue || subChamp.value;
					});
					return rowObject;
				});

				annotationsObject[key] = transformedRows;
			} else {
				annotationsObject[key] = annotation.stringValue || annotation.value;
			}
		});
		transformed.annotations = annotationsObject;
	}

	return transformed;
}

function formatAttributeName(label: string, format: string): string {
	if (format === 'original') {
		return label.trim();
	}

	// Format snake_case
	return label
		.toLowerCase()
		.replace(/[^\w\sàâäéèêëïîôöùûüÿç-]/g, '') // Supprimer la ponctuation
		.replace(/\s+/g, '_') // Remplacer espaces par underscores
		.replace(/-+/g, '_') // Remplacer tirets par underscores
		.substring(0, 50); // Limiter la longueur
}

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

// Fonction pour les requêtes stockées optimisées
async function makeStoredQueryRequest(
	this: IExecuteFunctions,
	queryId: string,
	operationName: string,
	variables: any,
): Promise<any> {
	const credentials = await this.getCredentials('mesDemarchesApi');

	const options: IRequestOptions = {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${credentials.apiToken}`,
		},
		uri: `${credentials.server}/api/v2/graphql`,
		body: {
			queryId, // ID de la requête stockée
			operationName, // Nom de l'opération GraphQL
			variables,
		},
		json: true,
	};

	// Log pour debug
	console.log('🔍 [DEBUG] Stored Query Request:', {
		url: options.uri,
		hasToken: !!credentials.apiToken,
		tokenPrefix: credentials.apiToken
			? (credentials.apiToken as string).substring(0, 10) + '...'
			: 'none',
		queryId,
		operationName,
		variables,
	});

	const response = await this.helpers.request(options);

	// Log pour debug
	console.log('📥 [DEBUG] Stored Query Response:', {
		hasData: !!response.data,
		hasErrors: !!response.errors,
		errorCount: response.errors?.length || 0,
		dataKeys: response.data ? Object.keys(response.data) : [],
	});

	// Gérer les erreurs GraphQL partielles
	if (response.errors) {
		// Injecter les erreurs dans les données quand c'est possible
		const { injected, fallbackErrors } = injectGraphQLErrors(response);

		console.log('⚠️  [DEBUG] GraphQL Partial Errors:', {
			total: response.errors.length,
			injected,
			fallback: fallbackErrors.length,
		});

		// Toujours retourner la réponse avec les erreurs, même si data est null
		// Les fonctions appelantes (getDossier, getDemarche) décideront si c'est
		// un error item ou un vrai throw
		return {
			...response,
			partialErrors: fallbackErrors.length > 0 ? fallbackErrors : undefined,
		};
	}

	return response;
}

async function envoyerMessage(this: IExecuteFunctions, itemIndex: number): Promise<any> {
	const demarcheNumber = this.getNodeParameter('demarcheNumber', itemIndex) as number;
	const dossierNumber = this.getNodeParameter('dossierNumber', itemIndex) as number;
	const instructeurIdOrEmail = this.getNodeParameter('instructeurIdOrEmail', itemIndex) as string;
	const messageBody = this.getNodeParameter('messageBody', itemIndex) as string;
	const attachment = this.getNodeParameter('attachment', itemIndex, '') as string;
	const correction = this.getNodeParameter('correction', itemIndex, '') as string;

	// Convertir le numéro de dossier en ID GraphQL
	const dossierId = numberToGraphQLId('Dossier', dossierNumber);

	// Résoudre l'instructeur ID depuis la démarche
	const instructeurId = await resolveInstructeurIdFromDemarche.call(
		this,
		instructeurIdOrEmail,
		demarcheNumber,
	);

	const mutation = `
		mutation EnvoyerMessage($input: DossierEnvoyerMessageInput!) {
			dossierEnvoyerMessage(input: $input) {
				message {
					id
					body
					createdAt
				}
				errors {
					message
				}
			}
		}
	`;

	const variables = {
		input: {
			dossierId,
			instructeurId,
			body: messageBody,
			...(attachment && { attachment }),
			...(correction && { correction }),
		},
	};

	return await makeGraphQLMutation.call(this, mutation, variables, 'EnvoyerMessage');
}

async function modifierAnnotation(this: IExecuteFunctions, itemIndex: number): Promise<any> {
	const demarcheNumber = this.getNodeParameter('demarcheNumber', itemIndex) as number;
	const dossierNumber = this.getNodeParameter('dossierNumber', itemIndex) as number;
	const instructeurIdOrEmail = this.getNodeParameter('instructeurIdOrEmail', itemIndex) as string;
	const annotationIdOrName = this.getNodeParameter('annotationIdOrName', itemIndex) as string;
	const annotationValue = this.getNodeParameter('annotationValue', itemIndex) as string;

	// Validation des paramètres obligatoires (null/undefined/vide après évaluation d'expression n8n)
	const requiredParams: Array<{ name: string; label: string; value: unknown }> = [
		{ name: 'demarcheNumber', label: 'Numéro de démarche', value: demarcheNumber },
		{ name: 'dossierNumber', label: 'Numéro de dossier', value: dossierNumber },
		{ name: 'instructeurIdOrEmail', label: 'Instructeur (ID ou Email)', value: instructeurIdOrEmail },
		{ name: 'annotationIdOrName', label: 'Annotation (ID ou Nom)', value: annotationIdOrName },
	];
	for (const param of requiredParams) {
		if (param.value === null || param.value === undefined || param.value === '') {
			throw new NodeOperationError(
				this.getNode(),
				`Le paramètre "${param.label}" est requis mais arrive vide (null/undefined). Vérifiez l'expression n8n du champ "${param.name}" dans le nœud appelant : la propriété référencée est probablement absente ou null dans l'item d'entrée.`,
				{ itemIndex },
			);
		}
	}
	if (annotationValue === null || annotationValue === undefined) {
		throw new NodeOperationError(
			this.getNode(),
			`Le paramètre "Valeur de l'annotation" est null/undefined. Pour une valeur vide volontaire, utilisez une chaîne vide "". Vérifiez l'expression du champ "annotationValue".`,
			{ itemIndex },
		);
	}

	// Convertir le numéro de dossier en ID GraphQL
	const dossierId = numberToGraphQLId('Dossier', dossierNumber);

	// Résoudre l'instructeur ID (peut être un ID ou un email)
	const instructeurId = await resolveInstructeurIdFromDemarche.call(
		this,
		instructeurIdOrEmail,
		demarcheNumber,
	);

	// Récupérer le type d'annotation et son ID depuis la démarche
	const annotationInfo = await getAnnotationInfoFromDemarche.call(
		this,
		annotationIdOrName,
		demarcheNumber,
	);
	const { annotationId, annotationType } = annotationInfo;

	// 4. Auto-détecter le type de mutation et formatter la valeur
	let value: any;
	let mutationName: string;
	let inputType: string;

	switch (annotationType) {
		case 'text':
			value = annotationValue;
			mutationName = 'dossierModifierAnnotationText';
			inputType = 'DossierModifierAnnotationTextInput';
			break;
		case 'textarea':
			value = annotationValue;
			mutationName = 'dossierModifierAnnotationText';
			inputType = 'DossierModifierAnnotationTextInput';
			break;
		case 'drop_down_list':
			// Utiliser uniquement la valeur d'annotation
			value = annotationValue;
			mutationName = 'dossierModifierAnnotationText';
			inputType = 'DossierModifierAnnotationTextInput';
			break;
		case 'integer':
		case 'integer_number':
			value = parseInt(annotationValue, 10);
			if (isNaN(value)) {
				throw new NodeOperationError(
					this.getNode(),
					`Valeur "${annotationValue}" invalide pour une annotation de type entier`,
				);
			}
			mutationName = 'dossierModifierAnnotationIntegerNumber';
			inputType = 'DossierModifierAnnotationIntegerNumberInput';
			break;
		case 'decimal_number':
			value = parseFloat(annotationValue);
			if (isNaN(value)) {
				throw new NodeOperationError(
					this.getNode(),
					`Valeur "${annotationValue}" invalide pour une annotation de type nombre décimal`,
				);
			}
			mutationName = 'dossierModifierAnnotationDecimalNumber';
			inputType = 'DossierModifierAnnotationDecimalNumberInput';
			break;
		case 'date':
			if (annotationValue) {
				value = new Date(annotationValue).toISOString().split('T')[0]; // Format YYYY-MM-DD
			}
			mutationName = 'dossierModifierAnnotationDate';
			inputType = 'DossierModifierAnnotationDateInput';
			break;
		case 'datetime':
			if (annotationValue) {
				value = new Date(annotationValue).toISOString(); // Format ISO complet
			}
			mutationName = 'dossierModifierAnnotationDatetime';
			inputType = 'DossierModifierAnnotationDatetimeInput';
			break;
		case 'checkbox':
			// Gérer les booléens et les chaînes de caractères
			if (typeof annotationValue === 'boolean') {
				value = annotationValue;
			} else {
				value = String(annotationValue).toLowerCase() === 'true' || annotationValue === '1';
			}
			mutationName = 'dossierModifierAnnotationCheckbox';
			inputType = 'DossierModifierAnnotationCheckboxInput';
			break;
		default:
			throw new NodeOperationError(
				this.getNode(),
				`Type d'annotation non supporté: ${annotationType}`,
			);
	}

	const mutation = `
		mutation ModifierAnnotation($input: ${inputType}!) {
			${mutationName}(input: $input) {
				annotation {
					id
					label
					stringValue
				}
				errors {
					message
				}
			}
		}
	`;

	const variables = {
		input: {
			dossierId,
			instructeurId,
			annotationId,
			value,
		},
	};

	return await makeGraphQLMutation.call(this, mutation, variables, 'ModifierAnnotation');
}

// Fonction utilitaire pour les mutations GraphQL
async function makeGraphQLMutation(
	this: IExecuteFunctions,
	mutation: string,
	variables: any,
	operationName: string,
): Promise<any> {
	const credentials = await this.getCredentials('mesDemarchesApi');

	const options: IRequestOptions = {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${credentials.apiToken}`,
		},
		uri: `${credentials.server}/api/v2/graphql`,
		body: {
			query: mutation,
			variables,
			operationName,
		},
		json: true,
	};

	// Log pour debug
	console.log('🔍 [DEBUG] GraphQL Mutation Request:', {
		url: options.uri,
		hasToken: !!credentials.apiToken,
		tokenPrefix: credentials.apiToken
			? (credentials.apiToken as string).substring(0, 10) + '...'
			: 'none',
		operationName,
		variables,
	});

	const response = await this.helpers.request(options);

	// Log pour debug
	console.log('📥 [DEBUG] GraphQL Mutation Response:', {
		hasData: !!response.data,
		hasErrors: !!response.errors,
		errors: response.errors,
		dataKeys: response.data ? Object.keys(response.data) : [],
	});

	if (response.errors) {
		throw new NodeOperationError(
			this.getNode(),
			`Erreur GraphQL: ${response.errors.map((e: any) => e.message).join(', ')}`,
		);
	}

	// Retourner la donnée principale de la mutation
	const mutationKey = Object.keys(response.data)[0];
	const mutationResult = response.data[mutationKey];

	if (mutationResult.errors && mutationResult.errors.length > 0) {
		throw new NodeOperationError(
			this.getNode(),
			`Erreur de mutation: ${mutationResult.errors.map((e: any) => e.message).join(', ')}`,
		);
	}

	return mutationResult;
}

async function handleErrorSynchronization(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<any> {
	const demarcheNumber = this.getNodeParameter('demarcheNumber', itemIndex) as number;

	const stateFile = path.join(os.homedir(), '.n8n', 'mes-demarches-sync.json');

	let syncState: any = {};
	try {
		syncState = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
	} catch (error) {
		return {
			error: 'Fichier de synchronisation introuvable',
			message: 'Aucune synchronisation précédente trouvée pour cette démarche',
		};
	}

	const key = `demarche_${demarcheNumber}`;
	const currentState = syncState[key];

	if (!currentState) {
		return {
			error: 'Aucune synchronisation trouvée',
			message: `Aucune synchronisation précédente trouvée pour la démarche ${demarcheNumber}`,
		};
	}

	// Vérifier s'il y a un timestamp précédent
	let previousTimestamp: string | null = null;
	if (typeof currentState === 'object' && currentState.previous) {
		previousTimestamp = currentState.previous;
	} else if (typeof currentState === 'string') {
		// Ancien format - impossible de faire un rollback
		return {
			error: 'Rollback impossible',
			message: 'Format de synchronisation trop ancien. Utilisez "Le Début" pour reinitialiser.',
		};
	}

	if (!previousTimestamp) {
		return {
			error: 'Aucun timestamp précédent',
			message: 'Aucun timestamp précédent disponible pour effectuer un rollback',
		};
	}

	// Effectuer le rollback
	const currentTimestamp = currentState.current;
	syncState[key] = {
		current: previousTimestamp,
		previous: previousTimestamp,
		rolled_back_at: new Date().toISOString(),
		rolled_back_from: currentTimestamp,
		reason: 'Workflow error - manual rollback',
	};

	// Créer le répertoire si nécessaire
	const stateDir = path.dirname(stateFile);
	if (!fs.existsSync(stateDir)) {
		fs.mkdirSync(stateDir, { recursive: true });
	}

	fs.writeFileSync(stateFile, JSON.stringify(syncState, null, 2));

	return {
		success: true,
		message: `Rollback effectué pour la démarche ${demarcheNumber}`,
		details: {
			rolled_back_from: currentTimestamp,
			rolled_back_to: previousTimestamp,
			next_execution_will_start_from: previousTimestamp,
		},
	};
}








async function modifierStatutDossier(this: IExecuteFunctions, itemIndex: number): Promise<any> {
	const demarcheNumber = this.getNodeParameter('demarcheNumber', itemIndex) as number;
	const dossierNumber = this.getNodeParameter('dossierNumber', itemIndex) as number;
	const instructeurIdOrEmail = this.getNodeParameter('instructeurIdOrEmail', itemIndex) as string;
	const action = this.getNodeParameter('actionStatut', itemIndex) as string;
	const motivation = this.getNodeParameter('motivationStatut', itemIndex, '') as string;
	const justificatif = this.getNodeParameter('justificatifStatut', itemIndex, '') as string;
	const disableNotification = this.getNodeParameter(
		'disableNotificationStatut',
		itemIndex,
		false,
	) as boolean;

	console.log('🔄 [DEBUG] Modification statut dossier:', {
		demarcheNumber,
		dossierNumber,
		instructeurIdOrEmail,
		action,
		motivation: motivation ? 'présente' : 'absente',
		justificatif: justificatif ? 'présent' : 'absent',
		disableNotification,
	});

	// Convertir le numéro de dossier en ID GraphQL
	const dossierId = numberToGraphQLId('Dossier', dossierNumber);

	// Résoudre l'instructeur ID depuis la démarche
	const instructeurId = await resolveInstructeurIdFromDemarche.call(
		this,
		instructeurIdOrEmail,
		demarcheNumber,
	);

	// Validation spécifique selon l'action
	if (action === 'refuser' && !motivation.trim()) {
		throw new NodeOperationError(
			this.getNode(),
			'La motivation est obligatoire pour refuser un dossier',
		);
	}

	// Routage vers la fonction spécifique selon l'action
	switch (action) {
		case 'accepter':
			return await executeAccepterDossier.call(
				this,
				dossierId,
				instructeurId,
				motivation,
				justificatif,
				disableNotification,
			);

		case 'refuser':
			return await executeRefuserDossier.call(
				this,
				dossierId,
				instructeurId,
				motivation,
				justificatif,
				disableNotification,
			);

		case 'classer_sans_suite':
			return await executeClasserSansSuite.call(
				this,
				dossierId,
				instructeurId,
				motivation,
				justificatif,
				disableNotification,
			);

		case 'passer_en_construction':
			return await executePasserEnConstruction.call(
				this,
				dossierId,
				instructeurId,
				disableNotification,
			);

		case 'passer_en_instruction':
			return await executePasserEnInstruction.call(
				this,
				dossierId,
				instructeurId,
				disableNotification,
			);

		default:
			throw new NodeOperationError(this.getNode(), `Action non supportée: ${action}`);
	}
}

// Fonctions d'exécution réutilisables pour les changements de statut
async function executeAccepterDossier(
	this: IExecuteFunctions,
	dossierId: string,
	instructeurId: string,
	motivation?: string,
	justificatif?: string,
	disableNotification?: boolean,
): Promise<any> {
	const mutation = `
		mutation AccepterDossier($input: DossierAccepterInput!) {
			dossierAccepter(input: $input) {
				dossier {
					id
					number
					state
					motivation
					dateDerniereModification
				}
				errors {
					message
				}
			}
		}
	`;

	const variables = {
		input: {
			dossierId,
			instructeurId,
			...(motivation && { motivation }),
			...(justificatif && { justificatif }),
			disableNotification: !!disableNotification,
		},
	};

	return await makeGraphQLMutation.call(this, mutation, variables, 'AccepterDossier');
}

async function executeRefuserDossier(
	this: IExecuteFunctions,
	dossierId: string,
	instructeurId: string,
	motivation: string,
	justificatif?: string,
	disableNotification?: boolean,
): Promise<any> {
	const mutation = `
		mutation RefuserDossier($input: DossierRefuserInput!) {
			dossierRefuser(input: $input) {
				dossier {
					id
					number
					state
					motivation
					dateDerniereModification
				}
				errors {
					message
				}
			}
		}
	`;

	const variables = {
		input: {
			dossierId,
			instructeurId,
			motivation,
			...(justificatif && { justificatif }),
			disableNotification: !!disableNotification,
		},
	};

	return await makeGraphQLMutation.call(this, mutation, variables, 'RefuserDossier');
}

async function executeClasserSansSuite(
	this: IExecuteFunctions,
	dossierId: string,
	instructeurId: string,
	motivation?: string,
	justificatif?: string,
	disableNotification?: boolean,
): Promise<any> {
	const mutation = `
		mutation ClasserSansSuite($input: DossierClasserSansSuiteInput!) {
			dossierClasserSansSuite(input: $input) {
				dossier {
					id
					number
					state
					motivation
					dateDerniereModification
				}
				errors {
					message
				}
			}
		}
	`;

	const variables = {
		input: {
			dossierId,
			instructeurId,
			...(motivation && { motivation }),
			...(justificatif && { justificatif }),
			disableNotification: !!disableNotification,
		},
	};

	return await makeGraphQLMutation.call(this, mutation, variables, 'ClasserSansSuite');
}

async function executePasserEnConstruction(
	this: IExecuteFunctions,
	dossierId: string,
	instructeurId: string,
	disableNotification?: boolean,
): Promise<any> {
	const mutation = `
		mutation PasserEnConstruction($input: DossierPasserEnConstructionInput!) {
			dossierPasserEnConstruction(input: $input) {
				dossier {
					id
					number
					state
					dateDerniereModification
				}
				errors {
					message
				}
			}
		}
	`;

	const variables = {
		input: {
			dossierId,
			instructeurId,
			disableNotification: !!disableNotification,
		},
	};

	return await makeGraphQLMutation.call(this, mutation, variables, 'PasserEnConstruction');
}

async function executePasserEnInstruction(
	this: IExecuteFunctions,
	dossierId: string,
	instructeurId: string,
	disableNotification?: boolean,
): Promise<any> {
	const mutation = `
		mutation PasserEnInstruction($input: DossierPasserEnInstructionInput!) {
			dossierPasserEnInstruction(input: $input) {
				dossier {
					id
					number
					state
					dateDerniereModification
				}
				errors {
					message
				}
			}
		}
	`;

	const variables = {
		input: {
			dossierId,
			instructeurId,
			disableNotification: !!disableNotification,
		},
	};

	return await makeGraphQLMutation.call(this, mutation, variables, 'PasserEnInstruction');
}

// Fonctions utilitaires pour les opérations

async function resolveInstructeurIdFromDemarche(
	this: IExecuteFunctions,
	instructeurIdOrEmail: string,
	demarcheNumber: number,
): Promise<string> {
	// Si c'est déjà un ID GraphQL, le retourner directement
	if (instructeurIdOrEmail.includes('=') || instructeurIdOrEmail.startsWith('SW5zdHJ1Y3RldXI')) {
		return instructeurIdOrEmail;
	}

	// Sinon, chercher par email dans la démarche
	const query = `
		query GetInstructeurFromDemarche($demarcheNumber: Int!) {
			demarche(number: $demarcheNumber) {
				groupeInstructeurs {
					instructeurs {
						id
						email
					}
				}
			}
		}
	`;

	const variables = { demarcheNumber };
	const credentials = await this.getCredentials('mesDemarchesApi');

	const options: IRequestOptions = {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${credentials.apiToken}`,
		},
		uri: `${credentials.server}/api/v2/graphql`,
		body: {
			query,
			variables,
		},
		json: true,
	};

	const response = await this.helpers.request(options);

	if (response.errors) {
		throw new NodeOperationError(
			this.getNode(),
			`Erreur lors de la recherche de l'instructeur: ${
				response.errors[0]?.message || 'Erreur inconnue'
			}`,
		);
	}

	const groupes = response.data?.demarche?.groupeInstructeurs || [];
	for (const groupe of groupes) {
		if (groupe.instructeurs) {
			const instructeur = groupe.instructeurs.find((i: any) => i.email === instructeurIdOrEmail);
			if (instructeur) {
				return instructeur.id;
			}
		}
	}

	throw new NodeOperationError(
		this.getNode(),
		`Instructeur avec email "${instructeurIdOrEmail}" non trouvé dans la démarche ${demarcheNumber}`,
	);
}

async function getAnnotationInfoFromDemarche(
	this: IExecuteFunctions,
	annotationIdOrName: string,
	demarcheNumber: number,
): Promise<{ annotationId: string; annotationType: string }> {
	// Si c'est déjà un ID GraphQL, récupérer le type
	if (annotationIdOrName.includes('=') || annotationIdOrName.startsWith('Q2hhbXA')) {
		// Récupérer le type depuis l'ID
		const query = `
			query GetAnnotationInfo($demarcheNumber: Int!) {
				demarche(number: $demarcheNumber) {
					annotationDescriptors {
						id
						label
						type
					}
				}
			}
		`;

		const variables = { demarcheNumber };
		const credentials = await this.getCredentials('mesDemarchesApi');

		const options: IRequestOptions = {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${credentials.apiToken}`,
			},
			uri: `${credentials.server}/api/v2/graphql`,
			body: {
				query,
				variables,
			},
			json: true,
		};

		const response = await this.helpers.request(options);

		if (response.errors) {
			throw new NodeOperationError(
				this.getNode(),
				`Erreur lors de la recherche de l'annotation: ${
					response.errors[0]?.message || 'Erreur inconnue'
				}`,
			);
		}

		const annotations = response.data?.demarche?.annotationDescriptors || [];
		const annotation = annotations.find((a: any) => a.id === annotationIdOrName);

		if (!annotation) {
			throw new NodeOperationError(
				this.getNode(),
				`Annotation avec ID "${annotationIdOrName}" non trouvée dans la démarche ${demarcheNumber}`,
			);
		}

		return {
			annotationId: annotation.id,
			annotationType: annotation.type,
		};
	}

	// Sinon, chercher par nom dans la démarche
	const query = `
		query GetAnnotationByName($demarcheNumber: Int!) {
			demarche(number: $demarcheNumber) {
				annotationDescriptors {
					id
					label
					type
				}
			}
		}
	`;

	const variables = { demarcheNumber };
	const credentials = await this.getCredentials('mesDemarchesApi');

	const options: IRequestOptions = {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${credentials.apiToken}`,
		},
		uri: `${credentials.server}/api/v2/graphql`,
		body: {
			query,
			variables,
		},
		json: true,
	};

	const response = await this.helpers.request(options);

	if (response.errors) {
		throw new NodeOperationError(
			this.getNode(),
			`Erreur lors de la recherche de l'annotation: ${
				response.errors[0]?.message || 'Erreur inconnue'
			}`,
		);
	}

	const annotations = response.data?.demarche?.annotationDescriptors || [];
	const annotation = annotations.find((a: any) => a.label === annotationIdOrName);

	if (!annotation) {
		const availableAnnotations = annotations.map((a: any) => a.label).join(', ');
		throw new NodeOperationError(
			this.getNode(),
			`Annotation avec le nom "${annotationIdOrName}" non trouvée dans la démarche ${demarcheNumber}. Annotations disponibles: ${availableAnnotations}`,
		);
	}

	return {
		annotationId: annotation.id,
		annotationType: annotation.type,
	};
}