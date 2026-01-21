import express from "express";
import { Roles } from "../enums/Roles";
import { authenticateJWT, authorizeRole } from "../middleware/authMiddleware";
import {
    createUser,
    deleteUser,
    getUserById,
    getUserByUsername,
    getUsers,
    updateUser,
    User,
} from "../models/userModel";
import { getUserRolesByUserId } from "../models/userRoleModel";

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

    const userExisting = await getUserByUsername(newUser.username);

    if (userExisting?.id) {
        return res.status(400).json({ message: "Username already taken!" });
    }

    try {
        const user = await createUser(newUser);
        res.status(200).json(user);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error creating user" });
    }
});

// Get all users
router.post("", async (req, res) => {
    try {
        const users = await getUsers();
        res.status(200).json(users);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error retrieving users" });
    }
});

// Get user by ID
router.post("/:id", async (req, res) => {
    const userId = parseInt(req.params.id);
    const user = await getUserById(userId);
    res.status(200).json(user);
});

// Update user
router.put("/update", async (req, res) => {
    const updatedUser = req.body as User;
    try {
        const user = await updateUser(updatedUser);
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
        await deleteUser(Number(id));
        res.status(200).json({ message: "User deleted successfully" });
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error deleting user" });
    }
});

//user roles
router.get("/:id/roles", async (req, res) => {
    const userId = Number(req.params.id);
    try {
        const userRoles = await getUserRolesByUserId(userId);
        res.status(200).json(userRoles);
    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Error deleting user" });
    }
});

export default router;
