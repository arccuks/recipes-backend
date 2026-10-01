import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { User, userModel } from "../models/userModel";
import { userRefreshTokenModel } from "../models/userRefreshTokenModel";
import { hashRefreshToken } from "./authHelperService";
import {
    ACCESS_TOKEN_SECRET,
    ACCESS_TOKEN_SECRET_EXPIRES_IN,
    MAX_REFRESH_TOKENS_PER_DEVICE,
    parseDurationToMs,
    REFRESH_TOKEN_EXPIRES_IN,
    REFRESH_TOKEN_ROTATION_GRACE_MS,
} from "./configService";

export interface UserTokens {
    token: string;
    refreshToken: string;
}

export type RefreshRejection =
    | "unknown_token"
    | "expired_token"
    | "missing_user";

export type RefreshOutcome =
    | ({ ok: true } & UserTokens)
    | { ok: false; reason: RefreshRejection };

interface GracedRotation extends UserTokens {
    graceEndsAt: number;
}

const rotationGrace = new Map<string, GracedRotation>();

setInterval(() => {
    const now = Date.now();
    for (const [supersededHash, rotation] of rotationGrace.entries()) {
        if (rotation.graceEndsAt < now) rotationGrace.delete(supersededHash);
    }
}, 60_000);

const rememberRotation = (supersededHash: string, tokens: UserTokens): void => {
    rotationGrace.set(supersededHash, {
        ...tokens,
        graceEndsAt: Date.now() + REFRESH_TOKEN_ROTATION_GRACE_MS,
    });
};

const gracedRotation = (supersededHash: string): UserTokens | null => {
    const rotation = rotationGrace.get(supersededHash);

    if (!rotation) {
        return null;
    }

    if (rotation.graceEndsAt < Date.now()) {
        rotationGrace.delete(supersededHash);
        return null;
    }

    return { token: rotation.token, refreshToken: rotation.refreshToken };
};

const capUnidentifiedSessionsForDevice = async (
    userId: number,
    deviceInfo: string,
): Promise<void> => {
    const mostRecentlyUsedFirst =
        await userRefreshTokenModel.getUnidentifiedIdsForDevice(
            userId,
            deviceInfo,
        );
    const surplus = mostRecentlyUsedFirst.slice(MAX_REFRESH_TOKENS_PER_DEVICE);

    if (surplus.length === 0) {
        return;
    }

    await userRefreshTokenModel.removeMany(surplus);
};

const refreshTokenExpiry = (): Date =>
    new Date(Date.now() + parseDurationToMs(REFRESH_TOKEN_EXPIRES_IN));

export const generateAccessToken = (user: User): string => {
    return jwt.sign(
        {
            userId: user.id,
            username: user.username,
            roles: user.roles?.map((role) => role.code),
            permissions: user.roles?.flatMap((role) =>
                role.permissions?.map((permission) => permission.code),
            ),
        },
        ACCESS_TOKEN_SECRET,
        { expiresIn: ACCESS_TOKEN_SECRET_EXPIRES_IN },
    );
};

export const generateRefreshToken = (): string => {
    return uuidv4();
};

export const generateUserTokens = async (
    user: User,
    deviceInfo: string,
    deviceId: string | null = null,
): Promise<UserTokens> => {
    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const expiresAt = refreshTokenExpiry();

    await userRefreshTokenModel.removeExpired(user.id);
    await userModel.updateLastActivity(user.id, {
        date: new Date(),
        device: deviceInfo,
    });

    const ownSlot = deviceId
        ? await userRefreshTokenModel.getByUserIdAndDeviceId(user.id, deviceId)
        : null;

    if (ownSlot) {
        await userRefreshTokenModel.update({
            id: ownSlot.id,
            refreshTokenHash,
            deviceInfo,
            lastUsed: new Date(),
            expiresAt,
        });

        return { token, refreshToken };
    }

    await userRefreshTokenModel.create({
        userId: user.id,
        refreshTokenHash,
        deviceId,
        deviceInfo,
        expiresAt,
    });

    if (!deviceId) {
        await capUnidentifiedSessionsForDevice(user.id, deviceInfo);
    }

    return { token, refreshToken };
};

const rotateSession = async (hash: string): Promise<RefreshOutcome> => {
    const alreadyRotated = gracedRotation(hash);

    if (alreadyRotated) {
        return { ok: true, ...alreadyRotated };
    }

    const userToken = await userRefreshTokenModel.getByHash(hash);

    if (!userToken) {
        return { ok: false, reason: "unknown_token" };
    }

    if (userToken.expiresAt < new Date()) {
        await userRefreshTokenModel.remove(userToken.id);
        return { ok: false, reason: "expired_token" };
    }

    const user = await userModel.getById(userToken.userId);

    if (!user) {
        return { ok: false, reason: "missing_user" };
    }

    const nextTokens = {
        token: generateAccessToken(user),
        refreshToken: generateRefreshToken(),
    };

    const won = await userRefreshTokenModel.updateIfHashMatches(hash, {
        id: userToken.id,
        refreshTokenHash: hashRefreshToken(nextTokens.refreshToken),
        lastUsed: new Date(),
        expiresAt: refreshTokenExpiry(),
    });

    if (!won) {
        const winnerTokens = gracedRotation(hash);

        return winnerTokens
            ? { ok: true, ...winnerTokens }
            : { ok: false, reason: "unknown_token" };
    }

    rememberRotation(hash, nextTokens);

    await userModel.updateLastActivity(user.id, {
        date: new Date(),
        device: userToken.deviceInfo,
    });

    return { ok: true, ...nextTokens };
};

const rotationsInFlight = new Map<string, Promise<RefreshOutcome>>();

export const refreshUserTokens = (
    refreshToken: string,
): Promise<RefreshOutcome> => {
    const hash = hashRefreshToken(refreshToken);
    const alreadyRunning = rotationsInFlight.get(hash);

    if (alreadyRunning) {
        return alreadyRunning;
    }

    const rotation = rotateSession(hash).finally(() =>
        rotationsInFlight.delete(hash),
    );

    rotationsInFlight.set(hash, rotation);

    return rotation;
};
