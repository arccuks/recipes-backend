import prisma from "../config/prisma";
import type { Permissions, Prisma } from "../generated/prisma";
import { createModel } from "./base/modelFactory";

export type Permission = Permissions;

const base = createModel({
    delegate: prisma.permissions,
    toEntity: (permission: Permission) => permission,
    createFields: ["name", "code"],
    updateFields: ["name"],
});

export const permissionModel = {
    ...base,
    getByCode: (code: string): Promise<Permission | null> =>
        base.findOne({ code } satisfies Prisma.PermissionsWhereInput),
};
