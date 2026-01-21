import { dbPromise } from "../config/database";
import { Tables } from "../enums/Tables";
import { create, getAll, getById, remove, update } from "./baseModel";

export interface Permission {
    id: number;
    name: string;
    code: string;
}

export const getPermissionById = async (
    id: number
): Promise<Permission | undefined> => {
    return await getById<Permission>(Tables.Permissions, id);
};

export const getPermissionByCode = async (
    code: string
): Promise<Permission | undefined> => {
    const db = await dbPromise;
    return db.get<Permission>(
        `SELECT * FROM ${Tables.Permissions} WHERE code = ?`,
        [code]
    );
};

export const getPermissions = async (): Promise<Permission[]> => {
    return await getAll<Permission>(Tables.Permissions);
};

export const createPermission = async (
    permission: Permission
): Promise<Permission | undefined> => {
    await create<Permission>(Tables.Permissions, permission, ["name", "code"]);
    return await getPermissionByCode(permission.code);
};

export const updatePermission = async (
    permission: Permission
): Promise<Permission | undefined> => {
    await update<Permission>(Tables.Permissions, permission, "id", ["name"]);
    return await getPermissionById(permission.id);
};

export const deletePermission = async (id: number): Promise<void> => {
    await remove(Tables.Permissions, id);
};
