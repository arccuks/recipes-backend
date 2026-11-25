import prisma from "../config/prisma";
import type { LoginAttempts, Prisma } from "../generated/prisma";
import { createModel } from "./base/modelFactory";

const newestFirst = {
    orderBy: { attemptTime: "desc" },
} satisfies Prisma.LoginAttemptsFindManyArgs;

export const loginAttemptModel = createModel({
    delegate: prisma.loginAttempts,
    listArgs: newestFirst,
    toEntity: (attempt: LoginAttempts) => attempt,
    createFields: ["ip", "username", "success", "method"],
});
