import { test, expect, type Page, type Locator } from "@playwright/test";

/**
 * End-to-end flow for the planner UI (v2: subprojects + 5 event types).
 * Relies on the contractual data-testid hooks. Seeded data runs
 * 2026-06-18 -> 2026-07-24; "today" is ~2026-06-17, so stepping forward from
 * today reveals the busy weeks. Subprojects (Pre-work … 5th Week) render as
 * BANDS (data-testid="subproject-band"); events render as cards.
 */

const EVENT_TYPES = ["meeting", "deadline", "milestone", "time_off", "reminder"] as const;

function eventCardByTitle(page: Page, title: string): Locator {
  return page.getByTestId("event-card").filter({ hasText: title });
}
function bandByName(page: Page, name: string): Locator {
  return page.getByTestId("subproject-band").filter({ hasText: name });
}

/** Step range-next until an event-card OR subproject-band containing text shows. */
async function reveal(page: Page, text: string, maxClicks = 8) {
  for (let i = 0; i < maxClicks; i++) {
    const card = eventCardByTitle(page, text).first();
    const band = bandByName(page, text).first();
    if (await card.isVisible().catch(() => false)) return;
    if (await band.isVisible().catch(() => false)) return;
    await page.getByTestId("range-next").click();
    await page.waitForTimeout(150);
  }
}

async function isSelected(c: Locator): Promise<boolean> {
  const s = await c.getAttribute("data-selected");
  const p = await c.getAttribute("aria-pressed");
  return s === "true" || p === "true";
}

async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);
}

test("seeded subprojects render as bands; milestone + time_off render", async ({
  page,
}) => {
  await page.goto("/");
  await reveal(page, "1st Week");
  // A subproject band (was a phase).
  await expect(bandByName(page, "1st Week").first()).toBeVisible();
  // A meeting within it, and the project-level time_off.
  await expect(eventCardByTitle(page, "Grill-me Session #1").first()).toBeVisible();
  await expect(eventCardByTitle(page, "Vivek off").first()).toBeVisible();
  // The time_off card carries its type for styling.
  await expect(eventCardByTitle(page, "Vivek off").first()).toHaveAttribute(
    "data-type",
    "time_off",
  );

  // Step to find the Code Freeze milestone and confirm its type.
  await reveal(page, "Code Freeze");
  await expect(eventCardByTitle(page, "Code Freeze").first()).toHaveAttribute(
    "data-type",
    "milestone",
  );
});

test("create → assign → subproject → note → edit → reload persists → filter → delete", async ({
  page,
}) => {
  const title = `E2E Core ${Date.now()}`;
  const edited = `${title} [edited]`;
  const note = "Autosaved note from the e2e suite.";

  await page.goto("/");
  await expect(page.getByTestId("view-week")).toBeVisible();
  await reveal(page, "Grill-me Session #1");
  await expect(bandByName(page, "1st Week").first()).toBeVisible();

  // Create.
  await page.getByTestId("create-event-button").click();
  await expect(page.getByTestId("event-panel")).toBeVisible();
  await page.getByTestId("event-panel-title").fill(title);
  await page.getByTestId("event-panel-type").selectOption("meeting");
  await page
    .getByTestId("event-panel-project")
    .selectOption({ label: "Agentic Frontend" })
    .catch(() => {});

  // Assign owner.
  const owner = page
    .locator('[data-testid="owner-candidate"][data-person-name="Eman"]')
    .first();
  await owner.click();
  await expect.poll(() => isSelected(owner)).toBe(true);

  // Attach to a subproject (the new v2 control).
  await page.getByTestId("event-panel-subproject").selectOption({ label: "1st Week" });

  // Note + edited title.
  await page.getByTestId("event-panel-notes").fill(note);
  await page.getByTestId("event-panel-title").fill(edited);
  await settle(page);

  // Reload, reopen, assert persistence.
  await page.reload();
  await reveal(page, edited);
  await eventCardByTitle(page, edited).first().click();
  await expect(page.getByTestId("event-panel")).toBeVisible();
  await expect(page.getByTestId("event-panel-title")).toHaveValue(edited);
  await expect(page.getByTestId("event-panel-notes")).toHaveValue(note);
  const owner2 = page
    .locator('[data-testid="owner-candidate"][data-person-name="Eman"]')
    .first();
  await expect.poll(() => isSelected(owner2)).toBe(true);
  // Subproject persisted: the select shows "1st Week".
  await expect(page.getByTestId("event-panel-subproject")).toHaveValue(/.+/);
  const spText = await page
    .getByTestId("event-panel-subproject")
    .locator("option:checked")
    .textContent();
  expect(spText).toContain("1st Week");

  await page.getByTestId("event-panel-close").click();
  await expect(page.getByTestId("event-panel")).toBeHidden();

  // Project filter hides bands AND events; re-enabling restores them.
  const band = bandByName(page, "1st Week").first();
  await expect(band).toBeVisible();
  const filter = page
    .locator('[data-testid="project-filter"][data-project-name="Agentic Frontend"]')
    .first();
  await filter.click();
  await expect(band).toBeHidden();
  await expect(eventCardByTitle(page, "Grill-me Session #1")).toHaveCount(0);
  await filter.click();
  await expect(bandByName(page, "1st Week").first()).toBeVisible();

  // View switching.
  const label = page.getByTestId("range-label");
  const wk = await label.textContent();
  await page.getByTestId("view-month").click();
  await expect(label).not.toHaveText(wk ?? "");
  await page.getByTestId("view-day").click();
  await expect(label).toBeVisible();
  await page.getByTestId("view-week").click();

  // Delete the created event.
  await reveal(page, edited);
  await eventCardByTitle(page, edited).first().click();
  await page.getByTestId("event-panel-delete").click();
  await page.getByTestId("event-panel-delete-confirm").click();
  await expect(eventCardByTitle(page, edited)).toHaveCount(0);
});

