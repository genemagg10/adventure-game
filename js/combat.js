// ============================================
// Ingoizer's World - Combat & Effects System
// ============================================

class CombatSystem {
    constructor() {
        this.particles = [];
        this.damageNumbers = [];
        this.elementEffects = [];
        this.arrowProjectiles = [];
        // Things that happened to the world during combat, drained by the game loop
        this.worldEvents = [];
    }

    // Check player attack hitting monsters
    checkPlayerAttack(player, monsters, boss, greenKnight) {
        if (!player.attacking) return [];

        const weapon = player.getWeapon();
        const attackAngle = player.attackAngle;
        const range = weapon.range;
        const hits = [];
        const enchantElement = player.enchantments[player.currentWeapon];

        // Check monsters
        for (const monster of monsters) {
            if (!monster.alive) continue;
            if (player.attackHitTargets && player.attackHitTargets.has(monster)) continue;
            const d = dist(player.x, player.y, monster.x, monster.y);
            if (d > range + monster.size) continue;

            // Angle check (arc attack)
            const angleToMonster = dirToAngle(monster.x - player.x, monster.y - player.y);
            let angleDiff = Math.abs(angleToMonster - attackAngle);
            if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
            if (angleDiff > Math.PI / 3) continue;

            if (player.attackHitTargets) player.attackHitTargets.add(monster);
            let damage = weapon.damage;

            // Critical hit
            let crit = false;
            if (Math.random() < 0.15) {
                damage = Math.floor(damage * 1.8);
                crit = true;
            }

            const killed = monster.takeDamage(damage, player.x, player.y);
            hits.push({ target: monster, damage, killed, crit });

            // Hit particles
            this.spawnHitParticles(monster.x, monster.y, "#ff4444", 5);

            // Enchantment hit effect
            if (enchantElement) {
                this.spawnEnchantHitEffect(enchantElement, player, monster);
            }

            // Damage number
            this.addDamageNumber(monster.x, monster.y, damage, crit);
        }

        // Check boss
        if (boss && boss.alive && boss.spawned && boss.spawnAnimation <= 0) {
            if (player.attackHitTargets && player.attackHitTargets.has(boss)) return hits;
            const d = dist(player.x, player.y, boss.x, boss.y);
            if (d <= range + boss.size) {
                const angleToTarget = dirToAngle(boss.x - player.x, boss.y - player.y);
                let angleDiff = Math.abs(angleToTarget - attackAngle);
                if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

                if (angleDiff <= Math.PI / 3) {
                    if (player.attackHitTargets) player.attackHitTargets.add(boss);
                    let damage = weapon.damage;
                    let crit = false;
                    if (Math.random() < 0.12) {
                        damage = Math.floor(damage * 1.6);
                        crit = true;
                    }

                    const killed = boss.takeDamage(damage, player.x, player.y);
                    hits.push({ target: boss, damage, killed, crit, isBoss: true });

                    this.spawnHitParticles(boss.x, boss.y, "#ff8800", 8);
                    this.addDamageNumber(boss.x, boss.y, damage, crit);

                    // Enchantment hit effect
                    if (enchantElement) {
                        this.spawnEnchantHitEffect(enchantElement, player, boss);
                    }
                }
            }
        }

        // Check Green Knight
        if (greenKnight && greenKnight.alive && greenKnight.spawned && greenKnight.spawnAnimation <= 0) {
            if (player.attackHitTargets && player.attackHitTargets.has(greenKnight)) return hits;
            const d = dist(player.x, player.y, greenKnight.x, greenKnight.y);
            if (d <= range + greenKnight.size) {
                const angleToTarget = dirToAngle(greenKnight.x - player.x, greenKnight.y - player.y);
                let angleDiff = Math.abs(angleToTarget - attackAngle);
                if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

                if (angleDiff <= Math.PI / 3) {
                    if (player.attackHitTargets) player.attackHitTargets.add(greenKnight);
                    let damage = weapon.damage;
                    let crit = false;
                    if (Math.random() < 0.12) {
                        damage = Math.floor(damage * 1.6);
                        crit = true;
                    }

                    const killed = greenKnight.takeDamage(damage, player.x, player.y);
                    hits.push({ target: greenKnight, damage, killed, crit, isBoss: true });

                    this.spawnHitParticles(greenKnight.x, greenKnight.y, "#44ff44", 8);
                    this.addDamageNumber(greenKnight.x, greenKnight.y, damage, crit);

                    if (enchantElement) {
                        this.spawnEnchantHitEffect(enchantElement, player, greenKnight);
                    }
                }
            }
        }

        return hits;
    }

