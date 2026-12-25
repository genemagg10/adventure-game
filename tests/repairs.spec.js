const { test, expect } = require("@playwright/test");
const { startNewGame, dismissDialogs, openPause } = require("./helpers");

// Each of these was a bug seen in the running game. They set the moment up,
// let the game's own code carry it out, and check what the player is left with.

test.beforeEach(async ({ page }) => {
    await startNewGame(page);
    await page.evaluate(() => {
        window.game.monsters = [];
        window.game.wildAnimals = [];
    });
});

/** Go down to a boss cave and stand beside its guardian. */
async function wakeGuardian(page, id) {
    await page.evaluate((caveId) => {
        const g = window.game;
        g.enterCave(g.world.caveEntrances.find(e => e.id === caveId));
        g.caveMonsters = [];
        const t = g.caveWorlds[caveId].bossSpawnTile;
        g.player.x = t.x * TILE_SIZE + 16;
        g.player.y = t.y * TILE_SIZE + 130;
    }, id);
    await dismissDialogs(page);
    await page.waitForFunction(() => window.game.caveBoss);
    await dismissDialogs(page);
}

test.describe("boss rewards", () => {
    test("a save made as the Black Knight falls keeps the road on from him", async ({ page }) => {
        const after = await page.evaluate(() => {
            const g = window.game;
            g.boss.alive = false;
            g.onEntityKilled(g.boss, true);
            g.saveToSlot(1);
            g.loadFromSlot(1);
            return { beaten: g.bossDefeated, open: g.greenlandsUnlocked, castle: !!g.world.greenCastleBuilt };
        });
        expect(after).toEqual({ beaten: true, open: true, castle: true });
    });

    test("a save made as a cave guardian falls keeps the reward", async ({ page }) => {
        for (const id of [2, 3]) {
            await wakeGuardian(page, id);
            await page.evaluate(() => {
                const g = window.game;
                g.caveBoss.alive = false;
                g.onEntityKilled(g.caveBoss, true);
                g.saveToSlot(1);
                g.loadFromSlot(1);
                g.exitCave(g.caveWorlds[g.activeCaveId].exit);
            });
        }
        expect(await page.evaluate(() => {
            const p = window.game.player;
            return [p.purpleGemAttack, p.purpleGemArmor, p.hasGauntlet];
        })).toEqual([true, true, true]);
    });

    test("an older save that lost its rewards gets them back", async ({ page }) => {
        const after = await page.evaluate(() => {
            const g = window.game;
            g.bossDefeated = true;
            g.caveBossDefeated = { 2: true, 3: true };
            // Standing where the green castle's wall is about to rise.
            g.player.x = GREEN_CASTLE_POS.x * TILE_SIZE + 16;
            g.player.y = GREEN_CASTLE_POS.y * TILE_SIZE + 16;
            g.saveToSlot(1);
            g.loadFromSlot(1);
            const p = g.player;
            const t = worldToTile(p.x, p.y);
            return {
                open: g.greenlandsUnlocked, fury: p.purpleGemAttack, guard: p.purpleGemArmor,
                gauntlet: p.hasGauntlet, stuck: g.world.isSolid(t.x, t.y),
            };
        });
        expect(after).toEqual({ open: true, fury: true, guard: true, gauntlet: true, stuck: false });
    });

    test("a fallen boss's scene does not play into the next run", async ({ page }) => {
        const shown = await page.evaluate(() => {
            const g = window.game;
            const real = window.setTimeout;
            const waiting = [];
            window.setTimeout = (fn) => waiting.push(fn);
            g.boss.alive = false;
            g.onEntityKilled(g.boss, true);
            window.setTimeout = real;
            g.saveToSlot(1);
            g.loadFromSlot(1);
            for (const fn of waiting) fn();
            return g.ui.dialogActive;
        });
        expect(shown).toBe(false);
    });
});

test("a cave guardian left mid-fight is waiting on the way back", async ({ page }) => {
    await wakeGuardian(page, 2);
    await page.waitForSelector("#boss-health-container");
    await page.evaluate(() => {
        const g = window.game;
        g.exitCave(g.caveWorlds[2].exit);
    });
    await expect(page.locator("#boss-health-container")).toHaveCount(0);
    await wakeGuardian(page, 2);
    expect(await page.evaluate(() => window.game.caveBoss.name)).toBe("The Stone Warden");
});

test("loading into the Cloudlands or a cave finds creatures there", async ({ page }) => {
    const counts = await page.evaluate(() => {
        const g = window.game;
        g.enterSky();
        g.saveToSlot(1);
        g.loadFromSlot(1);
        const sky = g.skyMonsters.length;
        const nearest = Math.min(...g.skyMonsters.map(m => dist(m.x, m.y, g.player.x, g.player.y)));
        g.exitSky();
        g.enterCave(g.world.caveEntrances[0]);
        g.saveToSlot(1);
        g.loadFromSlot(1);
        return { sky, nearest, cave: g.caveMonsters.length };
    });
    expect(counts.sky).toBeGreaterThanOrEqual(5);
    expect(counts.nearest).toBeGreaterThan(260);
    expect(counts.cave).toBeGreaterThan(5);
});

test("Quit to Title asks first when there is unsaved play, and only then", async ({ page }) => {
    const quit = page.locator("#pause-quit");
    await openPause(page);
    await quit.click();
    await expect(quit).toHaveText("Leave without saving?");
    expect(await page.evaluate(() => window.game.state)).toBe("playing");

    await page.click("#pause-controls");
    await page.click("#backBtn");
    await expect(quit).toHaveText("Quit to Title");
    await quit.click();
    await quit.click();
    expect(await page.evaluate(() => window.game.state)).toBe("title");

    await startNewGame(page);
    await openPause(page);
    await page.evaluate(() => window.game.saveToSlot(1));
    await quit.click();
    expect(await page.evaluate(() => window.game.state)).toBe("title");
});

