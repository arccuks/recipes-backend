import bcrypt from "bcryptjs";
import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import { createLoginAttempt } from "../models/loginAttemptModel";
import {
    getUserById,
    getUserByUsername,
    getUserByUsernameWithPassword,
    incUserLoginAttempt,
    resetUserLoginAttempt,
    resetUserPassword,
} from "../models/userModel";
import {
    createUserRefreshToken,
    deleteUserRefreshToken,
    getUserRefreshTokenByHash,
    getUserRefreshTokenByUserIdAndDeviceInfo,
    updateUserRefreshToken,
    UserRefreshToken,
} from "../models/userRefreshTokenModel";
import {
    extractDeviceInfo,
    hashRefreshToken,
    isBlocked,
    unblockUser,
} from "../services/authHelperService";
import {
    parseDurationToMs,
    REFRESH_TOKEN_EXPIRES_IN,
} from "../services/configService";
import {
    generateAccessToken,
    generateRefreshToken,
} from "../services/jwtService";

const router = express.Router();

export interface ResponseApp {
    message: string;
}

router.post("/login", async (req, res) => {
    const { username, password } = req.body;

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

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken();
    const hashedToken = hashRefreshToken(refreshToken);
    const deviceInfo = extractDeviceInfo(req.headers);
    const expiresAt = new Date(Date.now() + parseDurationToMs(REFRESH_TOKEN_EXPIRES_IN));

    const userRefreshTokenModel = {
        userId: user.id,
        createdAt: new Date(),
        lastUsed: new Date(),
        refreshTokenHash: hashedToken,
        deviceInfo,
        expiresAt,
    } as UserRefreshToken;

    const existingUserRefreshToken =
        await getUserRefreshTokenByUserIdAndDeviceInfo(userRefreshTokenModel);

    if (existingUserRefreshToken) {
        existingUserRefreshToken.refreshTokenHash = hashedToken;
        existingUserRefreshToken.lastUsed = new Date();
        existingUserRefreshToken.expiresAt = expiresAt;
        await updateUserRefreshToken(existingUserRefreshToken);
    } else {
        await createUserRefreshToken(userRefreshTokenModel);
    }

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
        return res.status(401).json({ message: "Lietotāja sessija beigusies" });
    }

    const hash = hashRefreshToken(refreshToken);
    const userToken = await getUserRefreshTokenByHash(hash);

    if (!userToken) {
        return res
            .status(403)
            .json({ message: "Lietotāja sessija beigusies" });
    }

    if (userToken.expiresAt < new Date()) {
        await deleteUserRefreshToken(userToken.id);
        return res
            .status(403)
            .json({ message: "Lietotāja sessija beigusies" });
    }

    const user = await getUserById(userToken.userId);

    if (!user) {
        return res
            .status(403)
            .json({ message: "Lietotāja sessija beigusies" });
    }

    const newToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken();
    const newHash = hashRefreshToken(newRefreshToken);
    const newExpiresAt = new Date(Date.now() + parseDurationToMs(REFRESH_TOKEN_EXPIRES_IN));

    userToken.refreshTokenHash = newHash;
    userToken.lastUsed = new Date();
    userToken.expiresAt = newExpiresAt;

    await updateUserRefreshToken(userToken);

    res.json({ token: newToken, refreshToken: newRefreshToken });
});

export default router;
