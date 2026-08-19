import bcrypt from "bcryptjs";
import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import { createLoginAttempt } from "../models/loginAttemptModel";
import {
    getUserByUsername,
    getUserByUsernameWithPassword,
    incUserLoginAttempt,
    resetUserLoginAttempt,
    resetUserPassword,
} from "../models/userModel";
import {
    deleteUserRefreshToken,
    getUserRefreshTokenByHash,
} from "../models/userRefreshTokenModel";
import {
    extractDeviceInfo,
    hashRefreshToken,
    isBlocked,
    readDeviceId,
    unblockUser,
} from "../services/authHelperService";
import {
    generateUserTokens,
    refreshUserTokens,
} from "../services/tokenService";

const SESSION_ENDED_MESSAGE = "Lietotāja sessija beigusies";

const router = express.Router();

export interface ResponseApp {
    message: string;
}

router.post("/login", async (req, res) => {
    const { username, password, deviceId } = req.body;

    const user = await getUserByUsernameWithPassword(username);
    if (!user)
        return res
            .status(401)
            .json({ message: "Nepareizs lietotājsvārds vai parole!" });

    if (isBlocked(user)) {
        return res.status(429).json({
            message:
                "Pārāk daudz neveiksmīgu mēģinājumu. Lūdzu, mēģiniet vēlreiz vēlāk.",
        });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password || "");

    await createLoginAttempt({
        ip: req.ip,
        success: isPasswordValid,
        username,
        attemptTime: Date.now(),
    });

    if (!isPasswordValid) {
        incUserLoginAttempt(user);

        return res
            .status(401)
            .json({ message: "Nepareizs lietotājsvārds vai parole!" });
    }

    resetUserLoginAttempt(user);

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

        try {
            await resetUserPassword(username, password);
            res.status(201).json({ message: "Success resetting user" });
        } catch (err) {
            console.log(err);
            res.status(500).json({ message: "Error creating user" });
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
            const user = await getUserByUsername(username);
            if (!user) {
                res.status(400).json({ message: "Nevaru atbloķēt lietotāju" });
                return;
            }

            unblockUser(user);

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
    const userToken = await getUserRefreshTokenByHash(hash);

    if (!userToken) {
        return res.status(404).json({ message: "Refresh token not found" });
    }

    await deleteUserRefreshToken(userToken.id);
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
