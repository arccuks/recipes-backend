import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { Permission } from "./permissionModel";
import { Role } from "./roleModel";
import {
    toRolesWithUserRoleId,
    userRoleWithPermissionsSelect,
    type UserRoleWithPermissionsRow,
} from "./userRoleModel";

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
}

const withUserRoles = {
    userRoles: { select: userRoleWithPermissionsSelect },
} satisfies Prisma.UsersInclude;

const withoutPassword = { password: true } satisfies Prisma.UsersOmit;

export interface UserCreate {
    username: string;
    passwordHash: string | null;
    name: string;
    surname: string;
    email: string;
    oauthProvider?: string | null;
    oauthUserId?: string | null;
}

const withRoles = ({
    userRoles,
    ...user
}: Omit<User, "roles"> & {
    userRoles: UserRoleWithPermissionsRow[];
}): User => ({ ...user, roles: toRolesWithUserRoleId(userRoles) });

export const createUser = async (user: UserCreate): Promise<User> => {
    const created = await prisma.users.create({
        data: {
            username: user.username,
            password: user.passwordHash,
            name: user.name,
            surname: user.surname,
            email: user.email,
            oauthProvider: user.oauthProvider ?? null,
            oauthUserId: user.oauthUserId ?? null,
        },
        include: withUserRoles,
        omit: withoutPassword,
    });

    return withRoles(created);
};

export const getUserByUsername = async (
    username: string,
): Promise<User | null> => {
    const user = await prisma.users.findUnique({
        where: { username },
        include: withUserRoles,
        omit: withoutPassword,
    });

    return user ? withRoles(user) : null;
};

export const getUserByUsernameWithPassword = async (
    username: string,
): Promise<User | null> => {
    const user = await prisma.users.findUnique({
        where: { username },
        include: withUserRoles,
    });

    return user ? withRoles(user) : null;
};

export const getUserById = async (id: number): Promise<User | null> => {
    const user = await prisma.users.findUnique({
        where: { id },
        include: withUserRoles,
        omit: withoutPassword,
    });

    return user ? withRoles(user) : null;
};

export const getUserByIdWithPassword = async (
    id: number,
): Promise<User | null> => {
    const user = await prisma.users.findUnique({
        where: { id },
        include: withUserRoles,
    });

    return user ? withRoles(user) : null;
};

export const getUserByEmail = async (email: string): Promise<User | null> => {
    const user = await prisma.users.findUnique({
        where: { email },
        include: withUserRoles,
        omit: withoutPassword,
    });

    return user ? withRoles(user) : null;
};

export const getUserByOAuthId = async (
    oauthProvider: string,
    oauthUserId: string,
): Promise<User | null> => {
    const user = await prisma.users.findFirst({
        where: { oauthProvider, oauthUserId },
        include: withUserRoles,
        omit: withoutPassword,
    });

    return user ? withRoles(user) : null;
};

export const getUsers = async (): Promise<User[]> => {
    const users = await prisma.users.findMany({
        include: withUserRoles,
        omit: withoutPassword,
    });

    return users.map(withRoles);
};

export const updateUser = async (user: User): Promise<User> => {
    const updated = await prisma.users.update({
        where: { id: user.id },
        data: {
            name: user.name,
            surname: user.surname,
            email: user.email,
            loginAttempts: user.loginAttempts,
        },
        include: withUserRoles,
        omit: withoutPassword,
    });

    return withRoles(updated);
};

export const setUserPasswordHash = async (
    userId: number,
    passwordHash: string,
): Promise<User> => {
    const updated = await prisma.users.update({
        where: { id: userId },
        data: { password: passwordHash },
        include: withUserRoles,
        omit: withoutPassword,
    });

    return withRoles(updated);
};

export const setUserLoginAttempts = async (
    userId: number,
    loginAttempts: number,
): Promise<void> => {
    await prisma.users.update({
        where: { id: userId },
        data: { loginAttempts },
    });
};

export const deleteUser = async (userId: number): Promise<void> => {
    await prisma.users.delete({ where: { id: userId } });
};
