/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

/**
 * Account
 * A user's own account, with details others do not see.
 */
export interface Account {
	/** Id */
	id: number;
	/** Username */
	username: string;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
	/**
	 * Roles
	 * @default []
	 */
	roles?: Role[];
	/** Two Factor */
	two_factor: boolean;
	/** Recovery Created At */
	recovery_created_at: string | null;
	/** Passkey Count */
	passkey_count: number;
}

/** Activity */
export interface Activity {
	/** Id */
	id: number;
	/** Action */
	action: string;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
}

/** AuditLog */
export interface AuditLog {
	/** Id */
	id: number;
	/** User Id */
	user_id?: number | null;
	/** Username */
	username?: string | null;
	/** Action */
	action: string;
	/** Resource Type */
	resource_type?: string | null;
	/** Resource Id */
	resource_id?: string | null;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
}

/** Avatar */
export interface Avatar {
	/** Avatar */
	avatar: string | null;
}

/** AvatarUpdate */
export interface AvatarUpdate {
	/**
	 * Avatar
	 * @maxLength 200000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	avatar: string;
}

/** CategoryCreate */
export interface CategoryCreate {
	/**
	 * Id
	 * @format uuid
	 */
	id: string;
	/**
	 * Data
	 * @maxLength 16000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	data: string;
}

/** CategoryUpdate */
export interface CategoryUpdate {
	/**
	 * Data
	 * @maxLength 16000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	data: string;
	/**
	 * Version
	 * @min 1
	 */
	version: number;
}

/** CodeLogin */
export interface CodeLogin {
	/**
	 * Ticket
	 * @minLength 20
	 * @maxLength 100
	 */
	ticket: string;
	/**
	 * Code
	 * @pattern ^\d{6}$
	 */
	code: string;
	/**
	 * Device Name
	 * @minLength 1
	 * @maxLength 100
	 */
	device_name: string;
	/**
	 * Remember
	 * @default false
	 */
	remember?: boolean;
}

/** Contacts */
export interface Contacts {
	/** Contacts */
	contacts: string;
	/** Version */
	version: number;
}

/** ContactsUpdate */
export interface ContactsUpdate {
	/**
	 * Contacts
	 * @maxLength 500000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	contacts: string;
	/**
	 * Version
	 * @min 1
	 */
	version: number;
}

/** Credential */
export interface Credential {
	/**
	 * Id
	 * @format uuid
	 */
	id: string;
	/** Meta */
	meta: string;
	/** Secret */
	secret: string;
	/** Version */
	version: number;
	/** Category Ids */
	category_ids: string[];
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
	/**
	 * Updated At
	 * @format date-time
	 */
	updated_at: string;
	/** Deleted At */
	deleted_at: string | null;
}

/** CredentialCreate */
export interface CredentialCreate {
	/**
	 * Id
	 * @format uuid
	 */
	id: string;
	/**
	 * Meta
	 * @maxLength 64000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	meta: string;
	/**
	 * Secret
	 * @maxLength 400000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	secret: string;
	/**
	 * Category Ids
	 * @maxItems 50
	 * @default []
	 */
	category_ids?: string[];
}

/** CredentialImport */
export interface CredentialImport {
	/**
	 * Items
	 * @maxItems 100
	 * @minItems 1
	 */
	items: CredentialCreate[];
}

/**
 * CredentialUpdate
 * Replaces the whole credential, including every shared copy.
 */
export interface CredentialUpdate {
	/**
	 * Version
	 * @min 1
	 */
	version: number;
	/**
	 * Meta
	 * @maxLength 64000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	meta: string;
	/**
	 * Secret
	 * @maxLength 400000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	secret: string;
	/**
	 * Category Ids
	 * @maxItems 50
	 */
	category_ids: string[];
	/**
	 * Shares
	 * @maxItems 100
	 */
	shares: ShareData[];
}

/** HTTPValidationError */
export interface HTTPValidationError {
	/** Detail */
	detail?: ValidationError[];
}

/**
 * Item
 * A note or a category.
 */
export interface Item {
	/**
	 * Id
	 * @format uuid
	 */
	id: string;
	/** Data */
	data: string;
	/** Version */
	version: number;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
	/**
	 * Updated At
	 * @format date-time
	 */
	updated_at: string;
}

/** KdfParams */
export interface KdfParams {
	/** Kdf Salt */
	kdf_salt: string;
	/** Kdf Iterations */
	kdf_iterations: number;
}

/** Note */
export interface Note {
	/**
	 * Id
	 * @format uuid
	 */
	id: string;
	/** Data */
	data: string;
	/** Version */
	version: number;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
	/**
	 * Updated At
	 * @format date-time
	 */
	updated_at: string;
	/** Deleted At */
	deleted_at: string | null;
}

/** NoteCreate */
export interface NoteCreate {
	/**
	 * Id
	 * @format uuid
	 */
	id: string;
	/**
	 * Data
	 * @maxLength 1500000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	data: string;
}

/** NoteUpdate */
export interface NoteUpdate {
	/**
	 * Data
	 * @maxLength 1500000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	data: string;
	/**
	 * Version
	 * @min 1
	 */
	version: number;
}

/** Passkey */
export interface Passkey {
	/** Id */
	id: number;
	/** Name */
	name: string;
	/** Opens Vault */
	opens_vault: boolean;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
	/** Last Used At */
	last_used_at: string | null;
}

/** PasskeyCreate */
export interface PasskeyCreate {
	/**
	 * Ticket
	 * @minLength 20
	 * @maxLength 100
	 */
	ticket: string;
	/** Credential */
	credential: Record<string, any>;
	/**
	 * Name
	 * @minLength 1
	 * @maxLength 100
	 */
	name: string;
	/** Wrapped Vault Key */
	wrapped_vault_key?: string | null;
}

/** PasskeyLogin */
export interface PasskeyLogin {
	/**
	 * Ticket
	 * @minLength 20
	 * @maxLength 100
	 */
	ticket: string;
	/** Credential */
	credential: Record<string, any>;
	/** Login Ticket */
	login_ticket?: string | null;
	/**
	 * Device Name
	 * @minLength 1
	 * @maxLength 100
	 */
	device_name: string;
	/**
	 * Remember
	 * @default false
	 */
	remember?: boolean;
}

/** PasskeyLoginStart */
export interface PasskeyLoginStart {
	/** Login Ticket */
	login_ticket?: string | null;
}

/**
 * PasskeyOptions
 * What the browser passes to WebAuthn, and the ticket to send back with the answer.
 */
export interface PasskeyOptions {
	/** Ticket */
	ticket: string;
	/** Options */
	options: Record<string, any>;
}

/** PasswordChange */
export interface PasswordChange {
	/**
	 * Auth Key
	 * @maxLength 46
	 */
	auth_key: string;
	/**
	 * Kdf Salt
	 * @maxLength 25
	 */
	kdf_salt: string;
	/**
	 * Kdf Iterations
	 * @min 600000
	 * @max 10000000
	 */
	kdf_iterations: number;
	/**
	 * Wrapped Vault Key
	 * @maxLength 16000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	wrapped_vault_key: string;
	/**
	 * Current Auth Key
	 * @maxLength 46
	 */
	current_auth_key: string;
}

/** PasswordConfirmation */
export interface PasswordConfirmation {
	/**
	 * Auth Key
	 * @maxLength 46
	 */
	auth_key: string;
}

/** PublicKeys */
export interface PublicKeys {
	/** Id */
	id: number;
	/** Username */
	username: string;
	/** Encryption Public Key */
	encryption_public_key: string;
	/** Signing Public Key */
	signing_public_key: string;
}

/** ReceivedShare */
export interface ReceivedShare {
	/** Id */
	id: number;
	/**
	 * Credential Id
	 * @format uuid
	 */
	credential_id: string;
	sender: PublicKeys;
	/** Encrypted Key */
	encrypted_key: string;
	/** Data */
	data: string;
	/** Signature */
	signature: string;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
	/**
	 * Updated At
	 * @format date-time
	 */
	updated_at: string;
}

/** RecoveryCode */
export interface RecoveryCode {
	/**
	 * Recovery Key
	 * @maxLength 46
	 */
	recovery_key: string;
	/**
	 * Recovery Wrapped Vault Key
	 * @maxLength 16000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	recovery_wrapped_vault_key: string;
	/**
	 * Auth Key
	 * @maxLength 46
	 */
	auth_key: string;
}

/** RecoveryFinish */
export interface RecoveryFinish {
	/**
	 * Recovery Key
	 * @maxLength 46
	 */
	recovery_key: string;
	/**
	 * Recovery Wrapped Vault Key
	 * @maxLength 16000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	recovery_wrapped_vault_key: string;
	/**
	 * Auth Key
	 * @maxLength 46
	 */
	auth_key: string;
	/**
	 * Kdf Salt
	 * @maxLength 25
	 */
	kdf_salt: string;
	/**
	 * Kdf Iterations
	 * @min 600000
	 * @max 10000000
	 */
	kdf_iterations: number;
	/**
	 * Wrapped Vault Key
	 * @maxLength 16000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	wrapped_vault_key: string;
	/**
	 * Ticket
	 * @minLength 20
	 * @maxLength 100
	 */
	ticket: string;
}

/**
 * RecoveryLogin
 * The recovery code instead of the second step.
 */
export interface RecoveryLogin {
	/**
	 * Ticket
	 * @minLength 20
	 * @maxLength 100
	 */
	ticket: string;
	/**
	 * Recovery Key
	 * @maxLength 46
	 */
	recovery_key: string;
}

/** RecoveryStart */
export interface RecoveryStart {
	/**
	 * Username
	 * @maxLength 64
	 */
	username: string;
	/**
	 * Recovery Key
	 * @maxLength 46
	 */
	recovery_key: string;
}

/** RecoveryStarted */
export interface RecoveryStarted {
	/** Ticket */
	ticket: string;
	/** Recovery Wrapped Vault Key */
	recovery_wrapped_vault_key: string;
}

/** Role */
export interface Role {
	/** Id */
	id: number;
	/** Name */
	name: string;
}

/**
 * SecondStep
 * The password was right, the login continues with a code or a passkey.
 */
export interface SecondStep {
	/** Ticket */
	ticket: string;
	/** Has Passkey */
	has_passkey: boolean;
}

/** SentShare */
export interface SentShare {
	/** Id */
	id: number;
	/**
	 * Credential Id
	 * @format uuid
	 */
	credential_id: string;
	recipient: PublicKeys;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
}

/** Session */
export interface Session {
	/** Access Token */
	access_token: string;
	/**
	 * Token Type
	 * @default "bearer"
	 */
	token_type?: string;
	/** Expires In */
	expires_in: number;
	/** A user's own account, with details others do not see. */
	user: Account;
	/** Only ever returned to the account's owner. */
	keys: UserKeys;
	/** Device Token */
	device_token?: string | null;
	/** Passkey Vault Key */
	passkey_vault_key?: string | null;
}

/** ShareCreate */
export interface ShareCreate {
	/** Recipient User Id */
	recipient_user_id: number;
	/**
	 * Encrypted Key
	 * @maxLength 516
	 */
	encrypted_key: string;
	/**
	 * Data
	 * @maxLength 400000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	data: string;
	/**
	 * Signature
	 * @maxLength 89
	 */
	signature: string;
	/**
	 * Credential Id
	 * @format uuid
	 */
	credential_id: string;
	/**
	 * Credential Version
	 * @min 1
	 */
	credential_version: number;
}

/** ShareData */
export interface ShareData {
	/** Recipient User Id */
	recipient_user_id: number;
	/**
	 * Encrypted Key
	 * @maxLength 516
	 */
	encrypted_key: string;
	/**
	 * Data
	 * @maxLength 400000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	data: string;
	/**
	 * Signature
	 * @maxLength 89
	 */
	signature: string;
}

/** Shares */
export interface Shares {
	/** Sent */
	sent: SentShare[];
	/** Received */
	received: ReceivedShare[];
}

/** Token */
export interface Token {
	/** Access Token */
	access_token: string;
	/**
	 * Token Type
	 * @default "bearer"
	 */
	token_type?: string;
	/** Expires In */
	expires_in: number;
}

/** TrustedDevice */
export interface TrustedDevice {
	/** Id */
	id: number;
	/** Name */
	name: string;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
	/**
	 * Last Used At
	 * @format date-time
	 */
	last_used_at: string;
	/**
	 * Expires At
	 * @format date-time
	 */
	expires_at: string;
}

/** TwoFactorSetup */
export interface TwoFactorSetup {
	/**
	 * Auth Key
	 * @maxLength 46
	 */
	auth_key: string;
	/**
	 * Secret
	 * @pattern ^(?:[A-Z2-7]{8}){4,8}$
	 */
	secret: string;
	/**
	 * Code
	 * @pattern ^\d{6}$
	 */
	code: string;
}

/** User */
export interface User {
	/** Id */
	id: number;
	/** Username */
	username: string;
	/**
	 * Created At
	 * @format date-time
	 */
	created_at: string;
	/**
	 * Roles
	 * @default []
	 */
	roles?: Role[];
}

/** UserCreate */
export interface UserCreate {
	/** Username */
	username: string;
	/**
	 * Auth Key
	 * @maxLength 46
	 */
	auth_key: string;
	/**
	 * Kdf Salt
	 * @maxLength 25
	 */
	kdf_salt: string;
	/**
	 * Kdf Iterations
	 * @min 600000
	 * @max 10000000
	 */
	kdf_iterations: number;
	/**
	 * Wrapped Vault Key
	 * @maxLength 16000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	wrapped_vault_key: string;
	/**
	 * Encryption Public Key
	 * @maxLength 1369
	 */
	encryption_public_key: string;
	/**
	 * Signing Public Key
	 * @maxLength 1369
	 */
	signing_public_key: string;
	/**
	 * Encrypted Private Keys
	 * @maxLength 16000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	encrypted_private_keys: string;
	/**
	 * Contacts
	 * @maxLength 500000
	 * @pattern ^v2\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{22,}={0,2}$
	 */
	contacts: string;
}

/**
 * UserKeys
 * Only ever returned to the account's owner.
 */
export interface UserKeys {
	/** Wrapped Vault Key */
	wrapped_vault_key: string;
	/** Encryption Public Key */
	encryption_public_key: string;
	/** Signing Public Key */
	signing_public_key: string;
	/** Encrypted Private Keys */
	encrypted_private_keys: string;
}

/** UserLogin */
export interface UserLogin {
	/**
	 * Username
	 * @maxLength 64
	 */
	username: string;
	/**
	 * Auth Key
	 * @maxLength 46
	 */
	auth_key: string;
	/** Device Token */
	device_token?: string | null;
}

/** ValidationError */
export interface ValidationError {
	/** Location */
	loc: (string | number)[];
	/** Message */
	msg: string;
	/** Error Type */
	type: string;
	/** Input */
	input?: any;
	/** Context */
	ctx?: object;
}

/** WrappedVaultKey */
export interface WrappedVaultKey {
	/** Wrapped Vault Key */
	wrapped_vault_key: string;
}

export type QueryParamsType = Record<string | number, any>;
export type ResponseFormat = keyof Omit<Body, 'body' | 'bodyUsed'>;

export interface FullRequestParams extends Omit<RequestInit, 'body'> {
	/** set parameter to `true` for call `securityWorker` for this request */
	secure?: boolean;
	/** request path */
	path: string;
	/** content type of request body */
	type?: ContentType;
	/** query params */
	query?: QueryParamsType;
	/** format of response (i.e. response.json() -> format: "json") */
	format?: ResponseFormat;
	/** request body */
	body?: unknown;
	/** base url */
	baseUrl?: string;
	/** request cancellation token */
	cancelToken?: CancelToken;
}

export type RequestParams = Omit<FullRequestParams, 'body' | 'method' | 'query' | 'path'>;

export interface ApiConfig<SecurityDataType = unknown> {
	baseUrl?: string;
	baseApiParams?: Omit<RequestParams, 'baseUrl' | 'cancelToken' | 'signal'>;
	securityWorker?: (
		securityData: SecurityDataType | null
	) => Promise<RequestParams | void> | RequestParams | void;
	customFetch?: typeof fetch;
}

export interface HttpResponse<D extends unknown, E extends unknown = unknown> extends Response {
	data: D;
	error: E;
}

type CancelToken = Symbol | string | number;

export enum ContentType {
	Json = 'application/json',
	JsonApi = 'application/vnd.api+json',
	FormData = 'multipart/form-data',
	UrlEncoded = 'application/x-www-form-urlencoded',
	Text = 'text/plain'
}

export class HttpClient<SecurityDataType = unknown> {
	public baseUrl: string = '';
	private securityData: SecurityDataType | null = null;
	private securityWorker?: ApiConfig<SecurityDataType>['securityWorker'];
	private abortControllers = new Map<CancelToken, AbortController>();
	private customFetch = (...fetchParams: Parameters<typeof fetch>) => fetch(...fetchParams);

