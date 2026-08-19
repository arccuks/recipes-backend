import { sign } from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const SECRET_KEY = process.env.SECRET_KEY || "your_secret_key";
const REFRESH_SECRET = process.env.REFRESH_SECRET || "your_refresh_secret";

export interface User {
    id: string;
    username: string;
    password: string;
    role: string;
}

const generateToken = (user: User) => {
    return sign(
        { id: user.id, username: user.username, role: user.role },
        SECRET_KEY,
        { expiresIn: "15m" }
    );
};

const generateRefreshToken = (user: User) => {
    return sign({ id: user.id }, REFRESH_SECRET, { expiresIn: "7d" });
};

export default { generateToken, generateRefreshToken };
