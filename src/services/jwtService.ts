import jwt from "jsonwebtoken";
import { User } from "../models/userModel";
import {
    ACCESS_TOKEN_SECRET,
    ACCESS_TOKEN_SECRET_EXPIRES_IN,
    REFRESH_TOKEN_SECRET,
    REFRESH_TOKEN_SECRET_EXPIRES_IN,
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

export const generateRefreshToken = (user: User): string => {
    return jwt.sign(
        {
            userId: user.id,
            username: user.username,
            // roles: user.roles?.map((role) => role.code),
            // permissions: user.roles?.flatMap((role) =>
            //     role.permissions?.map((permission) => permission.code)
            // ),
        },
        REFRESH_TOKEN_SECRET,
        { expiresIn: REFRESH_TOKEN_SECRET_EXPIRES_IN }
    );
};
