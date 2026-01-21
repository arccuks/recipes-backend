import { dbPromise } from "../config/database";
import { Tables } from "../enums/Tables";
import { create, remove } from "./baseModel";
import { Permission } from "./permissionModel";

export interface RolePermission {
    id: number;
    roleId: number;
    permissionId: number;
}

export const createRolePermission = async (
    rolePermission: RolePermission
): Promise<void> => {
    await create<RolePermission>(Tables.RolePermissions, rolePermission, [
        "roleId",
        "permissionId",
    ]);
};

export const deleteRolePermissions = async (
    rolePermission: RolePermission
): Promise<void> => {
    await remove(Tables.RolePermissions, rolePermission.id);
};

export const getRolePermissionsByRoleId = async (
    roleId: number
): Promise<Permission[]> => {
    const db = await dbPromise;
    return db.all<Permission[]>(
        `SELECT p.id, p.name, p.code, rp.id as rolePermissionId
         FROM ${Tables.Permissions} p
         JOIN ${Tables.RolePermissions} rp ON p.id = rp.permissionId
         WHERE rp.roleId = ?`,
        [roleId]
    );
};
