import dotenv from "dotenv";

dotenv.config();

export const ACCESS_TOKEN_SECRET =
    process.env.ACCESS_TOKEN_SECRET || "your_access_secret";

export const REFRESH_TOKEN_SECRET =
    process.env.REFRESH_TOKEN_SECRET || "your_access_secret";

export const ACCESS_TOKEN_SECRET_EXPIRES_IN: any =
    process.env.ACCESS_TOKEN_SECRET_EXPIRES_IN || "15m";

export const REFRESH_TOKEN_SECRET_EXPIRES_IN: any =
    process.env.REFRESH_TOKEN_SECRET_EXPIRES_IN || "31d";
