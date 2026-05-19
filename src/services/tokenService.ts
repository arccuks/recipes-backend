import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { User } from "../models/userModel";
import {
    createUserRefreshToken,
    getUserRefreshTokenByUserIdAndDeviceInfo,
    updateUserRefreshToken,
    UserRefreshToken,
} from "../models/userRefreshTokenModel";
import { hashRefreshToken } from "./authHelperService";
import {
    ACCESS_TOKEN_SECRET,
    ACCESS_TOKEN_SECRET_EXPIRES_IN,
    parseDurationToMs,
    REFRESH_TOKEN_EXPIRES_IN,
} from "./configService";

export const generateAccessToken = (user: User): string => {
    return jwt.sign(
        {
            userId: user.id,
            username: user.username,
            roles: user.roles?.map((role) => role.code),
            permissions: user.roles?.flatMap((role) =>
                role.permissions?.map((permission) => permission.code)
            ),
        },
        ACCESS_TOKEN_SECRET,
        { expiresIn: ACCESS_TOKEN_SECRET_EXPIRES_IN }
    );
};

export const generateRefreshToken = (): string => {
    return uuidv4();
};

export const generateUserTokens = async (
    user: User,
    deviceInfo: string,
): Promise<{ token: string; refreshToken: string }> => {
    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken();
    const hashedToken = hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + parseDurationToMs(REFRESH_TOKEN_EXPIRES_IN));

    const tokenModel = {
        userId: user.id,
        createdAt: new Date(),
        lastUsed: new Date(),
        refreshTokenHash: hashedToken,
        deviceInfo,
        expiresAt,
    } as UserRefreshToken;

    const existingToken = await getUserRefreshTokenByUserIdAndDeviceInfo(tokenModel);

    if (existingToken) {
        existingToken.refreshTokenHash = hashedToken;
        existingToken.lastUsed = new Date();
        existingToken.expiresAt = expiresAt;
        await updateUserRefreshToken(existingToken);
    } else {
        await createUserRefreshToken(tokenModel);
    }

    return { token, refreshToken };
};
