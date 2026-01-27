import prisma from "../config/prisma";
import type { Permissions } from "../generated/prisma";

export type Permission = Permissions;

export const getPermissionById = async (
    id: number,
): Promise<Permission | null> => {
    return prisma.permissions.findUnique({ where: { id } });
};

export const getPermissionByCode = async (
    code: string,
): Promise<Permission | null> => {
    return prisma.permissions.findFirst({ where: { code } });
};

export const getPermissions = async (): Promise<Permission[]> => {
    return prisma.permissions.findMany();
};

export const createPermission = async (
    permission: Pick<Permission, "name" | "code">,
): Promise<Permission> => {
    return prisma.permissions.create({
        data: {
            name: permission.name,
            code: permission.code,
        },
    });
};

export const updatePermission = async (
    permission: Pick<Permission, "id" | "name">,
): Promise<Permission> => {
    return prisma.permissions.update({
        where: { id: permission.id },
        data: { name: permission.name },
    });
};

export const deletePermission = async (id: number): Promise<void> => {
    await prisma.permissions.delete({ where: { id } });
};
