const { test, expect } = require("@playwright/test");
const { startNewGame } = require("./helpers");

async function standAtShop(page, index) {
    await page.evaluate((shopIndex) => {
        const g = window.game;
        const shop = SHOP_LOCATIONS[shopIndex];
        const pos = tileToWorld(shop.x, shop.y);
        g.player.x = pos.x;
        g.player.y = pos.y;
        g.player.gold = 800;
        g.ui.closeShop();
        g.checkProximity();
    }, index);
    await page.keyboard.press("e");
    await expect(page.locator("#shop-overlay")).toBeVisible();
    await page.locator("#shop-tabs .category-tab", { hasText: "Armor" }).click();
}

async function buyNamed(page, name, id, price) {
    const goldBefore = await page.evaluate(() => window.game.player.gold);
    const row = page.locator("#shop-items .catalog-row", { hasText: name });
    await expect(row).toBeVisible();
    await expect(row.locator(".row-price")).toContainText(String(price));
    await row.locator("button", { hasText: "Buy" }).click();
    await expect.poll(() => page.evaluate((armorId) => (window.game.player.petArmors || []).includes(armorId), id)).toBe(true);
    const goldAfter = await page.evaluate(() => window.game.player.gold);
    expect(goldAfter).toBe(goldBefore - price);
}

test("shop barding can be bought, worn by a pet, and kept through a save", async ({ page }) => {
    await startNewGame(page);

    await standAtShop(page, 0);
    await expect(page.locator("#shop-overlay")).toContainText("Camelot Armory");
    await buyNamed(page, "Leather Barding", "leather_barding", PET_PRICE.leather);
    await buyNamed(page, "Chain Barding", "chain_barding", PET_PRICE.chain);

    await standAtShop(page, 1);
    await expect(page.locator("#shop-overlay")).toContainText("Desert Trader");
    await buyNamed(page, "Knight's Barding", "knights_barding", PET_PRICE.knight);

    await page.evaluate(() => {
        const g = window.game;
        g.ui.closeShop();
        const pet = new Animal("fox", g.player.x, g.player.y);
        pet.tame(0);
        g.companions.push(pet);
        g.ui.openInventory(g.player, "pets");
    });
    await page.locator(".pet-armor-btn", { hasText: "Wear Leather Barding" }).click();
    await expect.poll(() => page.evaluate(() => window.game.companions[0].petArmor)).toBe("leather_barding");

    const saved = await page.evaluate(() => {
        const g = window.game;
        g.saveToSlot(1);
        g.loadFromSlot(1);
        return {
            worn: g.companions.find((c) => c.alive).petArmor,
            bag: g.player.petArmors.slice().sort(),
        };
    });
    expect(saved.worn).toBe("leather_barding");
    expect(saved.bag).toEqual(["chain_barding", "knights_barding"]);
});

// Prices live in the page, so the test reads them once the game is up.
const PET_PRICE = { leather: 40, chain: 110, knight: 280 };
