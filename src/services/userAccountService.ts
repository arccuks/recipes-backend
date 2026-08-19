import {
    createUser,
    getUserByUsername,
    setUserPasswordHash,
    User,
} from "../models/userModel";
import { hashPassword } from "./passwordService";

export interface UserRegistration {
    username: string;
    password: string;
    name?: string | null;
    surname?: string | null;
    email: string;
}

export interface OAuthUserRegistration {
    username: string;
    email: string;
    name?: string | null;
    surname?: string | null;
    oauthProvider: string;
    oauthUserId: string;
}

export const registerUser = async (
    registration: UserRegistration,
): Promise<User> =>
    createUser({
        username: registration.username,
        passwordHash: await hashPassword(registration.password),
        name: registration.name || "",
        surname: registration.surname || "",
        email: registration.email,
    });

export const registerOAuthUser = async (
    registration: OAuthUserRegistration,
): Promise<User> =>
    createUser({
        username: registration.username,
        passwordHash: null,
        name: registration.name || "",
        surname: registration.surname || "",
        email: registration.email,
        oauthProvider: registration.oauthProvider,
        oauthUserId: registration.oauthUserId,
    });

export const setPassword = async (
    userId: number,
    newPassword: string,
): Promise<User> =>
    setUserPasswordHash(userId, await hashPassword(newPassword));

export const resetPasswordByUsername = async (
    username: string,
    newPassword: string,
): Promise<User | null> => {
    const user = await getUserByUsername(username);

    if (!user) {
        return null;
    }

    return setPassword(user.id, newPassword);
};
