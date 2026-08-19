import bcrypt from "bcryptjs";
import prisma from "./src/config/prisma";

const BASE = `http://127.0.0.1:${process.env.VERIFY_PORT || "3011"}/api`;
const USERNAME = "rl_probe_admin";
const PASSWORD = "rl-probe-pass-123";
const PREFIX = "rl_probe_";

let passed = 0, failed = 0;
const check = (label: string, ok: boolean, detail = "") => {
    if (ok) { passed++; console.log("  PASS  " + label); }
    else { failed++; console.log("  FAIL  " + label + (detail ? "  <- " + detail : "")); }
};

const purge = async () => {
    const roles = await prisma.roles.findMany({ where: { code: { startsWith: PREFIX } }, select: { id: true } });
    const ids = roles.map((r) => r.id);
    await prisma.rolePermissions.deleteMany({ where: { roleId: { in: ids } } });
    await prisma.userRoles.deleteMany({ where: { roleId: { in: ids } } });
    await prisma.roles.deleteMany({ where: { id: { in: ids } } });
    await prisma.permissions.deleteMany({ where: { code: { startsWith: PREFIX } } });
    await prisma.userRefreshTokens.deleteMany({ where: { user: { username: USERNAME } } });
    await prisma.userRoles.deleteMany({ where: { user: { username: USERNAME } } });
    await prisma.users.deleteMany({ where: { username: USERNAME } });
};

const run = async () => {
    await purge();
    const adminRole = (await prisma.roles.findUnique({ where: { code: "ADMIN" } }))
        ?? (await prisma.roles.create({ data: { name: "Admin", code: "ADMIN" } }));
    const admin = await prisma.users.create({
        data: { username: USERNAME, password: await bcrypt.hash(PASSWORD, 10), name: "Rl", surname: "Probe", email: "rl_probe@example.invalid" },
    });
    await prisma.userRoles.create({ data: { userId: admin.id, roleId: adminRole.id } });

    const loginRes = await fetch(`${BASE}/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "probe" },
        body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
    });
    const { token } = await loginRes.json();
    const call = async (method: string, path: string, body?: unknown) => {
        const res = await fetch(BASE + path, {
            method,
            headers: { "Content-Type": "application/json", "User-Agent": "probe", Authorization: `Bearer ${token}` },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        const text = await res.text();
        let parsed: any = null;
        try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
        return { status: res.status, body: parsed };
    };

    const created = await call("POST", "/role/create", { name: `${PREFIX}role`, code: `${PREFIX}role` });
    check("create role -> 200", created.status === 200, `status ${created.status} ${JSON.stringify(created.body).slice(0,110)}`);
    const roleId = created.body?.id;
    check("create role -> permissions is an array (was absent)", Array.isArray(created.body?.permissions), JSON.stringify(created.body));

    const permission = await prisma.permissions.create({ data: { name: `${PREFIX}perm`, code: `${PREFIX}perm` } });
    await prisma.rolePermissions.create({ data: { roleId, permissionId: permission.id } });

    const one = await call("POST", `/role/${roleId}`);
    check("get role -> permission attached", one.status === 200 && one.body?.permissions?.length === 1 && one.body.permissions[0].code === `${PREFIX}perm`, JSON.stringify(one.body?.permissions));
    check("get role -> rolePermissionId present", one.body?.permissions?.[0]?.rolePermissionId !== undefined, JSON.stringify(one.body?.permissions?.[0]));

    const updated = await call("PUT", `/role/${roleId}`, { id: roleId, name: `${PREFIX}renamed` });
    check("update role -> 200 and renamed", updated.status === 200 && updated.body?.name === `${PREFIX}renamed`, JSON.stringify(updated.body).slice(0,110));
    check("update role -> keeps its permissions", updated.body?.permissions?.length === 1, JSON.stringify(updated.body?.permissions));

    const list = await call("POST", "/role");
    const mine = (Array.isArray(list.body) ? list.body : []).find((r: any) => r.id === roleId);
    check("list roles -> includes it with permissions", mine?.permissions?.length === 1, JSON.stringify(mine));
    check("list roles -> every row has permissions array", Array.isArray(list.body) && list.body.every((r: any) => Array.isArray(r.permissions)), "rows: " + (Array.isArray(list.body) ? list.body.length : "n/a"));

    const duplicate = await call("POST", "/role/create", { name: `${PREFIX}role`, code: `${PREFIX}role` });
    check("duplicate code -> 400 (getRoleByCode existence check still works)", duplicate.status === 400, `status ${duplicate.status}`);

    await purge();
    console.log(`\n${passed} passed, ${failed} failed`);
    await prisma.$disconnect();
    process.exit(failed === 0 ? 0 : 1);
};

run().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
