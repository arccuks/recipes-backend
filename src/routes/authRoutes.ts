import express from "express";
import { LoginMethod } from "../enums/LoginMethod";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import { loginAttemptModel } from "../models/loginAttemptModel";
import { userModel } from "../models/userModel";
import { userRefreshTokenModel } from "../models/userRefreshTokenModel";
import {
    extractDeviceInfo,
    hashRefreshToken,
    readDeviceId,
} from "../services/authHelperService";
import {
    clearLoginAttempts,
    isBlocked,
    registerFailedLogin,
} from "../services/loginPolicyService";
import { passwordMatches } from "../services/passwordService";
import {
    generateUserTokens,
    refreshUserTokens,
} from "../services/tokenService";
import { resetPasswordByUsername } from "../services/userAccountService";

const SESSION_ENDED_MESSAGE = "Lietotāja sessija beigusies";

const router = express.Router();

export interface ResponseApp {
    message: string;
}

router.post("/login", async (req, res) => {
    const { username, password, deviceId } = req.body;

    const recordAttempt = (success: boolean) =>
        loginAttemptModel.create({
            ip: req.ip,
            success,
            username,
            method: LoginMethod.LOCAL,
        });

    const user = await userModel.getByUsernameWithPassword(username);
    if (!user) {
        await recordAttempt(false);

        return res
            .status(401)
            .json({ message: "Nepareizs lietotājsvārds vai parole!" });
    }

    if (isBlocked(user)) {
        await recordAttempt(false);

        return res.status(429).json({
            message:
                "Pārāk daudz neveiksmīgu mēģinājumu. Lūdzu, mēģiniet vēlreiz vēlāk.",
        });
    }

    const isPasswordValid = await passwordMatches(password, user.password);

    await recordAttempt(isPasswordValid);

    if (!isPasswordValid) {
        await registerFailedLogin(user);

        return res
            .status(401)
            .json({ message: "Nepareizs lietotājsvārds vai parole!" });
    }

    await clearLoginAttempts(user);

    const { token, refreshToken } = await generateUserTokens(
        user,
        extractDeviceInfo(req.headers),
        readDeviceId(deviceId),
    );

    res.json({ token, refreshToken });
});

router.post(
    "/reset",
    authenticateJWT,
    authorizeRole(Roles.admin),
    async (req, res) => {
        const { username, password } = req.body;

        if (!username || !password) {
            return res
                .status(400)
                .json({ message: "Username and password are required" });
        }

        try {
            const user = await resetPasswordByUsername(username, password);

            if (!user) {
                return res
                    .status(404)
                    .json({ message: "Lietotājs nav atrasts" });
            }

            res.status(201).json({ message: "Success resetting user" });
        } catch (err) {
            console.log(err);
            res.status(500).json({ message: "Error resetting password" });
        }
    }
);

router.post(
    "/unblock",
    authenticateJWT,
    authorizeRole(Roles.admin),
    async (req, res) => {
        const { username } = req.body;

        try {
            const user = await userModel.getByUsername(username);
            if (!user) {
                res.status(400).json({ message: "Nevaru atbloķēt lietotāju" });
                return;
            }

            await clearLoginAttempts(user);

            res.status(200).json({ message: "Lietotājs atbloķēts" });
        } catch (err) {
            console.log(err);
            res.status(500).json({
                message: "Lietotāja atbloķēšana neizdevās!",
            });
        }
    }
);

router.post("/logout", async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return res.status(400).json({ message: "No refresh token provided" });
    }

    const hash = hashRefreshToken(refreshToken);
    const userToken = await userRefreshTokenModel.getByHash(hash);

    if (!userToken) {
        return res.status(404).json({ message: "Refresh token not found" });
    }

    await userRefreshTokenModel.remove(userToken.id);
    return res.status(200).json({ message: "Logout successful" });
});

router.post("/refresh", async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return res.status(401).json({ message: SESSION_ENDED_MESSAGE });
    }

    const outcome = await refreshUserTokens(refreshToken);

    if (!outcome.ok) {
        console.warn(`Refresh rejected (${outcome.reason}) from ip ${req.ip}`);
        return res.status(403).json({ message: SESSION_ENDED_MESSAGE });
    }

    res.json({ token: outcome.token, refreshToken: outcome.refreshToken });
});

export default router;
