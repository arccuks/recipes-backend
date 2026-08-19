import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import { userRefreshTokenModel } from "../models/userRefreshTokenModel";

const router = express.Router();
router.use(authenticateJWT, authorizeRole(Roles.admin));

// Get user devices
router.post("/:id", async (req, res) => {
    const userId = parseInt(req.params.id);
    try {
        const users = await userRefreshTokenModel.findMany({ userId });
        res.status(200).json(
            users?.map((userRefreshToken) => ({
                id: userRefreshToken.id,
                deviceId: userRefreshToken.deviceId,
                device: userRefreshToken.deviceInfo,
                lastLogin: userRefreshToken.lastUsed,
                firstLogin: userRefreshToken.createdAt,
            }))
        );
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error retrieving users" });
    }
});

router.delete("/:userId/:id", async (req, res) => {
    const userId = parseInt(req.params.userId);
    const id = parseInt(req.params.id);

    try {
        await userRefreshTokenModel.removeByUserIdAndId(userId, id);
        res.status(200).json({ message: "Loma dzēsta" });
    } catch {
        res.status(500).json({ message: "Lomu neizdevās dzēst" });
    }
});

export default router;
