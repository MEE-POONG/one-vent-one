import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const exec = promisify(execFile);

test(
  "Designated super admin humansaees0@gmail.com can always recover password and stays SUPER_ADMIN",
  { timeout: 180000 },
  async (t) => {
    const replica = await MongoMemoryReplSet.create({
      binary: { version: "8.0.17" },
      replSet: { count: 1, storageEngine: "wiredTiger" },
    });
    const previous = {
      DATABASE_URL: process.env.DATABASE_URL,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
      BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    };
    const cleanup: { disconnect?: () => Promise<void> } = {};
    t.after(async () => {
      await cleanup.disconnect?.();
      await replica.stop();
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });

    process.env.DATABASE_URL = replica.getUri("oneventone_super_admin_test");
    process.env.BETTER_AUTH_SECRET =
      "isolated-super-admin-test-secret-0123456789abcdef";
    process.env.BETTER_AUTH_URL = "http://127.0.0.1:3000";

    await exec(
      process.execPath,
      ["node_modules/prisma/build/index.js", "db", "push", "--skip-generate"],
      { env: process.env, encoding: "utf8", timeout: 60000 },
    );

    const { prisma } = await import("../src/server/db");
    cleanup.disconnect = () => prisma.$disconnect();

    const { POST } = await import("../src/app/api/password-recovery/route");
    const { auth } = await import("../src/server/auth");
    const { updateStaff } = await import("../src/server/services/administration");
    const { DEFAULT_SUPER_ADMIN_EMAIL, isDesignatedSuperAdminEmail } =
      await import("../src/server/auth/super-admin");

    assert.equal(DEFAULT_SUPER_ADMIN_EMAIL, "humansaees0@gmail.com");
    assert.equal(isDesignatedSuperAdminEmail("HumansAees0@Gmail.com "), true);
    assert.equal(isDesignatedSuperAdminEmail("random@example.invalid"), false);

    const postRecovery = async (body: unknown) => {
      const response = await POST(
        new Request("http://127.0.0.1:3000/api/password-recovery", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://127.0.0.1:3000",
          },
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({}) },
      );
      return { status: response.status, json: await response.json() };
    };

    // Unknown regular emails still fail with 404.
    const unknown = await postRecovery({
      action: "request",
      email: "nobody@example.invalid",
    });
    assert.equal(unknown.status, 404);

    // 1) Works even when humansaees0@gmail.com does not exist in DB yet.
    const req1 = await postRecovery({
      action: "request",
      email: "HumansAees0@Gmail.com",
    });
    assert.equal(req1.status, 200);
    assert.equal(req1.json.data.email, DEFAULT_SUPER_ADMIN_EMAIL);
    assert.match(req1.json.data.demoOtp, /^\d{6}$/);

    const reset1 = await postRecovery({
      action: "reset",
      email: DEFAULT_SUPER_ADMIN_EMAIL,
      code: req1.json.data.demoOtp,
      newPassword: "SuperPassword123!",
    });
    assert.equal(reset1.status, 200);
    assert.equal(reset1.json.data.reset, true);

    const login1 = await auth.api.signInEmail({
      body: {
        email: DEFAULT_SUPER_ADMIN_EMAIL,
        password: "SuperPassword123!",
      },
    });
    assert.equal(login1.user.email, DEFAULT_SUPER_ADMIN_EMAIL);
    assert.deepEqual(
      (login1.user as { roles?: string[] }).roles,
      ["CUSTOMER", "SUPER_ADMIN"],
    );

    // 2) Cannot be demoted via updateStaff even by another SUPER_ADMIN.
    const otherOwner = await prisma.user.create({
      data: {
        name: "Other Owner",
        email: "other-owner@example.invalid",
        roles: ["CUSTOMER", "SUPER_ADMIN"],
      },
    });
    await assert.rejects(
      updateStaff(
        { id: otherOwner.id, roles: ["CUSTOMER", "SUPER_ADMIN"] },
        {
          userId: login1.user.id,
          role: "CUSTOMER",
          reason: "Attempted demotion",
        },
        randomUUID(),
      ),
      { code: "FORBIDDEN" },
    );

    // 3) Works even if credential account is removed and role was lowered in DB,
    // and never hits rate limit across repeated forgot-password clicks.
    await prisma.account.deleteMany({ where: { userId: login1.user.id } });
    await prisma.user.update({
      where: { id: login1.user.id },
      data: { roles: ["CUSTOMER"], emailVerified: false },
    });

    let lastOtp = "";
    for (let i = 0; i < 18; i++) {
      const repeated = await postRecovery({
        action: "request",
        email: DEFAULT_SUPER_ADMIN_EMAIL,
      });
      assert.equal(repeated.status, 200);
      lastOtp = repeated.json.data.demoOtp;
    }

    const reset2 = await postRecovery({
      action: "reset",
      email: DEFAULT_SUPER_ADMIN_EMAIL,
      code: lastOtp,
      newPassword: "NewSuperPassword456!",
    });
    assert.equal(reset2.status, 200);

    const login2 = await auth.api.signInEmail({
      body: {
        email: DEFAULT_SUPER_ADMIN_EMAIL,
        password: "NewSuperPassword456!",
      },
    });
    assert.equal(login2.user.email, DEFAULT_SUPER_ADMIN_EMAIL);
    assert.deepEqual(
      (login2.user as { roles?: string[] }).roles,
      ["CUSTOMER", "SUPER_ADMIN"],
    );
  },
);
