import axios, { AxiosError } from "axios";
import crypto from "crypto";
import express from "express";
import { v4 as uuidv4 } from "uuid";
import { getRoleByCode } from "../models/roleModel";
import {
    createOAuthUser,
    getUserByEmail,
    getUserByUsername,
    User,
} from "../models/userModel";
import {
    createUserRefreshToken,
    getUserRefreshTokenByUserIdAndDeviceInfo,
    updateUserRefreshToken,
    UserRefreshToken,
} from "../models/userRefreshTokenModel";
import { createUserRole } from "../models/userRoleModel";
import {
    extractDeviceInfo,
    hashRefreshToken,
} from "../services/authHelperService";
import {
    parseDurationToMs,
    REFRESH_TOKEN_EXPIRES_IN,
} from "../services/configService";
import {
    generateAccessToken,
    generateRefreshToken,
} from "../services/jwtService";

// Types - Interface Segregation Principle
interface AuthConfig {
    authServerUrl: string;
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    frontendUrl: string;
}

interface OAuthUserInfo {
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

interface ProcessedUser {
    localUser: User;
    isNewUser: boolean;
}

// One-time code store for secure token exchange
const CODE_TTL_MS = 30_000;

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

// Constants - DRY Principle
const DEFAULT_ROLE_CODES = ["USER", "GUEST"] as const;
const OAUTH_PROVIDER = "nextbyte" as const;
const ERROR_MESSAGES = {
    MISSING_CODE: "no_authorization_code",
    INVALID_STATE: "invalid_state",
    CODE_REUSE: "authorization_code_already_used",
    USER_CREATION_FAILED: "user_creation_failed",
    LOGIN_FAILED: "login_failed",
    AUTHENTICATION_FAILED: "authentication_failed",
} as const;

// Configuration - Single Responsibility
const authConfig: AuthConfig = {
    authServerUrl: process.env.NEXTBYTE_AUTH_URL!,
    clientId: process.env.NEXTBYTE_CLIENT_ID!,
    clientSecret: process.env.NEXTBYTE_CLIENT_SECRET!,
    redirectUri: process.env.NEXTBYTE_REDIRECT_URI!,
    frontendUrl: process.env.FRONTEND_URL!,
};

// Session type extensions
declare module "express-session" {
    interface SessionData {
        oauthState?: string;
        oauthCodeVerifier?: string;
        redirectAfterLogin?: string;
        usedAuthCode?: string;
    }
}

function generateCodeVerifier(): string {
    return crypto.randomBytes(32).toString("base64url");
}

function generateCodeChallenge(verifier: string): string {
    return crypto.createHash("sha256").update(verifier).digest("base64url");
}

const router = express.Router();

// Business Logic - Single Responsibility Principle
class OAuthService {
    /**
     * Exchanges authorization code for access token
     */
    static async exchangeCodeForTokens(
        code: string,
        codeVerifier: string,
    ): Promise<OAuthTokenResponse> {
        const tokenParams = {
            grant_type: "authorization_code",
            code,
            redirect_uri: authConfig.redirectUri,
            client_id: authConfig.clientId,
            client_secret: authConfig.clientSecret,
            code_verifier: codeVerifier,
        };

        const tokenResponse = await axios.post(
            `${authConfig.authServerUrl}/oauth/token`,
            new URLSearchParams(tokenParams),
            {
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                timeout: 10000,
            },
        );

        const tokenData = tokenResponse.data;

        const userInfoResponse = await axios.get(
            `${authConfig.authServerUrl}/oauth/userinfo`,
            {
                headers: { Authorization: `Bearer ${tokenData.access_token}` },
                timeout: 10000,
            },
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
    }

    /**
     * Processes OAuth user - finds existing or creates new
     */
    static async processOAuthUser(
        oauthUser: OAuthUserInfo,
    ): Promise<ProcessedUser> {
        // Try to find existing user by username
        let localUser = oauthUser.username
            ? await getUserByUsername(oauthUser.username)
            : null;

        // If not found by username, try by email
        if (!localUser && oauthUser.email) {
            localUser = await getUserByEmail(oauthUser.email);
        }

        // If user exists, return it
        if (localUser) {
            return { localUser, isNewUser: false };
        }

        // Create new user
        const newUser = await createOAuthUser({
            username: oauthUser.username || oauthUser.email,
            email: oauthUser.email,
            name: oauthUser.name || "",
            surname: oauthUser.surname || "",
            oauthProvider: OAUTH_PROVIDER,
            oauthUserId: oauthUser.id || oauthUser.sub || "",
        });

        if (!newUser) {
            throw new Error("Failed to create OAuth user");
        }

        return { localUser: newUser, isNewUser: true };
    }

    /**
     * Assigns default role to new OAuth users
     */
    static async assignDefaultRole(userId: number): Promise<void> {
        for (const roleCode of DEFAULT_ROLE_CODES) {
            try {
                const role = await getRoleByCode(roleCode);
                if (role) {
                    await createUserRole({
                        userId,
                        roleId: role.id,
                    });
                    return; // Successfully assigned role, exit
                }
            } catch (error) {
                // Continue trying other roles
                continue;
            }
        }
    }

    /**
     * Generates and stores opaque refresh tokens
     */
    static async generateUserTokens(
        user: User,
        deviceInfo: string,
    ): Promise<{ token: string; refreshToken: string }> {
        const token = generateAccessToken(user);
        const refreshToken = generateRefreshToken();
        const hashedToken = hashRefreshToken(refreshToken);
        const expiresAt = new Date(
            Date.now() + parseDurationToMs(REFRESH_TOKEN_EXPIRES_IN),
        );

        const tokenModel: UserRefreshToken = {
            userId: user.id,
            createdAt: new Date(),
            lastUsed: new Date(),
            refreshTokenHash: hashedToken,
            deviceInfo,
            expiresAt,
        } as UserRefreshToken;

        const existingToken =
            await getUserRefreshTokenByUserIdAndDeviceInfo(tokenModel);

        if (existingToken) {
            existingToken.refreshTokenHash = hashedToken;
            existingToken.lastUsed = new Date();
            existingToken.expiresAt = expiresAt;
            await updateUserRefreshToken(existingToken);
        } else {
            await createUserRefreshToken(tokenModel);
        }

        return { token, refreshToken };
    }
}

// Error Handling - Open/Closed Principle
class OAuthErrorHandler {
    static handleAxiosError(error: AxiosError): string {
        if (error.response?.data) {
            const data = error.response.data as any;
            return (
                data.error_description ||
                data.error ||
                data.message ||
                ERROR_MESSAGES.AUTHENTICATION_FAILED
            );
        }
        return error.message || ERROR_MESSAGES.AUTHENTICATION_FAILED;
    }

