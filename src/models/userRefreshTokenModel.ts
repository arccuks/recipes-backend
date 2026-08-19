import prisma from "../config/prisma";
import type { UserRefreshTokens } from "../generated/prisma";

export type UserRefreshToken = UserRefreshTokens;

export interface UserRefreshTokenCreate {
    userId: number;
    refreshTokenHash: string;
    deviceId: string | null;
    deviceInfo: string | null;
    expiresAt: Date;
}

export const getUserRefreshTokenById = async (
    id: number,
): Promise<UserRefreshToken | null> => {
    return prisma.userRefreshTokens.findUnique({ where: { id } });
};

export const getUserRefreshTokens = async (): Promise<UserRefreshToken[]> => {
    return prisma.userRefreshTokens.findMany();
};

export const createUserRefreshToken = async (
    userRefreshToken: UserRefreshTokenCreate,
): Promise<UserRefreshToken> => {
    return prisma.userRefreshTokens.create({
        data: {
            userId: userRefreshToken.userId,
            refreshTokenHash: userRefreshToken.refreshTokenHash,
            deviceId: userRefreshToken.deviceId,
            deviceInfo: userRefreshToken.deviceInfo,
            expiresAt: userRefreshToken.expiresAt,
        },
    });
};

export const updateUserRefreshToken = async (
    userRefreshToken: UserRefreshToken,
): Promise<UserRefreshToken> => {
    return prisma.userRefreshTokens.update({
        where: { id: userRefreshToken.id },
        data: {
            userId: userRefreshToken.userId,
            refreshTokenHash: userRefreshToken.refreshTokenHash,
            deviceInfo: userRefreshToken.deviceInfo,
            lastUsed: userRefreshToken.lastUsed,
            expiresAt: userRefreshToken.expiresAt,
        },
    });
};

export const deleteUserRefreshToken = async (id: number): Promise<void> => {
    await prisma.userRefreshTokens.delete({ where: { id } });
};

export const deleteUserRefreshTokenByUserIdAndId = async (
    userId: number,
    id: number,
): Promise<void> => {
    await prisma.userRefreshTokens.deleteMany({
        where: { id, userId },
    });
};

export const getUserRefreshTokenByUserId = async (
    userId: number,
): Promise<UserRefreshToken[]> => {
    return prisma.userRefreshTokens.findMany({ where: { userId } });
};

export const getUserRefreshTokenByHash = async (
    hash: string,
): Promise<UserRefreshToken | null> => {
    return prisma.userRefreshTokens.findFirst({
        where: { refreshTokenHash: hash },
    });
};

export const deleteExpiredUserRefreshTokens = async (
    userId: number,
): Promise<void> => {
    await prisma.userRefreshTokens.deleteMany({
        where: { userId, expiresAt: { lt: new Date() } },
    });
};

export const getUserRefreshTokenByUserIdAndDeviceId = async (
    userId: number,
    deviceId: string,
): Promise<UserRefreshToken | null> => {
    return prisma.userRefreshTokens.findFirst({
        where: { userId, deviceId },
    });
};

export const getUnidentifiedUserRefreshTokenIdsForDevice = async (
    userId: number,
    deviceInfo: string | null,
): Promise<number[]> => {
    const mostRecentlyUsedFirst = await prisma.userRefreshTokens.findMany({
        where: { userId, deviceInfo, deviceId: null },
        orderBy: [{ lastUsed: "desc" }, { id: "desc" }],
        select: { id: true },
    });

    return mostRecentlyUsedFirst.map((token) => token.id);
};

export const deleteUserRefreshTokens = async (ids: number[]): Promise<void> => {
    await prisma.userRefreshTokens.deleteMany({ where: { id: { in: ids } } });
};

export const updateUserRefreshTokenHashIfUnchanged = async (
    id: number,
    supersededHash: string,
    nextHash: string,
    expiresAt: Date,
): Promise<boolean> => {
    const { count } = await prisma.userRefreshTokens.updateMany({
        where: { id, refreshTokenHash: supersededHash },
        data: { refreshTokenHash: nextHash, lastUsed: new Date(), expiresAt },
    });

    return count === 1;
};

export const claimUserRefreshTokenSlot = async (
    id: number,
    refreshTokenHash: string,
    deviceInfo: string | null,
    expiresAt: Date,
): Promise<void> => {
    await prisma.userRefreshTokens.update({
        where: { id },
        data: { refreshTokenHash, deviceInfo, lastUsed: new Date(), expiresAt },
    });
};
