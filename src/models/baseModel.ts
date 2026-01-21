// src/models/baseModel.ts
import { dbPromise } from "../config/database";

export const getById = async <T>(
    table: string,
    id: number
): Promise<T | undefined> => {
    const db = await dbPromise;
    return db.get<T>(`SELECT * FROM ${table} WHERE id = ?`, [id]);
};

export const getAll = async <T>(table: string): Promise<T[]> => {
    const db = await dbPromise;
    return db.all<T[]>(`SELECT * FROM ${table}`);
};

export const create = async <T>(
    table: string,
    entity: T,
    fields: string[]
): Promise<number> => {
    const db = await dbPromise;
    const placeholders = fields.map(() => "?").join(", ");
    const values = fields.map((field) => (entity as any)[field]);
    const result = await db.run(
        `INSERT INTO ${table} (${fields.join(", ")}) VALUES (${placeholders})`,
        values
    );

    return result.lastID!;
};

export const update = async <T>(
    table: string,
    entity: T,
    idField: string,
    fields: string[]
): Promise<void> => {
    const db = await dbPromise;
    const setClause = fields.map((field) => `${field} = ?`).join(", ");
    const values = fields.map((field) => (entity as any)[field]);
    values.push((entity as any)[idField]);
    await db.run(
        `UPDATE ${table} SET ${setClause} WHERE ${idField} = ?`,
        values
    );
};

export const remove = async (
    table: string,
    id: number | string
): Promise<void> => {
    const db = await dbPromise;
    await db.run(`DELETE FROM ${table} WHERE id = ?`, [id]);
};
