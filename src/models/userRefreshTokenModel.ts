import prisma from "../config/prisma";
import type { UserRefreshTokens } from "../generated/prisma";
import { createModel } from "./base/modelFactory";

export type UserRefreshToken = UserRefreshTokens;

const base = createModel({
    delegate: prisma.userRefreshTokens,
    toEntity: (userRefreshToken: UserRefreshToken) => userRefreshToken,
    createFields: [
        "userId",
        "refreshTokenHash",
        "deviceId",
        "deviceInfo",
        "expiresAt",
    ],
    updateFields: [
        "userId",
        "refreshTokenHash",
        "deviceInfo",
        "lastUsed",
        "expiresAt",
    ],
});

export const userRefreshTokenModel = {
    ...base,

    getByHash: (refreshTokenHash: string): Promise<UserRefreshToken | null> =>
        base.findOne({ refreshTokenHash }),

    getByUserIdAndDeviceId: (
        userId: number,
        deviceId: string,
    ): Promise<UserRefreshToken | null> => base.findOne({ userId, deviceId }),

    getUnidentifiedIdsForDevice: async (
        userId: number,
        deviceInfo: string | null,
    ): Promise<number[]> => {
        const mostRecentlyUsedFirst = await prisma.userRefreshTokens.findMany({
            where: { userId, deviceInfo, deviceId: null },
            orderBy: [{ lastUsed: "desc" }, { id: "desc" }],
            select: { id: true },
        });

        return mostRecentlyUsedFirst.map((token) => token.id);
    },

    removeMany: async (ids: number[]): Promise<void> => {
        await prisma.userRefreshTokens.deleteMany({ where: { id: { in: ids } } });
    },

    removeByUserIdAndId: async (userId: number, id: number): Promise<void> => {
        await prisma.userRefreshTokens.deleteMany({ where: { id, userId } });
    },

    removeExpired: async (userId: number): Promise<void> => {
        await prisma.userRefreshTokens.deleteMany({
            where: { userId, expiresAt: { lt: new Date() } },
        });
    },

    claimSlot: async (
        id: number,
        refreshTokenHash: string,
        deviceInfo: string | null,
        expiresAt: Date,
    ): Promise<void> => {
        await prisma.userRefreshTokens.update({
            where: { id },
            data: {
                refreshTokenHash,
                deviceInfo,
                lastUsed: new Date(),
                expiresAt,
            },
        });
    },

    replaceHashIfUnchanged: async (
        id: number,
        supersededHash: string,
        nextHash: string,
        expiresAt: Date,
    ): Promise<boolean> => {
        const { count } = await prisma.userRefreshTokens.updateMany({
            where: { id, refreshTokenHash: supersededHash },
            data: {
                refreshTokenHash: nextHash,
                lastUsed: new Date(),
                expiresAt,
            },
        });

        return count === 1;
    },
};