	private baseApiParams: RequestParams = {
		credentials: 'same-origin',
		headers: {},
		redirect: 'follow',
		referrerPolicy: 'no-referrer'
	};

	constructor(apiConfig: ApiConfig<SecurityDataType> = {}) {
		Object.assign(this, apiConfig);
	}

	public setSecurityData = (data: SecurityDataType | null) => {
		this.securityData = data;
	};

	protected encodeQueryParam(key: string, value: any) {
		const encodedKey = encodeURIComponent(key);
		return `${encodedKey}=${encodeURIComponent(typeof value === 'number' ? value : `${value}`)}`;
	}

	protected addQueryParam(query: QueryParamsType, key: string) {
		return this.encodeQueryParam(key, query[key]);
	}

	protected addArrayQueryParam(query: QueryParamsType, key: string) {
		const value = query[key];
		return value.map((v: any) => this.encodeQueryParam(key, v)).join('&');
	}

	protected toQueryString(rawQuery?: QueryParamsType): string {
		const query = rawQuery || {};
		const keys = Object.keys(query).filter((key) => 'undefined' !== typeof query[key]);
		return keys
			.map((key) =>
				Array.isArray(query[key])
					? this.addArrayQueryParam(query, key)
					: this.addQueryParam(query, key)
			)
			.join('&');
	}

