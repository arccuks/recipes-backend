import prisma from "../config/prisma";
import type { Prisma, RolePermissions } from "../generated/prisma";
import { createModel } from "./base/modelFactory";
import type { Permission } from "./permissionModel";

export type RolePermission = RolePermissions;

export interface PermissionWithRolePermissionId extends Permission {
    rolePermissionId: number;
}

export const rolePermissionWithPermissionSelect = {
    id: true,
    permission: { select: { id: true, name: true, code: true } },
} satisfies Prisma.RolePermissionsSelect;

export type RolePermissionWithPermissionRow =
    Prisma.RolePermissionsGetPayload<{
        select: typeof rolePermissionWithPermissionSelect;
    }>;

export const toPermissionsWithRolePermissionId = (
    rolePermissions: RolePermissionWithPermissionRow[],
): PermissionWithRolePermissionId[] =>
    rolePermissions
        .filter((rolePermission) => rolePermission.permission !== null)
        .map((rolePermission) => ({
            id: rolePermission.permission!.id,
            name: rolePermission.permission!.name,
            code: rolePermission.permission!.code,
            rolePermissionId: rolePermission.id,
        }));

const base = createModel({
    delegate: prisma.rolePermissions,
    toEntity: (rolePermission: RolePermission) => rolePermission,
    createFields: ["roleId", "permissionId"],
});

const getPermissionsByRoleId = async (
    roleId: number,
): Promise<PermissionWithRolePermissionId[]> =>
    toPermissionsWithRolePermissionId(
        await prisma.rolePermissions.findMany({
            where: { roleId },
            select: rolePermissionWithPermissionSelect,
        }),
    );

export const rolePermissionModel = {
    ...base,
    getPermissionsByRoleId,
};
