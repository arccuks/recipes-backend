import { dbPromise } from "../config/database";
import { Tables } from "../enums/Tables";
import { create, remove } from "./baseModel";
import { Role } from "./roleModel";
import { getRolePermissionsByRoleId } from "./rolePermissions";

export interface UserRole {
    id: number;
    userId: number;
    roleId: number;
}

export const createUserRole = async (userRole: UserRole): Promise<void> => {
    await create<UserRole>(Tables.UserRoles, userRole, ["userId", "roleId"]);
};

export const deleteUserRole = async (userRole: UserRole): Promise<void> => {
    await remove(Tables.UserRoles, userRole.id);
};

export const getUserRolesByUserId = async (userId: number): Promise<Role[]> => {
    const db = await dbPromise;
    const roles = await db.all<Role[]>(
        `SELECT r.id, r.name, r.code, ur.id as userRoleId
         FROM ${Tables.Roles} r
         JOIN ${Tables.UserRoles} ur ON r.id = ur.roleId
         WHERE ur.userId = ?`,
        [userId]
    );

    for (const role of roles) {
        role.permissions = await getRolePermissionsByRoleId(role.id);
    }

    return roles;
};
