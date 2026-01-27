import prisma from "../config/prisma";
import type { LoginAttempts } from "../generated/prisma";

export type LoginAttempt = LoginAttempts;

export interface LoginAttemptCreateModel {
    ip?: string;
    username: string;
    attemptTime: number;
    success: boolean;
}

export const getLoginAttemptById = async (
    id: number,
): Promise<LoginAttempt | null> => {
    return prisma.loginAttempts.findUnique({ where: { id } });
};

export const getLoginAttempts = async (): Promise<LoginAttempt[]> => {
    return prisma.loginAttempts.findMany({
        orderBy: { attemptTime: "desc" },
    });
};

export const createLoginAttempt = async (
    loginAttempt: LoginAttemptCreateModel,
): Promise<LoginAttempt> => {
    return prisma.loginAttempts.create({
        data: {
            ip: loginAttempt.ip,
            username: loginAttempt.username,
            attemptTime: loginAttempt.attemptTime,
            success: loginAttempt.success,
        },
    });
};

export const updateLoginAttempt = async (
    loginAttempt: LoginAttempt,
): Promise<LoginAttempt> => {
    return prisma.loginAttempts.update({
        where: { id: loginAttempt.id },
        data: {
            ip: loginAttempt.ip,
            username: loginAttempt.username,
            attemptTime: loginAttempt.attemptTime,
            success: loginAttempt.success,
        },
    });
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
