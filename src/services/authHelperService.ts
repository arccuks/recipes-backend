import bcrypt from "bcryptjs";
import { IncomingHttpHeaders } from "http";
import { UAParser } from "ua-parser-js";
import { dbPromise } from "../config/database";
import { Tables } from "../enums/Tables";
import { updateUser, User } from "../models/userModel";

const MAX_ATTEMPTS = parseInt(process.env.LOGIN_REATTEMPT_COUNT || "3");

export const isBlocked = (user: User): boolean => {
    return checkBlockedUser(user, MAX_ATTEMPTS);
};

export const checkBlockedByIp = async (
    ip: string,
    timeoutSeconds: number,
    maxAttempts: number
): Promise<boolean> => {
    const db = await dbPromise;
    const sinceTime = Date.now() - timeoutSeconds * 1000;

    const result = await db.get(
        `SELECT COUNT(*) as count FROM ${Tables.LoginAttempts}
         WHERE attemptTime > ? AND success = 0 AND ip = ?`,
        [sinceTime, ip]
    );

    return result.count >= maxAttempts;
};

export const unblockUser = async (user: User) => {
    user.loginAttempts = 0;
    await updateUser(user);
};

export const checkBlockedUser = (user: User, maxAttempts: number): boolean => {
    return user.loginAttempts >= maxAttempts;
};

export const hashToken = async (token: string) => {
    return await bcrypt.hash(token, 10);
};

export const verifyTokenHash = async (token: string, hash: string) => {
    return await bcrypt.compare(token, hash);
};

export const getUserAgent = (headers: IncomingHttpHeaders) => {
    // Check multiple possible header names (proxies may use different names)
    const userAgent =
        headers["user-agent"] ||
        headers["x-forwarded-user-agent"] ||
        headers["x-original-user-agent"];

    if (!userAgent) {
        console.warn("No User-Agent header found in request");
        return null;
    }

    const parser = new UAParser();
    parser.setUA(userAgent as string);
    return parser.getResult();
};

export const extractDeviceInfo = (headers: IncomingHttpHeaders) => {
    const userAgent = getUserAgent(headers);

    if (!userAgent) {
        return "Unknown device";
    }

    const osName = userAgent.os.name || "Unknown OS";
    const osVersion = userAgent.os.version || "";
    const browser = userAgent.browser.name || "";
    const browserVersion = userAgent.browser.version || "";

    // Include browser info for better device identification
    return `${osName} ${osVersion} - ${browser} ${browserVersion}`.trim();
};