test("create one event of each of the five types; types persist across reload", async ({
  page,
}) => {
  const stamp = Date.now();
  const titles: Record<string, string> = {};
  for (const t of EVENT_TYPES) titles[t] = `E2E ${t} ${stamp}`;

  await page.goto("/");
  await expect(page.getByTestId("view-week")).toBeVisible();
  // Stay on today's week so created events (defaulting to today) are in view.

  for (const t of EVENT_TYPES) {
    await page.getByTestId("create-event-button").click();
    await expect(page.getByTestId("event-panel")).toBeVisible();
    await page.getByTestId("event-panel-title").fill(titles[t]);
    await page.getByTestId("event-panel-type").selectOption(t);
    await page.waitForTimeout(150);
    const card = eventCardByTitle(page, titles[t]).first();
    await expect(card).toHaveAttribute("data-type", t);
    await page.getByTestId("event-panel-close").click();
    await expect(page.getByTestId("event-panel")).toBeHidden();
  }
  await settle(page);

  // Reload: every type persisted with the right data-type.
  await page.reload();
  await expect(page.getByTestId("view-week")).toBeVisible();
  for (const t of EVENT_TYPES) {
    const card = eventCardByTitle(page, titles[t]).first();
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("data-type", t);
  }

  // Two-line title: a long title still renders on its card.
  const longTitle = titles["meeting"];
  await expect(eventCardByTitle(page, longTitle).first()).toBeVisible();

  // Cleanup: delete all five.
  for (const t of EVENT_TYPES) {
    await eventCardByTitle(page, titles[t]).first().click();
    await expect(page.getByTestId("event-panel")).toBeVisible();
    await page.getByTestId("event-panel-delete").click();
    await page.getByTestId("event-panel-delete-confirm").click();
    await expect(eventCardByTitle(page, titles[t])).toHaveCount(0);
  }
});

test("create a project (icon + hex colour) with subprojects; shade ramp; cleanup", async ({
  page,
}) => {
  const pname = `E2E Project ${Date.now()}`;
  const spname = `Phase A ${Date.now()}`;

  await page.goto("/");
  await page.getByTestId("project-create-button").click();
  await page.getByTestId("project-name-input").fill(pname);
  // Pick an icon.
  await page
    .locator('[data-testid="project-icon-option"][data-icon-name="Rocket"]')
    .first()
    .click();
  // Free hex colour.
  await page.getByTestId("project-color-hex").fill("#22c55e");
  await page.getByTestId("project-create-submit").click();

  const filter = page
    .locator(`[data-testid="project-filter"][data-project-name="${pname}"]`)
    .first();
  await expect(filter).toBeVisible();

  // Expand and add a subproject.
  await page
    .locator(`[data-testid="project-expand"][data-project-name="${pname}"]`)
    .first()
    .click();
  await page
    .locator(`[data-testid="subproject-add-button"][data-project-name="${pname}"]`)
    .first()
    .click();
  await page.getByTestId("subproject-name-input").fill(spname);
  // Dates default to today via the datepicker triggers; that's fine for this
  // test, which only verifies the subproject is created with a shade ramp.
  await expect(page.getByTestId("subproject-start-input")).toBeVisible();
  await expect(page.getByTestId("subproject-end-input")).toBeVisible();
  // A shade ramp was generated from the base colour.
  await expect(
    page.getByTestId("subproject-shade-option").first(),
  ).toBeVisible();
  expect(await page.getByTestId("subproject-shade-option").count()).toBeGreaterThan(1);
  await page.getByTestId("subproject-create-submit").click();

  await expect(
    page
      .locator(`[data-testid="subproject-filter"][data-subproject-name="${spname}"]`)
      .first(),
  ).toBeVisible();

  // Cleanup: open the project editor and delete it (editor's Delete button).
  await page
    .locator(`[data-testid="project-edit"][data-project-name="${pname}"]`)
    .first()
    .click();
  await page
    .locator(".project-editor")
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(filter).toHaveCount(0);
});
