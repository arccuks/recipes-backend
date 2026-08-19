import prisma from "../config/prisma";
import type { LoginAttempts, Prisma } from "../generated/prisma";
import { createModel } from "./base/modelFactory";

export type LoginAttempt = LoginAttempts;

const newestFirst = {
    orderBy: { attemptTime: "desc" },
} satisfies Prisma.LoginAttemptsFindManyArgs;

export const loginAttemptModel = createModel({
    delegate: prisma.loginAttempts,
    listArgs: newestFirst,
    toEntity: (attempt: LoginAttempt) => attempt,
    createFields: ["ip", "username", "success"],
});
