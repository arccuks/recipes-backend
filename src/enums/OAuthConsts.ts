export enum OAuthProvider {
    NEXTBYTE = "nextbyte",
}

export enum OAuthDefaultRole {
    USER = "USER",
    GUEST = "GUEST",
}

export const OAUTH_CODE_TTL_MS = 30_000;
export const OAUTH_REQUEST_TIMEOUT_MS = 10_000;

export const OAUTH_SCOPE = "openid profile email";

export const OAUTH_DISCOVERY_PATH = "/.well-known/openid-configuration";

export const OAUTH_DISCOVERY_CACHE_TTL_MS = 60 * 60 * 1000;

export const OAUTH_FALLBACK_ENDPOINT_PATHS = {
    authorization: "/auth/authorize",
    token: "/token",
    userinfo: "/oidc/userinfo",
} as const;

export const OAUTH_DEFAULT_ROLE_CODES = [OAuthDefaultRole.USER, OAuthDefaultRole.GUEST] as const;

export enum OAuthError {
    NOT_CONFIGURED = "oauth_not_configured",
    MISSING_CODE = "no_authorization_code",
    INVALID_STATE = "invalid_state",
    CODE_REUSE = "authorization_code_already_used",
    USER_CREATION_FAILED = "user_creation_failed",
    LOGIN_FAILED = "login_failed",
    AUTHENTICATION_FAILED = "authentication_failed",
}
