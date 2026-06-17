import { test, expect, type Page, type Locator } from "@playwright/test";

/**
 * End-to-end flow for the planner UI. Relies on the contractual data-testid
 * hooks. Seeded events run 2026-06-18 -> 2026-07-24; "today" is ~2026-06-17,
 * so stepping forward one week from today reveals "1st Week" / the grill-me
 * sessions. The test is written to be resilient (web-first assertions,
 * text/attribute filtering) and self-cleans the event it creates.
 */

const UNIQUE_TITLE = `E2E Test Event ${Date.now()}`;
const EDITED_TITLE = `${UNIQUE_TITLE} [edited]`;
const NOTE_TEXT = "Autosaved note from the e2e suite.";
const OWNER_NAME = "Eman";

/** Locate an event-card by (a substring of) its title. */
function eventCardByTitle(page: Page, title: string): Locator {
  return page.getByTestId("event-card").filter({ hasText: title });
}

/** Step `range-next` until a card containing `text` is visible (capped). */
async function revealEventCard(page: Page, text: string, maxClicks = 6) {
  const card = eventCardByTitle(page, text).first();
  for (let i = 0; i < maxClicks; i++) {
    if (await card.isVisible().catch(() => false)) return;
    await page.getByTestId("range-next").click();
    // brief settle for the view to re-render
    await page.waitForTimeout(150);
  }
  await expect(card).toBeVisible();
}

/** Whether a testid'd candidate is in the selected state. */
async function isSelected(candidate: Locator): Promise<boolean> {
  const selected = await candidate.getAttribute("data-selected");
  const pressed = await candidate.getAttribute("aria-pressed");
  return selected === "true" || pressed === "true";
}

test("plan, assign, persist, filter, and delete an event", async ({ page }) => {
  // 1. Load app; default view is Week; seeded project is in the sidebar.
  await page.goto("/");
  await expect(page.getByTestId("view-week")).toBeVisible();

  const seededProjectFilter = page
    .getByTestId("project-filter")
    .filter({ has: page.locator('[data-project-name="Agentic Frontend"]') })
    .or(page.locator('[data-testid="project-filter"][data-project-name="Agentic Frontend"]'))
    .first();
  await expect(seededProjectFilter).toBeVisible();

  // 2. Navigate forward so seeded events become visible.
  await revealEventCard(page, "1st Week");
  await expect(eventCardByTitle(page, "1st Week").first()).toBeVisible();

  // 3. Create a new event via the create button; the panel opens.
  await page.getByTestId("create-event-button").click();
  const panel = page.getByTestId("event-panel");
  await expect(panel).toBeVisible();

  // Title.
  const titleInput = page.getByTestId("event-panel-title");
  await titleInput.fill(UNIQUE_TITLE);

  // Project: pick the seeded project in the panel's project control.
  const projectControl = page.getByTestId("event-panel-project");
  // Try a <select> first, fall back to clicking an option element.
  const projectTag = await projectControl.evaluate((el) => el.tagName.toLowerCase());
  if (projectTag === "select") {
    await projectControl.selectOption({ label: "Agentic Frontend" }).catch(async () => {
      await projectControl.selectOption({ index: 0 });
    });
  } else {
    await projectControl.click();
    await page
      .getByText("Agentic Frontend", { exact: false })
      .first()
      .click()
      .catch(() => {});
  }

  // Type: set to "meeting" if it's a select; otherwise leave default.
  const typeControl = page.getByTestId("event-panel-type");
  const typeTag = await typeControl.evaluate((el) => el.tagName.toLowerCase());
  if (typeTag === "select") {
    await typeControl.selectOption("meeting").catch(() => {});
  }

  // 4. Assign a person: click the owner-candidate for OWNER_NAME.
  const ownerCandidate = page
    .locator(`[data-testid="owner-candidate"][data-person-name="${OWNER_NAME}"]`)
    .first();
  await expect(ownerCandidate).toBeVisible();
  await ownerCandidate.click();
  await expect
    .poll(async () => isSelected(ownerCandidate))
    .toBe(true);

  // 5. Add a note.
  await page.getByTestId("event-panel-notes").fill(NOTE_TEXT);

  // 6. Edit the title (append text) — autosaves.
  await titleInput.fill(EDITED_TITLE);

  // Account for autosave debounce: give the network a moment to settle.
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // 7. Reload; re-open the event; assert everything persisted.
  await page.reload();
  await revealEventCard(page, EDITED_TITLE);
  await eventCardByTitle(page, EDITED_TITLE).first().click();

  const panel2 = page.getByTestId("event-panel");
  await expect(panel2).toBeVisible();
  await expect(page.getByTestId("event-panel-title")).toHaveValue(EDITED_TITLE);
  await expect(page.getByTestId("event-panel-notes")).toHaveValue(NOTE_TEXT);

  const ownerCandidate2 = page
    .locator(`[data-testid="owner-candidate"][data-person-name="${OWNER_NAME}"]`)
    .first();
  await expect.poll(async () => isSelected(ownerCandidate2)).toBe(true);

  // Close the panel before manipulating the project filter.
  await page.getByTestId("event-panel-close").click();
  await expect(panel2).toBeHidden();

  // 8. Project filter toggles seeded cards off and back on.
  const seededCard = eventCardByTitle(page, "1st Week").first();
  await expect(seededCard).toBeVisible();

  const filter = page
    .locator('[data-testid="project-filter"][data-project-name="Agentic Frontend"]')
    .first();
  await filter.click(); // toggle off
  await expect(seededCard).toBeHidden();
  await filter.click(); // toggle back on
  await expect(eventCardByTitle(page, "1st Week").first()).toBeVisible();

  // 9. Switch views; assert range-label changes / no crash.
  const label = page.getByTestId("range-label");
  const weekLabel = await label.textContent();

  await page.getByTestId("view-month").click();
  await expect(label).toBeVisible();
  const monthLabel = await label.textContent();
  expect(monthLabel).not.toBe(weekLabel);

  await page.getByTestId("view-day").click();
  await expect(label).toBeVisible();

  await page.getByTestId("view-week").click();
  await expect(label).toBeVisible();

  // 10. Cleanup: delete the created event.
  await revealEventCard(page, EDITED_TITLE);
  await eventCardByTitle(page, EDITED_TITLE).first().click();
  await expect(page.getByTestId("event-panel")).toBeVisible();
  await page.getByTestId("event-panel-delete").click();
  await page.getByTestId("event-panel-delete-confirm").click();

  await expect(eventCardByTitle(page, EDITED_TITLE)).toHaveCount(0);
});

test("seeded phase and time_off events render as cards", async ({ page }) => {
  await page.goto("/");
  await revealEventCard(page, "1st Week");

  // A phase bar.
  await expect(eventCardByTitle(page, "1st Week").first()).toBeVisible();

  // The time_off bar — step forward a little more if needed (Vivek off is
  // 2026-06-24 -> 2026-06-29, same/adjacent week as "1st Week").
  await revealEventCard(page, "Vivek off");
  await expect(eventCardByTitle(page, "Vivek off").first()).toBeVisible();
});