	protected addQueryParams(rawQuery?: QueryParamsType): string {
		const queryString = this.toQueryString(rawQuery);
		return queryString ? `?${queryString}` : '';
	}

	private contentFormatters: Record<ContentType, (input: any) => any> = {
		[ContentType.Json]: (input: any) =>
			input !== null && (typeof input === 'object' || typeof input === 'string')
				? JSON.stringify(input)
				: input,
		[ContentType.JsonApi]: (input: any) =>
			input !== null && (typeof input === 'object' || typeof input === 'string')
				? JSON.stringify(input)
				: input,
		[ContentType.Text]: (input: any) =>
			input !== null && typeof input !== 'string' ? JSON.stringify(input) : input,
		[ContentType.FormData]: (input: any) => {
			if (input instanceof FormData) {
				return input;
			}

			return Object.keys(input || {}).reduce((formData, key) => {
				const property = input[key];
				formData.append(
					key,
					property instanceof Blob
						? property
						: typeof property === 'object' && property !== null
							? JSON.stringify(property)
							: `${property}`
				);
				return formData;
			}, new FormData());
		},
		[ContentType.UrlEncoded]: (input: any) => this.toQueryString(input)
	};

	protected mergeRequestParams(params1: RequestParams, params2?: RequestParams): RequestParams {
		return {
			...this.baseApiParams,
			...params1,
			...(params2 || {}),
			headers: {
				...(this.baseApiParams.headers || {}),
				...(params1.headers || {}),
				...((params2 && params2.headers) || {})
			}
		};
	}

