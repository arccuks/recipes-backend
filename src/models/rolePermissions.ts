import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import type { Permission } from "./permissionModel";

export interface RolePermission {
    id: number;
    roleId: number;
    permissionId: number;
}

export interface PermissionWithRolePermissionId extends Permission {
    rolePermissionId: number;
}

export const createRolePermission = async (
    rolePermission: Pick<RolePermission, "roleId" | "permissionId">,
): Promise<void> => {
    await prisma.rolePermissions.create({
        data: {
            roleId: rolePermission.roleId,
            permissionId: rolePermission.permissionId,
        },
    });
};

export const deleteRolePermissions = async (
    rolePermission: Pick<RolePermission, "id">,
): Promise<void> => {
    await prisma.rolePermissions.delete({
        where: { id: rolePermission.id },
    });
};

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

export const getRolePermissionsByRoleId = async (
    roleId: number,
): Promise<PermissionWithRolePermissionId[]> => {
    const rolePermissions = await prisma.rolePermissions.findMany({
        where: { roleId },
        select: rolePermissionWithPermissionSelect,
    });

    return toPermissionsWithRolePermissionId(rolePermissions);
};
