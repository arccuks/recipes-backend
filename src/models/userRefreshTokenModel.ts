import prisma from "../config/prisma";
import type { UserRefreshTokens } from "../generated/prisma";

export type UserRefreshToken = UserRefreshTokens;

export interface UserRefreshTokenCreate {
    userId: number;
    refreshTokenHash: string;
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

export const getUserRefreshTokenByUserIdAndDeviceInfo = async (
    refreshToken: Pick<UserRefreshToken, "userId" | "deviceInfo">,
): Promise<UserRefreshToken | null> => {
    return prisma.userRefreshTokens.findFirst({
        where: {
            userId: refreshToken.userId,
            deviceInfo: refreshToken.deviceInfo,
        },
    });
};
