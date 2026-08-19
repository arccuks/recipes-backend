import prisma from "../config/prisma";
import type { Prisma, UserRoles } from "../generated/prisma";
import { createModel } from "./base/modelFactory";
import type { Role } from "./roleModel";
import {
    rolePermissionWithPermissionSelect,
    toPermissionsWithRolePermissionId,
} from "./rolePermissions";

export type UserRole = UserRoles;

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

const base = createModel({
    delegate: prisma.userRoles,
    toEntity: (userRole: UserRole) => userRole,
    createFields: ["userId", "roleId"],
});

const getRolesByUserId = async (
    userId: number,
): Promise<RoleWithUserRoleId[]> =>
    toRolesWithUserRoleId(
        await prisma.userRoles.findMany({
            where: { userId },
            select: userRoleWithPermissionsSelect,
        }),
    );

export const userRoleModel = {
    ...base,
    getRolesByUserId,
};