    // Use elemental power
    useElement(player, elementName, monsters, boss, greenKnight) {
        const elem = ELEMENTS[elementName];
        const results = [];
        // Powers reach a boss on the same terms as a sword or an arrow: not
        // while he is still hidden, and not while he is still arriving.
        const present = b => (b && b.alive && b.spawned && !(b.spawnAnimation > 0)) ? b : null;
        boss = present(boss);
        greenKnight = present(greenKnight);

        switch (elementName) {
            case "fire":
                // Fire blast - damage in a cone
                this.spawnElementEffect(player.x + player.facing.x * 40, player.y + player.facing.y * 40,
                    "fire", 1000);
                for (const m of monsters) {
                    if (!m.alive) continue;
                    const d = dist(player.x, player.y, m.x, m.y);
                    if (d < 100) {
                        const angleToM = dirToAngle(m.x - player.x, m.y - player.y);
                        const facingAngle = dirToAngle(player.facing.x, player.facing.y);
                        let diff = Math.abs(angleToM - facingAngle);
                        if (diff > Math.PI) diff = Math.PI * 2 - diff;
                        if (diff < Math.PI / 2.5) {
                            const killed = m.takeDamage(elem.damage, player.x, player.y);
                            results.push({ target: m, damage: elem.damage, killed });
                            this.addDamageNumber(m.x, m.y, elem.damage, false);
                            this.spawnHitParticles(m.x, m.y, "#ff4400", 8);
                        }
                    }
                }
                if (boss && boss.alive && dist(player.x, player.y, boss.x, boss.y) < 100) {
                    const killed = boss.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: boss, damage: elem.damage, killed, isBoss: true });
                    this.addDamageNumber(boss.x, boss.y, elem.damage, false);
                }
                if (greenKnight && greenKnight.alive && dist(player.x, player.y, greenKnight.x, greenKnight.y) < 100) {
                    const killed = greenKnight.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: greenKnight, damage: elem.damage, killed, isBoss: true });
                    this.addDamageNumber(greenKnight.x, greenKnight.y, elem.damage, false);
                }
                break;

            case "water":
                // Water heal + damage ring
                player.heal(elem.heal);
                this.spawnElementEffect(player.x, player.y, "water", 800);
                this.addDamageNumber(player.x, player.y, elem.heal, false, true);
                for (const m of monsters) {
                    if (!m.alive) continue;
                    if (dist(player.x, player.y, m.x, m.y) < 80) {
                        const killed = m.takeDamage(elem.damage, player.x, player.y);
                        results.push({ target: m, damage: elem.damage, killed });
                        this.addDamageNumber(m.x, m.y, elem.damage, false);
                    }
                }
                if (boss && boss.alive && dist(player.x, player.y, boss.x, boss.y) < 80) {
                    const killed = boss.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: boss, damage: elem.damage, killed, isBoss: true });
                    this.addDamageNumber(boss.x, boss.y, elem.damage, false);
                }
                if (greenKnight && greenKnight.alive && dist(player.x, player.y, greenKnight.x, greenKnight.y) < 80) {
                    const killed = greenKnight.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: greenKnight, damage: elem.damage, killed, isBoss: true });
                    this.addDamageNumber(greenKnight.x, greenKnight.y, elem.damage, false);
                }
                break;

            case "ice":
                // Ice wave - damages and slows
                this.spawnElementEffect(player.x + player.facing.x * 50, player.y + player.facing.y * 50,
                    "ice", 1200);
                for (const m of monsters) {
                    if (!m.alive) continue;
                    if (dist(player.x, player.y, m.x, m.y) < 120) {
                        const killed = m.takeDamage(elem.damage, player.x, player.y);
                        m.slowTimer = elem.slowDuration;
                        results.push({ target: m, damage: elem.damage, killed });
                        this.addDamageNumber(m.x, m.y, elem.damage, false);
                        this.spawnHitParticles(m.x, m.y, "#88ddff", 6);
                    }
                }
                if (boss && boss.alive && dist(player.x, player.y, boss.x, boss.y) < 120) {
                    const killed = boss.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: boss, damage: elem.damage, killed, isBoss: true });
                    this.addDamageNumber(boss.x, boss.y, elem.damage, false);
                }
                if (greenKnight && greenKnight.alive && dist(player.x, player.y, greenKnight.x, greenKnight.y) < 120) {
                    const killed = greenKnight.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: greenKnight, damage: elem.damage, killed, isBoss: true });
                    this.addDamageNumber(greenKnight.x, greenKnight.y, elem.damage, false);
                }
                break;

            case "lightning":
                // Lightning bolt - high damage single target (closest enemy)
                let closest = null;
                let closestDist = 200;
                for (const m of monsters) {
                    if (!m.alive) continue;
                    const d = dist(player.x, player.y, m.x, m.y);
                    if (d < closestDist) {
                        closestDist = d;
                        closest = m;
                    }
                }
                if (boss && boss.alive && boss.spawned) {
                    const d = dist(player.x, player.y, boss.x, boss.y);
                    if (d < closestDist) {
                        closest = boss;
                        closestDist = d;
                    }
                }
                if (greenKnight && greenKnight.alive && greenKnight.spawned) {
                    const d = dist(player.x, player.y, greenKnight.x, greenKnight.y);
                    if (d < closestDist) {
                        closest = greenKnight;
                        closestDist = d;
                    }
                }
                if (closest) {
                    this.spawnLightningBolt(player.x, player.y, closest.x, closest.y);
                    const killed = closest.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: closest, damage: elem.damage, killed, isBoss: closest === boss || closest === greenKnight });
                    this.addDamageNumber(closest.x, closest.y, elem.damage, true);
                    this.spawnHitParticles(closest.x, closest.y, "#ffee00", 10);
                }
                this.spawnElementEffect(player.x, player.y, "lightning", 600);
                break;

            case "earth":
                // Earth quake - AoE ground slam that damages and stuns all nearby enemies
                this.spawnElementEffect(player.x, player.y, "earth", 1000);
                for (const m of monsters) {
                    if (!m.alive) continue;
                    if (dist(player.x, player.y, m.x, m.y) < 110) {
                        const killed = m.takeDamage(elem.damage, player.x, player.y);
                        m.slowTimer = elem.stunDuration; // stun via slow
                        results.push({ target: m, damage: elem.damage, killed });
                        this.addDamageNumber(m.x, m.y, elem.damage, false);
                        this.spawnHitParticles(m.x, m.y, "#8b6914", 6);
                        // Knockback away from player
                        const norm = normalize(m.x - player.x, m.y - player.y);
                        m.knockbackVx += norm.x * 8;
                        m.knockbackVy += norm.y * 8;
                    }
                }
                if (boss && boss.alive && dist(player.x, player.y, boss.x, boss.y) < 110) {
                    const killed = boss.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: boss, damage: elem.damage, killed, isBoss: true });
                    this.addDamageNumber(boss.x, boss.y, elem.damage, false);
                    this.spawnHitParticles(boss.x, boss.y, "#8b6914", 8);
                    const norm = normalize(boss.x - player.x, boss.y - player.y);
                    boss.knockbackVx += norm.x * 5;
                    boss.knockbackVy += norm.y * 5;
                }
                if (greenKnight && greenKnight.alive && dist(player.x, player.y, greenKnight.x, greenKnight.y) < 110) {
                    const killed = greenKnight.takeDamage(elem.damage, player.x, player.y);
                    results.push({ target: greenKnight, damage: elem.damage, killed, isBoss: true });
                    this.addDamageNumber(greenKnight.x, greenKnight.y, elem.damage, false);
                    this.spawnHitParticles(greenKnight.x, greenKnight.y, "#8b6914", 8);
                    const norm = normalize(greenKnight.x - player.x, greenKnight.y - player.y);
                    greenKnight.knockbackVx += norm.x * 5;
                    greenKnight.knockbackVy += norm.y * 5;
                }
                break;
        }

        return results;
    }

    spawnHitParticles(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            this.particles.push({
                x: x,
                y: y,
                vx: randFloat(-3, 3),
                vy: randFloat(-3, 3),
                life: randFloat(200, 500),
                maxLife: 500,
                size: randFloat(2, 5),
                color: color,
            });
        }
    }

    spawnElementEffect(x, y, element, duration) {
        this.elementEffects.push({
            x, y, element, duration, maxDuration: duration, time: 0,
        });
    }

    spawnLightningBolt(x1, y1, x2, y2, hyper, fiery) {
        // Create a jagged lightning path
        const segments = [];
        const steps = 8;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const jag = hyper ? 18 : 15;
            segments.push({
                x: lerp(x1, x2, t) + (i > 0 && i < steps ? randFloat(-jag, jag) : 0),
                y: lerp(y1, y2, t) + (i > 0 && i < steps ? randFloat(-jag, jag) : 0),
            });
        }
        const embers = [];
        if (fiery) {
            for (let i = 1; i < steps; i++) {
                embers.push({
                    x: segments[i].x + randFloat(-8, 8),
                    y: segments[i].y + randFloat(-8, 8),
                    r: randFloat(1.6, 3.4),
                    hot: Math.random() > 0.45,
                });
            }
        }
        this.elementEffects.push({
            x: x1, y: y1, element: "lightning_bolt", duration: 400, maxDuration: 400,
            segments: segments,
            hyper: !!hyper,
            fiery: !!fiery,
            embers: embers,
        });
    }

    // The beam that just connected, held for a moment so the chain reads as one shot.
    spawnHyperBeam(x1, y1, x2, y2, fiery) {
        this.elementEffects.push({
            x: x1, y: y1, x2, y2,
            element: "hyper_beam",
            duration: 320,
            maxDuration: 320,
            fiery: !!fiery,
        });
    }

    // Spawn enchantment visual effect when an enchanted weapon/bow hits a target
    spawnEnchantHitEffect(element, source, target) {
        const elem = ELEMENTS[element];
        switch (element) {
            case "fire":
                this.spawnElementEffect(target.x, target.y, "fire", 500);
                this.spawnHitParticles(target.x, target.y, "#ff4400", 6);
                break;
            case "water":
                this.spawnElementEffect(target.x, target.y, "water", 500);
                this.spawnHitParticles(target.x, target.y, "#2288ff", 6);
                break;
            case "ice":
                this.spawnElementEffect(target.x, target.y, "ice", 600);
                this.spawnHitParticles(target.x, target.y, "#88ddff", 6);
                // Apply slow to target if it has a slowTimer
                if (target.slowTimer !== undefined) {
                    target.slowTimer = 1500;
                }
                break;
            case "lightning":
                this.spawnLightningBolt(source.x, source.y, target.x, target.y);
                this.spawnHitParticles(target.x, target.y, "#ffee00", 8);
                break;
            case "earth":
                this.spawnElementEffect(target.x, target.y, "earth", 500);
                this.spawnHitParticles(target.x, target.y, "#8b6914", 6);
                // Knockback target
                if (target.knockbackVx !== undefined) {
                    const norm = normalize(target.x - source.x, target.y - source.y);
                    target.knockbackVx += norm.x * 5;
                    target.knockbackVy += norm.y * 5;
                }
                // Stun via slow
                if (target.slowTimer !== undefined) {
                    target.slowTimer = 1000;
                }
                break;
        }
    }

    // Spawn defensive visual effect when enchanted armor blocks damage
    spawnArmorDefenseEffect(element, player, fromX, fromY) {
        switch (element) {
            case "fire":
                // Fire burst radiating outward from player
                this.spawnElementEffect(player.x, player.y, "enchant_fire_shield", 600);
                this.spawnHitParticles(player.x, player.y, "#ff4400", 8);
                break;
            case "water":
                // Water shield ripple around player
                this.spawnElementEffect(player.x, player.y, "enchant_water_shield", 600);
                this.spawnHitParticles(player.x, player.y, "#2288ff", 8);
                break;
            case "ice":
                // Ice barrier frost effect
                this.spawnElementEffect(player.x, player.y, "enchant_ice_shield", 700);
                this.spawnHitParticles(player.x, player.y, "#88ddff", 8);
                break;
            case "lightning":
                // Lightning discharge toward attacker
                if (fromX !== undefined && fromY !== undefined) {
                    this.spawnLightningBolt(player.x, player.y, fromX, fromY);
                }
                this.spawnElementEffect(player.x, player.y, "enchant_lightning_shield", 500);
                this.spawnHitParticles(player.x, player.y, "#ffee00", 8);
                break;
            case "earth":
                // Earth shield - ground tremor knocking attackers back
                this.spawnElementEffect(player.x, player.y, "enchant_earth_shield", 600);
                this.spawnHitParticles(player.x, player.y, "#8b6914", 8);
                break;
        }
    }

    // Arrow projectile system
    addArrow(arrowData) {
        this.arrowProjectiles.push(arrowData);
    }

    updateArrows(dt, monsters, boss, world, greenKnight) {
        const hits = [];
        for (let i = this.arrowProjectiles.length - 1; i >= 0; i--) {
            const a = this.arrowProjectiles[i];
            const prevX = a.x;
            const prevY = a.y;
            const moveX = a.vx * dt * 0.1;
            const moveY = a.vy * dt * 0.1;
            a.x += moveX;
            a.y += moveY;
            a.distTraveled += Math.sqrt(moveX * moveX + moveY * moveY);

            if (a.isLaser) {
                this.particles.push({
                    x: a.x, y: a.y,
                    vx: randFloat(-0.3, 0.3), vy: randFloat(-0.3, 0.3),
                    life: 120, maxLife: 120, size: randFloat(1.5, 2.5),
                    color: a.isFireArrow ? "#ffaa66" : "#9af6ff",
                });
            }

            // Fire arrow trail particles
            if (a.isFireArrow) {
                this.particles.push({
                    x: a.x, y: a.y,
                    vx: randFloat(-0.5, 0.5), vy: randFloat(-1, 0),
                    life: 200, maxLife: 200, size: randFloat(2, 4),
                    color: choose(["#ff4400", "#ff8800", "#ffaa00"]),
                });
            }

            // Zeus bolt crackle trail
            if (a.isZeusBolt) {
                this.particles.push({
                    x: a.x + randFloat(-3, 3), y: a.y + randFloat(-3, 3),
                    vx: randFloat(-0.4, 0.4), vy: randFloat(-0.4, 0.4),
                    life: 160, maxLife: 160, size: randFloat(1.5, 3.5),
                    color: choose(["#ffee00", "#ffffaa", "#88ddff"]),
                });
            }

            // Remove if past range
            if (a.distTraveled >= a.range) {
                this.arrowProjectiles.splice(i, 1);
                continue;
            }

            // Arrows striking the Worldtree: only fire can open it
            if (world && world.skyTree) {
                const st = worldToTile(a.x, a.y);
                const stW = world.tiles[0] ? world.tiles[0].length : WORLD_W;
                const stH = world.tiles.length || WORLD_H;
                if (st.x >= 0 && st.x < stW && st.y >= 0 && st.y < stH &&
                    world.tiles[st.y][st.x] === TILE.SKY_TREE) {
                    if (a.isFireArrow) {
                        if (world.igniteSkyTree()) {
                            this.worldEvents.push({ type: "skyTreeIgnited" });
                        }
                        this.spawnHitParticles(a.x, a.y, "#ff6600", 14);
                        this.spawnElementEffect(a.x, a.y, "fire", 700);
                    } else {
                        this.worldEvents.push({ type: "skyTreeResisted" });
                        this.spawnHitParticles(a.x, a.y, "#88aa66", 5);
                    }
                    this.arrowProjectiles.splice(i, 1);
                    continue;
                }
            }

            // Fire arrow hitting a tree - set it on fire
            if (a.isFireArrow && world) {
                const tile = worldToTile(a.x, a.y);
                const wTilesW = world.tiles[0] ? world.tiles[0].length : WORLD_W;
                const wTilesH = world.tiles.length || WORLD_H;
                if (tile.x >= 0 && tile.x < wTilesW && tile.y >= 0 && tile.y < wTilesH) {
                    if (world.isCastlePuzzle && world.isCastlePuzzle(tile.x, tile.y)) {
                        if (world.advanceCastlePuzzle("fire")) {
                            this.spawnHitParticles(a.x, a.y, "#ff4400", 16);
                            this.spawnElementEffect(a.x, a.y, "fire", 800);
                        }
                        this.arrowProjectiles.splice(i, 1);
                        continue;
                    }
                    if (world.tiles[tile.y][tile.x] === TILE.TREE) {
                        // Check if the tree is adjacent to water
                        let touchingWater = false;
                        for (let dy = -1; dy <= 1; dy++) {
                            for (let dx = -1; dx <= 1; dx++) {
                                if (dx === 0 && dy === 0) continue;
                                const nx = tile.x + dx;
                                const ny = tile.y + dy;
                                if (nx >= 0 && nx < wTilesW && ny >= 0 && ny < wTilesH) {
                                    if (world.tiles[ny][nx] === TILE.WATER) {
                                        touchingWater = true;
                                        break;
                                    }
                                }
                            }
                            if (touchingWater) break;
                        }

                        if (!touchingWater) {
                            world.tiles[tile.y][tile.x] = TILE.BURNING_TREE;
                            if (!world.burningTrees) world.burningTrees = {};
                            world.burningTrees[`${tile.x},${tile.y}`] = { timer: 8000 };
                            this.spawnHitParticles(a.x, a.y, "#ff4400", 10);
                        }

                        this.arrowProjectiles.splice(i, 1);
                        continue;
                    }
                }
            }

            let removed = false;

            // Check monster collision. A fast bolt is tested along the segment
            // it just crossed, so it cannot step clean over a body.
            for (const m of monsters) {
                if (!m.alive) continue;
                const reach = m.size + 4;
                const struck = a.isLaser
                    ? this.segmentHits(prevX, prevY, a.x, a.y, m.x, m.y, reach)
                    : dist(a.x, a.y, m.x, m.y) < reach;
                if (struck) {
                    let damage = a.damage;
                    let crit = false;
                    if (Math.random() < 0.15) {
                        damage = Math.floor(damage * 1.8);
                        crit = true;
                    }
                    const killed = m.takeDamage(damage, a.x, a.y);
                    this.spawnHitParticles(m.x, m.y, a.isFireArrow ? "#ff6600" : (a.isLaser ? "#7ef0ff" : (a.isZeusBolt ? "#ffee00" : "#ff4444")), 5);
                    this.addDamageNumber(m.x, m.y, damage, crit);
                    if (a.isFireArrow) {
                        this.spawnElementEffect(m.x, m.y, "fire", 500);
                    }
                    if (a.isZeusBolt) this.spawnBoltImpact(a, m);
                    if (a.hypercharged) this.spawnHyperBeam(prevX, prevY, m.x, m.y, a.isFireArrow);
                    hits.push(...this.chainHyperLaser(a, m, monsters, boss, greenKnight));
                    // Bow enchantment hit effect
                    if (a.bowEnchant) {
                        this.spawnEnchantHitEffect(a.bowEnchant, { x: a.x, y: a.y }, m);
                    }
                    hits.push({ target: m, damage, killed, crit });
                    this.arrowProjectiles.splice(i, 1);
                    removed = true;
                    break;
                }
            }

            if (removed) continue;

            // Check boss collision
            if (boss && boss.alive && boss.spawned && boss.spawnAnimation <= 0) {
                const reach = boss.size + 4;
                const struck = a.isLaser
                    ? this.segmentHits(prevX, prevY, a.x, a.y, boss.x, boss.y, reach)
                    : dist(a.x, a.y, boss.x, boss.y) < reach;
                if (struck) {
                    let damage = a.damage;
                    let crit = false;
                    if (Math.random() < 0.12) {
                        damage = Math.floor(damage * 1.6);
                        crit = true;
                    }
                    const killed = boss.takeDamage(damage, a.x, a.y);
                    this.spawnHitParticles(boss.x, boss.y, a.isFireArrow ? "#ff6600" : (a.isLaser ? "#7ef0ff" : (a.isZeusBolt ? "#ffee00" : "#ff8800")), 8);
                    this.addDamageNumber(boss.x, boss.y, damage, crit);
                    if (a.isFireArrow) {
                        this.spawnElementEffect(boss.x, boss.y, "fire", 500);
                    }
                    if (a.isZeusBolt) this.spawnBoltImpact(a, boss);
                    if (a.hypercharged) this.spawnHyperBeam(prevX, prevY, boss.x, boss.y, a.isFireArrow);
                    hits.push(...this.chainHyperLaser(a, boss, monsters, boss, greenKnight));
                    if (a.bowEnchant) {
                        this.spawnEnchantHitEffect(a.bowEnchant, { x: a.x, y: a.y }, boss);
                    }
                    hits.push({ target: boss, damage, killed, crit, isBoss: true });
                    this.arrowProjectiles.splice(i, 1);
                    continue;
                }
            }

            // Check Green Knight collision
            if (greenKnight && greenKnight.alive && greenKnight.spawned && greenKnight.spawnAnimation <= 0) {
                const reach = greenKnight.size + 4;
                const struck = a.isLaser
                    ? this.segmentHits(prevX, prevY, a.x, a.y, greenKnight.x, greenKnight.y, reach)
                    : dist(a.x, a.y, greenKnight.x, greenKnight.y) < reach;
                if (struck) {
                    let damage = a.damage;
                    let crit = false;
                    if (Math.random() < 0.12) {
                        damage = Math.floor(damage * 1.6);
                        crit = true;
                    }
                    const killed = greenKnight.takeDamage(damage, a.x, a.y);
                    this.spawnHitParticles(greenKnight.x, greenKnight.y, a.isFireArrow ? "#ff6600" : (a.isLaser ? "#7ef0ff" : (a.isZeusBolt ? "#ffee00" : "#44ff44")), 8);
                    this.addDamageNumber(greenKnight.x, greenKnight.y, damage, crit);
                    if (a.isFireArrow) {
                        this.spawnElementEffect(greenKnight.x, greenKnight.y, "fire", 500);
                    }
                    if (a.isZeusBolt) this.spawnBoltImpact(a, greenKnight);
                    if (a.hypercharged) this.spawnHyperBeam(prevX, prevY, greenKnight.x, greenKnight.y, a.isFireArrow);
                    hits.push(...this.chainHyperLaser(a, greenKnight, monsters, boss, greenKnight));
                    if (a.bowEnchant) {
                        this.spawnEnchantHitEffect(a.bowEnchant, { x: a.x, y: a.y }, greenKnight);
                    }
                    hits.push({ target: greenKnight, damage, killed, crit, isBoss: true });
                    this.arrowProjectiles.splice(i, 1);
                }
            }
        }
        return hits;
    }

    isLuca(target) {
        return !!(target && (target instanceof LucaBoss || target.name === "Luca"));
    }

    // After the beam lands, lightning jumps to nearby foes. Luca is struck at
    // most once by the whole shot, and a jump onto him is capped. Returns the
    // foes the lightning finished, so they count like any other kill.
    chainHyperLaser(arrow, origin, monsters, boss, greenKnight) {
        const kills = [];
        if (!arrow || !arrow.hypercharged || !origin) return kills;
        const hit = new Set([origin]);
        let lucaAlready = this.isLuca(origin);
        let from = origin;
        const ratios = HYPER_LASER.falloff;
        for (let i = 0; i < ratios.length; i++) {
            const next = this.nearestChainTarget(from, hit, monsters, boss, greenKnight, lucaAlready);
            if (!next) break;
            hit.add(next);
            let damage = Math.max(1, Math.floor(arrow.damage * ratios[i]));
            if (this.isLuca(next)) {
                lucaAlready = true;
                damage = Math.min(damage, HYPER_LASER.lucaChainCap);
            }
            if (next.takeDamage(damage, from.x, from.y)) {
                kills.push({ target: next, damage, killed: true, isBoss: next === boss || next === greenKnight });
            }
            const fiery = !!arrow.isFireArrow;
            this.spawnLightningBolt(from.x, from.y, next.x, next.y, true, fiery);
            this.spawnHitParticles(next.x, next.y, fiery ? "#ff5500" : "#fff6d0", fiery ? 8 : 5);
            this.addDamageNumber(next.x, next.y, damage, false);
            if (fiery) this.spawnElementEffect(next.x, next.y, "fire", 500);
            from = next;
        }
        return kills;
    }

    nearestChainTarget(from, hit, monsters, boss, greenKnight, lucaAlready) {
        const range = HYPER_LASER.range;
        let best = null;
        let bestD = Infinity;
        const consider = (entity) => {
            if (!entity || !entity.alive || hit.has(entity)) return;
            if (entity.spawned === false || entity.spawnAnimation > 0) return;
            if (lucaAlready && this.isLuca(entity)) return;
            const d = dist(from.x, from.y, entity.x, entity.y);
            if (d > range || d >= bestD) return;
            best = entity;
            bestD = d;
        };
        if (monsters) {
            for (const m of monsters) consider(m);
        }
        consider(boss);
        consider(greenKnight);
        return best;
    }

    // True when the circle sits on the segment from (x0, y0) to (x1, y1).
    segmentHits(x0, y0, x1, y1, cx, cy, r) {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const len2 = dx * dx + dy * dy;
        let t = 0;
        if (len2 > 0.0001) {
            t = ((cx - x0) * dx + (cy - y0) * dy) / len2;
            if (t < 0) t = 0;
            else if (t > 1) t = 1;
        }
        const px = x0 + dx * t;
        const py = y0 + dy * t;
        const ex = px - cx;
        const ey = py - cy;
        return ex * ex + ey * ey < r * r;
    }

    // A bolt of Zeus striking home: a short jagged arc plus a flash
    spawnBoltImpact(arrow, target) {
        const backX = arrow.x - arrow.vx * 6;
        const backY = arrow.y - arrow.vy * 6;
        this.spawnLightningBolt(backX, backY, target.x, target.y);
        this.spawnElementEffect(target.x, target.y, "lightning", 400);
        this.spawnHitParticles(target.x, target.y, "#ffee00", 8);
    }

    renderArrows(ctx, camera) {
        for (const a of this.arrowProjectiles) {
            const sx = a.x - camera.x;
            const sy = a.y - camera.y;
            const angle = Math.atan2(a.vy, a.vx);

            if (a.isLaser) {
                ctx.save();
                ctx.translate(Math.round(sx), Math.round(sy));
                ctx.rotate(angle);
                if (a.isFireArrow) {
                    const thick = !!a.hypercharged;
                    const flick = Math.sin(Date.now() / 40 + a.x);
                    ctx.fillStyle = "rgba(255, 60, 16, 0.5)";
                    ctx.fillRect(thick ? -66 : -54, thick ? -9 : -6, thick ? 96 : 76, thick ? 18 : 12);
                    ctx.fillStyle = "#e23212";
                    ctx.fillRect(thick ? -58 : -48, thick ? -4 : -3, thick ? 84 : 66, thick ? 8 : 6);
                    ctx.fillStyle = "#ffb000";
                    ctx.fillRect(thick ? -50 : -42, -2, thick ? 74 : 56, 4);
                    ctx.fillStyle = "#fff1a0";
                    ctx.fillRect(thick ? -40 : -34, -1, thick ? 56 : 42, 2);
                    ctx.fillStyle = "#ff6a14";
                    ctx.fillRect(-32, -9 + Math.round(flick * 2), 4, 3);
                    ctx.fillRect(-14, 6, 3, 3);
                    ctx.fillRect(6, -8, 3, 3);
                    ctx.fillStyle = "#ffe14a";
                    ctx.fillRect(-22, 7 + Math.round(flick), 3, 3);
                    ctx.fillRect(2, -10, 2, 2);
                    ctx.fillRect(16, 5, 3, 2);
                    ctx.fillStyle = "#fff6c2";
                    ctx.fillRect(thick ? 14 : 8, thick ? -4 : -3, thick ? 12 : 8, thick ? 8 : 6);
                } else if (a.hypercharged) {
                    const flick = Math.sin(Date.now() / 45 + a.x);
                    ctx.fillStyle = "rgba(80, 220, 255, 0.5)";
                    ctx.fillRect(-64, -9, 90, 18);
                    ctx.fillStyle = "#7ef0ff";
                    ctx.fillRect(-56, -4, 78, 8);
                    ctx.fillStyle = "#fff6d0";
                    ctx.fillRect(-50, -2, 70, 4);
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(-40, -1, 54, 2);
                    ctx.fillStyle = "#fff4c2";
                    ctx.fillRect(-36, -10 + Math.round(flick * 2), 14, 2);
                    ctx.fillRect(-18, 7, 10, 2);
                    ctx.fillRect(-4, -11, 12, 2);
                    ctx.fillRect(14, 6 + Math.round(flick), 8, 2);
                    ctx.fillStyle = "#fff8e0";
                    ctx.fillRect(10, -5, 12, 10);
                } else {
                    ctx.fillStyle = "rgba(80, 220, 255, 0.4)";
                    ctx.fillRect(-52, -5, 70, 10);
                    ctx.fillStyle = "#7ef0ff";
                    ctx.fillRect(-46, -2, 60, 4);
                    ctx.fillStyle = "#f4fdff";
                    ctx.fillRect(-40, -1, 52, 2);
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(6, -3, 8, 6);
                }
                ctx.restore();
                continue;
            }

            // Zeus's bolts are not arrows at all - draw them as forked lightning
            if (a.isZeusBolt) {
                ctx.save();
                ctx.translate(sx, sy);
                ctx.rotate(angle);
                ctx.shadowColor = "#ffee00";
                ctx.shadowBlur = 12;
                // Outer glow
                ctx.strokeStyle = "rgba(255, 255, 200, 0.55)";
                ctx.lineWidth = 7;
                ctx.beginPath();
                ctx.moveTo(-12, 0);
                ctx.lineTo(12, 0);
                ctx.stroke();
                // Jagged core
                ctx.strokeStyle = a.isFireArrow ? "#ffaa22" : "#ffee44";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(-13, 2);
                ctx.lineTo(-4, -4);
                ctx.lineTo(-1, 1);
                ctx.lineTo(6, -5);
                ctx.lineTo(4, 0);
                ctx.lineTo(14, -2);
                ctx.stroke();
                // Crackling forks
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
                ctx.beginPath();
                ctx.moveTo(-2, 0); ctx.lineTo(-6, 6);
                ctx.moveTo(4, -1); ctx.lineTo(9, 5);
                ctx.stroke();
                ctx.restore();
                continue;
            }

            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(angle);

            // Arrow shaft
            ctx.strokeStyle = a.isFireArrow ? "#ff6600" : "#8B4513";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-10, 0);
            ctx.lineTo(6, 0);
            ctx.stroke();

            // Arrow head
            ctx.fillStyle = a.isFireArrow ? "#ff4400" : "#aaaacc";
            ctx.beginPath();
            ctx.moveTo(10, 0);
            ctx.lineTo(5, -3);
            ctx.lineTo(5, 3);
            ctx.closePath();
            ctx.fill();

            // Fletching
            ctx.fillStyle = a.isFireArrow ? "#ffaa00" : "#654321";
            ctx.beginPath();
            ctx.moveTo(-10, 0);
            ctx.lineTo(-7, -3);
            ctx.lineTo(-7, 0);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-10, 0);
            ctx.lineTo(-7, 3);
            ctx.lineTo(-7, 0);
            ctx.closePath();
            ctx.fill();

            // Fire glow
            if (a.isFireArrow) {
                ctx.shadowColor = "#ff4400";
                ctx.shadowBlur = 8;
                ctx.fillStyle = "rgba(255, 100, 0, 0.4)";
                ctx.beginPath();
                ctx.arc(4, 0, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            }

            ctx.restore();
        }
    }

    addDamageNumber(x, y, amount, crit, isHeal) {
        this.damageNumbers.push({
            x: x + randFloat(-10, 10),
            y: y - 20,
            amount: Math.floor(amount),
            life: 800,
            crit: crit,
            isHeal: isHeal || false,
            vy: -1.5,
        });
    }

    update(dt) {
        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.05; // gravity
            p.life -= dt;
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        // Update damage numbers
        for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
            const d = this.damageNumbers[i];
            d.y += d.vy;
            d.life -= dt;
            if (d.life <= 0) {
                this.damageNumbers.splice(i, 1);
            }
        }

        // Update element effects
        for (let i = this.elementEffects.length - 1; i >= 0; i--) {
            const e = this.elementEffects[i];
            e.time += dt;
            e.duration -= dt;
            if (e.duration <= 0) {
                this.elementEffects.splice(i, 1);
            }
        }
    }

    render(ctx, camera, time) {
        // Render arrow projectiles
        this.renderArrows(ctx, camera);

        // Render element effects
        for (const e of this.elementEffects) {
            const sx = e.x - camera.x;
            const sy = e.y - camera.y;
            const progress = 1 - e.duration / e.maxDuration;

            switch (e.element) {
                case "fire": {
                    const radius = 60 * progress;
                    const gradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
                    gradient.addColorStop(0, "rgba(255, 100, 0, 0.6)");
                    gradient.addColorStop(0.5, "rgba(255, 50, 0, 0.3)");
                    gradient.addColorStop(1, "rgba(255, 0, 0, 0)");
                    ctx.fillStyle = gradient;
                    ctx.beginPath();
                    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
                    ctx.fill();

                    // Fire particles
                    for (let i = 0; i < 3; i++) {
                        const a = Math.random() * Math.PI * 2;
                        const r = Math.random() * radius;
                        ctx.fillStyle = `rgba(255, ${150 + Math.random() * 100}, 0, ${0.7 - progress * 0.5})`;
                        ctx.beginPath();
                        ctx.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 3 + Math.random() * 4, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    break;
                }

                case "water": {
                    const radius = 70 * Math.min(progress * 2, 1);
                    ctx.strokeStyle = `rgba(34, 136, 255, ${0.7 - progress * 0.5})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(sx, sy, radius * 0.6, 0, Math.PI * 2);
                    ctx.stroke();
                    break;
                }

                case "ice": {
                    const radius = 80 * Math.min(progress * 2, 1);
                    // Frost circle
                    ctx.fillStyle = `rgba(136, 221, 255, ${0.3 - progress * 0.2})`;
                    ctx.beginPath();
                    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
                    ctx.fill();
                    // Ice crystals
                    for (let i = 0; i < 6; i++) {
                        const a = (i / 6) * Math.PI * 2 + time * 0.002;
                        const cr = radius * 0.8;
                        ctx.strokeStyle = `rgba(200, 240, 255, ${0.6 - progress * 0.4})`;
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(sx, sy);
                        ctx.lineTo(sx + Math.cos(a) * cr, sy + Math.sin(a) * cr);
                        ctx.stroke();
                    }
                    break;
                }

                case "lightning": {
                    // Flash
                    ctx.fillStyle = `rgba(255, 238, 0, ${0.3 - progress * 0.3})`;
                    ctx.beginPath();
                    ctx.arc(sx, sy, 30, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                }

                case "earth": {
                    // Expanding shockwave ring on the ground
                    const eRadius = 100 * Math.min(progress * 1.5, 1);
                    const eAlpha = 0.7 - progress * 0.7;
                    // Ground crack ring
                    ctx.strokeStyle = `rgba(139, 105, 20, ${eAlpha})`;
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.arc(sx, sy, eRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    // Inner shockwave
                    ctx.strokeStyle = `rgba(160, 130, 50, ${eAlpha * 0.7})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(sx, sy, eRadius * 0.6, 0, Math.PI * 2);
                    ctx.stroke();
                    // Dirt/rock debris flying up
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2 + time * 0.001;
                        const r = eRadius * (0.3 + Math.random() * 0.6);
                        const debrisSize = 2 + Math.random() * 4;
                        const debrisY = sy + Math.sin(a) * r - progress * 30 * (1 - progress);
                        ctx.fillStyle = `rgba(${100 + Math.random() * 60}, ${80 + Math.random() * 40}, ${20 + Math.random() * 30}, ${eAlpha})`;
                        ctx.fillRect(sx + Math.cos(a) * r - debrisSize / 2, debrisY - debrisSize / 2, debrisSize, debrisSize);
                    }
                    // Ground dust cloud
                    const dustGradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, eRadius * 0.8);
                    dustGradient.addColorStop(0, `rgba(139, 105, 20, ${eAlpha * 0.3})`);
                    dustGradient.addColorStop(1, "rgba(139, 105, 20, 0)");
                    ctx.fillStyle = dustGradient;
                    ctx.beginPath();
                    ctx.arc(sx, sy, eRadius * 0.8, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                }

                case "enchant_fire_shield": {
                    // Fire shield burst radiating outward
                    const fRadius = 30 + 20 * progress;
                    const fAlpha = 0.6 - progress * 0.6;
                    ctx.strokeStyle = `rgba(255, 68, 0, ${fAlpha})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(sx, sy, fRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    // Inner fire glow
                    const fGradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, fRadius * 0.6);
                    fGradient.addColorStop(0, `rgba(255, 100, 0, ${fAlpha * 0.5})`);
                    fGradient.addColorStop(1, "rgba(255, 50, 0, 0)");
                    ctx.fillStyle = fGradient;
                    ctx.beginPath();
                    ctx.arc(sx, sy, fRadius * 0.6, 0, Math.PI * 2);
                    ctx.fill();
                    // Fire wisps
                    for (let i = 0; i < 4; i++) {
                        const a = (i / 4) * Math.PI * 2 + time * 0.008;
                        const wr = fRadius * 0.8;
                        ctx.fillStyle = `rgba(255, ${150 + Math.random() * 100}, 0, ${fAlpha})`;
                        ctx.beginPath();
                        ctx.arc(sx + Math.cos(a) * wr, sy + Math.sin(a) * wr, 3, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    break;
                }

                case "enchant_water_shield": {
                    // Water shield ripple
                    const wRadius = 25 + 25 * progress;
                    const wAlpha = 0.7 - progress * 0.7;
                    ctx.strokeStyle = `rgba(34, 136, 255, ${wAlpha})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(sx, sy, wRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.strokeStyle = `rgba(68, 170, 255, ${wAlpha * 0.6})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(sx, sy, wRadius * 0.6, 0, Math.PI * 2);
                    ctx.stroke();
                    // Water droplets
                    for (let i = 0; i < 6; i++) {
                        const a = (i / 6) * Math.PI * 2 + time * 0.003;
                        ctx.fillStyle = `rgba(100, 200, 255, ${wAlpha * 0.8})`;
                        ctx.beginPath();
                        ctx.arc(sx + Math.cos(a) * wRadius * 0.8, sy + Math.sin(a) * wRadius * 0.8, 2, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    break;
                }

                case "enchant_ice_shield": {
                    // Ice barrier with frost crystals
                    const iRadius = 28 + 18 * progress;
                    const iAlpha = 0.6 - progress * 0.5;
                    // Frost circle
                    ctx.fillStyle = `rgba(136, 221, 255, ${iAlpha * 0.3})`;
                    ctx.beginPath();
                    ctx.arc(sx, sy, iRadius, 0, Math.PI * 2);
                    ctx.fill();
                    // Ice crystal spikes radiating outward
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2 + time * 0.002;
                        const innerR = iRadius * 0.5;
                        const outerR = iRadius;
                        ctx.strokeStyle = `rgba(200, 240, 255, ${iAlpha})`;
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(sx + Math.cos(a) * innerR, sy + Math.sin(a) * innerR);
                        ctx.lineTo(sx + Math.cos(a) * outerR, sy + Math.sin(a) * outerR);
                        ctx.stroke();
                    }
                    // Outer ring
                    ctx.strokeStyle = `rgba(200, 240, 255, ${iAlpha * 0.5})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(sx, sy, iRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    break;
                }

                case "enchant_lightning_shield": {
                    // Lightning discharge flash
                    const lRadius = 25 + 15 * progress;
                    const lAlpha = 0.5 - progress * 0.5;
                    ctx.fillStyle = `rgba(255, 238, 0, ${lAlpha * 0.4})`;
                    ctx.beginPath();
                    ctx.arc(sx, sy, lRadius, 0, Math.PI * 2);
                    ctx.fill();
                    // Electric arcs around player
                    ctx.strokeStyle = `rgba(255, 238, 0, ${lAlpha})`;
                    ctx.lineWidth = 2;
                    ctx.shadowColor = "#ffee00";
                    ctx.shadowBlur = 6;
                    for (let i = 0; i < 4; i++) {
                        const a1 = Math.random() * Math.PI * 2;
                        const a2 = a1 + randFloat(0.3, 0.8);
                        const r1 = lRadius * 0.6;
                        const r2 = lRadius;
                        ctx.beginPath();
                        ctx.moveTo(sx + Math.cos(a1) * r1, sy + Math.sin(a1) * r1);
                        ctx.lineTo(sx + Math.cos((a1 + a2) / 2) * r2 + randFloat(-5, 5),
                                   sy + Math.sin((a1 + a2) / 2) * r2 + randFloat(-5, 5));
                        ctx.lineTo(sx + Math.cos(a2) * r1, sy + Math.sin(a2) * r1);
                        ctx.stroke();
                    }
                    ctx.shadowBlur = 0;
                    break;
                }

                case "enchant_earth_shield": {
                    // Earth defense - ground tremor ripple
                    const erRadius = 30 + 20 * progress;
                    const erAlpha = 0.6 - progress * 0.6;
                    // Brown shockwave ring
                    ctx.strokeStyle = `rgba(139, 105, 20, ${erAlpha})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(sx, sy, erRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    // Ground dust
                    const erGradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, erRadius * 0.7);
                    erGradient.addColorStop(0, `rgba(139, 105, 20, ${erAlpha * 0.4})`);
                    erGradient.addColorStop(1, "rgba(139, 105, 20, 0)");
                    ctx.fillStyle = erGradient;
                    ctx.beginPath();
                    ctx.arc(sx, sy, erRadius * 0.7, 0, Math.PI * 2);
                    ctx.fill();
                    // Rock debris
                    for (let i = 0; i < 5; i++) {
                        const a = (i / 5) * Math.PI * 2 + time * 0.005;
                        const r = erRadius * 0.6;
                        ctx.fillStyle = `rgba(120, 90, 30, ${erAlpha})`;
                        ctx.fillRect(sx + Math.cos(a) * r - 2, sy + Math.sin(a) * r - 2 - progress * 15, 4, 4);
                    }
                    break;
                }

                case "hyper_beam": {
                    const x1 = e.x - camera.x;
                    const y1 = e.y - camera.y;
                    const x2 = e.x2 - camera.x;
                    const y2 = e.y2 - camera.y;
                    const alpha = 1 - progress;
                    const dx = x2 - x1;
                    const dy = y2 - y1;
                    const len = Math.hypot(dx, dy) || 1;
                    const nx = -dy / len;
                    const ny = dx / len;
                    ctx.save();
                    ctx.globalAlpha = alpha;
                    ctx.lineCap = "round";
                    ctx.strokeStyle = e.fiery ? "rgba(255, 70, 16, 0.5)" : "rgba(80, 220, 255, 0.45)";
                    ctx.lineWidth = 16;
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                    ctx.strokeStyle = e.fiery ? "#e23212" : "#7ef0ff";
                    ctx.lineWidth = 7;
                    ctx.stroke();
                    ctx.strokeStyle = e.fiery ? "#ffb000" : "#fff6d0";
                    ctx.lineWidth = 3;
                    ctx.stroke();
                    ctx.strokeStyle = e.fiery ? "#ffe14a" : "#fff4c2";
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    for (let i = 1; i <= 5; i++) {
                        const t = i / 6;
                        const px = x1 + dx * t;
                        const py = y1 + dy * t;
                        const s = (i % 2 ? 1 : -1) * (7 + i);
                        ctx.moveTo(px, py);
                        ctx.lineTo(px + nx * s, py + ny * s);
                    }
                    ctx.stroke();
                    ctx.restore();
                    break;
                }

                case "lightning_bolt": {
                    if (e.segments) {
                        const alpha = 1 - progress;
                        ctx.save();
                        ctx.lineCap = "round";
                        ctx.lineJoin = "round";
                        ctx.beginPath();
                        ctx.moveTo(e.segments[0].x - camera.x, e.segments[0].y - camera.y);
                        for (let i = 1; i < e.segments.length; i++) {
                            ctx.lineTo(e.segments[i].x - camera.x, e.segments[i].y - camera.y);
                        }
                        if (e.fiery) {
                            ctx.strokeStyle = `rgba(255, 50, 10, ${0.55 * alpha})`;
                            ctx.lineWidth = 12;
                            ctx.stroke();
                            ctx.shadowColor = "#ff7a18";
                            ctx.shadowBlur = 8;
                            ctx.strokeStyle = `rgba(255, 90, 20, ${alpha})`;
                            ctx.lineWidth = 4;
                            ctx.stroke();
                            ctx.shadowBlur = 0;
                            ctx.strokeStyle = `rgba(255, 210, 60, ${alpha})`;
                            ctx.lineWidth = 1.6;
                            ctx.stroke();
                            if (e.embers) {
                                for (const ember of e.embers) {
                                    ctx.fillStyle = ember.hot ? `rgba(255, 220, 80, ${alpha})` : `rgba(255, 80, 20, ${alpha})`;
                                    ctx.beginPath();
                                    ctx.arc(ember.x - camera.x, ember.y - camera.y, ember.r, 0, Math.PI * 2);
                                    ctx.fill();
                                }
                            }
                        } else if (e.hyper) {
                            ctx.strokeStyle = `rgba(80, 220, 255, ${0.55 * alpha})`;
                            ctx.lineWidth = 11;
                            ctx.stroke();
                            ctx.shadowColor = "#fff6d0";
                            ctx.shadowBlur = 8;
                            ctx.strokeStyle = `rgba(255, 246, 208, ${alpha})`;
                            ctx.lineWidth = 3.5;
                            ctx.stroke();
                            ctx.shadowBlur = 0;
                            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
                            ctx.lineWidth = 1.5;
                            ctx.stroke();
                        } else {
                            ctx.strokeStyle = `rgba(255, 255, 200, ${0.5 * alpha})`;
                            ctx.lineWidth = 8;
                            ctx.stroke();
                            ctx.shadowColor = "#ffee00";
                            ctx.shadowBlur = 10;
                            ctx.strokeStyle = `rgba(255, 238, 0, ${alpha})`;
                            ctx.lineWidth = 3;
                            ctx.stroke();
                            ctx.shadowBlur = 0;
                        }
                        ctx.restore();
                    }
                    break;
                }
            }
        }

        // Render particles
        for (const p of this.particles) {
            const sx = p.x - camera.x;
            const sy = p.y - camera.y;
            ctx.globalAlpha = p.life / p.maxLife;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Render damage numbers
        for (const d of this.damageNumbers) {
            const sx = d.x - camera.x;
            const sy = d.y - camera.y;
            ctx.globalAlpha = Math.min(1, d.life / 300);
            ctx.font = d.crit ? "bold 20px monospace" : "bold 16px monospace";
            ctx.textAlign = "center";
            ctx.fillStyle = d.isHeal ? "#4caf50" : (d.crit ? "#fff56a" : "#ff4444");
            ctx.strokeStyle = "#000";
            ctx.lineJoin = "round";
            ctx.lineWidth = d.crit ? 3 : 3;
            const text = d.isHeal ? `+${d.amount}` : `-${d.amount}`;
            ctx.strokeText(text, sx, sy);
            ctx.fillText(text, sx, sy);
        }
        ctx.globalAlpha = 1;
    }
}
