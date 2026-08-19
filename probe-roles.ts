import prisma from "./src/config/prisma";
import { getRoleByCode, getRoleById, getRoles } from "./src/models/roleModel";

const PREFIX = "role_probe_";
const ROLE_COUNT = 10;

const purge = async () => {
    const roles = await prisma.roles.findMany({
        where: { code: { startsWith: PREFIX } },
        select: { id: true },
    });
    const ids = roles.map((r) => r.id);
    await prisma.rolePermissions.deleteMany({ where: { roleId: { in: ids } } });
    await prisma.userRoles.deleteMany({ where: { roleId: { in: ids } } });
    await prisma.roles.deleteMany({ where: { id: { in: ids } } });
    await prisma.permissions.deleteMany({
        where: { code: { startsWith: PREFIX } },
    });
};

const seed = async () => {
    await purge();
    const permissions = [];
    for (let p = 0; p < 4; p++) {
        permissions.push(
            await prisma.permissions.create({
                data: { name: `${PREFIX}p${p}`, code: `${PREFIX}p${p}` },
            }),
        );
    }
    const ids = [];
    for (let n = 0; n < ROLE_COUNT; n++) {
        const role = await prisma.roles.create({
            data: { name: `${PREFIX}${n}`, code: `${PREFIX}${n}` },
        });
        for (const permission of permissions) {
            await prisma.rolePermissions.create({
                data: { roleId: role.id, permissionId: permission.id },
            });
        }
        ids.push(role.id);
    }
    return ids;
};

const run = async () => {
    const ids = await seed();
    console.log("MARK byId");
    const one = await getRoleById(ids[0]);
    console.log("MARK byCode");
    const byCode = await getRoleByCode(`${PREFIX}0`);
    console.log("MARK list");
    const all = await getRoles();
    console.log("MARK end");

    console.log("SHAPE byId permissions=" + one?.permissions?.length + " firstCode=" + one?.permissions?.[0]?.code + " rolePermissionId=" + ((one?.permissions?.[0] as any)?.rolePermissionId !== undefined));
    console.log("SHAPE byCode permissions=" + byCode?.permissions?.length + " id=" + (byCode?.id === ids[0]));
    const probeRoles = all.filter((r) => (r.code ?? "").startsWith(PREFIX));
    console.log("SHAPE list probeRoles=" + probeRoles.length + " allHave4=" + probeRoles.every((r) => r.permissions?.length === 4));
    await purge();
    await prisma.$disconnect();
};

run().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
