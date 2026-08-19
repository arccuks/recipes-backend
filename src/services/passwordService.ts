import bcrypt from "bcryptjs";
import { PASSWORD_HASH_ROUNDS } from "./configService";

export const hashPassword = (plaintext: string): Promise<string> =>
    bcrypt.hash(plaintext, PASSWORD_HASH_ROUNDS);

export const passwordMatches = async (
    plaintext: string,
    storedHash: string | null | undefined,
): Promise<boolean> => {
    if (!plaintext || !storedHash) {
        return false;
    }

    return bcrypt.compare(plaintext, storedHash);
};
