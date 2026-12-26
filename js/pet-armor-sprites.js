// ============================================
// Ingoizer's World - Pet Barding Sprites
// ============================================
//
// Each piece of companion armor is hand-painted pixel art, cut to the body of
// the animal wearing it. The rows are composed once into offscreen canvases
// and blitted, the same way Ingoizer's own sprite is cached, so a dressed
// pack costs one drawImage per pet.

const PET_ARMOR_BODIES = {
    // Torso only. Heads, ears, wings and tails stay bare so the animal still reads.
    rabbit: {
        ox: -8, oy: -3,
        rows: [
            "....########....",
            "..############..",
            ".##############.",
            "################",
            "################",
            "################",
            ".##############.",
            ".##############.",
            "..############..",
            "...##########...",
            "....########....",
        ],
    },
    fox: {
        ox: -9, oy: -3,
        rows: [
            ".....##########.....",
            "...##############...",
            "..################..",
            ".##################.",
            "####################",
            "####################",
            ".##################.",
            "..################..",
            "...##############...",
            ".....##########.....",
        ],
    },
    toad: {
        ox: -10, oy: -2,
        rows: [
            "......############......",
            "....################....",
            "..####################..",
            ".######################.",
            "########################",
            "########################",
            ".######################.",
            "..####################..",
            "....################....",
            "......############......",
        ],
    },
    owl: {
        ox: -7, oy: -1,
        rows: [
            "...##########...",
            "..############..",
            ".##############.",
            "################",
            "################",
            "################",
            "################",
            ".##############.",
            ".##############.",
            "..############..",
            "...##########...",
            "....########....",
        ],
    },
    turtle: {
        ox: -11, oy: -8,
        rows: [
            "........########........",
            "......############......",
            "....################....",
            "...##################...",
            "..####################..",
            ".######################.",
            "########################",
            ".######################.",
            "..####################..",
            "...##################...",
            "....################....",
        ],
    },
    bat: {
        ox: -6, oy: -4,
        rows: [
            "...########...",
            "..##########..",
            ".############.",
            "##############",
            "##############",
            "##############",
            "##############",
            ".############.",
            "..##########..",
            "...########...",
        ],
    },
    eagle: {
        ox: -7, oy: -3,
        rows: [
            "...##########...",
            "..############..",
            ".##############.",
            "################",
            "################",
            "################",
            "################",
            ".##############.",
            "..############..",
            "...##########...",
            "....########....",
        ],
    },
};

// A loose piece, the size that lies on a bone pile and the size of the icon.
const PET_ARMOR_DROPPED = [
    "....##########....",
    "..##############..",
    ".################.",
    "##################",
    "##################",
    ".################.",
    "..##############..",
    "....##########....",
];

