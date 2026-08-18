import axios, { AxiosError } from "axios";
import crypto from "crypto";
import express from "express";
import {
    createOAuthUser,
    getUserByEmail,
    getUserByOAuthId,
    getUserByUsername,
    User,
} from "../models/userModel";
import { oauthConfig } from "./configService";
import {
    OAUTH_CODE_TTL_MS,
    OAUTH_DISCOVERY_CACHE_TTL_MS,
    OAUTH_DISCOVERY_PATH,
    OAUTH_FALLBACK_ENDPOINT_PATHS,
    OAUTH_REQUEST_TIMEOUT_MS,
    OAUTH_SCOPE,
    OAuthError,
    OAuthProvider,
} from "../enums/OAuthConsts";

export interface OAuthUserInfo {
    sub?: string;
    id?: string;
    username: string;
    email: string;
    name?: string;
    surname?: string;
}

interface OAuthTokenResponse {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    user: OAuthUserInfo;
}

interface OAuthEndpoints {
    authorization: string;
    token: string;
    userinfo: string;
}

interface PendingTokens {
    token: string;
    refreshToken: string;
    expiresAt: number;
}

const pendingTokens = new Map<string, PendingTokens>();

setInterval(() => {
    const now = Date.now();
    for (const [code, data] of pendingTokens.entries()) {
        if (data.expiresAt < now) pendingTokens.delete(code);
    }
}, 60_000);

let cachedEndpoints: { endpoints: OAuthEndpoints; expiresAt: number } | null = null;

const onAuthServer = (path: string): string => `${oauthConfig.authServerUrl}${path}`;

const pathOf = (publishedEndpoint: unknown, fallbackPath: string): string => {
    if (typeof publishedEndpoint !== "string") {
        return fallbackPath;
    }

    try {
        const published = new URL(publishedEndpoint, oauthConfig.authServerUrl);
        return `${published.pathname}${published.search}`;
    } catch {
        return fallbackPath;
    }
};

const fallbackEndpoints = (): OAuthEndpoints => ({
    authorization: onAuthServer(OAUTH_FALLBACK_ENDPOINT_PATHS.authorization),
    token: onAuthServer(OAUTH_FALLBACK_ENDPOINT_PATHS.token),
    userinfo: onAuthServer(OAUTH_FALLBACK_ENDPOINT_PATHS.userinfo),
});

const discoverEndpoints = async (): Promise<OAuthEndpoints> => {
    const { data } = await axios.get(onAuthServer(OAUTH_DISCOVERY_PATH), {
        timeout: OAUTH_REQUEST_TIMEOUT_MS,
    });

    return {
        authorization: onAuthServer(
            pathOf(data?.authorization_endpoint, OAUTH_FALLBACK_ENDPOINT_PATHS.authorization),
        ),
        token: onAuthServer(pathOf(data?.token_endpoint, OAUTH_FALLBACK_ENDPOINT_PATHS.token)),
        userinfo: onAuthServer(
            pathOf(data?.userinfo_endpoint, OAUTH_FALLBACK_ENDPOINT_PATHS.userinfo),
        ),
    };
};

export const getOAuthEndpoints = async (): Promise<OAuthEndpoints> => {
    if (cachedEndpoints && cachedEndpoints.expiresAt > Date.now()) {
        return cachedEndpoints.endpoints;
    }

    try {
        const endpoints = await discoverEndpoints();

        cachedEndpoints = {
            endpoints,
            expiresAt: Date.now() + OAUTH_DISCOVERY_CACHE_TTL_MS,
        };

        return endpoints;
    } catch {
        return fallbackEndpoints();
    }
};

export const buildAuthUrl = async (
    state: string,
    codeChallenge: string,
): Promise<string> => {
    const { authorization } = await getOAuthEndpoints();

    const authUrl = new URL(authorization);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", oauthConfig.clientId);
    authUrl.searchParams.set("redirect_uri", oauthConfig.redirectUri);
    authUrl.searchParams.set("scope", OAUTH_SCOPE);
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    return authUrl.toString();
};

