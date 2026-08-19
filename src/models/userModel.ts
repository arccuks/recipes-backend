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

const toUser = ({ userRoles, ...user }: UserRow): User => ({
    ...user,
    roles: toRolesWithUserRoleId(userRoles),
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
    updateFields: ["name", "surname", "email", "loginAttempts"],
});

const findWithPassword = async (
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

    getByIdWithPassword: (id: number): Promise<User | null> =>
        findWithPassword({ id }),

    getByUsernameWithPassword: (username: string): Promise<User | null> =>
        findWithPassword({ username }),

    setPasswordHash: async (
        id: number,
        passwordHash: string,
    ): Promise<User> => {
        const user = await prisma.users.update({
            where: { id },
            data: { password: passwordHash },
            ...withRolesWithoutPassword,
        });

        return toUser(user);
    },
};
