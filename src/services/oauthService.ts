import axios, { AxiosError } from "axios";
import crypto from "crypto";
import express from "express";
import {
    createOAuthUser,
    getUserByEmail,
    getUserByUsername,
    User,
} from "../models/userModel";
import { oauthConfig } from "./configService";
import {
    OAUTH_CODE_TTL_MS,
    OAUTH_REQUEST_TIMEOUT_MS,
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

export const buildAuthUrl = (state: string, codeChallenge: string): string => {
    const authUrl = new URL(`${oauthConfig.authServerUrl}/oauth/authorize`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", oauthConfig.clientId);
    authUrl.searchParams.set("redirect_uri", oauthConfig.redirectUri);
    authUrl.searchParams.set("scope", "openid profile email");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    return authUrl.toString();
};

export const exchangeCodeForTokens = async (
    code: string,
    codeVerifier: string,
): Promise<OAuthTokenResponse> => {
    const tokenResponse = await axios.post(
        `${oauthConfig.authServerUrl}/oauth/token`,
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
        `${oauthConfig.authServerUrl}/oauth/userinfo`,
        { headers: { Authorization: `Bearer ${tokenData.access_token}` }, timeout: OAUTH_REQUEST_TIMEOUT_MS },
    );

    return {
        ...tokenData,
        user: {
            sub: userInfoResponse.data.sub,
            id: userInfoResponse.data.sub,
            username: userInfoResponse.data.email,
            email: userInfoResponse.data.email,
            name: userInfoResponse.data.name,
        },
    };
};

export const processOAuthUser = async (
    oauthUser: OAuthUserInfo,
): Promise<{ localUser: User; isNewUser: boolean }> => {
    let localUser = oauthUser.username
        ? await getUserByUsername(oauthUser.username)
        : null;

    if (!localUser && oauthUser.email) {
        localUser = await getUserByEmail(oauthUser.email);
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
        oauthUserId: oauthUser.id || oauthUser.sub || "",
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

export const redirectToCallback = (res: express.Response, error: string): void => {
    res.redirect(
        `${oauthConfig.frontendUrl}/oauth/callback?error=${encodeURIComponent(error)}`,
    );
};

export const storeAndRedirectWithCode = (
    res: express.Response,
    token: string,
    refreshToken: string,
): void => {
    const code = crypto.randomBytes(32).toString("hex");
    pendingTokens.set(code, { token, refreshToken, expiresAt: Date.now() + OAUTH_CODE_TTL_MS });
    res.redirect(`${oauthConfig.frontendUrl}/oauth/callback?code=${code}`);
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
