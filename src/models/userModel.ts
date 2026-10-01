import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { createModel } from "./base/modelFactory";
import type { Permission } from "./permissionModel";
import type { Role } from "./roleModel";
import {
    toRolesWithUserRoleId,
    userRoleWithPermissionsSelect,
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
    lastActivity: LastActivity | null;
}

export interface LastActivity {
    date: Date;
    device: string | null;
}

export interface UserCreate {
    username: string;
    passwordHash: string | null;
    name: string;
    surname: string;
    email: string;
    oauthProvider?: string | null;
    oauthUserId?: string | null;
}

const withRoles = {
    include: { userRoles: { select: userRoleWithPermissionsSelect } },
} satisfies Prisma.UsersDefaultArgs;

const withRolesWithoutPassword = {
    ...withRoles,
    omit: { password: true },
} satisfies Prisma.UsersDefaultArgs;

type UserRow = Prisma.UsersGetPayload<typeof withRolesWithoutPassword> & {
    password?: string | null;
};

const toUser = ({
    userRoles,
    lastActivityAt,
    lastActivityDevice,
    ...user
}: UserRow): User => ({
    ...user,
    roles: toRolesWithUserRoleId(userRoles),
    lastActivity: lastActivityAt
        ? { date: lastActivityAt, device: lastActivityDevice }
        : null,
});

const base = createModel({
    delegate: prisma.users,
    args: withRolesWithoutPassword,
    toEntity: toUser,
    createFields: [
        "username",
        "password",
        "name",
        "surname",
        "email",
        "oauthProvider",
        "oauthUserId",
    ],
    updateFields: ["name", "surname", "email", "loginAttempts", "password"],
});

const getUniqueBy = async (
    where: Prisma.UsersWhereUniqueInput,
): Promise<User | null> => {
    const user = await prisma.users.findUnique({ where, ...withRoles });

    return user ? toUser(user) : null;
};

export const userModel = {
    ...base,

    create: ({ passwordHash, ...user }: UserCreate): Promise<User> =>
        base.create({ ...user, password: passwordHash }),

    getByUsername: (username: string): Promise<User | null> =>
        base.findOne({ username } satisfies Prisma.UsersWhereInput),

    getByEmail: (email: string): Promise<User | null> =>
        base.findOne({ email } satisfies Prisma.UsersWhereInput),

    getByOAuthId: (
        oauthProvider: string,
        oauthUserId: string,
    ): Promise<User | null> =>
        base.findOne({
            oauthProvider,
            oauthUserId,
        } satisfies Prisma.UsersWhereInput),

    updateLastActivity: async (
        id: number,
        { date, device }: LastActivity,
    ): Promise<void> => {
        await prisma.users.updateMany({
            where: { id },
            data: { lastActivityAt: date, lastActivityDevice: device },
        });
    },

    getByIdWithPassword: (id: number): Promise<User | null> =>
        getUniqueBy({ id }),

    getByUsernameWithPassword: (username: string): Promise<User | null> =>
        getUniqueBy({ username }),
};
