import { getRoleByCode } from "../models/roleModel";
import { createUserRole } from "../models/userRoleModel";
import { OAUTH_DEFAULT_ROLE_CODES } from "../enums/OAuthConsts";

export const assignDefaultRole = async (userId: number): Promise<void> => {
    for (const roleCode of OAUTH_DEFAULT_ROLE_CODES) {
        try {
            const role = await getRoleByCode(roleCode);
            if (role) {
                await createUserRole({ userId, roleId: role.id });
                return;
            }
        } catch {
            continue;
        }
    }
};
