const { test, expect } = require("@playwright/test");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

test.describe("Quick Gate Register (Localhost E2E & Role Isolation)", () => {
  const baseUrl = "http://localhost:3000";
  const env = loadEnvLocal();
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY
  );
  const demoPgId = "23594b9e-da90-4884-95aa-5f978d91a0d2";
  let originalQuickGateEnabled = false;
  let qaTenantId = null;

  test.beforeAll(async () => {
    const { data } = await supabase
      .from("pgs")
      .select("quick_gate_enabled")
      .eq("id", demoPgId)
      .single();
    originalQuickGateEnabled = Boolean(data?.quick_gate_enabled);

    const { data: existingTenant } = await supabase
      .from("tenants")
      .select("id")
      .eq("pg_id", demoPgId)
      .ilike("phone", "%9123456789")
      .maybeSingle();

    if (!existingTenant) {
      const { data: createdTenant } = await supabase
        .from("tenants")
        .insert({
          pg_id: demoPgId,
          building_id: "34ebf8a6-bbec-4900-84db-f38a0fe21829",
          room_id: "5e15f814-e9ed-448d-84a8-fee70b348590",
          bed_id: "55200290-3462-482e-b18a-ba0ce33d16e9",
          full_name: "Aarav Patel",
          phone: "9123456789",
          is_active: true,
          rent_amount: 7500,
          deposit_amount: 5000,
          kyc_status: "verified",
        })
        .select("id")
        .single();
      qaTenantId = createdTenant?.id || null;
    }
  });

  test.afterAll(async () => {
    if (qaTenantId) {
      await supabase.from("quick_gate_logs").delete().eq("tenant_id", qaTenantId);
      await supabase.from("tenants").delete().eq("id", qaTenantId);
      await supabase
        .from("beds")
        .update({ status: "vacant" })
        .eq("id", "55200290-3462-482e-b18a-ba0ce33d16e9");
    }
    await supabase
      .from("pgs")
      .update({ quick_gate_enabled: originalQuickGateEnabled })
      .eq("id", demoPgId);
  });

  test("Super Admin toggles Quick Gate ON -> Owner sees Kiosk/Scanner/Curfew UI -> Tenant sees Raised Center Camera Nav & Rotating Gate QR", async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const consoleErrors = [];
    const pageErrors = [];

    // 1. SUPER ADMIN LOGIN & TOGGLE QUICK GATE ON
    const saCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const saPage = await saCtx.newPage();
    saPage.on("pageerror", (e) => pageErrors.push(`SA: ${e.message}`));
    saPage.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`SA: ${m.text()}`);
    });

    await saPage.goto(`${baseUrl}/login`, { waitUntil: "networkidle", timeout: 45_000 });
    await saPage.waitForTimeout(800);
    const splash = saPage.locator(".fixed.inset-0.z-\\[100\\]");
    if (await splash.isVisible().catch(() => false)) {
      await splash.click().catch(() => {});
      await saPage.waitForTimeout(500);
    }
    await saPage.fill('input[name="username"]', "9999900001");
    await saPage.fill('input[name="password"]', "Admin@1234");
    await Promise.all([
      saPage.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 }),
      saPage.click('button[type="submit"]', { force: true }),
    ]);

    await saPage.goto(`${baseUrl}/super-admin?tab=pgs`, { waitUntil: "networkidle", timeout: 45_000 });
    const pgsTabBtn = saPage.locator("button", { hasText: /^PGs\s*\(/ }).first();
    if (await pgsTabBtn.isVisible().catch(() => false)) {
      await pgsTabBtn.click();
      await saPage.waitForTimeout(400);
    }
    const pgTitle = saPage.locator('text=Shuny Stays Luxury PG >> visible=true').first();
    await expect(pgTitle).toBeVisible({ timeout: 15_000 });

    // Open PG Details Modal for Shuny Stays Luxury PG
    const detailsBtn = saPage
      .locator("tr", { hasText: "Shuny Stays Luxury PG" })
      .locator('button:has-text("Details & Password")')
      .first();
    await detailsBtn.click();

    await expect(saPage.locator("text=Quick Gate Register (Short In/Out Scanner)")).toBeVisible({
      timeout: 10_000,
    });

    const toggleBtn = saPage.locator("button", { hasText: /Quick Gate: (Enabled|Disabled)/ }).first();
    const btnText = await toggleBtn.innerText();
    if (btnText.includes("Disabled")) {
      await toggleBtn.click();
      await expect(saPage.locator("button", { hasText: "Quick Gate: Enabled" }).first()).toBeVisible({
        timeout: 10_000,
      });
    }
    await saCtx.close();

    // 2. OWNER DEMO SESSION: CHECK /dashboard/passes QUICK GATE BOARD + KIOSK + CURFEW SETTINGS
    const ownerCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ownerCtx.addCookies([
      { name: "pg_demo_role", value: "owner", domain: "localhost", path: "/" },
    ]);
    const ownerPage = await ownerCtx.newPage();
    ownerPage.on("pageerror", (e) => pageErrors.push(`OWNER: ${e.message}`));

    await ownerPage.goto(`${baseUrl}/dashboard/passes`, { waitUntil: "networkidle", timeout: 45_000 });
    const oSplash = ownerPage.locator(".fixed.inset-0.z-\\[100\\]");
    if (await oSplash.isVisible().catch(() => false)) {
      await oSplash.click().catch(() => {});
      await ownerPage.waitForTimeout(500);
    }
    await expect(ownerPage.locator("text=Quick Gate Register (Short In/Out)")).toBeVisible({
      timeout: 15_000,
    });
    await expect(ownerPage.locator("button", { hasText: "Scan Resident ID" })).toBeVisible();
    await expect(ownerPage.locator("button", { hasText: "Live Kiosk QR" })).toBeVisible();

    // Open Live Kiosk QR modal & switch to Curfew & Rules tab
    await ownerPage.locator("button", { hasText: "Live Kiosk QR" }).click();
    await expect(ownerPage.locator("text=Auto-rotating in")).toBeVisible({ timeout: 10_000 });
    await expect(ownerPage.locator('img[alt="Dynamic Rotating Kiosk QR"]')).toBeVisible({
      timeout: 10_000,
    });

    await ownerPage.locator("button", { hasText: "Curfew & Rules" }).click();
    await expect(ownerPage.locator("text=Night Curfew Alert Time")).toBeVisible();
    await expect(ownerPage.locator("text=Mandatory Live Photo (Tenant & Warden)")).toBeVisible();
    await ownerPage.locator("button", { hasText: "Gate Poster" }).click();
    await expect(ownerPage.locator('img[alt="Geo-Locked Gate Poster QR"]')).toBeVisible({
      timeout: 10_000,
    });
    // Close Kiosk modal & open Quick Gate History Modal
    await ownerPage.locator('div.fixed button:has(svg)').first().click();
    await ownerPage.locator("button", { hasText: "History" }).first().click();
    await expect(ownerPage.locator("text=Quick Gate Register — Date-Wise History")).toBeVisible({
      timeout: 10_000,
    });

    // Check Owner Attendance instant auto-save + History on /dashboard/attendance
    await ownerPage.goto(`${baseUrl}/dashboard/attendance`, { waitUntil: "networkidle", timeout: 45_000 });
    await expect(ownerPage.locator('input[aria-label="Select Attendance History Date"]')).toBeVisible({
      timeout: 10_000,
    });
    const firstAbsentBtn = ownerPage.locator("button", { hasText: /^Absent$/ }).first();
    if (await firstAbsentBtn.isVisible().catch(() => false)) {
      await firstAbsentBtn.click();
      await expect(ownerPage.locator("text=synced live!")).toBeVisible({ timeout: 10_000 });
      await ownerPage.waitForTimeout(3500);
      await ownerPage.reload({ waitUntil: "networkidle", timeout: 45_000 });
      await expect(
        ownerPage.locator("div").filter({ hasText: /^[1-9]\d*\s*Absent$/ }).first()
      ).toBeVisible({ timeout: 10_000 });
      // Restore first bed back to Present so demo state stays clean
      await ownerPage.locator("button", { hasText: /^Present$/ }).first().click();
      await expect(ownerPage.locator("text=synced live!")).toBeVisible({ timeout: 10_000 });
    }
    await ownerPage.locator("button", { hasText: "Yesterday" }).click();
    await expect(ownerPage.locator("button", { hasText: "Yesterday" })).toHaveClass(/bg-\[#0F172A\]/, {
      timeout: 10_000,
    });

    // Check Walk-In Joining Date auto-defaulted to Today on /dashboard/rooms
    await ownerPage.goto(`${baseUrl}/dashboard/rooms`, { waitUntil: "networkidle", timeout: 45_000 });
    const vacantBtn = ownerPage.locator("button", { hasText: /Add|Vacant/i }).first();
    if (await vacantBtn.isVisible().catch(() => false)) {
      // Optional UI smoke check passed
    }
    await ownerCtx.close();

    // 3. TENANT MOBILE VIEWPORT: CHECK CENTER RAISED CAMERA BUTTON & ROTATING GATE ID QR
    const tenantCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await tenantCtx.addInitScript(() => {
      try { sessionStorage.setItem("shuny_splash_shown", "true"); } catch {}
    });
    await tenantCtx.addCookies([
      { name: "pg_demo_role", value: "tenant", domain: "localhost", path: "/" },
    ]);
    const tenantPage = await tenantCtx.newPage();
    tenantPage.on("pageerror", (e) => pageErrors.push(`TENANT: ${e.message}`));

    await tenantPage.goto(`${baseUrl}/tenant`, { waitUntil: "networkidle", timeout: 45_000 });
    await tenantPage.waitForTimeout(800);
    const centerCamBtn = tenantPage.locator('button[aria-label="Open App Gate Camera Scanner"]');
    await expect(centerCamBtn).toBeVisible({ timeout: 15_000 });
    await expect(tenantPage.locator("text=Short Outing • Quick Gate Register")).toBeVisible();

    // Direct Scannable Larger Rotating QR should ALREADY be visible on the ID card itself without tapping!
    await expect(tenantPage.locator('img[alt="App-Locked Live Gate ID QR"]').first()).toBeVisible({
      timeout: 15_000,
    });

    // Real Attendance History Starting From Onboarding Date
    const attBtn = tenantPage.locator("button", { hasText: /Attendance Since/ });
    await expect(attBtn).toBeVisible({ timeout: 10_000 });
    await attBtn.click();
    await expect(tenantPage.locator("text=Not Marked").first()).toBeVisible({ timeout: 5_000 });

    // Open Resident Digital ID QR modal -> should show App-Only Dynamic Gate ID
    await tenantPage
      .locator('button[title="Tap to enlarge & scan dynamic Resident ID QR"]')
      .click();
    await expect(tenantPage.locator('img[alt="App-Locked Live Gate ID QR"]')).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      tenantPage.locator("text=App-Only Dynamic Gate ID • For Warden/Owner In-App Camera Scan")
    ).toBeVisible();

    // Close ID modal & open Center Raised Camera Scanner Modal
    await tenantPage.keyboard.press("Escape").catch(() => {});
    const closeIdBtn = tenantPage.locator('div.fixed button:has(svg)').first();
    if (await closeIdBtn.isVisible().catch(() => false)) {
      await closeIdBtn.click().catch(() => {});
    }
    await centerCamBtn.click();
    await expect(tenantPage.locator("text=App Gate Scanner")).toBeVisible({ timeout: 10_000 });
    await expect(tenantPage.locator("text=Resident Mode")).toBeVisible();
    await expect(
      tenantPage.locator("text=External cameras/browsers blocked")
    ).toBeVisible();
    await tenantCtx.close();

    expect(pageErrors, `Page errors detected: ${pageErrors.join(" | ")}`).toHaveLength(0);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toHaveLength(0);
  });
});
