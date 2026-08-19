import dotenv from "dotenv";

dotenv.config();

const parseDuration = (duration: string): { value: number; unit: string } => {
    const unit = duration.slice(-1);
    const value = parseInt(duration.slice(0, -1), 10);
    return { value, unit };
};

export const parseDurationToMs = (duration: string): number => {
    const { value, unit } = parseDuration(duration);
    switch (unit) {
        case "d":
            return value * 24 * 60 * 60 * 1000;
        case "h":
            return value * 60 * 60 * 1000;
        case "m":
            return value * 60 * 1000;
        case "s":
            return value * 1000;
        default:
            return parseInt(duration, 10);
    }
};

export const parseDurationToSeconds = (duration: string): number => {
    return Math.floor(parseDurationToMs(duration) / 1000);
};

export const ACCESS_TOKEN_SECRET =
    process.env.ACCESS_TOKEN_SECRET || "your_access_secret";

export const ACCESS_TOKEN_SECRET_EXPIRES_IN: number =
    parseDurationToSeconds(process.env.ACCESS_TOKEN_SECRET_EXPIRES_IN || "15m");

export const REFRESH_TOKEN_EXPIRES_IN: string =
    process.env.REFRESH_TOKEN_SECRET_EXPIRES_IN || "31d";

const stripTrailingSlashes = (url: string): string => url.replace(/\/+$/, "");

const REQUIRED_OAUTH_ENV = [
    "NEXTBYTE_AUTH_URL",
    "NEXTBYTE_CLIENT_ID",
    "NEXTBYTE_CLIENT_SECRET",
    "NEXTBYTE_REDIRECT_URI",
    "FRONTEND_URL",
] as const;

export const missingOAuthEnv = (): string[] =>
    REQUIRED_OAUTH_ENV.filter((name) => !process.env[name]?.trim());

export const oauthConfig = {
    authServerUrl: stripTrailingSlashes(process.env.NEXTBYTE_AUTH_URL ?? ""),
    clientId: process.env.NEXTBYTE_CLIENT_ID!,
    clientSecret: process.env.NEXTBYTE_CLIENT_SECRET!,
    redirectUri: process.env.NEXTBYTE_REDIRECT_URI!,
    frontendUrl: stripTrailingSlashes(process.env.FRONTEND_URL ?? ""),
};

export const MAX_REFRESH_TOKENS_PER_DEVICE: number = parseInt(
    process.env.MAX_REFRESH_TOKENS_PER_DEVICE || "5",
    10,
);

export const REFRESH_TOKEN_ROTATION_GRACE_MS = 30_000;

export const PASSWORD_HASH_ROUNDS = 10;

export const MAX_LOGIN_ATTEMPTS: number = parseInt(
    process.env.LOGIN_REATTEMPT_COUNT || "3",
    10,
);
