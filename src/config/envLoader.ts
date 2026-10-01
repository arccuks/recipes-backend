import dotenv from "dotenv";
import fs from "fs";

// Load .env first
dotenv.config();

// If DB_MODE=LOCAL, load .env.local overrides (if exists)
const isLocal = process.env.DB_MODE === "LOCAL" && fs.existsSync(".env.local");

if (isLocal) {
    dotenv.config({ path: ".env.local", override: true });
}

const colorsEnabled = !process.env.NO_COLOR && process.env.TERM !== "dumb";

const paint = (codes: string, text: string): string =>
    colorsEnabled ? `\x1b[${codes}m${text}\x1b[0m` : text;

const logDbMode = (): void => {
    const label = isLocal ? " LOCAL DB " : " PRODUCTION DB ";
    const badge = isLocal ? paint("1;30;102", label) : paint("1;97;101", label);
    const target = `${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`;
    const source = isLocal ? ".env.local" : ".env";
    console.log(`${badge} ${paint(isLocal ? "32" : "31", target)} ${paint("90", `(${source})`)}`);
};

logDbMode();

export interface DbConfig {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    connectionLimit: number;
}

export const getDbConfig = (): DbConfig => {
    return {
        host: process.env.DB_HOST || "localhost",
        port: parseInt(process.env.DB_PORT || "3306"),
        user: process.env.DB_USER || "",
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME || "",
        connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || "5"),
    };
};

export const getDatabaseUrl = (): string => {
    const config = getDbConfig();
    return `mysql://${config.user}:${config.password}@${config.host}:${config.port}/${config.database}`;
};
