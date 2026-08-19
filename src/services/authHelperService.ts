import bcrypt from "bcryptjs";
import crypto from "crypto";
import { IncomingHttpHeaders } from "http";
import { UAParser } from "ua-parser-js";
import prisma from "../config/prisma";
import { updateUser, User } from "../models/userModel";

const MAX_ATTEMPTS = parseInt(process.env.LOGIN_REATTEMPT_COUNT || "3");

export const isBlocked = (user: User): boolean => {
    return checkBlockedUser(user, MAX_ATTEMPTS);
};

export const checkBlockedByIp = async (
    ip: string,
    timeoutSeconds: number,
    maxAttempts: number,
): Promise<boolean> => {
    const sinceTime = Date.now() - timeoutSeconds * 1000;

    const count = await prisma.loginAttempts.count({
        where: {
            attemptTime: { gt: sinceTime },
            success: false,
            ip: ip,
        },
    });

    return count >= maxAttempts;
};

export const unblockUser = async (user: User) => {
    user.loginAttempts = 0;
    await updateUser(user);
};

export const checkBlockedUser = (user: User, maxAttempts: number): boolean => {
    return (user.loginAttempts || 0) >= maxAttempts;
};

export const hashToken = async (token: string) => {
    return await bcrypt.hash(token, 10);
};


export const hashRefreshToken = (token: string): string => {
    return crypto.createHash("sha256").update(token).digest("hex");
};

export const verifyTokenHash = async (token: string, hash: string) => {
    return await bcrypt.compare(token, hash);
};

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const readDeviceId = (value: unknown): string | null => {
    if (typeof value !== "string") {
        return null;
    }

    const candidate = value.trim().toLowerCase();

    if (!UUID_PATTERN.test(candidate)) {
        if (candidate.length > 0) {
            console.warn("Ignoring malformed deviceId on an auth request");
        }
        return null;
    }

    return candidate;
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

    return `${osName} ${osVersion} - ${browser}`.trim();
};
