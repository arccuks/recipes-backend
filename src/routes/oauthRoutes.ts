import axios from "axios";
import express from "express";
import { v4 as uuidv4 } from "uuid";
import { OAuthError } from "../enums/OAuthConsts";
import { extractDeviceInfo, readDeviceId } from "../services/authHelperService";
import { missingOAuthEnv } from "../services/configService";
import { generateCodeChallenge, generateCodeVerifier } from "../services/pkceService";
import { generateUserTokens } from "../services/tokenService";
import { assignDefaultRole } from "../services/roleService";
import {
    buildAuthUrl,
    exchangeCodeForTokens,
    exchangePendingCode,
    handleAxiosError,
    processOAuthUser,
    redirectToCallback,
    storeAndRedirectWithCode,
} from "../services/oauthService";

declare module "express-session" {
    interface SessionData {
        oauthState?: string;
        oauthCodeVerifier?: string;
        oauthDeviceId?: string;
        redirectAfterLogin?: string;
        usedAuthCode?: string;
    }
}

const router = express.Router();

const requireOAuthConfig: express.RequestHandler = (_req, res, next) => {
    const missing = missingOAuthEnv();

    if (missing.length > 0) {
        console.error(`OAuth is not configured, missing env: ${missing.join(", ")}`);
        res.status(500).json({ message: OAuthError.NOT_CONFIGURED });
        return;
    }

    next();
};

router.get("/login", requireOAuthConfig, async (req, res) => {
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

        const deviceId = readDeviceId(req.query.deviceId);
        if (deviceId) {
            req.session.oauthDeviceId = deviceId;
        }

        res.redirect(await buildAuthUrl(state, codeChallenge));
    } catch {
        redirectToCallback(res, OAuthError.LOGIN_FAILED);
    }
});

router.get("/callback", requireOAuthConfig, async (req, res) => {
    try {
        const { code, state, error, error_description } = req.query;

        if (error) {
            return redirectToCallback(res, (error_description as string) || (error as string));
        }

        if (!code) {
            return redirectToCallback(res, OAuthError.MISSING_CODE);
        }

        if (state !== req.session.oauthState) {
            return redirectToCallback(res, OAuthError.INVALID_STATE);
        }

        if (req.session.usedAuthCode === code) {
            return redirectToCallback(res, OAuthError.CODE_REUSE);
        }

        req.session.usedAuthCode = code as string;

        const codeVerifier = req.session.oauthCodeVerifier;
        if (!codeVerifier) {
            return redirectToCallback(res, OAuthError.AUTHENTICATION_FAILED);
        }

        const tokenData = await exchangeCodeForTokens(code as string, codeVerifier);
        const { localUser, isNewUser } = await processOAuthUser(tokenData.user);

        if (isNewUser) {
            await assignDefaultRole(localUser.id);
        }

        const { token, refreshToken } = await generateUserTokens(
            localUser,
            extractDeviceInfo(req.headers),
            req.session.oauthDeviceId ?? null,
        );

        delete req.session.oauthState;
        delete req.session.oauthCodeVerifier;
        delete req.session.oauthDeviceId;
        delete req.session.usedAuthCode;
        delete req.session.redirectAfterLogin;

        storeAndRedirectWithCode(res, token, refreshToken);
    } catch (error) {
        const errorMessage = axios.isAxiosError(error)
            ? handleAxiosError(error)
            : OAuthError.AUTHENTICATION_FAILED;

        redirectToCallback(res, errorMessage);
    }
});

router.post("/exchange-code", (req, res) => {
    const { code } = req.body;

    if (!code || typeof code !== "string") {
        return res.status(400).json({ message: "Missing code" });
    }

    const tokens = exchangePendingCode(code);

    if (!tokens) {
        return res.status(400).json({ message: "Invalid or expired code" });
    }

    return res.json(tokens);
});

export default router;
