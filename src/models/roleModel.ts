import { dbPromise } from "../config/database";
import { Tables } from "../enums/Tables";
import { create, getAll, getById, remove, update } from "./baseModel";
import { Permission } from "./permissionModel";
import { getRolePermissionsByRoleId } from "./rolePermissions";

export interface Role {
    id: number;
    name: string;
    code: string;
    permissions?: Permission[];
}

export const getRoleById = async (id: number): Promise<Role | undefined> => {
    const role = await getById<Role>(Tables.Roles, id);
    if (!role) throw new Error("Role not found");

    role.permissions = await getRolePermissionsByRoleId(role.id);
    return role;
};

export const getRoleByCode = async (
    code: string
): Promise<Role | undefined> => {
    const db = await dbPromise;
    return db.get<Role>(`SELECT * FROM ${Tables.Roles} WHERE code = ?`, [code]);
};

export const getRoles = async (): Promise<Role[]> => {
    const roles = await getAll<Role>(Tables.Roles);
    for (const role of roles) {
        role.permissions = await getRolePermissionsByRoleId(role.id);
    }
    return roles;
};

export const createRole = async (role: Role): Promise<Role | undefined> => {
    await create<Role>(Tables.Roles, role, ["name", "code"]);
    return getRoleByCode(role.code);
};

export const updateRole = async (role: Role): Promise<Role | undefined> => {
    await update<Role>(Tables.Roles, role, "id", ["name"]);
    return getRoleByCode(role.code);
};

export const deleteRole = async (id: number): Promise<void> => {
    await remove(Tables.Roles, id);
};
