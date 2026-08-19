import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import type { Role } from "./roleModel";
import {
    rolePermissionWithPermissionSelect,
    toPermissionsWithRolePermissionId,
} from "./rolePermissions";

export interface UserRole {
    id: number;
    userId: number;
    roleId: number;
}

export interface RoleWithUserRoleId extends Role {
    userRoleId: number;
}

export const userRoleWithPermissionsSelect = {
    id: true,
    role: {
        select: {
            id: true,
            name: true,
            code: true,
            rolePermissions: { select: rolePermissionWithPermissionSelect },
        },
    },
} satisfies Prisma.UserRolesSelect;

export type UserRoleWithPermissionsRow = Prisma.UserRolesGetPayload<{
    select: typeof userRoleWithPermissionsSelect;
}>;

export const toRolesWithUserRoleId = (
    userRoles: UserRoleWithPermissionsRow[],
): RoleWithUserRoleId[] =>
    userRoles
        .filter((userRole) => userRole.role !== null)
        .map((userRole) => ({
            id: userRole.role!.id,
            name: userRole.role!.name,
            code: userRole.role!.code,
            userRoleId: userRole.id,
            permissions: toPermissionsWithRolePermissionId(
                userRole.role!.rolePermissions,
            ),
        }));

export const createUserRole = async (
    userRole: Pick<UserRole, "userId" | "roleId">,
): Promise<void> => {
    await prisma.userRoles.create({
        data: {
            userId: userRole.userId,
            roleId: userRole.roleId,
        },
    });
};

export const deleteUserRole = async (
    userRole: Pick<UserRole, "id">,
): Promise<void> => {
    await prisma.userRoles.delete({ where: { id: userRole.id } });
};

export const getUserRolesByUserId = async (
    userId: number,
): Promise<RoleWithUserRoleId[]> => {
    const userRoles = await prisma.userRoles.findMany({
        where: { userId },
        select: userRoleWithPermissionsSelect,
    });

    return toRolesWithUserRoleId(userRoles);
};
