import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import { User, userModel } from "../models/userModel";
import { userRoleModel } from "../models/userRoleModel";
import {
    registerUser,
    setPassword,
} from "../services/userAccountService";

const router = express.Router();
router.use(authenticateJWT, authorizeRole(Roles.admin));

// Create a new user
router.post("/create", async (req, res) => {
    const newUser = req.body as User;

    if (
        !newUser?.username ||
        !newUser?.name ||
        !newUser?.surname ||
        !newUser?.email ||
        !newUser?.password
    ) {
        return res.status(400).json({ message: "All fields are required" });
    }

    const userExisting = await userModel.getByUsername(newUser.username);

    if (userExisting?.id) {
        return res.status(400).json({ message: "Username already taken!" });
    }

    try {
        const user = await registerUser({
            username: newUser.username,
            password: newUser.password,
            name: newUser.name,
            surname: newUser.surname,
            email: newUser.email,
        });
        res.status(200).json(user);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error creating user" });
    }
});

// Get all users
router.post("", async (req, res) => {
    try {
        const users = await userModel.getAll();
        res.status(200).json(users);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error retrieving users" });
    }
});

// Get user by ID
router.post("/:id", async (req, res) => {
    const userId = parseInt(req.params.id);
    const user = await userModel.getById(userId);
    res.status(200).json(user);
});

// Update user
router.put("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const { name, surname, email } = req.body as User;
    try {
        const user = await userModel.update({ id, name, surname, email });
        res.status(200).json(user);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error updating user" });
    }
});

// Delete user
router.delete("/:id", async (req, res) => {
    const { id } = req.params;

    try {
        await userModel.remove(Number(id));
        res.status(200).json({ message: "User deleted successfully" });
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error deleting user" });
    }
});

// Change user password (admin sets new password)
router.put("/:id/password", async (req, res) => {
    const userId = parseInt(req.params.id);
    const { password } = req.body;

    if (!password) {
        return res.status(400).json({ message: "Password is required" });
    }

    try {
        const user = await userModel.getById(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        await setPassword(userId, password);
        res.status(200).json({ message: "Password changed successfully" });
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error changing password" });
    }
});

//user roles
router.get("/:id/roles", async (req, res) => {
    const userId = Number(req.params.id);
    try {
        const userRoles = await userRoleModel.getRolesByUserId(userId);
        res.status(200).json(userRoles);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error deleting user" });
    }
});

export default router;
