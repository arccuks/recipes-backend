import prisma from "../config/prisma";
import type { Role } from "./roleModel";
import { getRolePermissionsByRoleId } from "./rolePermissions";

export interface UserRole {
    id: number;
    userId: number;
    roleId: number;
}

export interface RoleWithUserRoleId extends Role {
    userRoleId: number;
}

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
        include: { role: true },
    });

    const rolesWithPermissions = await Promise.all(
        userRoles
            .filter((ur) => ur.role !== null)
            .map(async (ur) => {
                const permissions = await getRolePermissionsByRoleId(
                    ur.role!.id,
                );
                return {
                    id: ur.role!.id,
                    name: ur.role!.name,
                    code: ur.role!.code,
                    userRoleId: ur.id,
                    permissions,
                };
            }),
    );

    return rolesWithPermissions;
};
