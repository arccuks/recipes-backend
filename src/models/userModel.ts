import bcrypt from "bcryptjs";
import { log } from "console";
import { dbPromise } from "../config/database";
import { Permission } from "./permissionModel";
import { Role } from "./roleModel";
import { getUserRolesByUserId } from "./userRoleModel";

export interface User {
    id: number;
    name: string;
    surname: string;
    username: string;
    password: string;
    email: string;
    roles?: Role[];
    permissions?: Permission[];
    loginAttempts: number;
    oauthProvider?: string | null;
    oauthUserId?: string | null;
}

// Base user creation function - DRY principle
const createUserBase = async (userData: {
    username: string;
    password: string;
    name: string;
    surname: string;
    email: string;
    oauthProvider?: string | null;
    oauthUserId?: string | null;
}): Promise<User | null> => {
    const db = await dbPromise;
    await db.run(
        "INSERT INTO Users (username, password, name, surname, email, oauthProvider, oauthUserId) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
            userData.username,
            userData.password,
            userData.name,
            userData.surname,
            userData.email,
            userData.oauthProvider || null,
            userData.oauthUserId || null
        ]
    );

    return await getUserByUsername(userData.username);
};

// Local user creation with password hashing
export const createUser = async (user: User): Promise<User | null> => {
    const hashedPassword = await bcrypt.hash(user.password, 10);
    
    return createUserBase({
        username: user.username,
        password: hashedPassword,
        name: user.name,
        surname: user.surname,
        email: user.email,
        oauthProvider: user.oauthProvider,
        oauthUserId: user.oauthUserId,
    });
};

// OAuth user creation without password
export const createOAuthUser = async (oauthUserData: {
    username: string;
    email: string;
    name?: string;
    surname?: string;
    oauthProvider: string;
    oauthUserId: string;
}): Promise<User | null> => {
    return createUserBase({
        username: oauthUserData.username,
        password: '', // Empty password for OAuth users
        name: oauthUserData.name || '',
        surname: oauthUserData.surname || '',
        email: oauthUserData.email,
        oauthProvider: oauthUserData.oauthProvider,
        oauthUserId: oauthUserData.oauthUserId,
    });
};

export const getUserByUsername = async (
    username: string
): Promise<User | null> => {
    const db = await dbPromise;
    const user = await db.get<User>("SELECT * FROM Users WHERE username = ?", [
        username,
    ]);

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return { ...user, roles };
};

export const getUserById = async (id: number): Promise<User | undefined> => {
    const db = await dbPromise;
    const user = await db.get<User>("SELECT * FROM Users WHERE id = ?", [id]);

    if (!user) {
        throw new Error("User not found");
    }

    const roles = await getUserRolesByUserId(user.id);

    return { ...user, roles };
};

export const getUserByEmail = async (
    email: string
): Promise<User | null> => {
    const db = await dbPromise;
    const user = await db.get<User>("SELECT * FROM Users WHERE email = ?", [
        email,
    ]);

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return { ...user, roles };
};

export const getUserByOAuthId = async (
    oauthProvider: string,
    oauthUserId: string
): Promise<User | null> => {
    const db = await dbPromise;
    const user = await db.get<User>(
        "SELECT * FROM Users WHERE oauthProvider = ? AND oauthUserId = ?", 
        [oauthProvider, oauthUserId]
    );

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return { ...user, roles };
};

export const getUsers = async (): Promise<User[]> => {
    const db = await dbPromise;
    const users = await db.all<User[]>("SELECT * FROM Users", []);

    const usersWithRoles = await Promise.all(
        users.map(async (user) => {
            const roles = await getUserRolesByUserId(user.id);
            return { ...user, roles };
        })
    );

    return usersWithRoles;
};

export const updateUser = async (user: User): Promise<User | undefined> => {
    const db = await dbPromise;
    await db.run(
        "UPDATE Users SET name = ?, surname = ?, email = ?, loginAttempts = ? WHERE id = ?",
        [user.name, user.surname, user.email, user.loginAttempts, user.id]
    );
    return await getUserById(user.id);
};

export const updateUserPassword = async (userId: number, hashedPassword: string): Promise<User | undefined> => {
    const db = await dbPromise;
    await db.run(
        "UPDATE Users SET password = ? WHERE id = ?",
        [hashedPassword, userId]
    );
    return await getUserById(userId);
};

export const resetUserLoginAttempt = async (user: User): Promise<void> => {
    user.loginAttempts = 0;
    await updateUserLoginAttempt(user);
};

export const incUserLoginAttempt = async (user: User): Promise<void> => {
    user.loginAttempts++;
    await updateUserLoginAttempt(user);
};

export const updateUserLoginAttempt = async (user: User): Promise<void> => {
    const db = await dbPromise;
    await db.run("UPDATE Users SET loginAttempts = ? WHERE id = ?", [
        user.loginAttempts,
        user.id,
    ]);
};

export const deleteUser = async (userId: number): Promise<void> => {
    const db = await dbPromise;
    await db.run("DELETE FROM Users WHERE id = ?", [userId]);
};

export const resetUserPassword = async (
    username: string,
    password: string
): Promise<void> => {
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const db = await dbPromise;
        const result = await db.run(
            "UPDATE Users SET password = ? WHERE username = ?",
            [hashedPassword, username]
        );
        log(result);
    } catch (error) {
        log(error);
    }
};
