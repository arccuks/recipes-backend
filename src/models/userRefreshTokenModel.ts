import { dbPromise } from "../config/database";
import { Tables } from "../enums/Tables";
import { create, getAll, getById, remove, update } from "./baseModel";

export interface UserRefreshToken {
    id: number;
    userId: number;
    refreshTokenHash: string;
    deviceInfo: string;
    createdAt: Date;
    lastUsed: Date;
}

export const getUserRefreshTokenById = async (
    id: number
): Promise<UserRefreshToken | undefined> => {
    return await getById<UserRefreshToken>(Tables.UserRefreshTokens, id);
};

export const getUserRefreshTokens = async (): Promise<UserRefreshToken[]> => {
    return await getAll<UserRefreshToken>(Tables.UserRefreshTokens);
};

export const createUserRefreshToken = async (
    userRefreshToken: UserRefreshToken
): Promise<UserRefreshToken | undefined> => {
    const id = await create<UserRefreshToken>(
        Tables.UserRefreshTokens,
        userRefreshToken,
        [
            "id",
            "userId",
            "refreshTokenHash",
            "deviceInfo",
            "createdAt",
            "lastUsed",
        ]
    );
    return await getUserRefreshTokenById(id);
};

export const updateUserRefreshToken = async (
    userRefreshToken: UserRefreshToken
): Promise<UserRefreshToken | undefined> => {
    await update<UserRefreshToken>(
        Tables.UserRefreshTokens,
        userRefreshToken,
        "id",
        ["userId", "refreshTokenHash", "deviceInfo", "createdAt", "lastUsed"]
    );

    return await getUserRefreshTokenById(userRefreshToken.id);
};

export const deleteUserRefreshToken = async (
    id: number | string
): Promise<void> => {
    await remove(Tables.UserRefreshTokens, id);
};

export const deleteUserRefreshTokenByUserIdAndId = async (
    userId: number,
    id: number | string
): Promise<void> => {
    const db = await dbPromise;
    await db.run(
        `DELETE FROM ${Tables.UserRefreshTokens} WHERE id = ? and userId = ?`,
        [id, userId]
    );
};

export const getUserRefreshTokenByUserId = async (userId: number) => {
    const db = await dbPromise;
    const userRefreshTOken = await db.all<UserRefreshToken[]>(
        `SELECT * FROM ${Tables.UserRefreshTokens} WHERE userId = ?`,
        [userId]
    );

    if (!userRefreshTOken) {
        return null;
    }

    return userRefreshTOken;
};

export const getUserRefreshTokenByUserIdAndDeviceInfo = async (
    refreshToken: UserRefreshToken
) => {
    const db = await dbPromise;
    const userRefreshTOken = await db.get<UserRefreshToken>(
        `SELECT * FROM ${Tables.UserRefreshTokens} WHERE userId = ? AND deviceInfo = ?`,
        [refreshToken.userId, refreshToken.deviceInfo]
    );

    if (!userRefreshTOken) {
        return null;
    }

    return userRefreshTOken;
};
