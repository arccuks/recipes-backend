import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import type { Permission } from "./permissionModel";
import {
    rolePermissionWithPermissionSelect,
    toPermissionsWithRolePermissionId,
} from "./rolePermissions";

export interface Role {
    id: number;
    name: string | null;
    code: string | null;
    permissions?: Permission[];
}

const withPermissions = {
    rolePermissions: { select: rolePermissionWithPermissionSelect },
} satisfies Prisma.RolesInclude;

type RoleRow = Prisma.RolesGetPayload<{ include: typeof withPermissions }>;

const toRole = ({ rolePermissions, ...role }: RoleRow): Role => ({
    ...role,
    permissions: toPermissionsWithRolePermissionId(rolePermissions),
});

export const getRoleById = async (id: number): Promise<Role | null> => {
    const role = await prisma.roles.findUnique({
        where: { id },
        include: withPermissions,
    });

    return role ? toRole(role) : null;
};

export const getRoleByCode = async (code: string): Promise<Role | null> => {
    const role = await prisma.roles.findUnique({
        where: { code },
        include: withPermissions,
    });

    return role ? toRole(role) : null;
};

export const getRoles = async (): Promise<Role[]> => {
    const roles = await prisma.roles.findMany({ include: withPermissions });

    return roles.map(toRole);
};

export const createRole = async (
    role: Pick<Role, "name" | "code">,
): Promise<Role> => {
    const created = await prisma.roles.create({
        data: {
            name: role.name,
            code: role.code,
        },
        include: withPermissions,
    });

    return toRole(created);
};

export const updateRole = async (
    role: Pick<Role, "id" | "name">,
): Promise<Role> => {
    const updated = await prisma.roles.update({
        where: { id: role.id },
        data: { name: role.name },
        include: withPermissions,
    });

    return toRole(updated);
};

export const deleteRole = async (id: number): Promise<void> => {
    await prisma.roles.delete({ where: { id } });
};
