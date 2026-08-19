import bodyParser from "body-parser";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import session from "express-session";
import path from "path";
import authRoutes from "./routes/authRoutes";
import ingredientRoutes from "./routes/ingredientRoutes";
import loginAttemptRoutes from "./routes/loginAttemptRoutes";
import oauthRoutes from "./routes/oauthRoutes";
import permissionRoutes from "./routes/permissionRoutes";
import priceComparisonRoutes from "./routes/priceComparisonRoutes";
import recipeRoutes from "./routes/recipeRoutes";
import rolePermissionRoutes from "./routes/rolePermissionRoutes";
import roleRoutes from "./routes/roleRoutes";
import tagRoutes from "./routes/tagRoutes";
import userDeviceRoutes from "./routes/userDeviceRoutes";
import userProfileRoutes from "./routes/userProfileRoutes";
import userRolesRoutes from "./routes/userRolesRoutes";
import userRoutes from "./routes/userRoutes";
import { missingOAuthEnv } from "./services/configService";

dotenv.config();

const app = express();

app.set("trust proxy", true);

// CORS configuration - Must be first to handle preflight OPTIONS requests
const allowedOrigins =
    process.env.ORIGINS?.split(",").map((o) => o.trim()) || [];

console.log("Allowed CORS origins:", allowedOrigins);

const missingOAuth = missingOAuthEnv();

if (missingOAuth.length > 0) {
    console.error("OAuth is not configured, missing env:", missingOAuth.join(", "));
}

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                console.error(`CORS blocked origin: ${origin}`);
                callback(null, false);
            }
        },
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        allowedHeaders: ["Content-Type", "Authorization", "Origin", "Accept"],
        credentials: false, // Not using session cookies, only JWT tokens
        preflightContinue: false,
        optionsSuccessStatus: 204,
    }),
);

// Body parsers
app.use(bodyParser.json({ limit: "50mb" }));
app.use(express.json());

// Session configuration (mainly for OAuth flow, not for primary auth)
app.use(
    session({
        secret: process.env.SESSION_SECRET || "your-super-secret-session-key",
        resave: false,
        saveUninitialized: false,
        cookie: {
            secure: process.env.NODE_ENV === "production",
            httpOnly: true,
            maxAge: 24 * 60 * 60 * 1000, // 24 hours
            sameSite: "lax",
        },
        name: "recipe-session",
    }),
);

const UPLOAD_CACHE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

app.use(
    "/uploads",
    express.static(path.join(import.meta.dirname, "../uploads"), {
        maxAge: UPLOAD_CACHE_MAX_AGE_MS,
        immutable: true,
    }),
);

app.use("/api/auth", authRoutes);
app.use("/api/oauth", oauthRoutes);
app.use("/api/role", roleRoutes);
app.use("/api/permission", permissionRoutes);
app.use("/api/user", userRoutes);
app.use("/api/profile", userProfileRoutes);
app.use("/api/recipe", recipeRoutes);
app.use("/api/ingredient", ingredientRoutes);
app.use("/api/price-comparison", priceComparisonRoutes);
app.use("/api/tag", tagRoutes);
app.use("/api/user-role", userRolesRoutes);
app.use("/api/role-permission", rolePermissionRoutes);
app.use("/api/login-attempts", loginAttemptRoutes);
app.use("/api/user-devices", userDeviceRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
});

const PORT = process.env.PORT;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