	protected createAbortSignal = (cancelToken: CancelToken): AbortSignal | undefined => {
		if (this.abortControllers.has(cancelToken)) {
			const abortController = this.abortControllers.get(cancelToken);
			if (abortController) {
				return abortController.signal;
			}
			return void 0;
		}

		const abortController = new AbortController();
		this.abortControllers.set(cancelToken, abortController);
		return abortController.signal;
	};

	public abortRequest = (cancelToken: CancelToken) => {
		const abortController = this.abortControllers.get(cancelToken);

		if (abortController) {
			abortController.abort();
			this.abortControllers.delete(cancelToken);
		}
	};

	public request = async <T = any, E = any>({
		body,
		secure,
		path,
		type,
		query,
		format,
		baseUrl,
		cancelToken,
		...params
	}: FullRequestParams): Promise<HttpResponse<T, E>> => {
		const secureParams =
			((typeof secure === 'boolean' ? secure : this.baseApiParams.secure) &&
				this.securityWorker &&
				(await this.securityWorker(this.securityData))) ||
			{};
		const requestParams = this.mergeRequestParams(params, secureParams);
		const queryString = query && this.toQueryString(query);
		const payloadFormatter = this.contentFormatters[type || ContentType.Json];
		const responseFormat = format || requestParams.format;

		return this.customFetch(
			`${baseUrl || this.baseUrl || ''}${path}${queryString ? `?${queryString}` : ''}`,
			{
				...requestParams,
				headers: {
					...(requestParams.headers || {}),
					...(type && type !== ContentType.FormData ? { 'Content-Type': type } : {})
				},
				signal: (cancelToken ? this.createAbortSignal(cancelToken) : requestParams.signal) || null,
				body: typeof body === 'undefined' || body === null ? null : payloadFormatter(body)
			}
		).then(async (response) => {
			const r = response as HttpResponse<T, E>;
			r.data = null as unknown as T;
			r.error = null as unknown as E;

			const responseToParse = responseFormat ? response.clone() : response;
			const data = !responseFormat
				? r
				: await responseToParse[responseFormat]()
						.then((data) => {
							if (r.ok) {
								r.data = data;
							} else {
								r.error = data;
							}
							return r;
						})
						.catch((e) => {
							r.error = e;
							return r;
						});

			if (cancelToken) {
				this.abortControllers.delete(cancelToken);
			}

			if (!response.ok) throw data;
			return data;
		});
	};
}

/**
 * @title PassOwl API
 * @version 2.0.0
 *
 * Backend pro aplikaci PassOwl. Obsah trezoru přijímá jen zašifrovaný.
 */
export class Api<SecurityDataType extends unknown> extends HttpClient<SecurityDataType> {
	/**
	 * No description
	 *
	 * @name ReadRoot
	 * @summary Read Root
	 * @request GET:/
	 */
	readRoot = (params: RequestParams = {}) =>
		this.request<any, any>({
			path: `/`,
			method: 'GET',
			format: 'json',
			...params
		});

