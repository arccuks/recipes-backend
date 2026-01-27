import prisma from "../config/prisma";
import type { LoginAttempts } from "../generated/prisma";

// Serialized type with number instead of bigint for JSON compatibility
export type LoginAttempt = Omit<LoginAttempts, "attemptTime"> & {
    attemptTime: number | null;
};

export interface LoginAttemptCreateModel {
    ip?: string;
    username: string;
    attemptTime: number;
    success: boolean;
}

// Convert BigInt fields to Number for JSON serialization
const serializeLoginAttempt = (attempt: LoginAttempts): LoginAttempt => ({
    ...attempt,
    attemptTime: attempt.attemptTime ? Number(attempt.attemptTime) : null,
});

export const getLoginAttemptById = async (
    id: number,
): Promise<LoginAttempt | null> => {
    const attempt = await prisma.loginAttempts.findUnique({ where: { id } });
    return attempt ? serializeLoginAttempt(attempt) : null;
};

export const getLoginAttempts = async (): Promise<LoginAttempt[]> => {
    const attempts = await prisma.loginAttempts.findMany({
        orderBy: { attemptTime: "desc" },
    });
    return attempts.map(serializeLoginAttempt);
};

export const createLoginAttempt = async (
    loginAttempt: LoginAttemptCreateModel,
): Promise<LoginAttempt> => {
    const created = await prisma.loginAttempts.create({
        data: {
            ip: loginAttempt.ip,
            username: loginAttempt.username,
            attemptTime: loginAttempt.attemptTime,
            success: loginAttempt.success,
        },
    });
    return serializeLoginAttempt(created);
};

export const updateLoginAttempt = async (
    loginAttempt: LoginAttempt,
): Promise<LoginAttempt> => {
    const updated = await prisma.loginAttempts.update({
        where: { id: loginAttempt.id },
        data: {
            ip: loginAttempt.ip,
            username: loginAttempt.username,
            attemptTime: loginAttempt.attemptTime,
            success: loginAttempt.success,
        },
    });
    return serializeLoginAttempt(updated);
};

export const deleteLoginAttempt = async (id: number): Promise<void> => {
    await prisma.loginAttempts.delete({ where: { id } });
};

export const checkBlocked = async (
    ip: string,
    username: string,
    timeoutSeconds: number,
    maxAttempts: number,
): Promise<boolean> => {
    const sinceTime = Date.now() - timeoutSeconds * 1000;

    const count = await prisma.loginAttempts.count({
        where: {
            attemptTime: { gt: sinceTime },
            success: false,
            OR: [{ ip: ip }, { username: username }],
        },
    });

    return count >= maxAttempts;
};