    static redirectToCallback(res: express.Response, error: string): void {
        res.redirect(
            `${authConfig.frontendUrl}/oauth/callback?error=${encodeURIComponent(error)}`,
        );
    }

    static redirectWithCode(
        res: express.Response,
        token: string,
        refreshToken: string,
    ): void {
        const code = crypto.randomBytes(32).toString("hex");
        pendingTokens.set(code, { token, refreshToken, expiresAt: Date.now() + CODE_TTL_MS });
        res.redirect(`${authConfig.frontendUrl}/oauth/callback?code=${code}`);
    }
}

// Route Handlers - Controller Layer
router.get("/login", (req, res) => {
    try {
        const state = uuidv4();
        const codeVerifier = generateCodeVerifier();
        const codeChallenge = generateCodeChallenge(codeVerifier);

        req.session.oauthState = state;
        req.session.oauthCodeVerifier = codeVerifier;

        const redirectAfterLogin = req.query.redirect as string;
        if (redirectAfterLogin) {
            req.session.redirectAfterLogin = redirectAfterLogin;
        }

        const authUrl = new URL(`${authConfig.authServerUrl}/oauth/authorize`);
        authUrl.searchParams.set("response_type", "code");
        authUrl.searchParams.set("client_id", authConfig.clientId);
        authUrl.searchParams.set("redirect_uri", authConfig.redirectUri);
        authUrl.searchParams.set("scope", "openid profile email");
        authUrl.searchParams.set("state", state);
        authUrl.searchParams.set("code_challenge", codeChallenge);
        authUrl.searchParams.set("code_challenge_method", "S256");

        res.redirect(authUrl.toString());
    } catch (error) {
        OAuthErrorHandler.redirectToCallback(res, ERROR_MESSAGES.LOGIN_FAILED);
    }
});

router.get("/callback", async (req, res) => {
    try {
        const { code, state, error, error_description } = req.query;

        // Handle OAuth errors
        if (error) {
            const errorMsg = (error_description as string) || (error as string);
            return OAuthErrorHandler.redirectToCallback(res, errorMsg);
        }

        // Validate required parameters
        if (!code) {
            return OAuthErrorHandler.redirectToCallback(
                res,
                ERROR_MESSAGES.MISSING_CODE,
            );
        }

        if (state !== req.session.oauthState) {
            return OAuthErrorHandler.redirectToCallback(
                res,
                ERROR_MESSAGES.INVALID_STATE,
            );
        }

        // Prevent code reuse
        if (req.session.usedAuthCode === code) {
            return OAuthErrorHandler.redirectToCallback(
                res,
                ERROR_MESSAGES.CODE_REUSE,
            );
        }

        req.session.usedAuthCode = code as string;

        const codeVerifier = req.session.oauthCodeVerifier;
        if (!codeVerifier) {
            return OAuthErrorHandler.redirectToCallback(
                res,
                ERROR_MESSAGES.AUTHENTICATION_FAILED,
            );
        }

        // Exchange code for tokens
        const tokenData = await OAuthService.exchangeCodeForTokens(
            code as string,
            codeVerifier,
        );

        // Process user (find existing or create new)
        const { localUser, isNewUser } = await OAuthService.processOAuthUser(
            tokenData.user,
        );

        // Assign default role to new users
        if (isNewUser) {
            await OAuthService.assignDefaultRole(localUser.id);
        }

        // Generate JWT tokens
        const deviceInfo = extractDeviceInfo(req.headers);
        const { token, refreshToken } = await OAuthService.generateUserTokens(
            localUser,
            deviceInfo,
        );

        // Clean up session
        delete req.session.oauthState;
        delete req.session.oauthCodeVerifier;
        delete req.session.usedAuthCode;
        delete req.session.redirectAfterLogin;

        // Redirect with tokens
        OAuthErrorHandler.redirectWithCode(res, token, refreshToken);
    } catch (error) {
        const errorMessage = axios.isAxiosError(error)
            ? OAuthErrorHandler.handleAxiosError(error)
            : ERROR_MESSAGES.AUTHENTICATION_FAILED;

        OAuthErrorHandler.redirectToCallback(res, errorMessage);
    }
});

router.post("/exchange-code", (req, res) => {
    const { code } = req.body;

    if (!code || typeof code !== "string") {
        return res.status(400).json({ message: "Missing code" });
    }

    const pending = pendingTokens.get(code);

    if (!pending || pending.expiresAt < Date.now()) {
        pendingTokens.delete(code);
        return res.status(400).json({ message: "Invalid or expired code" });
    }

    pendingTokens.delete(code);
    return res.json({ token: pending.token, refreshToken: pending.refreshToken });
});

export default router;
