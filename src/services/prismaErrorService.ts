import { Prisma } from "../generated/prisma";

const UNIQUE_CONSTRAINT_VIOLATION = "P2002";

export const isDuplicateEntryError = (error: unknown): boolean =>
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === UNIQUE_CONSTRAINT_VIOLATION;
