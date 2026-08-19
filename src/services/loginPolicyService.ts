import { User, userModel } from "../models/userModel";
import { MAX_LOGIN_ATTEMPTS } from "./configService";

export const isBlocked = (user: User): boolean =>
    (user.loginAttempts || 0) >= MAX_LOGIN_ATTEMPTS;

export const registerFailedLogin = async (user: User): Promise<void> => {
    await userModel.update({
        id: user.id,
        loginAttempts: (user.loginAttempts || 0) + 1,
    });
};

export const clearLoginAttempts = async (user: User): Promise<void> => {
    await userModel.update({ id: user.id, loginAttempts: 0 });
};
