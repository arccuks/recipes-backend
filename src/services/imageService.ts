import sharp, { type ResizeOptions } from "sharp";

/**
 * Compresses an image buffer based on MIME type.
 * Applies resizing and quality reduction.
 */
export interface ICompressImageBufferProps extends ResizeOptions {
    buffer: Buffer;
    mimeType: string;
    quality?: number;
}

export const compressImageBuffer = async ({
    buffer,
    mimeType,
    quality = 70,
    width = 1024,
    height = 1024,
    fit = "inside",
    ...props
}: ICompressImageBufferProps): Promise<Buffer> => {
    let transformer = sharp(buffer).resize({
        ...props,
        width,
        height,
        fit,
        withoutEnlargement: true,
    });

    switch (mimeType) {
        case "image/jpeg":
            transformer = transformer.jpeg({ quality });
            break;
        case "image/png":
            transformer = transformer.png({
                quality,
                compressionLevel: 9,
                adaptiveFiltering: true,
                force: true,
                palette: true,
            });
            break;
        case "image/webp":
            transformer = transformer.webp({ quality });
            break;
        default:
            throw new Error(
                `Unsupported MIME type for compression: ${mimeType}`
            );
    }

    return transformer.toBuffer();
};
