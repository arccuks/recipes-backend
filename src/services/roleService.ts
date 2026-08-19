import { roleModel } from "../models/roleModel";
import { userRoleModel } from "../models/userRoleModel";
import { OAUTH_DEFAULT_ROLE_CODES } from "../enums/OAuthConsts";

export const assignDefaultRole = async (userId: number): Promise<void> => {
    for (const roleCode of OAUTH_DEFAULT_ROLE_CODES) {
        try {
            const role = await roleModel.getByCode(roleCode);
            if (role) {
                await userRoleModel.create({ userId, roleId: role.id });
                return;
            }
        } catch {
            continue;
        }
    }
};
