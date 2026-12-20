import { chromium, expect } from "@playwright/test";
const baseURL = process.argv[2] ?? "http://127.0.0.1:3100";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    acceptDownloads: true,
  });
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => console.warn(e.message));
  page.on("requestfailed", (r) => {
    if (r.url().includes("API-docs")) console.warn(r.url(), r.failure());
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("dialog").getByText("Upload GOOD file").click();
  await page.getByText("Preview demo inventory").click();
  await expect(page.getByText("Review GOOD snapshot")).toBeVisible();
  console.log(await page.getByText(/unmatched characters/).innerText());
  await page.getByText("Confirm import").click();
  await page.getByText(/Plan builds & Abyss teams/).click();
  await page
    .locator("select")
    .filter({ has: page.locator('option[value="pair"]') })
    .selectOption("pair");
  await page.getByRole("button", { name: "Find paired teams" }).click();
  await expect(page.locator(".plan-side")).toHaveCount(2);
  await expect(page.locator(".plan-side .plan-member")).toHaveCount(8);
  console.log(
    await page.locator(".plan-side > p:first-of-type").allTextContents(),
  );
  console.log(
    await page
      .getByText(/GI-Rec/)
      .first()
      .innerText(),
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export plan/ }).click();
  const file = await wait;
  const stream = await file.createReadStream();
  let raw = "";
  for await (const chunk of stream) raw += chunk.toString();
  const data = JSON.parse(raw);
  const rows = data.selected.halves.flatMap((h) => h.rows);
  expect(new Set(rows.map((r) => r.weapon.copy)).size).toBe(8);
  expect(
    new Set(rows.flatMap((r) => r.moves.map((m) => m.artifact.id))).size,
  ).toBe(40);
  console.log(
    "Eight characters, eight weapon copies, forty distinct artifacts",
  );
} finally {
  await browser.close();
}
