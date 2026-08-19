import crypto from "crypto";
import { IncomingHttpHeaders } from "http";
import { UAParser } from "ua-parser-js";

export const hashRefreshToken = (token: string): string => {
    return crypto.createHash("sha256").update(token).digest("hex");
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