	auth = {
		/**
		 * @description What the browser needs to derive keys from the master password.
		 *
		 * @tags auth
		 * @name GetKdfParams
		 * @summary Get Kdf Params
		 * @request GET:/auth/kdf
		 */
		getKdfParams: (
			query: {
				/**
				 * Username
				 * @maxLength 64
				 */
				username: string;
			},
			params: RequestParams = {}
		) =>
			this.request<KdfParams, HTTPValidationError>({
				path: `/auth/kdf`,
				method: 'GET',
				query: query,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags auth
		 * @name Register
		 * @summary Register
		 * @request POST:/auth/register
		 */
		register: (data: UserCreate, params: RequestParams = {}) =>
			this.request<User, HTTPValidationError>({
				path: `/auth/register`,
				method: 'POST',
				body: data,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description With two-factor login on, a new device gets only a ticket for the second step.
		 *
		 * @tags auth
		 * @name Login
		 * @summary Login
		 * @request POST:/auth/login
		 */
		login: (data: UserLogin, params: RequestParams = {}) =>
			this.request<Session | SecondStep, HTTPValidationError>({
				path: `/auth/login`,
				method: 'POST',
				body: data,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Second step with a code from an authenticator app.
		 *
		 * @tags auth
		 * @name LoginWithCode
		 * @summary Login With Code
		 * @request POST:/auth/login/code
		 */
		loginWithCode: (data: CodeLogin, params: RequestParams = {}) =>
			this.request<Session, HTTPValidationError>({
				path: `/auth/login/code`,
				method: 'POST',
				body: data,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Lost phone: turns two-factor login off. The recovery code stops working and needs replacing.
		 *
		 * @tags auth
		 * @name LoginWithRecoveryCode
		 * @summary Login With Recovery Code
		 * @request POST:/auth/login/recovery
		 */
		loginWithRecoveryCode: (data: RecoveryLogin, params: RequestParams = {}) =>
			this.request<Session, HTTPValidationError>({
				path: `/auth/login/recovery`,
				method: 'POST',
				body: data,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Forgotten master password: the right code returns the vault key it opens.
		 *
		 * @tags auth
		 * @name StartRecovery
		 * @summary Start Recovery
		 * @request POST:/auth/recovery
		 */
		startRecovery: (data: RecoveryStart, params: RequestParams = {}) =>
			this.request<RecoveryStarted, HTTPValidationError>({
				path: `/auth/recovery`,
				method: 'POST',
				body: data,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description New master password and new recovery code. Two-factor login turns off, all sessions end.
		 *
		 * @tags auth
		 * @name FinishRecovery
		 * @summary Finish Recovery
		 * @request POST:/auth/recovery/finish
		 */
		finishRecovery: (data: RecoveryFinish, params: RequestParams = {}) =>
			this.request<Session, HTTPValidationError>({
				path: `/auth/recovery/finish`,
				method: 'POST',
				body: data,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description A fresh token for an active user, within the maximum session length.
		 *
		 * @tags auth
		 * @name Renew
		 * @summary Renew
		 * @request POST:/auth/renew
		 * @secure
		 */
		renew: (params: RequestParams = {}) =>
			this.request<Token, any>({
				path: `/auth/renew`,
				method: 'POST',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags auth
		 * @name LogoutEverywhere
		 * @summary Logout Everywhere
		 * @request POST:/auth/logout-everywhere
		 * @secure
		 */
		logoutEverywhere: (params: RequestParams = {}) =>
			this.request<void, any>({
				path: `/auth/logout-everywhere`,
				method: 'POST',
				secure: true,
				...params
			}),

		/**
		 * @description With a login ticket the passkey is the second step after the password, without one it is the whole login.
		 *
		 * @tags passkeys
		 * @name StartPasskeyLogin
		 * @summary Start Passkey Login
		 * @request POST:/auth/login/passkey/options
		 */
		startPasskeyLogin: (data: PasskeyLoginStart, params: RequestParams = {}) =>
			this.request<PasskeyOptions, HTTPValidationError>({
				path: `/auth/login/passkey/options`,
				method: 'POST',
				body: data,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags passkeys
		 * @name LoginWithPasskey
		 * @summary Login With Passkey
		 * @request POST:/auth/login/passkey
		 */
		loginWithPasskey: (data: PasskeyLogin, params: RequestParams = {}) =>
			this.request<Session, HTTPValidationError>({
				path: `/auth/login/passkey`,
				method: 'POST',
				body: data,
				type: ContentType.Json,
				format: 'json',
				...params
			})
	};
	users = {
		/**
		 * No description
		 *
		 * @tags users
		 * @name GetMe
		 * @summary Get Me
		 * @request GET:/users/me
		 * @secure
		 */
		getMe: (params: RequestParams = {}) =>
			this.request<Account, any>({
				path: `/users/me`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * @description Every other session ends, this one continues with the returned token.
		 *
		 * @tags users
		 * @name ChangePassword
		 * @summary Change Password
		 * @request PUT:/users/me/password
		 * @secure
		 */
		changePassword: (data: PasswordChange, params: RequestParams = {}) =>
			this.request<Token, HTTPValidationError>({
				path: `/users/me/password`,
				method: 'PUT',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Removes the account with everything in it, including passwords shared with others.
		 *
		 * @tags users
		 * @name DeleteAccount
		 * @summary Delete Account
		 * @request POST:/users/me/delete
		 * @secure
		 */
		deleteAccount: (data: PasswordConfirmation, params: RequestParams = {}) =>
			this.request<void, HTTPValidationError>({
				path: `/users/me/delete`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				...params
			}),

		/**
		 * No description
		 *
		 * @tags users
		 * @name GetAvatar
		 * @summary Get Avatar
		 * @request GET:/users/me/avatar
		 * @secure
		 */
		getAvatar: (params: RequestParams = {}) =>
			this.request<Avatar, any>({
				path: `/users/me/avatar`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags users
		 * @name UpdateAvatar
		 * @summary Update Avatar
		 * @request PUT:/users/me/avatar
		 * @secure
		 */
		updateAvatar: (data: AvatarUpdate, params: RequestParams = {}) =>
			this.request<void, HTTPValidationError>({
				path: `/users/me/avatar`,
				method: 'PUT',
				body: data,
				secure: true,
				type: ContentType.Json,
				...params
			}),

		/**
		 * No description
		 *
		 * @tags users
		 * @name DeleteAvatar
		 * @summary Delete Avatar
		 * @request DELETE:/users/me/avatar
		 * @secure
		 */
		deleteAvatar: (params: RequestParams = {}) =>
			this.request<void, any>({
				path: `/users/me/avatar`,
				method: 'DELETE',
				secure: true,
				...params
			}),

		/**
		 * No description
		 *
		 * @tags users
		 * @name GetContacts
		 * @summary Get Contacts
		 * @request GET:/users/me/contacts
		 * @secure
		 */
		getContacts: (params: RequestParams = {}) =>
			this.request<Contacts, any>({
				path: `/users/me/contacts`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags users
		 * @name UpdateContacts
		 * @summary Update Contacts
		 * @request PUT:/users/me/contacts
		 * @secure
		 */
		updateContacts: (data: ContactsUpdate, params: RequestParams = {}) =>
			this.request<Contacts, HTTPValidationError>({
				path: `/users/me/contacts`,
				method: 'PUT',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Public keys of one user. Exact names only, so nobody can browse the list of users.
		 *
		 * @tags users
		 * @name LookupUser
		 * @summary Lookup User
		 * @request GET:/users/lookup
		 * @secure
		 */
		lookupUser: (
			query: {
				/**
				 * Username
				 * @maxLength 64
				 */
				username: string;
			},
			params: RequestParams = {}
		) =>
			this.request<PublicKeys, HTTPValidationError>({
				path: `/users/lookup`,
				method: 'GET',
				query: query,
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * @description Check the master password again and return the vault key it opens.
		 *
		 * @tags security
		 * @name Confirm
		 * @summary Confirm
		 * @request POST:/users/me/confirm
		 * @secure
		 */
		confirm: (data: PasswordConfirmation, params: RequestParams = {}) =>
			this.request<WrappedVaultKey, HTTPValidationError>({
				path: `/users/me/confirm`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Replaces the previous code. The server learns neither the code nor the vault key.
		 *
		 * @tags security
		 * @name SetRecoveryCode
		 * @summary Set Recovery Code
		 * @request PUT:/users/me/recovery
		 * @secure
		 */
		setRecoveryCode: (data: RecoveryCode, params: RequestParams = {}) =>
			this.request<Account, HTTPValidationError>({
				path: `/users/me/recovery`,
				method: 'PUT',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags security
		 * @name EnableTwoFactor
		 * @summary Enable Two Factor
		 * @request PUT:/users/me/two-factor
		 * @secure
		 */
		enableTwoFactor: (data: TwoFactorSetup, params: RequestParams = {}) =>
			this.request<Account, HTTPValidationError>({
				path: `/users/me/two-factor`,
				method: 'PUT',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags security
		 * @name DisableTwoFactor
		 * @summary Disable Two Factor
		 * @request POST:/users/me/two-factor/disable
		 * @secure
		 */
		disableTwoFactor: (data: PasswordConfirmation, params: RequestParams = {}) =>
			this.request<Account, HTTPValidationError>({
				path: `/users/me/two-factor/disable`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Devices that skip the second login step.
		 *
		 * @tags security
		 * @name ListDevices
		 * @summary List Devices
		 * @request GET:/users/me/devices
		 * @secure
		 */
		listDevices: (params: RequestParams = {}) =>
			this.request<TrustedDevice[], any>({
				path: `/users/me/devices`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags security
		 * @name RemoveDevice
		 * @summary Remove Device
		 * @request DELETE:/users/me/devices/{device_id}
		 * @secure
		 */
		removeDevice: (deviceId: number, params: RequestParams = {}) =>
			this.request<void, HTTPValidationError>({
				path: `/users/me/devices/${deviceId}`,
				method: 'DELETE',
				secure: true,
				...params
			}),

		/**
		 * No description
		 *
		 * @tags security
		 * @name ListActivity
		 * @summary List Activity
		 * @request GET:/users/me/activity
		 * @secure
		 */
		listActivity: (params: RequestParams = {}) =>
			this.request<Activity[], any>({
				path: `/users/me/activity`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags passkeys
		 * @name ListPasskeys
		 * @summary List Passkeys
		 * @request GET:/users/me/passkeys
		 * @secure
		 */
		listPasskeys: (params: RequestParams = {}) =>
			this.request<Passkey[], any>({
				path: `/users/me/passkeys`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * @description The password was confirmed when the ticket was issued.
		 *
		 * @tags passkeys
		 * @name AddPasskey
		 * @summary Add Passkey
		 * @request POST:/users/me/passkeys
		 * @secure
		 */
		addPasskey: (data: PasskeyCreate, params: RequestParams = {}) =>
			this.request<Passkey, HTTPValidationError>({
				path: `/users/me/passkeys`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags passkeys
		 * @name StartAddingPasskey
		 * @summary Start Adding Passkey
		 * @request POST:/users/me/passkeys/options
		 * @secure
		 */
		startAddingPasskey: (data: PasswordConfirmation, params: RequestParams = {}) =>
			this.request<PasskeyOptions, HTTPValidationError>({
				path: `/users/me/passkeys/options`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags passkeys
		 * @name RemovePasskey
		 * @summary Remove Passkey
		 * @request DELETE:/users/me/passkeys/{passkey_id}
		 * @secure
		 */
		removePasskey: (passkeyId: number, params: RequestParams = {}) =>
			this.request<void, HTTPValidationError>({
				path: `/users/me/passkeys/${passkeyId}`,
				method: 'DELETE',
				secure: true,
				...params
			})
	};
	credentials = {
		/**
		 * No description
		 *
		 * @tags credentials
		 * @name ListCredentials
		 * @summary List Credentials
		 * @request GET:/credentials
		 * @secure
		 */
		listCredentials: (params: RequestParams = {}) =>
			this.request<Credential[], any>({
				path: `/credentials`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags credentials
		 * @name CreateCredential
		 * @summary Create Credential
		 * @request POST:/credentials
		 * @secure
		 */
		createCredential: (data: CredentialCreate, params: RequestParams = {}) =>
			this.request<Credential, HTTPValidationError>({
				path: `/credentials`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Create a batch, all of it or nothing.
		 *
		 * @tags credentials
		 * @name ImportCredentials
		 * @summary Import Credentials
		 * @request POST:/credentials/import
		 * @secure
		 */
		importCredentials: (data: CredentialImport, params: RequestParams = {}) =>
			this.request<Credential[], HTTPValidationError>({
				path: `/credentials/import`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description Replace a credential together with every shared copy, or nothing at all. When someone was added or removed in the meantime the update is refused, so a recipient can never silently keep an old password.
		 *
		 * @tags credentials
		 * @name UpdateCredential
		 * @summary Update Credential
		 * @request PUT:/credentials/{credential_id}
		 * @secure
		 */
		updateCredential: (credentialId: string, data: CredentialUpdate, params: RequestParams = {}) =>
			this.request<Credential, HTTPValidationError>({
				path: `/credentials/${credentialId}`,
				method: 'PUT',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags credentials
		 * @name DeleteCredential
		 * @summary Delete Credential
		 * @request DELETE:/credentials/{credential_id}
		 * @secure
		 */
		deleteCredential: (credentialId: string, params: RequestParams = {}) =>
			this.request<void, HTTPValidationError>({
				path: `/credentials/${credentialId}`,
				method: 'DELETE',
				secure: true,
				...params
			}),

		/**
		 * No description
		 *
		 * @tags credentials
		 * @name TrashCredential
		 * @summary Trash Credential
		 * @request POST:/credentials/{item_id}/trash
		 * @secure
		 */
		trashCredential: (itemId: string, params: RequestParams = {}) =>
			this.request<Credential, HTTPValidationError>({
				path: `/credentials/${itemId}/trash`,
				method: 'POST',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags credentials
		 * @name RestoreCredential
		 * @summary Restore Credential
		 * @request POST:/credentials/{item_id}/restore
		 * @secure
		 */
		restoreCredential: (itemId: string, params: RequestParams = {}) =>
			this.request<Credential, HTTPValidationError>({
				path: `/credentials/${itemId}/restore`,
				method: 'POST',
				secure: true,
				format: 'json',
				...params
			})
	};
	shares = {
		/**
		 * No description
		 *
		 * @tags shares
		 * @name ListShares
		 * @summary List Shares
		 * @request GET:/shares
		 * @secure
		 */
		listShares: (params: RequestParams = {}) =>
			this.request<Shares, any>({
				path: `/shares`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags shares
		 * @name CreateShare
		 * @summary Create Share
		 * @request POST:/shares
		 * @secure
		 */
		createShare: (data: ShareCreate, params: RequestParams = {}) =>
			this.request<SentShare, HTTPValidationError>({
				path: `/shares`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * @description The owner stops sharing, or the recipient removes it from their list.
		 *
		 * @tags shares
		 * @name DeleteShare
		 * @summary Delete Share
		 * @request DELETE:/shares/{share_id}
		 * @secure
		 */
		deleteShare: (shareId: number, params: RequestParams = {}) =>
			this.request<void, HTTPValidationError>({
				path: `/shares/${shareId}`,
				method: 'DELETE',
				secure: true,
				...params
			})
	};
	trash = {
		/**
		 * @description Delete everything in the trash for good. Single items go through DELETE on the item.
		 *
		 * @tags trash
		 * @name EmptyTrash
		 * @summary Empty Trash
		 * @request DELETE:/trash
		 * @secure
		 */
		emptyTrash: (params: RequestParams = {}) =>
			this.request<void, any>({
				path: `/trash`,
				method: 'DELETE',
				secure: true,
				...params
			})
	};
	admin = {
		/**
		 * No description
		 *
		 * @tags admin
		 * @name ListUsers
		 * @summary List Users
		 * @request GET:/admin/users
		 * @secure
		 */
		listUsers: (
			query?: {
				/**
				 * After Id
				 * @default 0
				 */
				after_id?: number;
				/**
				 * Limit
				 * @min 1
				 * @max 200
				 * @default 100
				 */
				limit?: number;
			},
			params: RequestParams = {}
		) =>
			this.request<User[], HTTPValidationError>({
				path: `/admin/users`,
				method: 'GET',
				query: query,
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * @description Newest first. Pages by ID, because opening this page adds rows itself.
		 *
		 * @tags admin
		 * @name ListAuditLogs
		 * @summary List Audit Logs
		 * @request GET:/admin/audit-logs
		 * @secure
		 */
		listAuditLogs: (
			query?: {
				/** Before Id */
				before_id?: number | null;
				/**
				 * Limit
				 * @min 1
				 * @max 200
				 * @default 100
				 */
				limit?: number;
				/** User Id */
				user_id?: number | null;
			},
			params: RequestParams = {}
		) =>
			this.request<AuditLog[], HTTPValidationError>({
				path: `/admin/audit-logs`,
				method: 'GET',
				query: query,
				secure: true,
				format: 'json',
				...params
			})
	};
	notes = {
		/**
		 * No description
		 *
		 * @tags notes
		 * @name ListNotes
		 * @summary List Notes
		 * @request GET:/notes
		 * @secure
		 */
		listNotes: (params: RequestParams = {}) =>
			this.request<Note[], any>({
				path: `/notes`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags notes
		 * @name CreateNote
		 * @summary Create Note
		 * @request POST:/notes
		 * @secure
		 */
		createNote: (data: NoteCreate, params: RequestParams = {}) =>
			this.request<Note, HTTPValidationError>({
				path: `/notes`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags notes
		 * @name UpdateNote
		 * @summary Update Note
		 * @request PUT:/notes/{item_id}
		 * @secure
		 */
		updateNote: (itemId: string, data: NoteUpdate, params: RequestParams = {}) =>
			this.request<Note, HTTPValidationError>({
				path: `/notes/${itemId}`,
				method: 'PUT',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags notes
		 * @name DeleteNote
		 * @summary Delete Note
		 * @request DELETE:/notes/{item_id}
		 * @secure
		 */
		deleteNote: (itemId: string, params: RequestParams = {}) =>
			this.request<void, HTTPValidationError>({
				path: `/notes/${itemId}`,
				method: 'DELETE',
				secure: true,
				...params
			}),

		/**
		 * No description
		 *
		 * @tags notes
		 * @name TrashNote
		 * @summary Trash Note
		 * @request POST:/notes/{item_id}/trash
		 * @secure
		 */
		trashNote: (itemId: string, params: RequestParams = {}) =>
			this.request<Note, HTTPValidationError>({
				path: `/notes/${itemId}/trash`,
				method: 'POST',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags notes
		 * @name RestoreNote
		 * @summary Restore Note
		 * @request POST:/notes/{item_id}/restore
		 * @secure
		 */
		restoreNote: (itemId: string, params: RequestParams = {}) =>
			this.request<Note, HTTPValidationError>({
				path: `/notes/${itemId}/restore`,
				method: 'POST',
				secure: true,
				format: 'json',
				...params
			})
	};
	categories = {
		/**
		 * No description
		 *
		 * @tags categories
		 * @name ListCategories
		 * @summary List Categories
		 * @request GET:/categories
		 * @secure
		 */
		listCategories: (params: RequestParams = {}) =>
			this.request<Item[], any>({
				path: `/categories`,
				method: 'GET',
				secure: true,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags categories
		 * @name CreateCategory
		 * @summary Create Category
		 * @request POST:/categories
		 * @secure
		 */
		createCategory: (data: CategoryCreate, params: RequestParams = {}) =>
			this.request<Item, HTTPValidationError>({
				path: `/categories`,
				method: 'POST',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags categories
		 * @name UpdateCategory
		 * @summary Update Category
		 * @request PUT:/categories/{item_id}
		 * @secure
		 */
		updateCategory: (itemId: string, data: CategoryUpdate, params: RequestParams = {}) =>
			this.request<Item, HTTPValidationError>({
				path: `/categories/${itemId}`,
				method: 'PUT',
				body: data,
				secure: true,
				type: ContentType.Json,
				format: 'json',
				...params
			}),

		/**
		 * No description
		 *
		 * @tags categories
		 * @name DeleteCategory
		 * @summary Delete Category
		 * @request DELETE:/categories/{item_id}
		 * @secure
		 */
		deleteCategory: (itemId: string, params: RequestParams = {}) =>
			this.request<void, HTTPValidationError>({
				path: `/categories/${itemId}`,
				method: 'DELETE',
				secure: true,
				...params
			})
	};
	health = {
		/**
		 * No description
		 *
		 * @name HealthCheck
		 * @summary Health Check
		 * @request GET:/health
		 */
		healthCheck: (params: RequestParams = {}) =>
			this.request<any, any>({
				path: `/health`,
				method: 'GET',
				format: 'json',
				...params
			})
	};
}
