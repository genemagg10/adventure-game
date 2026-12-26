const { test, expect } = require("@playwright/test");
const { startNewGame } = require("./helpers");

test("each barding is cached pixel art, and the four pieces do not look alike", async ({ page }) => {
    await startNewGame(page);
    const result = await page.evaluate(() => {
        const ids = ["leather_barding", "chain_barding", "knights_barding", "turtle_pet_armor"];
        const prints = ids.map((id) => {
            const first = PetArmorSprites.get(id, "fox", true);
            const again = PetArmorSprites.get(id, "fox", true);
            const data = first.getContext("2d").getImageData(0, 0, first.width, first.height).data;
            let painted = 0;
            const colors = new Set();
            for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] === 0) continue;
                painted++;
                colors.add(data[i] + "," + data[i + 1] + "," + data[i + 2]);
            }
            return {
                same: first === again,
                painted,
                colors: colors.size,
                icon: PetArmorSprites.icon(id).startsWith("data:image"),
                drop: PetArmorSprites.dropped(id).width,
            };
        });
        const fox = PetArmorSprites.get("leather_barding", "fox", true);
        const owl = PetArmorSprites.get("leather_barding", "owl", true);
        return { prints, shapesDiffer: fox.width !== owl.width || fox.height !== owl.height };
    });
    for (const print of result.prints) {
        expect(print.same).toBe(true);
        expect(print.painted).toBeGreaterThan(20);
        expect(print.colors).toBeGreaterThan(3);
        expect(print.icon).toBe(true);
        expect(print.drop).toBeGreaterThan(8);
    }
    expect(result.shapesDiffer).toBe(true);
});

test("pet armor reduces the damage a companion takes, and a bare hit still lands", async ({ page }) => {
    await startNewGame(page);
    const result = await page.evaluate(() => {
        const g = window.game;
        const pet = new Animal("fox", g.player.x, g.player.y);
        pet.tame(0);
        pet.hp = 30;
        pet.petArmor = "chain_barding";
        pet.takeDamage(10);
        const armored = pet.hp;
        pet.petArmor = null;
        pet.hp = 30;
        pet.takeDamage(10);
        const bare = pet.hp;
        pet.petArmor = "turtle_pet_armor";
        pet.hp = 30;
        pet.takeDamage(3);
        return {
            armored,
            bare,
            minimum: pet.hp,
            reduction: PET_ARMOR.chain_barding.reduction,
        };
    });
    expect(result.reduction).toBe(4);
    expect(result.armored).toBe(24);
    expect(result.bare).toBe(20);
    expect(result.minimum).toBe(29);
});

test("the Giant Snapping Turtle still drops its shell, and also drops pet armor", async ({ page }) => {
    await startNewGame(page);
    const result = await page.evaluate(() => {
        const g = window.game;
        const sp = g.world.giantTurtleSpawnPoint;
        g.player.x = sp.x;
        g.player.y = sp.y;
        g.checkGiantTurtleTrigger();
        g.ui.dialogQueue = [];
        g.ui.dialogActive = false;
        const killed = g.giantTurtle.takeDamage(9999, g.player.x + 10, g.player.y);
        if (killed) g.onEntityKilled(g.giantTurtle, true);
        return {
            playerArmor: g.player.armors.includes("turtle_shell_armor"),
            petArmor: (g.player.petArmors || []).includes("turtle_pet_armor"),
            playerDefense: ARMOR.turtle_shell_armor.defense,
        };
    });
    expect(result.playerArmor).toBe(true);
    expect(result.petArmor).toBe(true);
    expect(result.playerDefense).toBe(15);
});

test("a fallen companion leaves bones, and worn armor can be picked back up", async ({ page }) => {
    await startNewGame(page);
    const left = await page.evaluate(() => {
        const g = window.game;
        const pet = new Animal("rabbit", g.player.x + 8, g.player.y + 4);
        pet.tame(0);
        pet.realm = "surface";
        pet.petArmor = "leather_barding";
        g.companions.push(pet);
        pet.takeDamage(999);
        g.updateAnimals(16, g.world, g.monsters, g.boss, g.greenKnight);
        const pile = g.bonePiles[g.bonePiles.length - 1];
        return {
            count: g.bonePiles.length,
            x: pile && pile.x,
            y: pile && pile.y,
            armor: pile && pile.armor,
            petX: pet.x,
            petY: pet.y,
            stillWorn: pet.petArmor,
        };
    });
    expect(left.count).toBe(1);
    expect(left.x).toBe(left.petX);
    expect(left.y).toBe(left.petY);
    expect(left.armor).toBe("leather_barding");
    expect(left.stillWorn).toBe(null);

    const picked = await page.evaluate(() => {
        const g = window.game;
        const pile = g.bonePiles[0];
        g.player.x = pile.x;
        g.player.y = pile.y;
        g.checkNearBonePile();
        g.handleInteraction();
        return {
            armor: pile.armor,
            bag: g.player.petArmors.slice(),
            bones: g.bonePiles.length,
        };
    });
    expect(picked.armor).toBe(null);
    expect(picked.bag).toContain("leather_barding");
    expect(picked.bones).toBe(1);
});

test("bone piles and the armor on them survive a save, and an old save still loads", async ({ page }) => {
    await startNewGame(page);
    const loaded = await page.evaluate(() => {
        const g = window.game;
        const pet = new Animal("owl", g.player.x, g.player.y);
        pet.tame(0);
        pet.realm = "surface";
        pet.petArmor = "knights_barding";
        g.companions.push(pet);
        g.player.petArmors = ["leather_barding"];
        pet.takeDamage(999);
        g.updateAnimals(16, g.world, g.monsters, g.boss, g.greenKnight);
        g.saveToSlot(1);

        const raw = JSON.parse(localStorage.getItem("ingoizersWorld.save.slot1"));
        delete raw.player.petArmors;
        delete raw.game.bonePiles;
        raw.companions = (raw.companions || []).map((c) => {
            const copy = { ...c };
            delete copy.petArmor;
            return copy;
        });
        localStorage.setItem("ingoizersWorld.save.slot2", JSON.stringify(raw));
        g.loadFromSlot(2);
        const oldOk = Array.isArray(g.player.petArmors) && Array.isArray(g.bonePiles);

        g.loadFromSlot(1);
        const pile = g.bonePiles[0];
        return {
            oldOk,
            armor: pile && pile.armor,
            x: pile && Math.round(pile.x),
            bag: g.player.petArmors.slice(),
            livingArmor: g.companions.filter((c) => c.alive).map((c) => c.petArmor),
        };
    });
    expect(loaded.oldOk).toBe(true);
    expect(loaded.armor).toBe("knights_barding");
    expect(loaded.bag).toEqual(["leather_barding"]);
});
