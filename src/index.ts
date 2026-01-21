import bodyParser from "body-parser";
import cors from "cors";
import { config } from "dotenv";
import express from "express";
import session from "express-session";
import path from "path";
import { initDb } from "./config/database";
import authRoutes from "./routes/authRoutes";
import ingredientRoutes from "./routes/ingredientRoutes";
import loginAttemptRoutes from "./routes/loginAttemptRoutes";
import oauthRoutes from "./routes/oauthRoutes";
import permissionRoutes from "./routes/permissionRoutes";
import recipeRoutes from "./routes/recipeRoutes";
import rolePermissionRoutes from "./routes/rolePermissionRoutes";
import roleRoutes from "./routes/roleRoutes";
import tagRoutes from "./routes/tagRoutes";
import userDeviceRoutes from "./routes/userDeviceRoutes";
import userProfileRoutes from "./routes/userProfileRoutes";
import userRolesRoutes from "./routes/userRolesRoutes";
import userRoutes from "./routes/userRoutes";

config();
const app = express();

app.set("trust proxy", true);

// CORS configuration - Must be first to handle preflight OPTIONS requests
const allowedOrigins = process.env.ORIGINS?.split(",").map(o => o.trim()) || [];

console.log("Allowed CORS origins:", allowedOrigins);

app.use(
    cors({
        origin: (origin, callback) => {
            // Allow requests with no origin (mobile apps, Postman, etc.)
            console.log(`CORS request from origin: ${origin}`);
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                console.error(`CORS blocked origin: ${origin}`);
                callback(new Error(`Not allowed by CORS: ${origin}`));
            }
        },
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        allowedHeaders: ["Content-Type", "Authorization", "Origin", "Accept"],
        credentials: false, // Not using session cookies, only JWT tokens
        preflightContinue: false,
        optionsSuccessStatus: 204,
    })
);

// Body parsers
app.use(bodyParser.json({ limit: "20mb" }));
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
    })
);

// app.use(attachUser);
initDb();

// updateDb(`ALTER TABLE Users DROP COLUMN refreshToken ;`);

app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// Debug endpoint to check headers (remove in production or protect with auth)
app.get("/api/debug/headers", (req, res) => {
    res.json({
        headers: req.headers,
        ip: req.ip,
        ips: req.ips,
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/oauth", oauthRoutes);
app.use("/api/role", roleRoutes);
app.use("/api/permission", permissionRoutes);
app.use("/api/user", userRoutes);
app.use("/api/profile", userProfileRoutes);
app.use("/api/recipe", recipeRoutes);
app.use("/api/ingredient", ingredientRoutes);
app.use("/api/tag", tagRoutes);
app.use("/api/user-role", userRolesRoutes);
app.use("/api/role-permission", rolePermissionRoutes);
app.use("/api/login-attempts", loginAttemptRoutes);
app.use("/api/user-devices", userDeviceRoutes);

const PORT = process.env.PORT;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