test("a power cannot hurt a boss who has not arrived", async ({ page }) => {
    const hp = await page.evaluate(() => {
        const g = window.game;
        g.player.x = g.boss.x;
        g.player.y = g.boss.y + 40;
        const seen = [];
        const cast = () => {
            for (const e of ["fire", "water", "ice", "lightning", "earth"]) g.combat.useElement(g.player, e, [], g.boss, null);
            seen.push(g.boss.hp < g.boss.maxHp);
        };
        cast();
        g.boss.spawn();
        cast();
        g.boss.spawnAnimation = 0;
        cast();
        return seen;
    });
    expect(hp).toEqual([false, false, true]);
});

test("the Shield Rune blocks a whole orb and a second one is not sold over it", async ({ page }) => {
    const after = await page.evaluate(() => {
        const g = window.game;
        const p = g.player;
        const shop = g.world.shops.find(s => s.inventory.includes("shield_potion"));
        p.gold = 100;
        const buy = () => g.ui.buyItem("shield_potion", undefined, undefined, undefined, SHOP_POTIONS.shield_potion, p, shop);
        buy();
        buy();
        g.ui.closeShop();
        const gold = p.gold;
        p.invincible = false;
        const boss = new Boss(p.x + 400, p.y);
        boss.spawn();
        boss.spawnAnimation = 0;
        boss.lastAttackTime = Date.now() + 1e9;
        boss.projectiles = [{ x: p.x, y: p.y, vx: 0.5, vy: 0, life: 3000 }];
        for (let i = 0; i < 5; i++) boss.update(16, p, { isSolid: () => false });
        return { gold, hp: p.hp, shield: p.shieldActive };
    });
    expect(after).toEqual({ gold: 50, hp: 100, shield: false });
});

test("the map, the pack and the menu do not open over a conversation or a riddle", async ({ page }) => {
    await page.evaluate(() => window.game.ui.showDialog("A word."));
    for (const key of ["m", "i"]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(80);
    }
    await expect(page.locator("#map-overlay")).toBeHidden();
    await expect(page.locator("#inventory-overlay")).toBeHidden();
    await dismissDialogs(page);

    await page.evaluate(() => window.game.ui.openRiddle(FOUNTAIN_RIDDLES[0], () => {}, () => {}));
    for (const key of ["m", "i", "Escape"]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(80);
    }
    for (const id of ["map-overlay", "inventory-overlay", "pause-overlay"]) {
        await expect(page.locator("#" + id)).toBeHidden();
    }
    await page.evaluate(() => window.game.ui.closeRiddle());

    await page.keyboard.press("m");
    await expect(page.locator("#map-overlay")).toBeVisible();
    await page.keyboard.press("m");
    await expect(page.locator("#map-overlay")).toBeHidden();
});

test("a foe finished by chained lightning counts as a kill", async ({ page }) => {
    const kills = await page.evaluate(() => {
        const c = window.game.combat;
        const first = new Monster("goblin", 1000, 1000);
        const second = new Monster("goblin", 1040, 1000);
        const hits = c.chainHyperLaser({ hypercharged: true, damage: 100 }, first, [first, second], null, null);
        return hits.map(h => h.killed && h.target === second);
    });
    expect(kills).toEqual([true]);
});

test("switching windows lets go of held keys", async ({ page }) => {
    await page.keyboard.down("d");
    expect(await page.evaluate(() => window.game.keys.right)).toBe(true);
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    expect(await page.evaluate(() => window.game.keys.right)).toBe(false);
    await page.keyboard.up("d");
});

test("a charging boss faces the way he is about to go", async ({ page }) => {
    const off = await page.evaluate(() => [Boss, GreenKnight, OlympianBoss].map((Kind) => {
        const b = new Kind(0, 0);
        b.spawn();
        b.spawnAnimation = 0;
        b.lastAttackTime = Date.now() + 1e9;
        b.facing = { x: 1, y: 0 };
        b.chargeWindup = 100;
        const player = { x: 0, y: 300, size: 14, takeDamage: () => false };
        while (!b.charging) b.update(16, player, { isSolid: () => false });
        return Math.hypot(b.facing.x - b.chargeDir.x, b.facing.y - b.chargeDir.y);
    }));
    for (const gap of off) expect(gap).toBeLessThan(0.01);
});

test("the pack shows the damage a bow really does", async ({ page }) => {
    const [shown, real] = await page.evaluate(() => {
        const { player, ui } = window.game;
        player.purpleGemAttack = true;
        player.hasSheath = true;
        return [ui.bonusDamage(player, player.currentBow, "bow"), player.getBow().damage];
    });
    expect(shown).toBe(real);
});

test("a new adventure never begins with a monster beside the player", async ({ page }) => {
    const seen = await page.evaluate(() => {
        const g = window.game;
        let nearest = Infinity, fewest = Infinity;
        for (let i = 0; i < 40; i++) {
            g.resetState();
            fewest = Math.min(fewest, g.monsters.filter(m => m.type === "goblin").length);
            for (const m of g.monsters) {
                nearest = Math.min(nearest, dist(m.x, m.y, g.player.x, g.player.y));
            }
        }
        return { nearest, fewest };
    });
    expect(seen.nearest).toBeGreaterThan(300);
    // The meadow and the forest still get their goblins.
    expect(seen.fewest).toBeGreaterThanOrEqual(6);
});
