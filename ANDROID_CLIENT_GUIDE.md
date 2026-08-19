# Android Client Development Guide

This document provides comprehensive guidance for building an Android application that integrates with the Recipe Management Backend API.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Tech Stack Recommendations](#tech-stack-recommendations)
3. [Authentication System](#authentication-system)
4. [API Endpoints Reference](#api-endpoints-reference)
5. [Data Models](#data-models)
6. [Image Handling](#image-handling)
7. [Error Handling](#error-handling)
8. [Implementation Guidelines](#implementation-guidelines)

---

## Project Overview

The backend is a Node.js/Express REST API with:
- **JWT-based authentication** (access + refresh tokens)
- **Role-based access control** (RBAC)
- **SQLite database**
- **Recipe CRUD** with ingredients and tags
- **User management** with OAuth support

**Base URL**: Configure in your app (e.g., `https://your-api-domain.com/api/`)

---

## Tech Stack Recommendations

### Recommended Android Stack

```kotlin
// build.gradle.kts (app level)
dependencies {
    // Networking
    implementation("com.squareup.retrofit2:retrofit:2.9.0")
    implementation("com.squareup.retrofit2:converter-gson:2.9.0")
    implementation("com.squareup.okhttp3:logging-interceptor:4.12.0")

    // Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.7.3")

    // Image Loading
    implementation("io.coil-kt:coil:2.5.0")

    // Secure Storage
    implementation("androidx.security:security-crypto:1.1.0-alpha06")

    // ViewModel & LiveData
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.7.0")
    implementation("androidx.lifecycle:lifecycle-livedata-ktx:2.7.0")

    // Room (local caching)
    implementation("androidx.room:room-runtime:2.6.1")
    kapt("androidx.room:room-compiler:2.6.1")
}
```

---

## Authentication System

### Token Types

| Token | Expiry | Purpose |
|-------|--------|---------|
| Access Token | 15 minutes (configurable) | API request authorization |
| Refresh Token | 31 days | Obtaining new access tokens |

### Token Storage (Secure)

```kotlin
class TokenManager(context: Context) {
    private val masterKey = MasterKey.Builder(context)
        .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
        .build()

    private val sharedPreferences = EncryptedSharedPreferences.create(
        context,
        "auth_prefs",
        masterKey,
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
    )

    var accessToken: String?
        get() = sharedPreferences.getString("access_token", null)
        set(value) = sharedPreferences.edit().putString("access_token", value).apply()

    var refreshToken: String?
        get() = sharedPreferences.getString("refresh_token", null)
        set(value) = sharedPreferences.edit().putString("refresh_token", value).apply()

    fun clearTokens() {
        sharedPreferences.edit().clear().apply()
    }
}
```

### Authentication Interceptor

```kotlin
class AuthInterceptor(
    private val tokenManager: TokenManager
) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()

        val token = tokenManager.accessToken
        val authenticatedRequest = if (token != null) {
            request.newBuilder()
                .header("Authorization", "Bearer $token")
                .header("Content-Type", "application/json")
                .build()
        } else {
            request
        }

        return chain.proceed(authenticatedRequest)
    }
}
```

### Token Refresh Authenticator

```kotlin
class TokenAuthenticator(
    private val tokenManager: TokenManager,
    private val authApi: AuthApi
) : Authenticator {
    override fun authenticate(route: Route?, response: Response): Request? {
        // Prevent infinite loops
        if (response.request.header("Retry-Auth") != null) {
            return null
        }

        val refreshToken = tokenManager.refreshToken ?: return null

        return runBlocking {
            try {
                val refreshResponse = authApi.refreshToken(
                    RefreshRequest(refreshToken)
                )

                if (refreshResponse.isSuccessful) {
                    val body = refreshResponse.body()!!
                    tokenManager.accessToken = body.token
                    tokenManager.refreshToken = body.refreshToken

                    response.request.newBuilder()
                        .header("Authorization", "Bearer ${body.token}")
                        .header("Retry-Auth", "true")
                        .build()
                } else {
                    // Refresh failed - clear tokens, redirect to login
                    tokenManager.clearTokens()
                    null
                }
            } catch (e: Exception) {
                tokenManager.clearTokens()
                null
            }
        }
    }
}
```

### Login Flow

```kotlin
// 1. Login Request
data class LoginRequest(
    val username: String,
    val password: String,
    val deviceId: String
)

data class AuthResponse(
    val token: String,
    val refreshToken: String
)

// 2. API Interface
interface AuthApi {
    @POST("auth/login")
    suspend fun login(@Body request: LoginRequest): Response<AuthResponse>

    @POST("auth/refresh")
    suspend fun refreshToken(@Body request: RefreshRequest): Response<AuthResponse>

    @POST("auth/logout")
    suspend fun logout(@Body request: LogoutRequest): Response<MessageResponse>
}

// 3. Login Implementation
class AuthRepository(
    private val authApi: AuthApi,
    private val tokenManager: TokenManager
) {
    suspend fun login(username: String, password: String): Result<Unit> {
        return try {
            val response = authApi.login(
                LoginRequest(username, password, deviceIdStore.deviceId)
            )

            when {
                response.isSuccessful -> {
                    val body = response.body()!!
                    tokenManager.accessToken = body.token
                    tokenManager.refreshToken = body.refreshToken
                    Result.success(Unit)
                }
                response.code() == 401 -> {
                    Result.failure(AuthException("Invalid username or password"))
                }
                response.code() == 429 -> {
                    Result.failure(AuthException("Account locked. Too many failed attempts."))
                }
                else -> {
                    Result.failure(AuthException("Login failed"))
                }
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
```

---

## API Endpoints Reference

## Device identity (`deviceId`)

Send a `deviceId` with every login. The backend keeps **one refresh-token session per
`(user, deviceId)`**, so a re-login from this install reuses its own session slot instead of
disturbing the user's other devices.

Generate it **once per install** and persist it. Never generate it per login, and never let the
server generate it - a value that changes per call defeats the whole point and leaves one row per
login behind.

```kotlin
class DeviceIdStore(context: Context) {
    private val prefs = context.getSharedPreferences("device", Context.MODE_PRIVATE)

    val deviceId: String
        get() = prefs.getString(KEY, null) ?: UUID.randomUUID().toString().also {
            prefs.edit().putString(KEY, it).apply()
        }

    private companion object { const val KEY = "deviceId" }
}
```

Rules the backend enforces:

- The value must be a **uuid**. A malformed one is ignored - login still succeeds, but the session
  gets no device slot and behaves like a legacy client.
- Omitting `deviceId` is supported: every login then creates a new session, capped at 5 per device
  description, oldest-used evicted first.
- `deviceId` is always scoped by user, so it cannot reach another account's sessions.
- A cleared app storage or reinstall yields a new id, and therefore a new session row. That is
  expected; abandoned rows disappear when they expire.

`/api/user-devices/:id` returns `deviceId` alongside `device`, so a device list can identify which
entry is the current install.

### Authentication (`/api/auth`)

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/login` | No | `{username, password, deviceId?}` | `{token, refreshToken}` |
| POST | `/logout` | No | `{refreshToken}` | `{message}` |
| POST | `/refresh` | No | `{refreshToken}` | `{token, refreshToken}` |
| POST | `/reset` | ADMIN | `{userId, newPassword}` | `{message}` |
| POST | `/unblock` | ADMIN | `{userId}` | `{message}` |

### Profile (`/api/profile`)

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| GET | `/` | Yes | - | User profile object |
| PUT | `/` | Yes | `{name?, surname?, email?}` | `{message, user}` |
| PUT | `/password` | Yes | `{currentPassword, newPassword, confirmPassword}` | `{message}` |

### Recipes (`/api/recipe`)

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/create` | Yes | Recipe object | Created recipe |
| POST | `/` | Yes | Search filters (optional) | Recipe array |
| POST | `/:id` | Yes | - | Single recipe |
| PUT | `/:id` | Yes | Recipe object | Updated recipe |
| DELETE | `/:id` | Yes | - | `{message}` |

### Ingredients (`/api/ingredient`)

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/create` | Yes | `{name}` | Created ingredient |
| POST | `/` | Yes | - | Ingredient array |
| POST | `/:id` | Yes | - | Single ingredient |
| PUT | `/:id` | Yes | `{id, name}` | Updated ingredient |
| DELETE | `/:id` | Yes | - | `{message}` |

### Tags (`/api/tag`)

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/create` | Yes | `{name}` | Created tag |
| POST | `/` | Yes | - | Tag array |
| POST | `/:id` | Yes | - | Single tag |
| PUT | `/:id` | Yes | `{id, name}` | Updated tag |
| DELETE | `/:id` | Yes | - | `{message}` |

### Users (`/api/user`) - ADMIN Only

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/create` | ADMIN | User object | Created user |
| POST | `/` | ADMIN | - | User array |
| POST | `/:id` | ADMIN | - | Single user |
| PUT | `/update` | ADMIN | User object | Updated user |
| DELETE | `/:id` | ADMIN | - | `{message}` |
| GET | `/:id/roles` | ADMIN | - | Role array |

### Roles (`/api/role`) - ADMIN Only

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/create` | ADMIN | `{name, code}` | Created role |
| POST | `/` | ADMIN | - | Role array |
| POST | `/:id` | ADMIN | - | Single role |
| PUT | `/:id` | ADMIN | `{id, name}` | Updated role |
| DELETE | `/:id` | ADMIN | - | Deleted role |
| GET | `/:id/permissions` | ADMIN | - | Permission array |

### Permissions (`/api/permission`) - ADMIN Only

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/create` | ADMIN | `{name, code}` | Created permission |
| POST | `/` | ADMIN | - | Permission array |
| POST | `/:id` | ADMIN | - | Single permission |
| PUT | `/update` | ADMIN | `{id, name}` | Updated permission |
| DELETE | `/:id` | ADMIN | - | `{message}` |

### User-Role Assignment (`/api/user-role`) - ADMIN Only

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/assign` | ADMIN | `{userId, roleId}` | `{message}` |
| POST | `/remove` | ADMIN | `{id, userId, roleId}` | `{message}` |

### Role-Permission Assignment (`/api/role-permission`) - ADMIN Only

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/assign` | ADMIN | `{roleId, permissionId}` | `{message}` |
| POST | `/remove` | ADMIN | `{id, roleId, permissionId}` | `{message}` |

### User Devices (`/api/user-devices`) - ADMIN Only

| Method | Endpoint | Auth Required | Body | Response |
|--------|----------|---------------|------|----------|
| POST | `/:userId` | ADMIN | - | Device session array |
| DELETE | `/:userId/:id` | ADMIN | - | `{message}` |

---

## Data Models

### Kotlin Data Classes

```kotlin
// === Authentication ===
data class LoginRequest(
    val username: String,
    val password: String
)

data class AuthResponse(
    val token: String,
    val refreshToken: String
)

data class RefreshRequest(
    val refreshToken: String
)

data class LogoutRequest(
    val refreshToken: String
)

// === User ===
data class User(
    val id: Int,
    val username: String,
    val name: String,
    val surname: String,
    val email: String,
    val loginAttempts: Int,
    val oauthProvider: String?,
    val oauthUserId: String?,
    val roles: List<Role>? = null
)

data class UserProfile(
    val id: Int,
    val username: String,
    val name: String,
    val surname: String,
    val email: String,
    val roles: List<String>,
    val oauthProvider: String?,
    val createdAt: String?
)

data class CreateUserRequest(
    val username: String,
    val name: String,
    val surname: String,
    val email: String,
    val password: String
)

data class UpdateProfileRequest(
    val name: String? = null,
    val surname: String? = null,
    val email: String? = null
)

data class ChangePasswordRequest(
    val currentPassword: String,
    val newPassword: String,
    val confirmPassword: String
)

// === Recipe ===
data class Recipe(
    val id: Int,
    val name: String,
    val description: String,
    val duration: Int,        // in minutes
    val portion: Int,
    val image: String?,       // relative path: "uploads/image_xxx.png"
    val recipeIngredients: List<RecipeIngredient>,
    val recipeTags: List<RecipeTag>
)

data class CreateRecipeRequest(
    val name: String,
    val description: String,
    val duration: Int,
    val portion: Int,
    val imageData: String?,   // base64: "data:image/png;base64,..."
    val recipeIngredients: List<RecipeIngredientInput>,
    val recipeTags: List<RecipeTagInput>
)

data class RecipeSearchRequest(
    val name: String? = null,
    val description: String? = null,
    val durationMin: Int? = null,
    val durationMax: Int? = null,
    val ingredients: List<IngredientFilter>? = null,
    val tags: List<TagFilter>? = null
)

data class IngredientFilter(
    val id: Int,
    val name: String? = null
)

data class TagFilter(
    val id: Int,
    val name: String? = null
)

// === Recipe Ingredients ===
data class RecipeIngredient(
    val id: Int,
    val recipeId: Int,
    val ingredientId: Int,
    val amount: Double,
    val uom: String,          // Unit of Measurement: "grams", "ml", "cup", etc.
    val ingredient: Ingredient?
)

data class RecipeIngredientInput(
    val ingredientId: Int,
    val amount: Double,
    val uom: String
)

// === Recipe Tags ===
data class RecipeTag(
    val id: Int,
    val recipeId: Int,
    val tagId: Int,
    val tag: Tag?
)

data class RecipeTagInput(
    val tagId: Int
)

// === Ingredient ===
data class Ingredient(
    val id: Int,
    val name: String,
    val recipes: List<Recipe>? = null
)

data class CreateIngredientRequest(
    val name: String
)

// === Tag ===
data class Tag(
    val id: Int,
    val name: String,
    val recipes: List<Recipe>? = null
)

data class CreateTagRequest(
    val name: String
)

// === Role & Permission ===
data class Role(
    val id: Int,
    val name: String,
    val code: String,         // "ADMIN", "USER", "GUEST"
    val permissions: List<Permission>? = null
)

data class Permission(
    val id: Int,
    val name: String,
    val code: String
)

data class AssignRoleRequest(
    val userId: Int,
    val roleId: Int
)

data class AssignPermissionRequest(
    val roleId: Int,
    val permissionId: Int
)

// === Device Session ===
data class DeviceSession(
    val id: Int,
    val device: String,       // "Windows 10 - Chrome 120.0"
    val lastLogin: String,
    val firstLogin: String
)

// === Generic Responses ===
data class MessageResponse(
    val message: String
)

data class ErrorResponse(
    val error: String? = null,
    val message: String,
    val details: List<String>? = null
)
```

---

## Image Handling

### Image Upload (Base64)

```kotlin
object ImageUtils {

    /**
     * Convert Bitmap to Base64 string with MIME type prefix
     */
    fun bitmapToBase64(bitmap: Bitmap, format: Bitmap.CompressFormat = Bitmap.CompressFormat.JPEG): String {
        val outputStream = ByteArrayOutputStream()

        // Compress if needed (backend handles compression > 300KB)
        val quality = 85
        bitmap.compress(format, quality, outputStream)

        val byteArray = outputStream.toByteArray()
        val base64String = Base64.encodeToString(byteArray, Base64.NO_WRAP)

        val mimeType = when (format) {
            Bitmap.CompressFormat.JPEG -> "image/jpeg"
            Bitmap.CompressFormat.PNG -> "image/png"
            Bitmap.CompressFormat.WEBP,
            Bitmap.CompressFormat.WEBP_LOSSY,
            Bitmap.CompressFormat.WEBP_LOSSLESS -> "image/webp"
            else -> "image/jpeg"
        }

        return "data:$mimeType;base64,$base64String"
    }

    /**
     * Convert Uri to Base64 string
     */
    fun uriToBase64(context: Context, uri: Uri): String? {
        return try {
            val inputStream = context.contentResolver.openInputStream(uri)
            val bitmap = BitmapFactory.decodeStream(inputStream)
            inputStream?.close()

            bitmap?.let { bitmapToBase64(it) }
        } catch (e: Exception) {
            null
        }
    }

    /**
     * Resize bitmap before upload for better performance
     */
    fun resizeBitmap(bitmap: Bitmap, maxWidth: Int = 1024, maxHeight: Int = 1024): Bitmap {
        val width = bitmap.width
        val height = bitmap.height

        if (width <= maxWidth && height <= maxHeight) {
            return bitmap
        }

        val ratio = minOf(
            maxWidth.toFloat() / width,
            maxHeight.toFloat() / height
        )

        val newWidth = (width * ratio).toInt()
        val newHeight = (height * ratio).toInt()

        return Bitmap.createScaledBitmap(bitmap, newWidth, newHeight, true)
    }
}
```

### Image Loading

```kotlin
// Using Coil library
@Composable
fun RecipeImage(
    imagePath: String?,
    baseUrl: String,
    modifier: Modifier = Modifier
) {
    val imageUrl = imagePath?.let { "$baseUrl/$it" }

    AsyncImage(
        model = ImageRequest.Builder(LocalContext.current)
            .data(imageUrl)
            .crossfade(true)
            .placeholder(R.drawable.placeholder_recipe)
            .error(R.drawable.error_image)
            .build(),
        contentDescription = "Recipe image",
        contentScale = ContentScale.Crop,
        modifier = modifier
    )
}

// Or with ImageView (non-Compose)
fun loadRecipeImage(imageView: ImageView, imagePath: String?, baseUrl: String) {
    val imageUrl = imagePath?.let { "$baseUrl/$it" }

    imageView.load(imageUrl) {
        crossfade(true)
        placeholder(R.drawable.placeholder_recipe)
        error(R.drawable.error_image)
    }
}
```

### Image URL Construction

```kotlin
object ApiConfig {
    const val BASE_URL = "https://your-api-domain.com/"

    fun getImageUrl(imagePath: String?): String? {
        return imagePath?.let { "$BASE_URL$it" }
    }
}

// Usage
val recipe: Recipe = ...
val fullImageUrl = ApiConfig.getImageUrl(recipe.image)
// Result: "https://your-api-domain.com/uploads/image_1705312200000.png"
```

---

## Error Handling

### Error Response Types

```kotlin
// Standard error
// { "message": "Error message" }

// Validation error
// { "error": "validation_error", "message": "Validation error", "details": ["Field error 1"] }

// Auth error
// { "error": "unauthorized", "message": "User not authenticated" }
```

### Error Handling Implementation

```kotlin
sealed class ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(
        val code: Int,
        val message: String,
        val details: List<String>? = null
    ) : ApiResult<Nothing>()
    data class NetworkError(val exception: Exception) : ApiResult<Nothing>()
}

class ApiErrorHandler {

    fun <T> parseResponse(response: Response<T>): ApiResult<T> {
        return if (response.isSuccessful) {
            response.body()?.let { ApiResult.Success(it) }
                ?: ApiResult.Error(response.code(), "Empty response body")
        } else {
            parseError(response)
        }
    }

    private fun <T> parseError(response: Response<T>): ApiResult.Error {
        val errorBody = response.errorBody()?.string()

        return try {
            val gson = Gson()

            // Try parsing as ErrorResponse
            val errorResponse = gson.fromJson(errorBody, ErrorResponse::class.java)

            ApiResult.Error(
                code = response.code(),
                message = errorResponse.message,
                details = errorResponse.details
            )
        } catch (e: Exception) {
            ApiResult.Error(
                code = response.code(),
                message = getDefaultMessage(response.code())
            )
        }
    }

    private fun getDefaultMessage(code: Int): String {
        return when (code) {
            400 -> "Invalid request"
            401 -> "Authentication required"
            403 -> "Access denied"
            404 -> "Resource not found"
            429 -> "Too many requests. Please try again later."
            500 -> "Server error"
            else -> "Unknown error"
        }
    }
}
```

### HTTP Status Codes Reference

| Code | Meaning | Action |
|------|---------|--------|
| 200 | Success | Process response |
| 201 | Created | Process created entity |
| 400 | Bad Request | Show validation errors |
| 401 | Unauthorized | Attempt token refresh or redirect to login |
| 403 | Forbidden | Show "access denied" message |
| 404 | Not Found | Show "not found" message |
| 429 | Rate Limited | Show "account locked" message |
| 500 | Server Error | Show generic error, retry |

---

## Implementation Guidelines

### 1. Network Setup

```kotlin
object NetworkModule {

    fun provideOkHttpClient(
        tokenManager: TokenManager,
        authApi: AuthApi
    ): OkHttpClient {
        return OkHttpClient.Builder()
            .addInterceptor(AuthInterceptor(tokenManager))
            .addInterceptor(HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BODY
            })
            .authenticator(TokenAuthenticator(tokenManager, authApi))
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .build()
    }

    fun provideRetrofit(okHttpClient: OkHttpClient): Retrofit {
        return Retrofit.Builder()
            .baseUrl(ApiConfig.BASE_URL)
            .client(okHttpClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
    }
}
```

### 2. Repository Pattern

```kotlin
class RecipeRepository(
    private val recipeApi: RecipeApi,
    private val errorHandler: ApiErrorHandler
) {
    suspend fun getRecipes(searchRequest: RecipeSearchRequest? = null): ApiResult<List<Recipe>> {
        return try {
            val response = recipeApi.getRecipes(searchRequest ?: RecipeSearchRequest())
            errorHandler.parseResponse(response)
        } catch (e: Exception) {
            ApiResult.NetworkError(e)
        }
    }

    suspend fun getRecipeById(id: Int): ApiResult<Recipe> {
        return try {
            val response = recipeApi.getRecipeById(id)
            errorHandler.parseResponse(response)
        } catch (e: Exception) {
            ApiResult.NetworkError(e)
        }
    }

    suspend fun createRecipe(request: CreateRecipeRequest): ApiResult<Recipe> {
        return try {
            val response = recipeApi.createRecipe(request)
            errorHandler.parseResponse(response)
        } catch (e: Exception) {
            ApiResult.NetworkError(e)
        }
    }

    suspend fun updateRecipe(id: Int, request: CreateRecipeRequest): ApiResult<Recipe> {
        return try {
            val response = recipeApi.updateRecipe(id, request)
            errorHandler.parseResponse(response)
        } catch (e: Exception) {
            ApiResult.NetworkError(e)
        }
    }

    suspend fun deleteRecipe(id: Int): ApiResult<MessageResponse> {
        return try {
            val response = recipeApi.deleteRecipe(id)
            errorHandler.parseResponse(response)
        } catch (e: Exception) {
            ApiResult.NetworkError(e)
        }
    }
}
```

### 3. ViewModel Example

```kotlin
class RecipeListViewModel(
    private val recipeRepository: RecipeRepository
) : ViewModel() {

    private val _recipes = MutableLiveData<List<Recipe>>()
    val recipes: LiveData<List<Recipe>> = _recipes

    private val _loading = MutableLiveData<Boolean>()
    val loading: LiveData<Boolean> = _loading

    private val _error = MutableLiveData<String?>()
    val error: LiveData<String?> = _error

    fun loadRecipes(searchRequest: RecipeSearchRequest? = null) {
        viewModelScope.launch {
            _loading.value = true
            _error.value = null

            when (val result = recipeRepository.getRecipes(searchRequest)) {
                is ApiResult.Success -> {
                    _recipes.value = result.data
                }
                is ApiResult.Error -> {
                    _error.value = result.message
                }
                is ApiResult.NetworkError -> {
                    _error.value = "Network error. Please check your connection."
                }
            }

            _loading.value = false
        }
    }
}
```

### 4. Validation Rules

```kotlin
object ValidationRules {
    // Password: minimum 6 characters
    fun isValidPassword(password: String): Boolean = password.length >= 6

    // Email: standard format
    fun isValidEmail(email: String): Boolean =
        android.util.Patterns.EMAIL_ADDRESS.matcher(email).matches()

    // Required fields for recipe
    fun isValidRecipe(name: String, description: String): Boolean =
        name.isNotBlank() && description.isNotBlank()

    // Required field for ingredient/tag
    fun isValidName(name: String): Boolean = name.isNotBlank()

    // Password confirmation match
    fun passwordsMatch(password: String, confirm: String): Boolean =
        password == confirm
}
```

### 5. Offline Caching (Optional)

```kotlin
@Entity(tableName = "recipes")
data class RecipeEntity(
    @PrimaryKey val id: Int,
    val name: String,
    val description: String,
    val duration: Int,
    val portion: Int,
    val image: String?,
    val lastUpdated: Long = System.currentTimeMillis()
)

@Dao
interface RecipeDao {
    @Query("SELECT * FROM recipes ORDER BY lastUpdated DESC")
    fun getAllRecipes(): Flow<List<RecipeEntity>>

    @Query("SELECT * FROM recipes WHERE id = :id")
    suspend fun getRecipeById(id: Int): RecipeEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertRecipes(recipes: List<RecipeEntity>)

    @Delete
    suspend fun deleteRecipe(recipe: RecipeEntity)
}
```

### 6. Important Notes

1. **Latvian Messages**: Some error messages from the backend are in Latvian. Consider mapping to your app's localized strings.

2. **Device Tracking**: The backend tracks device info via User-Agent header. Include meaningful device information for session management.

3. **OAuth Users**: Users who signed up via OAuth cannot change their password (403 error).

4. **Login Attempts**: After 3 failed login attempts, the account is locked. Only admins can unlock via `/api/auth/unblock`.

5. **Image Compression**: The backend compresses images > 300KB. You can still pre-compress on the client for faster uploads.

6. **Role Checks**: Check user roles locally after login for UI customization:
   ```kotlin
   fun isAdmin(profile: UserProfile): Boolean =
       profile.roles.contains("ADMIN")
   ```

---

## App Screens Checklist

### Authentication
- [ ] Login screen
- [ ] Password reset (admin-only feature)
- [ ] Session management (logout all devices for admins)

### Main Features
- [ ] Recipe list (with search/filter)
- [ ] Recipe detail view
- [ ] Recipe create/edit form
- [ ] Ingredient management
- [ ] Tag management

### User Profile
- [ ] View profile
- [ ] Edit profile (name, surname, email)
- [ ] Change password

### Admin Panel (if ADMIN role)
- [ ] User management
- [ ] Role management
- [ ] Permission management
- [ ] Device sessions view
- [ ] Unblock locked accounts

---

## API Interface Definitions

```kotlin
interface AuthApi {
    @POST("api/auth/login")
    suspend fun login(@Body request: LoginRequest): Response<AuthResponse>

    @POST("api/auth/logout")
    suspend fun logout(@Body request: LogoutRequest): Response<MessageResponse>

    @POST("api/auth/refresh")
    suspend fun refreshToken(@Body request: RefreshRequest): Response<AuthResponse>
}

interface ProfileApi {
    @GET("api/profile")
    suspend fun getProfile(): Response<UserProfile>

    @PUT("api/profile")
    suspend fun updateProfile(@Body request: UpdateProfileRequest): Response<ProfileUpdateResponse>

    @PUT("api/profile/password")
    suspend fun changePassword(@Body request: ChangePasswordRequest): Response<MessageResponse>
}

interface RecipeApi {
    @POST("api/recipe")
    suspend fun getRecipes(@Body request: RecipeSearchRequest): Response<List<Recipe>>

    @POST("api/recipe/{id}")
    suspend fun getRecipeById(@Path("id") id: Int): Response<Recipe>

    @POST("api/recipe/create")
    suspend fun createRecipe(@Body request: CreateRecipeRequest): Response<Recipe>

    @PUT("api/recipe/{id}")
    suspend fun updateRecipe(@Path("id") id: Int, @Body request: CreateRecipeRequest): Response<Recipe>

    @DELETE("api/recipe/{id}")
    suspend fun deleteRecipe(@Path("id") id: Int): Response<MessageResponse>
}

interface IngredientApi {
    @POST("api/ingredient")
    suspend fun getIngredients(): Response<List<Ingredient>>

    @POST("api/ingredient/{id}")
    suspend fun getIngredientById(@Path("id") id: Int): Response<Ingredient>

    @POST("api/ingredient/create")
    suspend fun createIngredient(@Body request: CreateIngredientRequest): Response<Ingredient>

    @PUT("api/ingredient/{id}")
    suspend fun updateIngredient(@Path("id") id: Int, @Body request: Ingredient): Response<Ingredient>

    @DELETE("api/ingredient/{id}")
    suspend fun deleteIngredient(@Path("id") id: Int): Response<MessageResponse>
}

interface TagApi {
    @POST("api/tag")
    suspend fun getTags(): Response<List<Tag>>

    @POST("api/tag/{id}")
    suspend fun getTagById(@Path("id") id: Int): Response<Tag>

    @POST("api/tag/create")
    suspend fun createTag(@Body request: CreateTagRequest): Response<Tag>

    @PUT("api/tag/{id}")
    suspend fun updateTag(@Path("id") id: Int, @Body request: Tag): Response<Tag>

    @DELETE("api/tag/{id}")
    suspend fun deleteTag(@Path("id") id: Int): Response<MessageResponse>
}

interface UserApi {
    @POST("api/user")
    suspend fun getUsers(): Response<List<User>>

    @POST("api/user/{id}")
    suspend fun getUserById(@Path("id") id: Int): Response<User>

    @POST("api/user/create")
    suspend fun createUser(@Body request: CreateUserRequest): Response<User>

    @PUT("api/user/update")
    suspend fun updateUser(@Body request: User): Response<User>

    @DELETE("api/user/{id}")
    suspend fun deleteUser(@Path("id") id: Int): Response<MessageResponse>

    @GET("api/user/{id}/roles")
    suspend fun getUserRoles(@Path("id") id: Int): Response<List<Role>>
}
```

---

This guide provides everything needed to build a fully-featured Android client for the Recipe Management API.
