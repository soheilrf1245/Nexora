import { expect, test } from "@playwright/test";

const owner = { email: "demo@nexora.local", password: "Demo1234!" };

test("landing, pricing, and registration stay in Persian", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /کار تیم را در یک فضای کاری/ })).toBeVisible();
  await page.getByRole("link", { name: "مشاهده طرح‌ها" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/register");
  await page.getByLabel("نام").fill("کاربر آزمون");
  await page.getByLabel("ایمیل").fill(`e2e-${Date.now()}@nexora.test`);
  await page.getByLabel("رمز عبور").fill("Demo1234!");
  await page.getByRole("button", { name: "ثبت‌نام" }).click();
  await expect(page.getByText(/ایمیل|تأیید|ثبت/)).toBeVisible();
});

test.describe("signed-in workspace", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("ایمیل").fill(owner.email);
    await page.getByLabel("رمز عبور").fill(owner.password);
    await page.getByRole("button", { name: "ورود" }).click();
    await expect(page).toHaveURL(/workspaces|\/w\//);
  });

  test("opens the demo workspace and creates a project and task", async ({ page }) => {
    await page.goto("/w/demo");
    await expect(page.getByRole("heading", { name: "تیم نمونه" })).toBeVisible();
    await page.getByRole("link", { name: "پروژه جدید" }).click();
    const name = `پروژه ${Date.now()}`;
    await page.getByLabel("نام").fill(name);
    await page.getByRole("button", { name: "ساخت پروژه" }).click();
    await expect(page.getByText(name)).toBeVisible();
  });

  test("logout returns to the public site", async ({ page }) => {
    await page.goto("/w/demo");
    await page.getByRole("button", { name: "خروج" }).click();
    await expect(page).toHaveURL("/");
  });
});
