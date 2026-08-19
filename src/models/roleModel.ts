import prisma from "../config/prisma";
import type { Prisma } from "../generated/prisma";
import { createModel } from "./base/modelFactory";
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
    include: {
        rolePermissions: { select: rolePermissionWithPermissionSelect },
    },
} satisfies Prisma.RolesDefaultArgs;

type RoleRow = Prisma.RolesGetPayload<typeof withPermissions>;

const toRole = ({ rolePermissions, ...role }: RoleRow): Role => ({
    ...role,
    permissions: toPermissionsWithRolePermissionId(rolePermissions),
});

const base = createModel({
    delegate: prisma.roles,
    args: withPermissions,
    toEntity: toRole,
    createFields: ["name", "code"],
    updateFields: ["name"],
});

export const roleModel = {
    ...base,
    getByCode: (code: string): Promise<Role | null> =>
        base.findOne({ code } satisfies Prisma.RolesWhereInput),
};
