import { dbPromise } from "../config/database";
import { Tables } from "../enums/Tables";
import { create, getAll, getById, remove, update } from "./baseModel";

export interface LoginAttempt extends LoginAttemptCreateModel {
    id: number;
}

export interface LoginAttemptCreateModel {
    ip?: string;
    username: string;
    attemptTime: number;
    success: number;
}

export const getLoginAttemptById = async (
    id: number
): Promise<LoginAttempt | undefined> => {
    return getById<LoginAttempt>(Tables.LoginAttempts, id);
};

export const getLoginAttempts = async (): Promise<LoginAttempt[]> => {
    const loginAttempts = await getAll<LoginAttempt>(Tables.LoginAttempts);
    return loginAttempts.sort((a, b) => b.attemptTime - a.attemptTime);
};

export const createLoginAttempt = async (
    loginAttempt: LoginAttemptCreateModel
): Promise<LoginAttempt | undefined> => {
    const id = await create<LoginAttemptCreateModel>(
        Tables.LoginAttempts,
        loginAttempt,
        ["id", "ip", "username", "attemptTime", "success"]
    );
    return await getLoginAttemptById(id);
};

export const updateLoginAttempt = async (
    loginAttempt: LoginAttempt
): Promise<LoginAttempt | undefined> => {
    await update<LoginAttempt>(Tables.LoginAttempts, loginAttempt, "id", [
        "ip",
        "username",
        "attemptTime",
        "success",
    ]);

    return await getLoginAttemptById(loginAttempt.id);
};

export const deleteLoginAttempt = async (id: number): Promise<void> => {
    await remove(Tables.LoginAttempts, id);
};

export const checkBlocked = async (
    ip: string,
    username: string,
    timeoutSeconds: number,
    maxAttempts: number
): Promise<boolean> => {
    const db = await dbPromise;
    const sinceTime = Date.now() - timeoutSeconds * 1000;

    const result = await db.get(
        `SELECT COUNT(*) as count FROM ${Tables.LoginAttempts} 
             WHERE attemptTime > ? 
             AND success = 0 
             AND (ip = ? OR username = ?)`,
        [sinceTime, ip, username]
    );

    return result.count >= maxAttempts;
};
