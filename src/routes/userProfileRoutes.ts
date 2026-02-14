import express from 'express';
import bcrypt from 'bcryptjs';
import { getUserById, getUserByIdWithPassword, updateUser, updateUserPassword, User } from '../models/userModel';
import { authenticateJWT, AuthRequest } from '../middleware/authMiddleware';

// Types - Interface Segregation Principle
interface UserProfileResponse {
    id: number;
    username: string | null;
    name: string | null;
    surname: string | null;
    email: string | null;
    roles: (string | null)[];
    oauthProvider?: string | null;
    createdAt?: string;
}

interface UpdateProfileRequest {
    name?: string;
    surname?: string;
    email?: string;
}

interface ChangePasswordRequest {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}

// Constants - DRY Principle
const ERROR_MESSAGES = {
    USER_NOT_FOUND: 'User not found',
    INVALID_CURRENT_PASSWORD: 'Current password is incorrect',
    PASSWORD_MISMATCH: 'New password and confirmation do not match',
    VALIDATION_ERROR: 'Validation error',
    UPDATE_FAILED: 'Failed to update profile',
    PASSWORD_UPDATE_FAILED: 'Failed to update password',
    OAUTH_PASSWORD_CHANGE: 'OAuth users cannot change password',
} as const;

const router = express.Router();

// Business Logic - Single Responsibility Principle
class UserProfileService {
    /**
     * Transforms user model to profile response
     */
    static transformUserToProfile(user: User): UserProfileResponse {
        return {
            id: user.id,
            username: user.username,
            name: user.name,
            surname: user.surname,
            email: user.email,
            roles: user.roles?.map(role => role.name) || [],
            oauthProvider: user.oauthProvider,
        };
    }

    /**
     * Validates profile update data
     */
    static validateProfileUpdate(data: UpdateProfileRequest): string[] {
        const errors: string[] = [];

        if (data.name !== undefined && data.name.trim().length === 0) {
            errors.push('Name cannot be empty');
        }

        if (data.surname !== undefined && data.surname.trim().length === 0) {
            errors.push('Surname cannot be empty');
        }

        if (data.email !== undefined) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(data.email)) {
                errors.push('Invalid email format');
            }
        }

        return errors;
    }

    /**
     * Validates password change request
     */
    static validatePasswordChange(data: ChangePasswordRequest): string[] {
        const errors: string[] = [];

        if (!data.currentPassword) {
            errors.push('Current password is required');
        }

        if (!data.newPassword) {
            errors.push('New password is required');
        } else if (data.newPassword.length < 6) {
            errors.push('New password must be at least 6 characters long');
        }

        if (data.newPassword !== data.confirmPassword) {
            errors.push(ERROR_MESSAGES.PASSWORD_MISMATCH);
        }

        return errors;
    }

    /**
     * Checks if current password is correct
     */
    static async verifyCurrentPassword(user: User, currentPassword: string): Promise<boolean> {
        // OAuth users don't have passwords
        if (user.oauthProvider) {
            return false;
        }

        return await bcrypt.compare(currentPassword, user.password || "");
    }

    /**
     * Updates user profile
     */
    static async updateUserProfile(userId: number, updates: UpdateProfileRequest): Promise<User> {
        const user = await getUserById(userId);
        if (!user) {
            throw new Error(ERROR_MESSAGES.USER_NOT_FOUND);
        }

        // Apply updates only for provided fields
        const updatedUser: User = {
            ...user,
            name: updates.name !== undefined ? updates.name.trim() : user.name,
            surname: updates.surname !== undefined ? updates.surname.trim() : user.surname,
            email: updates.email !== undefined ? updates.email.trim() : user.email,
        };

        const result = await updateUser(updatedUser);
        if (!result) {
            throw new Error(ERROR_MESSAGES.UPDATE_FAILED);
        }

        return result;
    }

    /**
     * Changes user password
     */
    static async changeUserPassword(userId: number, passwordData: ChangePasswordRequest): Promise<void> {
        const user = await getUserByIdWithPassword(userId);
        if (!user) {
            throw new Error(ERROR_MESSAGES.USER_NOT_FOUND);
        }

        // Check if user is OAuth user
        if (user.oauthProvider) {
            throw new Error(ERROR_MESSAGES.OAUTH_PASSWORD_CHANGE);
        }

        // Verify current password
        const isCurrentPasswordValid = await this.verifyCurrentPassword(user, passwordData.currentPassword);
        if (!isCurrentPasswordValid) {
            throw new Error(ERROR_MESSAGES.INVALID_CURRENT_PASSWORD);
        }

        // Hash new password
        const hashedNewPassword = await bcrypt.hash(passwordData.newPassword, 10);

        // Update password in database
        const result = await updateUserPassword(userId, hashedNewPassword);
        if (!result) {
            throw new Error(ERROR_MESSAGES.PASSWORD_UPDATE_FAILED);
        }
    }
}

