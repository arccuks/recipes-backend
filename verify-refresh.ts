import bcrypt from "bcryptjs";
import prisma from "./src/config/prisma";
import { hashRefreshToken } from "./src/services/authHelperService";

const BASE = "http://127.0.0.1:3011/api/auth";
const CHROME_WIN =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const FIREFOX_LINUX =
    "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0";
const USERNAME = "refresh_verify_user";
const PASSWORD = "verify-pass-123";

let passed = 0;
let failed = 0;

const check = (label: string, ok: boolean, detail = "") => {
    if (ok) {
        passed++;
        console.log("  PASS  " + label);
    } else {
        failed++;
        console.log("  FAIL  " + label + " " + detail);
    }
};

const section = (title: string) => console.log("");

const post = async (path: string, body: unknown, ua = CHROME_WIN) => {
    const res = await fetch(BASE + path, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": ua },
        body: JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
};

const login = (ua = CHROME_WIN, deviceId?: string) =>
    post("/login", { username: USERNAME, password: PASSWORD, deviceId }, ua);
const uuid = (n: number) =>
    "dddddddd-dddd-4ddd-8ddd-" + String(n).padStart(12, "0");
const refresh = (refreshToken: string) => post("/refresh", { refreshToken });
const rowsFor = (userId: number) =>
    prisma.userRefreshTokens.findMany({ where: { userId }, orderBy: { id: "asc" } });

const run = async () => {
    await prisma.users.deleteMany({ where: { username: USERNAME } });
    const user = await prisma.users.create({
        data: {
            username: USERNAME,
            password: await bcrypt.hash(PASSWORD, 10),
            name: "Refresh",
            surname: "Verify",
            email: "refresh_verify_user@example.invalid",
        },
    });

    console.log("1. Two PCs, one identical Chrome-on-Windows User-Agent");
    const pcA = await login();
    const pcB = await login();
    check("PC A login 200", pcA.status === 200, "got " + pcA.status);
    check("PC B login 200", pcB.status === 200, "got " + pcB.status);
    check("distinct refresh tokens", pcA.body.refreshToken !== pcB.body.refreshToken);
    let rows = await rowsFor(user.id);
    check("two session rows exist", rows.length === 2, "got " + rows.length);
    check("both rows share one deviceInfo", rows[0].deviceInfo === rows[1].deviceInfo, String(rows[0].deviceInfo));
    const sharedDevice = rows[0].deviceInfo;

    section("2");
    console.log("2. PC A still refreshes after PC B logged in (the production 403)");
    const aRefresh = await refresh(pcA.body.refreshToken);
    check("PC A refresh 200", aRefresh.status === 200, "got " + aRefresh.status + " " + JSON.stringify(aRefresh.body));
    check("PC A token rotated", aRefresh.body?.refreshToken !== pcA.body.refreshToken);
    check("PC A got an access token", typeof aRefresh.body?.token === "string");
    check("PC B refresh 200", (await refresh(pcB.body.refreshToken)).status === 200);
    check("still two rows", (await rowsFor(user.id)).length === 2);

    section("3");
    console.log("3. Rotated token works, superseded token honoured inside grace");
    const aSecond = await refresh(aRefresh.body.refreshToken);
    check("rotated token 200", aSecond.status === 200, "got " + aSecond.status);
    const replay = await refresh(aRefresh.body.refreshToken);
    check("superseded token 200 inside grace", replay.status === 200, "got " + replay.status);
    check("grace returns the winner's tokens", replay.body?.refreshToken === aSecond.body?.refreshToken);

    section("4");
    console.log("4. Three concurrent refreshes of one token");
    const racer = await login();
    const raced = await Promise.all([
        refresh(racer.body.refreshToken),
        refresh(racer.body.refreshToken),
        refresh(racer.body.refreshToken),
    ]);
    check("all three 200", raced.every((r) => r.status === 200), raced.map((r) => r.status).join(","));
    check("all three agree on one token", new Set(raced.map((r) => r.body?.refreshToken)).size === 1);

    section("5");
    console.log("5. Per-device cap (policy now lives in tokenService)");
    const before = (await rowsFor(user.id)).length;
    let lastLogin = await login();
    for (let i = 0; i < 6; i++) lastLogin = await login();
    rows = await rowsFor(user.id);
    check("capped at 5 for the device (was " + before + ", +7 logins)", rows.length === 5, "got " + rows.length);
    check("cap never evicts the session it just created", (await refresh(lastLogin.body.refreshToken)).status === 200);

    section("6");
    console.log("6. Rejections");
    check("unknown token 403", (await refresh("00000000-0000-4000-8000-000000000000")).status === 403);
    const expiredPlaintext = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const expiredRow = await prisma.userRefreshTokens.create({
        data: {
            userId: user.id,
            refreshTokenHash: hashRefreshToken(expiredPlaintext),
            deviceInfo: "Expired device",
            expiresAt: new Date(Date.now() - 60_000),
        },
    });
    check("expired token 403", (await refresh(expiredPlaintext)).status === 403);
    check(
        "expired row deleted on rejection",
        (await prisma.userRefreshTokens.findUnique({ where: { id: expiredRow.id } })) === null,
    );
    check("missing token 401", (await post("/refresh", {})).status === 401);

    section("7");
    console.log("7. Logout is scoped to its own session");
    const onOther = async () =>
        (await rowsFor(user.id)).filter((row) => row.deviceInfo !== sharedDevice);
    const keep = await login(FIREFOX_LINUX);
    const victim = await login(FIREFOX_LINUX);
    check("second device holds two rows", (await onOther()).length === 2, "got " + (await onOther()).length);
    const logout = await post("/logout", { refreshToken: victim.body.refreshToken }, FIREFOX_LINUX);
    check("logout 200", logout.status === 200, "got " + logout.status + " " + JSON.stringify(logout.body));
    check("logged-out token 403", (await refresh(victim.body.refreshToken)).status === 403);
    check("sibling session still refreshes", (await refresh(keep.body.refreshToken)).status === 200);
    check("one row left on that device", (await onOther()).length === 1, "got " + (await onOther()).length);

    console.log("");
    console.log("8. deviceId: two PCs, one User-Agent, distinct device ids");
    const D1 = uuid(1);
    const D2 = uuid(2);
    const identified = await prisma.users.create({
        data: {
            username: USERNAME + "_2",
            password: await bcrypt.hash(PASSWORD, 10),
            name: "Device",
            surname: "Verify",
            email: "refresh_verify_user_2@example.invalid",
        },
    });
    const loginAs = (deviceId?: string) =>
        post("/login", { username: USERNAME + "_2", password: PASSWORD, deviceId }, CHROME_WIN);

    const d1First = await loginAs(D1);
    const d2First = await loginAs(D2);
    let idRows = await rowsFor(identified.id);
    check("two rows for two device ids", idRows.length === 2, "got " + idRows.length);
    check("device ids stored", idRows.map((r) => r.deviceId).sort().join(",") === [D1, D2].sort().join(","), idRows.map((r) => r.deviceId).join(","));
    check("PC1 refreshes", (await refresh(d1First.body.refreshToken)).status === 200);
    check("PC2 refreshes", (await refresh(d2First.body.refreshToken)).status === 200);

    console.log("");
    console.log("9. deviceId: re-login on the same device reuses its own slot");
    const d1Second = await loginAs(D1);
    idRows = await rowsFor(identified.id);
    check("still two rows after re-login", idRows.length === 2, "got " + idRows.length);
    check("new token works", (await refresh(d1Second.body.refreshToken)).status === 200);
    check("PC2 session untouched by PC1 re-login", (await refresh(d2First.body.refreshToken)).status === 200);

    console.log("");
    console.log("10. deviceId: absent or malformed always inserts, never shares a slot");
    const legacyA = await loginAs(undefined);
    const legacyB = await loginAs(undefined);
    check("two deviceId-less logins are two rows", (await rowsFor(identified.id)).length === 4, "got " + (await rowsFor(identified.id)).length);
    check("both deviceId-less sessions refresh", (await refresh(legacyA.body.refreshToken)).status === 200 && (await refresh(legacyB.body.refreshToken)).status === 200);
    const malformed = await loginAs("not-a-uuid");
    check("malformed deviceId still logs in", malformed.status === 200, "got " + malformed.status);
    const malformedRow = (await rowsFor(identified.id)).find((r) => r.refreshTokenHash === hashRefreshToken(malformed.body.refreshToken));
    check("malformed deviceId stored as null", malformedRow?.deviceId === null, String(malformedRow?.deviceId));

    console.log("");
    console.log("11. deviceId: cap applies to deviceId-less rows only");
    for (let i = 0; i < 6; i++) await loginAs(undefined);
    const capped = await rowsFor(identified.id);
    check("deviceId-less rows capped at 5", capped.filter((r) => r.deviceId === null).length === 5, "got " + capped.filter((r) => r.deviceId === null).length);
    check("both identified sessions survived the cap", capped.filter((r) => r.deviceId !== null).length === 2, "got " + capped.filter((r) => r.deviceId !== null).length);

    console.log("");
    console.log("12. deviceId is scoped per user (no cross-account slot theft)");
    const otherUserSameDevice = await login(CHROME_WIN, D1);
    check("same deviceId under another user logs in", otherUserSameDevice.status === 200);
    check("it did not touch the other account's row", (await rowsFor(identified.id)).filter((r) => r.deviceId === D1).length === 1);
    check("both accounts' D1 sessions refresh", (await refresh(otherUserSameDevice.body.refreshToken)).status === 200 && (await refresh(d1Second.body.refreshToken)).status === 200);

    await prisma.users.delete({ where: { id: identified.id } });

    await prisma.users.delete({ where: { id: user.id } });
    check("cleanup removed user and tokens", (await prisma.userRefreshTokens.count({ where: { userId: user.id } })) === 0);

    console.log("");
    console.log(passed + " passed, " + failed + " failed");
    await prisma.$disconnect();
    process.exit(failed === 0 ? 0 : 1);
};

run().catch(async (err) => {
    console.error(err);
    await prisma.users.deleteMany({ where: { username: USERNAME } }).catch(() => {});
    await prisma.$disconnect();
    process.exit(1);
});
