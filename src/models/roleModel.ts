import prisma from "../config/prisma";
import type { Permission } from "./permissionModel";
import { getRolePermissionsByRoleId } from "./rolePermissions";

export interface Role {
    id: number;
    name: string | null;
    code: string | null;
    permissions?: Permission[];
}

export const getRoleById = async (id: number): Promise<Role | null> => {
    const role = await prisma.roles.findUnique({ where: { id } });
    if (!role) return null;

    const permissions = await getRolePermissionsByRoleId(role.id);
    return { ...role, permissions };
};

export const getRoleByCode = async (code: string): Promise<Role | null> => {
    return prisma.roles.findUnique({ where: { code } });
};

export const getRoles = async (): Promise<Role[]> => {
    const roles = await prisma.roles.findMany();

    const rolesWithPermissions = await Promise.all(
        roles.map(async (role) => {
            const permissions = await getRolePermissionsByRoleId(role.id);
            return { ...role, permissions };
        }),
    );

    return rolesWithPermissions;
};

export const createRole = async (
    role: Pick<Role, "name" | "code">,
): Promise<Role> => {
    return prisma.roles.create({
        data: {
            name: role.name,
            code: role.code,
        },
    });
};

export const updateRole = async (
    role: Pick<Role, "id" | "name">,
): Promise<Role> => {
    return prisma.roles.update({
        where: { id: role.id },
        data: { name: role.name },
    });
};

export const deleteRole = async (id: number): Promise<void> => {
    await prisma.roles.delete({ where: { id } });
};