// Route Handlers - Controller Layer

/**
 * GET /api/profile - Get current user profile
 */
router.get('/', authenticateJWT, async (req: AuthRequest, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({
                error: 'unauthorized',
                message: 'User not authenticated'
            });
        }

        const user = await getUserById(userId);
        if (!user) {
            return res.status(404).json({
                error: 'not_found',
                message: ERROR_MESSAGES.USER_NOT_FOUND
            });
        }

        const profileResponse = UserProfileService.transformUserToProfile(user);
        res.json(profileResponse);

    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            error: 'server_error',
            message: 'Failed to retrieve profile'
        });
    }
});

/**
 * PUT /api/profile - Update user profile
 */
router.put('/', authenticateJWT, async (req: AuthRequest, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({
                error: 'unauthorized',
                message: 'User not authenticated'
            });
        }

        const updateData: UpdateProfileRequest = req.body;

        // Validate input
        const validationErrors = UserProfileService.validateProfileUpdate(updateData);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                error: 'validation_error',
                message: ERROR_MESSAGES.VALIDATION_ERROR,
                details: validationErrors
            });
        }

        // Update profile
        const updatedUser = await UserProfileService.updateUserProfile(userId, updateData);
        const profileResponse = UserProfileService.transformUserToProfile(updatedUser);

        res.json({
            message: 'Profile updated successfully',
            user: profileResponse
        });

    } catch (error) {
        console.error('Update profile error:', error);

        if (error instanceof Error) {
            if (error.message === ERROR_MESSAGES.USER_NOT_FOUND) {
                return res.status(404).json({
                    error: 'not_found',
                    message: error.message
                });
            }

            if (error.message === ERROR_MESSAGES.UPDATE_FAILED) {
                return res.status(400).json({
                    error: 'update_failed',
                    message: error.message
                });
            }
        }

        res.status(500).json({
            error: 'server_error',
            message: 'Failed to update profile'
        });
    }
});

/**
 * PUT /api/profile/password - Change user password
 */
router.put('/password', authenticateJWT, async (req: AuthRequest, res) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({
                error: 'unauthorized',
                message: 'User not authenticated'
            });
        }

        const passwordData: ChangePasswordRequest = req.body;

        // Validate input
        const validationErrors = UserProfileService.validatePasswordChange(passwordData);
        if (validationErrors.length > 0) {
            return res.status(400).json({
                error: 'validation_error',
                message: ERROR_MESSAGES.VALIDATION_ERROR,
                details: validationErrors
            });
        }

        // Change password
        await UserProfileService.changeUserPassword(userId, passwordData);

        res.json({
            message: 'Password changed successfully'
        });

    } catch (error) {
        console.error('Change password error:', error);

        if (error instanceof Error) {
            if (error.message === ERROR_MESSAGES.USER_NOT_FOUND) {
                return res.status(404).json({
                    error: 'not_found',
                    message: error.message
                });
            }

            if (error.message === ERROR_MESSAGES.INVALID_CURRENT_PASSWORD) {
                return res.status(400).json({
                    error: 'invalid_password',
                    message: error.message
                });
            }

            if (error.message === ERROR_MESSAGES.OAUTH_PASSWORD_CHANGE) {
                return res.status(403).json({
                    error: 'forbidden',
                    message: error.message
                });
            }
        }

        res.status(500).json({
            error: 'server_error',
            message: 'Failed to change password'
        });
    }
});

export default router;