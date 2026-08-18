import fs from "fs";
import path from "path";
import { promisify } from "util";
import { v4 as uuidv4 } from "uuid";
import { compressImageBuffer } from "./imageService";

const writeFileAsync = promisify(fs.writeFile);
const unlinkAsync = promisify(fs.unlink);

const SUPPORTED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const COMPRESSION_THRESHOLD_BYTES = 300 * 1024; // 300 KB

export const saveFileToFileSystem = async (base64string: string) => {
    const matches = base64string.match(/^data:(image\/\w+);base64,/);
    if (!matches) {
        throw new Error("Invalid base64 image string: missing MIME type.");
    }

    const mimeType = matches[1];
    if (!SUPPORTED_MIME.has(mimeType)) {
        throw new Error(`Unsupported image MIME type: ${mimeType}`);
    }

    const extension = mimeType.split("/")[1];
    const base64Data = base64string.replace(/^data:image\/\w+;base64,/, "");
    const rawBuffer = Buffer.from(base64Data, "base64");

    const processedBuffer =
        rawBuffer.length > COMPRESSION_THRESHOLD_BYTES
            ? await compressImageBuffer({ buffer: rawBuffer, mimeType })
            : rawBuffer;

    const fileName = `image_${Date.now()}_${uuidv4()}.${extension}`;
    const uploadDir = "uploads";
    const imagePath = path.posix.join(uploadDir, fileName);

    await writeFileAsync(imagePath, processedBuffer);

    return imagePath;
};

export const deleteFile = async (filePath: string) => {
    if (fs.existsSync(filePath)) {
        await unlinkAsync(filePath);
    }
};