const PetArmorSprites = {
    _cache: {},
    _icons: {},

    bodyFor(type) {
        return PET_ARMOR_BODIES[type] || PET_ARMOR_BODIES.fox;
    },

    // How far the animal's body has hopped or floated this frame, so the
    // barding stays on the back instead of hanging in the air.
    liftFor(animal, time) {
        if (!animal) return 0;
        if (animal.type === "owl") return Math.sin(time * 0.004 + animal.hopPhase) * 2;
        if (animal.type === "bat") return Math.sin(time * 0.005 + animal.hopPhase) * 2;
        if (animal.type === "eagle") return Math.sin(time * 0.004 + animal.hopPhase) * 2.4;
        if (animal.type === "turtle") return Math.sin(animal.hopPhase * 1.5) * 1;
        const hop = animal.type === "toad" ? 4 : animal.type === "rabbit" ? 3 : 2;
        return animal.hopOffset ? animal.hopOffset(hop) : 0;
    },

    filled(rows, x, y) {
        return y >= 0 && y < rows.length && x >= 0 && x < rows[y].length && rows[y][x] === "#";
    },

    edge(rows, x, y) {
        return !this.filled(rows, x - 1, y) || !this.filled(rows, x + 1, y)
            || !this.filled(rows, x, y - 1) || !this.filled(rows, x, y + 1);
    },

    paint(rows, armorId) {
        const h = rows.length;
        const w = rows[0].length;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const c = canvas.getContext("2d");
        const midX = Math.floor(w / 2);
        const midY = Math.floor(h / 2);

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (!this.filled(rows, x, y)) continue;
                const rim = this.edge(rows, x, y);
                let color = "#000";
                if (armorId === "leather_barding") {
                    color = rim ? "#3a2414" : "#7a4e2a";
                    if (!rim && y < midY - 1 && x < midX) color = "#a56a38";
                    if (!rim && (x + y) % 4 === 0) color = "#d2b48c";
                    if (y === midY) color = rim ? "#3a2414" : "#4a2c16";
                    if (y === midY && x === midX) color = "#e0c070";
                    if (y === midY && (x === midX - 1 || x === midX + 1)) color = "#c4a05a";
                } else if (armorId === "chain_barding") {
                    color = rim ? "#3e4650" : ((x + y) % 2 === 0 ? "#c5ced8" : "#6e7884");
                    if (!rim && (x % 3 === 1 && y % 3 === 1)) color = "#4e5660";
                    if (!rim && x + y === midX + 1) color = "#f4f7fb";
                    if (rim && y === 0) color = "#e4ebf2";
                } else if (armorId === "knights_barding") {
                    const band = Math.floor(y / 2) % 2;
                    color = rim ? "#3c4450" : (band ? "#9aa6b4" : "#c5ced8");
                    if (!rim && x % 4 === 1 && y % 2 === 0) color = "#f3ead0";
                    if (!rim && y <= 1 && x >= midX - 1 && x <= midX + 1) color = "#ffffff";
                    if (Math.abs(x - midX) <= 1 && Math.abs(y - midY) <= 1) {
                        color = (x === midX && y === midY) ? "#c43c3c" : "#e0b84a";
                    }
                    if (y === h - 1 && !rim) color = "#d4b45a";
                } else {
                    const shift = (Math.floor(y / 2) % 2) * 2;
                    const seam = ((x + shift) % 4 === 0) || (y % 2 === 0 && (x + shift) % 4 === 2);
                    color = rim ? "#1a3d28" : (seam ? "#1c4a2e" : ((Math.floor((x + shift) / 4) + Math.floor(y / 2)) % 2 ? "#3f9a58" : "#2f7a48"));
                    if (!rim && !seam && y < midY) color = "#6fbf7e";
                }
                c.fillStyle = color;
                c.fillRect(x, y, 1, 1);
            }
        }
        return canvas;
    },

    get(armorId, type, faceRight) {
        const key = armorId + ":" + type + ":" + (faceRight ? "r" : "l");
        if (this._cache[key]) return this._cache[key];
        const body = this.bodyFor(type);
        const painted = this.paint(body.rows, armorId);
        if (faceRight) {
            this._cache[key] = painted;
            return painted;
        }
        const flipped = document.createElement("canvas");
        flipped.width = painted.width;
        flipped.height = painted.height;
        const f = flipped.getContext("2d");
        f.translate(painted.width, 0);
        f.scale(-1, 1);
        f.drawImage(painted, 0, 0);
        this._cache[key] = flipped;
        return flipped;
    },

    draw(ctx, armorId, type, faceRight, cx, cy) {
        if (!armorId || typeof PET_ARMOR === "undefined" || !PET_ARMOR[armorId]) return;
        const body = this.bodyFor(type);
        const sprite = this.get(armorId, type, faceRight);
        const x = faceRight ? body.ox : -body.ox - sprite.width;
        ctx.drawImage(sprite, Math.round(cx + x), Math.round(cy + body.oy));
    },

    dropped(armorId) {
        const key = armorId + ":drop";
        if (!this._cache[key]) this._cache[key] = this.paint(PET_ARMOR_DROPPED, armorId);
        return this._cache[key];
    },

    drawDropped(ctx, armorId, cx, cy) {
        if (!armorId || typeof PET_ARMOR === "undefined" || !PET_ARMOR[armorId]) return;
        const sprite = this.dropped(armorId);
        ctx.drawImage(sprite, Math.round(cx - sprite.width / 2), Math.round(cy - sprite.height));
    },

    icon(armorId) {
        if (this._icons[armorId]) return this._icons[armorId];
        const sprite = this.dropped(armorId);
        const canvas = document.createElement("canvas");
        canvas.width = 32;
        canvas.height = 32;
        const c = canvas.getContext("2d");
        c.imageSmoothingEnabled = false;
        const scale = 2;
        c.drawImage(
            sprite,
            Math.round((32 - sprite.width * scale) / 2),
            Math.round((32 - sprite.height * scale) / 2),
            sprite.width * scale,
            sprite.height * scale
        );
        this._icons[armorId] = canvas.toDataURL();
        return this._icons[armorId];
    },

    iconMarkup(armorId) {
        if (!armorId || typeof PET_ARMOR === "undefined" || !PET_ARMOR[armorId]) return "";
        return `<img class="pet-armor-icon" src="${this.icon(armorId)}" alt="">`;
    },
};
