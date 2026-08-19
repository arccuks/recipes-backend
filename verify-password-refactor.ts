import bcrypt from "bcryptjs";
import prisma from "./src/config/prisma";

const BASE = `http://127.0.0.1:${process.env.VERIFY_PORT || "3011"}/api`;
const ADMIN = { username: "pw_verify_admin", password: "admin-pass-123" };
const USER = { username: "pw_verify_user", password: "user-pass-123" };
const OAUTH_USERNAME = "pw_verify_oauth";
const CREATED_USERNAME = "pw_verify_created";
const ALL = [ADMIN.username, USER.username, OAUTH_USERNAME, CREATED_USERNAME];

let passed = 0;
let failed = 0;

const check = (label: string, ok: boolean, detail = "") => {
    if (ok) {
        passed++;
        console.log("  PASS  " + label);
    } else {
        failed++;
        console.log("  FAIL  " + label + (detail ? "  <- " + detail : ""));
    }
};

const call = async (
    method: string,
    path: string,
    body?: unknown,
    token?: string,
) => {
    const res = await fetch(BASE + path, {
        method,
        headers: {
            "Content-Type": "application/json",
            "User-Agent": "verify-script",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let parsed: any = null;
    try {
        parsed = text ? JSON.parse(text) : null;
    } catch {
        parsed = text;
    }
    return { status: res.status, body: parsed };
};

const login = (username: string, password?: string) =>
    call("POST", "/auth/login", { username, password });

const purge = async () => {
    const users = await prisma.users.findMany({
        where: { username: { in: ALL } },
        select: { id: true },
    });
    const ids = users.map((u) => u.id);

    if (ids.length === 0) {
        return;
    }

    await prisma.userRefreshTokens.deleteMany({
        where: { userId: { in: ids } },
    });
    await prisma.userRoles.deleteMany({ where: { userId: { in: ids } } });
    await prisma.users.deleteMany({ where: { id: { in: ids } } });
};

const seed = async () => {
    await purge();

    const adminRole =
        (await prisma.roles.findUnique({ where: { code: "ADMIN" } })) ??
        (await prisma.roles.create({ data: { name: "Admin", code: "ADMIN" } }));

    const admin = await prisma.users.create({
        data: {
            username: ADMIN.username,
            password: await bcrypt.hash(ADMIN.password, 10),
            name: "Pw",
            surname: "Admin",
            email: "pw_verify_admin@example.invalid",
        },
    });
    await prisma.userRoles.create({
        data: { userId: admin.id, roleId: adminRole.id },
    });

    const user = await prisma.users.create({
        data: {
            username: USER.username,
            password: await bcrypt.hash(USER.password, 10),
            name: "Pw",
            surname: "User",
            email: "pw_verify_user@example.invalid",
        },
    });

    await prisma.users.create({
        data: {
            username: OAUTH_USERNAME,
            password: null,
            name: "Pw",
            surname: "Oauth",
            email: "pw_verify_oauth@example.invalid",
            oauthProvider: "nextbyte",
            oauthUserId: "pw-verify-oauth-1",
        },
    });

    return { adminId: admin.id, userId: user.id };
};

const loginAttemptsOf = async (username: string) =>
    (
        await prisma.users.findUnique({
            where: { username },
            select: { loginAttempts: true },
        })
    )?.loginAttempts;

const storedHashOf = async (username: string) =>
    (
        await prisma.users.findUnique({
            where: { username },
            select: { password: true },
        })
    )?.password;

const run = async () => {
    const { adminId, userId } = await seed();

    console.log("\n1. Login and the password-hash round trip");
    const good = await login(USER.username, USER.password);
    check(
        "correct password -> 200 with tokens",
        good.status === 200 && !!good.body?.token,
        `status ${good.status}`,
    );

    const adminLogin = await login(ADMIN.username, ADMIN.password);
    check(
        "admin login -> 200",
        adminLogin.status === 200,
        `status ${adminLogin.status}`,
    );
    const adminToken = adminLogin.body?.token;

    console.log("\n2. Failed-attempt counter persisted before the response returns");
    await prisma.users.update({
        where: { id: userId },
        data: { loginAttempts: 0 },
    });
    const bad = await login(USER.username, "wrong-pass");
    check("wrong password -> 401", bad.status === 401, `status ${bad.status}`);
    const attemptsAfterOneFailure = await loginAttemptsOf(USER.username);
    check(
        "loginAttempts == 1 immediately after the response",
        attemptsAfterOneFailure === 1,
        `got ${attemptsAfterOneFailure}`,
    );

    console.log("\n3. Lockout after LOGIN_REATTEMPT_COUNT failures");
    await login(USER.username, "wrong-pass");
    await login(USER.username, "wrong-pass");
    const blocked = await login(USER.username, USER.password);
    check(
        "4th attempt -> 429 blocked",
        blocked.status === 429,
        `status ${blocked.status}`,
    );

    const unblock = await call(
        "POST",
        "/auth/unblock",
        { username: USER.username },
        adminToken,
    );
    check("admin unblock -> 200", unblock.status === 200, `status ${unblock.status}`);
    const attemptsAfterUnblock = await loginAttemptsOf(USER.username);
    check(
        "loginAttempts reset to 0 by unblock",
        attemptsAfterUnblock === 0,
        `got ${attemptsAfterUnblock}`,
    );
    const afterUnblock = await login(USER.username, USER.password);
    check(
        "login works after unblock -> 200",
        afterUnblock.status === 200,
        `status ${afterUnblock.status}`,
    );

    console.log("\n4. Admin creates a user (hashing moved out of the model)");
    const created = await call(
        "POST",
        "/user/create",
        {
            username: CREATED_USERNAME,
            name: "New",
            surname: "User",
            email: "pw_verify_created@example.invalid",
            password: "created-pass-123",
        },
        adminToken,
    );
    check("create -> 200", created.status === 200, `status ${created.status}`);
    check(
        "response carries no password field",
        created.body !== null && !("password" in (created.body ?? {})),
        JSON.stringify(created.body ?? {}).slice(0, 140),
    );
    const createdHash = await storedHashOf(CREATED_USERNAME);
    check(
        "stored value is a bcrypt hash, not plaintext",
        !!createdHash &&
            createdHash.startsWith("$2") &&
            createdHash !== "created-pass-123",
        String(createdHash).slice(0, 14),
    );
    check(
        "new user can log in",
        (await login(CREATED_USERNAME, "created-pass-123")).status === 200,
    );

    console.log("\n5. Admin sets another account password");
    const adminSet = await call(
        "PUT",
        `/user/${userId}/password`,
        { password: "admin-set-456" },
        adminToken,
    );
    check(
        "admin set password -> 200",
        adminSet.status === 200,
        `status ${adminSet.status}`,
    );
    check(
        "old password rejected",
        (await login(USER.username, USER.password)).status === 401,
    );
    const afterAdminSet = await login(USER.username, "admin-set-456");
    check(
        "new password accepted",
        afterAdminSet.status === 200,
        `status ${afterAdminSet.status}`,
    );

    console.log("\n6. Self-service change via /profile/password");
    const userToken = afterAdminSet.body?.token;
    const wrongCurrent = await call(
        "PUT",
        "/profile/password",
        {
            currentPassword: "not-it",
            newPassword: "self-set-789",
            confirmPassword: "self-set-789",
        },
        userToken,
    );
    check(
        "wrong current password -> 400",
        wrongCurrent.status === 400,
        `status ${wrongCurrent.status}`,
    );
    const selfChange = await call(
        "PUT",
        "/profile/password",
        {
            currentPassword: "admin-set-456",
            newPassword: "self-set-789",
            confirmPassword: "self-set-789",
        },
        userToken,
    );
    check(
        "correct current password -> 200",
        selfChange.status === 200,
        `status ${selfChange.status}`,
    );
    check(
        "self-set password accepted",
        (await login(USER.username, "self-set-789")).status === 200,
    );

    console.log("\n7. Admin password reset /auth/reset");
    const reset = await call(
        "POST",
        "/auth/reset",
        { username: USER.username, password: "reset-pass-321" },
        adminToken,
    );
    check("known username -> 201", reset.status === 201, `status ${reset.status}`);
    check(
        "reset password accepted",
        (await login(USER.username, "reset-pass-321")).status === 200,
    );

    const resetUnknown = await call(
        "POST",
        "/auth/reset",
        { username: "no_such_user_xyz", password: "whatever-123" },
        adminToken,
    );
    check(
        "unknown username -> not 2xx (was a false 201)",
        resetUnknown.status >= 400,
        `status ${resetUnknown.status} body ${JSON.stringify(resetUnknown.body)}`,
    );
    check(
        "unknown username -> 404",
        resetUnknown.status === 404,
        `status ${resetUnknown.status}`,
    );

    const resetNoPassword = await call(
        "POST",
        "/auth/reset",
        { username: USER.username },
        adminToken,
    );
    check(
        "reset without a password -> not 2xx",
        resetNoPassword.status >= 400,
        `status ${resetNoPassword.status}`,
    );
    check(
        "password unchanged after the rejected reset",
        (await login(USER.username, "reset-pass-321")).status === 200,
    );

    console.log("\n8. Malformed input and password-less accounts");
    const noPassword = await login(USER.username, undefined);
    check(
        "login with no password field -> 401, not 500",
        noPassword.status === 401,
        `status ${noPassword.status}`,
    );

    const oauthAny = await login(OAUTH_USERNAME, "anything-at-all");
    check(
        "OAuth account (NULL hash) cannot log in",
        oauthAny.status === 401,
        `status ${oauthAny.status}`,
    );
    const oauthEmpty = await login(OAUTH_USERNAME, "");
    check(
        "OAuth account with empty password -> 401",
        oauthEmpty.status === 401,
        `status ${oauthEmpty.status}`,
    );

    console.log("\n9. Read responses never carry the hash");
    const one = await call("POST", `/user/${userId}`, undefined, adminToken);
    check(
        "GET one user -> no password key",
        one.status === 200 && !("password" in (one.body ?? {})),
        JSON.stringify(one.body ?? {}).slice(0, 160),
    );
    check(
        "GET one user -> oauthProvider still present",
        one.status === 200 && "oauthProvider" in (one.body ?? {}),
        Object.keys(one.body ?? {}).join(","),
    );
    console.log(
        "        isOAuth in payload: " + String("isOAuth" in (one.body ?? {})),
    );

    const list = await call("POST", "/user", undefined, adminToken);
    const listLeaks = Array.isArray(list.body)
        ? list.body.filter((u: any) => "password" in u)
        : ["not-an-array"];
    check(
        "list users -> no password key on any row",
        list.status === 200 && listLeaks.length === 0,
        `${listLeaks.length} leaking rows`,
    );

    const profileLogin = await login(USER.username, "reset-pass-321");
    const profile = await call(
        "GET",
        "/profile",
        undefined,
        profileLogin.body?.token,
    );
    check(
        "GET /profile -> no password key",
        profile.status === 200 && !("password" in (profile.body ?? {})),
        JSON.stringify(profile.body ?? {}).slice(0, 160),
    );
    check(
        "GET /profile -> oauthProvider key retained",
        profile.status === 200 && "oauthProvider" in (profile.body ?? {}),
        Object.keys(profile.body ?? {}).join(","),
    );

    console.log("\n10. Every read carries roles, loaded not assumed");
    const rolesOf = (payload: any) => payload?.roles;
    const adminRead = await call("POST", `/user/${adminId}`, undefined, adminToken);
    check(
        "user with a role -> roles array is populated",
        Array.isArray(rolesOf(adminRead.body)) &&
            rolesOf(adminRead.body).some((r: any) => r.code === "ADMIN"),
        JSON.stringify(rolesOf(adminRead.body)),
    );
    check(
        "populated role carries its permissions array",
        Array.isArray(rolesOf(adminRead.body)?.[0]?.permissions),
        JSON.stringify(rolesOf(adminRead.body)?.[0] ?? {}).slice(0, 120),
    );

    const roleless = await call("POST", `/user/${userId}`, undefined, adminToken);
    check(
        "user without roles -> empty array, not missing",
        Array.isArray(rolesOf(roleless.body)) && rolesOf(roleless.body).length === 0,
        JSON.stringify(rolesOf(roleless.body)),
    );

    const listWithRoles = await call("POST", "/user", undefined, adminToken);
    check(
        "list users -> every row has a roles array",
        Array.isArray(listWithRoles.body) &&
            listWithRoles.body.every((u: any) => Array.isArray(u.roles)),
        "rows missing roles: " +
            (Array.isArray(listWithRoles.body)
                ? listWithRoles.body.filter((u: any) => !Array.isArray(u.roles)).length
                : "n/a"),
    );

    const createdWithRoles = await call(
        "POST",
        "/user/create",
        {
            username: "pw_verify_roles",
            name: "Roles",
            surname: "Probe",
            email: "pw_verify_roles@example.invalid",
            password: "roles-probe-123",
        },
        adminToken,
    );
    check(
        "create response -> roles array present",
        Array.isArray(rolesOf(createdWithRoles.body)),
        JSON.stringify(createdWithRoles.body ?? {}).slice(0, 160),
    );
    await prisma.users.deleteMany({ where: { username: "pw_verify_roles" } });

    console.log("\n11. Update paths return the updated row in one query");
    const selfToken = (await login(USER.username, "reset-pass-321")).body?.token;
    const profileUpdate = await call(
        "PUT",
        "/profile",
        { name: "Renamed", surname: "Surnamed", email: "pw_renamed@example.invalid" },
        selfToken,
    );
    check(
        "PUT /profile -> 200",
        profileUpdate.status === 200,
        `status ${profileUpdate.status} ${JSON.stringify(profileUpdate.body).slice(0, 140)}`,
    );
    check(
        "PUT /profile -> response reflects the new values",
        profileUpdate.body?.user?.name === "Renamed" &&
            profileUpdate.body?.user?.email === "pw_renamed@example.invalid",
        JSON.stringify(profileUpdate.body?.user ?? {}),
    );
    const persisted = await prisma.users.findUnique({
        where: { id: userId },
        select: { name: true, surname: true, email: true, loginAttempts: true },
    });
    check(
        "PUT /profile -> values persisted in the database",
        persisted?.name === "Renamed" &&
            persisted?.email === "pw_renamed@example.invalid",
        JSON.stringify(persisted),
    );
    check(
        "PUT /profile -> loginAttempts not clobbered",
        persisted?.loginAttempts === 0,
        `got ${persisted?.loginAttempts}`,
    );

    const beforeAdminUpdate = await call("POST", `/user/${adminId}`, undefined, adminToken);
    const adminUpdate = await call(
        "PUT",
        "/user/update",
        { ...beforeAdminUpdate.body, name: "AdminRenamed" },
        adminToken,
    );
    check(
        "PUT /user/update -> 200",
        adminUpdate.status === 200,
        `status ${adminUpdate.status}`,
    );
    check(
        "PUT /user/update -> returns the row with roles and no password",
        adminUpdate.body?.name === "AdminRenamed" &&
            Array.isArray(adminUpdate.body?.roles) &&
            adminUpdate.body.roles.some((r: any) => r.code === "ADMIN") &&
            !("password" in (adminUpdate.body ?? {})),
        JSON.stringify(adminUpdate.body ?? {}).slice(0, 200),
    );
    check(
        "admin can still log in after the update",
        (await login(ADMIN.username, ADMIN.password)).status === 200,
    );

    await purge();

    console.log(`\n${passed} passed, ${failed} failed`);
    await prisma.$disconnect();
    process.exit(failed === 0 ? 0 : 1);
};

run().catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
});
