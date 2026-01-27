import prisma from "../config/prisma";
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

export const getRolePermissionsByRoleId = async (
    roleId: number,
): Promise<PermissionWithRolePermissionId[]> => {
    const rolePermissions = await prisma.rolePermissions.findMany({
        where: { roleId },
        include: { permission: true },
    });

    return rolePermissions
        .filter((rp) => rp.permission !== null)
        .map((rp) => ({
            id: rp.permission!.id,
            name: rp.permission!.name,
            code: rp.permission!.code,
            rolePermissionId: rp.id,
        }));
};
