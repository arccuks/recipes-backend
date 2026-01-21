import { open } from "sqlite";
import sqlite3 from "sqlite3";

export const dbPromise = open({
    filename: "./db/recipes2.sqlite",
    driver: sqlite3.Database,
});

export const updateDb = async (sql: string): Promise<void> => {
    try {
        const db = await dbPromise;
        await db.exec(sql);
    } catch (error) {
        // console.log(error);
    }
};

export const initDb = async (): Promise<void> => {
    const db = await dbPromise;
    await db.exec(`
        CREATE TABLE IF NOT EXISTS Users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            surname TEXT,
            username TEXT UNIQUE,
            password TEXT,
            email TEXT UNIQUE,            
            loginAttempts INTEGER DEFAULT 0,
            oauthProvider TEXT,
            oauthUserId TEXT
        );

        CREATE TABLE IF NOT EXISTS UserRoles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER,
            roleId INTEGER  
        );

        CREATE TABLE IF NOT EXISTS Roles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            code TEXT UNIQUE
        );

        CREATE TABLE IF NOT EXISTS RolePermissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            permissionId INTEGER NOT NULL,
            roleId INTEGER NOT NULL,
            CONSTRAINT "FK_RolePermissions_PermissionId" FOREIGN KEY ("PermissionId") REFERENCES "Permissions" ("Id") ON DELETE CASCADE,
            CONSTRAINT "FK_RolePermissions_RoleId" FOREIGN KEY ("RoleId") REFERENCES "Roles" ("Id") ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS Permissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            code TEXT
        );

        CREATE TABLE IF NOT EXISTS Recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            duration INTEGER NOT NULL DEFAULT 0,
            portion INTEGER NOT NULL DEFAULT 0,
            imagePath TEXT
        );

        CREATE TABLE IF NOT EXISTS Ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS RecipeIngredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipeId INTEGER,
            ingredientId INTEGER,
            amount REAL NOT NULL,
            uom TEXT NOT NULL DEFAULT '',
            CONSTRAINT "FK_RecipeIngredients_Ingredients_IngredientId" FOREIGN KEY ("IngredientId") REFERENCES "Ingredients" ("Id") ON DELETE CASCADE,
            CONSTRAINT "FK_RecipeIngredients_Recipes_RecipeId" FOREIGN KEY ("RecipeId") REFERENCES "Recipes" ("Id") ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS Tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS RecipeTags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipeId INTEGER,
            tagId INTEGER,
            CONSTRAINT "FK_RecipeTags_Recipes_RecipeId" FOREIGN KEY ("RecipeId") REFERENCES "Recipes" ("Id") ON DELETE CASCADE,
            CONSTRAINT "FK_RecipeTags_Tags_TagId" FOREIGN KEY ("TagId") REFERENCES "Tags" ("Id") ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS LoginAttempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ip TEXT,
            username TEXT,
            attemptTime INTEGER, -- store as Unix timestamp
            success INTEGER -- 0 = fail, 1 = success
        );

        CREATE TABLE IF NOT EXISTS UserRefreshTokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER NOT NULL,
            refreshTokenHash TEXT NOT NULL,
            deviceInfo TEXT,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            lastUsed DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    updateDb("ALTER TABLE Users ADD COLUMN oauthProvider TEXT;");
    updateDb("ALTER TABLE Users ADD COLUMN oauthUserId TEXT;");
};