const nameUnlessItRepeatsUsername = (
    name: string | undefined,
    username: string,
): string | undefined => (name && name !== username ? name : undefined);

const mapUserInfo = (claims: Record<string, unknown>): OAuthUserInfo => {
    const subject = (claims.sub ?? claims.id ?? "") as string;
    const email = (claims.email ?? "") as string;
    const username = (claims.preferred_username ??
        claims.username ??
        email) as string;

    return {
        sub: subject,
        id: subject,
        username,
        email,
        name: nameUnlessItRepeatsUsername(claims.name as string | undefined, username),
    };
};

export const exchangeCodeForTokens = async (
    code: string,
    codeVerifier: string,
): Promise<OAuthTokenResponse> => {
    const endpoints = await getOAuthEndpoints();

    const tokenResponse = await axios.post(
        endpoints.token,
        new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: oauthConfig.redirectUri,
            client_id: oauthConfig.clientId,
            client_secret: oauthConfig.clientSecret,
            code_verifier: codeVerifier,
        }),
        { headers: { "Content-Type": "application/x-www-form-urlencoded" }, timeout: OAUTH_REQUEST_TIMEOUT_MS },
    );

    const tokenData = tokenResponse.data;

    const userInfoResponse = await axios.get(
        endpoints.userinfo,
        { headers: { Authorization: `Bearer ${tokenData.access_token}` }, timeout: OAUTH_REQUEST_TIMEOUT_MS },
    );

    return {
        ...tokenData,
        user: mapUserInfo(userInfoResponse.data),
    };
};

export const processOAuthUser = async (
    oauthUser: OAuthUserInfo,
): Promise<{ localUser: User; isNewUser: boolean }> => {
    const oauthUserId = oauthUser.id || oauthUser.sub || "";

    let localUser = oauthUserId
        ? await getUserByOAuthId(OAuthProvider.NEXTBYTE, oauthUserId)
        : null;

    if (!localUser && oauthUser.email) {
        localUser = await getUserByEmail(oauthUser.email);
    }

    if (!localUser && oauthUser.username) {
        localUser = await getUserByUsername(oauthUser.username);
    }

    if (localUser) {
        return { localUser, isNewUser: false };
    }

    const newUser = await createOAuthUser({
        username: oauthUser.username || oauthUser.email,
        email: oauthUser.email,
        name: oauthUser.name || "",
        surname: oauthUser.surname || "",
        oauthProvider: OAuthProvider.NEXTBYTE,
        oauthUserId,
    });

    if (!newUser) {
        throw new Error("Failed to create OAuth user");
    }

    return { localUser: newUser, isNewUser: true };
};

export const handleAxiosError = (error: AxiosError): string => {
    if (error.response?.data) {
        const data = error.response.data as Record<string, string>;
        return (
            data.error_description ||
            data.error ||
            data.message ||
            OAuthError.AUTHENTICATION_FAILED
        );
    }
    return error.message || OAuthError.AUTHENTICATION_FAILED;
};

const frontendCallbackUrl = (params: Record<string, string>): string => {
    const callbackUrl = new URL(`${oauthConfig.frontendUrl}/oauth/callback`);

    for (const [param, value] of Object.entries(params)) {
        callbackUrl.searchParams.set(param, value);
    }

    return callbackUrl.toString();
};

export const redirectToCallback = (res: express.Response, error: string): void => {
    res.redirect(frontendCallbackUrl({ error }));
};

export const storeAndRedirectWithCode = (
    res: express.Response,
    token: string,
    refreshToken: string,
): void => {
    const code = crypto.randomBytes(32).toString("hex");
    pendingTokens.set(code, { token, refreshToken, expiresAt: Date.now() + OAUTH_CODE_TTL_MS });
    res.redirect(frontendCallbackUrl({ code }));
};

export const exchangePendingCode = (
    code: string,
): { token: string; refreshToken: string } | null => {
    const pending = pendingTokens.get(code);

    if (!pending || pending.expiresAt < Date.now()) {
        pendingTokens.delete(code);
        return null;
    }

    pendingTokens.delete(code);
    return { token: pending.token, refreshToken: pending.refreshToken };
};
