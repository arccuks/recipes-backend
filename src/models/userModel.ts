import bcrypt from "bcryptjs";
import { log } from "console";
import prisma from "../config/prisma";
import { Permission } from "./permissionModel";
import { Role } from "./roleModel";
import { getUserRolesByUserId } from "./userRoleModel";

export interface User {
    id: number;
    name: string | null;
    surname: string | null;
    username: string | null;
    password?: string | null;
    email: string | null;
    roles?: Role[];
    permissions?: Permission[];
    loginAttempts: number | null;
    oauthProvider?: string | null;
    oauthUserId?: string | null;
    isOAuth?: boolean;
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
    const user = await prisma.users.create({
        data: {
            username: userData.username,
            password: userData.password,
            name: userData.name,
            surname: userData.surname,
            email: userData.email,
            oauthProvider: userData.oauthProvider || null,
            oauthUserId: userData.oauthUserId || null,
        },
    });

    return getUserByUsername(userData.username);
};

// Local user creation with password hashing
export const createUser = async (user: User): Promise<User | null> => {
    const hashedPassword = await bcrypt.hash(user.password!, 10);

    return createUserBase({
        username: user.username!,
        password: hashedPassword,
        name: user.name || "",
        surname: user.surname || "",
        email: user.email!,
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
        password: "", // Empty password for OAuth users
        name: oauthUserData.name || "",
        surname: oauthUserData.surname || "",
        email: oauthUserData.email,
        oauthProvider: oauthUserData.oauthProvider,
        oauthUserId: oauthUserData.oauthUserId,
    });
};

const omitPassword = (user: User): User => {
    const userCopy = { ...user };
    delete userCopy.password;
    userCopy.isOAuth = !!userCopy.oauthProvider;
    return userCopy;
};

export const getUserByUsername = async (
    username: string,
): Promise<User | null> => {
    const user = await prisma.users.findUnique({ where: { username } });

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return omitPassword({ ...user, roles });
};

// Returns password - only use for authentication (login, password verification)
export const getUserByUsernameWithPassword = async (
    username: string,
): Promise<User | null> => {
    const user = await prisma.users.findUnique({ where: { username } });

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return { ...user, roles, isOAuth: !!user.oauthProvider };
};

export const getUserById = async (id: number): Promise<User | null> => {
    const user = await prisma.users.findUnique({ where: { id } });

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return omitPassword({ ...user, roles });
};

// Returns password - only use for password verification
export const getUserByIdWithPassword = async (id: number): Promise<User | null> => {
    const user = await prisma.users.findUnique({ where: { id } });

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return { ...user, roles, isOAuth: !!user.oauthProvider };
};

export const getUserByEmail = async (email: string): Promise<User | null> => {
    const user = await prisma.users.findUnique({ where: { email } });

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return omitPassword({ ...user, roles });
};

export const getUserByOAuthId = async (
    oauthProvider: string,
    oauthUserId: string,
): Promise<User | null> => {
    const user = await prisma.users.findFirst({
        where: { oauthProvider, oauthUserId },
    });

    if (!user) {
        return null;
    }

    const roles = await getUserRolesByUserId(user.id);

    return omitPassword({ ...user, roles });
};

export const getUsers = async (): Promise<User[]> => {
    const users = await prisma.users.findMany();

    const usersWithRoles = await Promise.all(
        users.map(async (user) => {
            const roles = await getUserRolesByUserId(user.id);
            return omitPassword({ ...user, roles });
        }),
    );

    return usersWithRoles;
};

export const updateUser = async (user: User): Promise<User | null> => {
    await prisma.users.update({
        where: { id: user.id },
        data: {
            name: user.name,
            surname: user.surname,
            email: user.email,
            loginAttempts: user.loginAttempts,
        },
    });
    return getUserById(user.id);
};

export const updateUserPassword = async (
    userId: number,
    hashedPassword: string,
): Promise<User | null> => {
    await prisma.users.update({
        where: { id: userId },
        data: { password: hashedPassword },
    });
    return getUserById(userId);
};

export const resetUserLoginAttempt = async (user: User): Promise<void> => {
    user.loginAttempts = 0;
    await updateUserLoginAttempt(user);
};

export const incUserLoginAttempt = async (user: User): Promise<void> => {
    user.loginAttempts = (user.loginAttempts || 0) + 1;
    await updateUserLoginAttempt(user);
};

export const updateUserLoginAttempt = async (user: User): Promise<void> => {
    await prisma.users.update({
        where: { id: user.id },
        data: { loginAttempts: user.loginAttempts },
    });
};

export const deleteUser = async (userId: number): Promise<void> => {
    await prisma.users.delete({ where: { id: userId } });
};

export const resetUserPassword = async (
    username: string,
    password: string,
): Promise<void> => {
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await prisma.users.update({
            where: { username },
            data: { password: hashedPassword },
        });
        log(result);
    } catch (error) {
        log(error);
    }
};
