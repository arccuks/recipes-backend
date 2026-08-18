import {
    createRecipeImage,
    deleteRecipeImage,
    getRecipeImagesByRecipeId,
    RecipeImage,
    RecipeImageInput,
    updateRecipeImageSortOrder,
} from "../models/recipeImageModel";
import { deleteFile, saveFileToFileSystem } from "./fileService";

export const MAX_RECIPE_IMAGES = 10;

export const exceedsRecipeImageLimit = (images?: RecipeImageInput[]): boolean =>
    (images?.length ?? 0) > MAX_RECIPE_IMAGES;

export const deleteRecipeImageFiles = async (
    images: RecipeImage[],
): Promise<void> => {
    await Promise.all(images.map((image) => deleteFile(image.path)));
};

const uploadInOrder = async (
    images: RecipeImageInput[],
): Promise<(string | null)[]> => {
    const uploadedPaths: (string | null)[] = [];

    try {
        for (const image of images) {
            uploadedPaths.push(
                image.imageData
                    ? await saveFileToFileSystem(image.imageData)
                    : null,
            );
        }
    } catch (error) {
        await Promise.all(
            uploadedPaths
                .filter((path): path is string => path !== null)
                .map(deleteFile),
        );
        throw error;
    }

    return uploadedPaths;
};

export const syncRecipeImages = async (
    recipeId: number,
    images: RecipeImageInput[] = [],
): Promise<void> => {
    const existingImages = await getRecipeImagesByRecipeId(recipeId);
    const uploadedPaths = await uploadInOrder(images);

    const keptIds = new Set(
        images
            .map((image) => image.id)
            .filter((id): id is number => id !== undefined),
    );
    const removedImages = existingImages.filter(
        (existingImage) => !keptIds.has(existingImage.id),
    );

    for (const [sortOrder, image] of images.entries()) {
        const uploadedPath = uploadedPaths[sortOrder];

        if (uploadedPath) {
            await createRecipeImage({ recipeId, path: uploadedPath, sortOrder });
            continue;
        }

        const existingImage = existingImages.find(
            (candidate) => candidate.id === image.id,
        );

        if (existingImage && existingImage.sortOrder !== sortOrder) {
            await updateRecipeImageSortOrder(existingImage.id, sortOrder);
        }
    }

    for (const removedImage of removedImages) {
        await deleteRecipeImage(removedImage.id);
    }

    await deleteRecipeImageFiles(removedImages);
};
