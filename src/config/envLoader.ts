import dotenv from "dotenv";
import fs from "fs";

// Load .env first
dotenv.config();

// If DB_MODE=LOCAL, load .env.local overrides (if exists)
if (process.env.DB_MODE === "LOCAL" && fs.existsSync(".env.local")) {
    dotenv.config({ path: ".env.local", override: true });
    console.log("Database: LOCAL (.env.local)");
} else {
    console.log("Database: PROD (.env)");
}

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
