const { test, expect } = require("@playwright/test");
const { startNewGame } = require("./helpers");

test("barding drops are rare, tiered by strength, and never the turtle shell", async ({ page }) => {
    await startNewGame(page);
    const result = await page.evaluate(() => {
        const goblin = new Monster("goblin", 0, 0);
        const skeleton = new Monster("skeleton", 0, 0);
        const troll = new Monster("troll", 0, 0);
        const cave = new Monster("goblin", 0, 0);
        cave.maxHp = 90;
        cave.isCaveMonster = true;

        const original = Math.random;
        const roll = (monster, value) => {
            Math.random = () => value;
            const drops = monster.getDrops(false);
            Math.random = original;
            return drops.petArmor;
        };

        const seen = new Set();
        Math.random = () => 0;
        for (const monster of [goblin, skeleton, troll, cave]) {
            for (let i = 0; i < 8; i++) seen.add(monster.getDrops(false).petArmor);
        }
        Math.random = original;

        return {
            ordinaryChance: PET_BARDING_DROP.ordinary,
            eliteChance: PET_BARDING_DROP.elite,
            bossChance: PET_BARDING_DROP.boss,
            goblinTier: petBardingTier(goblin),
            skeletonTier: petBardingTier(skeleton),
            trollTier: petBardingTier(troll),
            caveTier: petBardingTier(cave),
            goblinHit: roll(goblin, 0),
            goblinMiss: roll(goblin, 0.5),
            skeletonHit: roll(skeleton, 0),
            trollHit: roll(troll, 0),
            seen: [...seen],
        };
    });

    expect(result.ordinaryChance).toBeGreaterThanOrEqual(0.05);
    expect(result.ordinaryChance).toBeLessThanOrEqual(0.08);
    expect(result.eliteChance).toBeGreaterThan(result.ordinaryChance);
    expect(result.bossChance).toBeGreaterThan(result.eliteChance);
    expect(result.goblinTier).toBe("leather_barding");
    expect(result.skeletonTier).toBe("chain_barding");
    expect(result.trollTier).toBe("knights_barding");
    expect(result.caveTier).toBe("knights_barding");
    expect(result.goblinHit).toBe("leather_barding");
    expect(result.goblinMiss).toBe(null);
    expect(result.skeletonHit).toBe("chain_barding");
    expect(result.trollHit).toBe("knights_barding");
    expect(result.seen).not.toContain("turtle_pet_armor");
    expect(result.seen.every((id) => id && id !== "turtle_pet_armor")).toBe(true);
});

test("a dropped barding lands in the companion bag and can be worn from the Pets tab", async ({ page }) => {
    await startNewGame(page);
    const found = await page.evaluate(() => {
        const g = window.game;
        const goblin = new Monster("goblin", g.player.x + 20, g.player.y);
        const original = Math.random;
        Math.random = () => 0;
        g.onEntityKilled(goblin, false);
        Math.random = original;
        const pet = new Animal("fox", g.player.x, g.player.y);
        pet.tame(0);
        g.companions.push(pet);
        g.ui.openInventory(g.player, "pets");
        const note = document.querySelector(".notification");
        return {
            bag: g.player.petArmors.slice(),
            note: note ? note.textContent : "",
            icon: !!(note && note.querySelector("img.pet-armor-icon")),
        };
    });
    expect(found.bag).toContain("leather_barding");
    expect(found.note).toContain("Leather Barding");
    expect(found.icon).toBe(true);

    await page.locator(".pet-armor-btn", { hasText: "Wear Leather Barding" }).click();
    await expect.poll(() => page.evaluate(() => window.game.companions[0].petArmor)).toBe("leather_barding");
});

test("a boss can leave Knight's Barding, and the giant turtle still drops only its own shell piece", async ({ page }) => {
    await startNewGame(page);
    const result = await page.evaluate(() => {
        const g = window.game;
        const original = Math.random;
        Math.random = () => 0;
        g.tryBossPetBarding();
        Math.random = original;
        const bossBag = g.player.petArmors.slice();

        const sp = g.world.giantTurtleSpawnPoint;
        g.player.x = sp.x;
        g.player.y = sp.y;
        g.checkGiantTurtleTrigger();
        g.ui.dialogQueue = [];
        g.ui.dialogActive = false;
        const killed = g.giantTurtle.takeDamage(9999, g.player.x + 10, g.player.y);
        if (killed) g.onEntityKilled(g.giantTurtle, true);
        return {
            bossBag,
            turtleShell: g.player.armors.includes("turtle_shell_armor"),
            turtlePet: g.player.petArmors.filter((id) => id === "turtle_pet_armor").length,
            knightFromTurtle: g.player.petArmors.filter((id) => id === "knights_barding").length,
        };
    });
    expect(result.bossBag).toEqual(["knights_barding"]);
    expect(result.turtleShell).toBe(true);
    expect(result.turtlePet).toBe(1);
    expect(result.knightFromTurtle).toBe(1);
});
