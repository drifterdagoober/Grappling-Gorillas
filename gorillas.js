(async function () {
    const canvas = document.getElementById("gorillas");
    const ctx = canvas && canvas.getContext("2d");
    if (!ctx) return;

    const COLORS = ["#e02a2a", "#3f8ae6", "#ffd23c", "#F28C28", "#F4A7B9", "#a066e6", "#32a852"];
    const SPEED = 1;
    const PHONE_GORILLAS = 4;

    const H = 600;
    const FLOOR = H - 26;
    const R = 21;
    const GRAVITY = 720;
    const JUMP = 420;
    const REACH = 480;
    const TOP_SPEED = 900;
    const STEP = 1 / 120;
    const BONE = 30;

    const GREEN = "#427c54", GROUND = "#2a553e";
    const CREAM = "#fff3df", GREY = "#cfceca";

    const rand = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    let W = 1000, scale = 1;
    let solids = [], gorillas = [];
    let scenery;
    let furTexture, faceTexture;

    function solid(kind, x, y, w, h, extra) {
        solids.push(Object.assign({ kind, x, y, w, h }, extra));
    }

    function build() {
        const box = canvas.getBoundingClientRect();
        const sharp = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(box.width * sharp);
        canvas.height = Math.round(box.height * sharp);
        scale = canvas.height / H;
        W = canvas.width / scale;

        solids = [];
        solid("wall", -200, -900, 200, H + 1200);
        solid("wall", W, -900, 200, H + 1200);
        solid("floor", -200, FLOOR, W + 400, 300);
        solid("ceiling", -40, -200, W + 80, 200);
        title();
        paintScenery();

        const count = W < 800 ? PHONE_GORILLAS : COLORS.length;
        gorillas = COLORS.slice(0, count).map((fur, i) => gorilla(W * ((i + 0.6) / (count + 0.2)), fur));
    }

    const FONT = (size) => size + "px 'Jersey 10', Silkscreen, monospace";

    function title() {
        const lines = W / H > 2.6 ? ["GRAPPLING GORILLAS"] : ["GRAPPLING", "GORILLAS"];
        ctx.font = FONT(100);
        const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
        const tall = ctx.measureText("G").actualBoundingBoxAscent / 100;
        const size = Math.min(((W - 70) / widest) * 100, 105 / tall);
        const cap = size * tall, gap = cap * 0.22;
        const first = H * 0.27 - ((cap + gap) * lines.length - gap) / 2 + cap;
        ctx.font = FONT(size);
        lines.forEach((line, row) => {
            let x = (W - ctx.measureText(line).width) / 2;
            const base = first + row * (cap + gap);
            for (const ch of line) {
                const m = ctx.measureText(ch), left = -m.actualBoundingBoxLeft;
                if (ch !== " ") {
                    solid("letter", x + left, -300, m.actualBoundingBoxRight - left,
                        base + m.actualBoundingBoxDescent + 300, { ch, size, penX: x, base });
                }
                x += m.width;
            }
        });
    }

    function paintScenery() {
        scenery = document.createElement("canvas");
        scenery.width = canvas.width;
        scenery.height = canvas.height;
        const c = scenery.getContext("2d");
        c.scale(scale, scale);
        c.fillStyle = GREEN;
        c.fillRect(0, 0, W, H);

        c.fillStyle = GROUND;
        c.fillRect(0, FLOOR, W, H - FLOOR);

        c.fillStyle = CREAM;
        for (const s of solids) {
            if (s.kind !== "letter") continue;
            c.font = FONT(s.size);
            c.fillText(s.ch, s.penX, s.base);
        }
    }

    function gorilla(x, fur) {
        const hand = (side) => ({
            side, x: side * 34, y: 17, xV: 0, yV: 0, elbow: 1, elbowV: 0,
            angle: side > 0 ? 0 : Math.PI,
            plant: 0, planted: false
        });
        return {
            x, y: H * 0.6, vx: 0, vy: 0, ax: 0, ay: 0, parts: paintGorilla(fur),
            dir: Math.random() < 0.5 ? -1 : 1, hook: null, aim: null, grounded: false,
            speed: rand(210, 310), daring: rand(0.45, 0.75),
            wait: rand(0, 0.3), crouch: 0, still: 0, airtime: 0,
            time: rand(0, 60), side: Math.random() < 0.5 ? -1 : 1, loose: 0, pull: 0,
            tilt: 0, tiltV: 0, head: 0, headV: 0, dip: 0, dipV: 0, lookX: 0, lookXV: 0, lookY: 0, lookYV: 0,
            hands: [hand(-1), hand(1)]
        };
    }

    function cast(x, y, angle) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        let hit = null, near = REACH;
        for (const s of solids) {
            const x1 = (s.x - x) / dx, x2 = (s.x + s.w - x) / dx;
            const y1 = (s.y - y) / dy, y2 = (s.y + s.h - y) / dy;
            const enter = Math.max(Math.min(x1, x2), Math.min(y1, y2));
            const leave = Math.min(Math.max(x1, x2), Math.max(y1, y2));
            if (enter > 0 && enter <= leave && enter < near) {
                near = enter;
                hit = s;
            }
        }
        return hit && { x: x + dx * near, y: y + dy * near, length: near, age: 0 };
    }

    function findHook(g) {
        for (let i = 0; i < 6; i++) {
            const hook = cast(g.x, g.y, -Math.PI / 2 + g.dir * rand(0.3, 1.05));
            if (hook && hook.length > 110 && hook.y < g.y - 50) return hook;
        }
        return null;
    }

    function letGo(g) {
        g.hook = null;
        g.wait = rand(0.2, 0.5);
        g.loose = 1;
    }

    function decide(g, dt) {
        if (g.x < 70) g.dir = 1;
        if (g.x > W - 70) g.dir = -1;

        g.still = Math.hypot(g.vx, g.vy) < 45 ? g.still + dt : 0;
        if (g.still > 0.7) {
            g.still = 0;
            g.dir *= -1;
            g.hook = g.aim = null;
            g.wait = 0;
            if (g.grounded) g.vy = -JUMP;
        }

        if (g.hook) {
            const past = (g.x - g.hook.x) * g.dir;
            const done = past > g.hook.length * g.daring && g.vy < 0;
            if (done || g.hook.age > g.hook.most || (g.hook.age > 0.4 && Math.hypot(past, g.y - g.hook.y) < 82)) letGo(g);
            return g.dir;
        }

        g.wait -= dt;
        if (g.grounded) {
            g.aim = null;
            if (g.crouch <= 0) g.crouch = 0.12;
            g.crouch -= dt;
            if (g.crouch <= 0) {
                g.vy = -JUMP * rand(0.8, 1);
                g.wait = 0.3;
            }
            return 0;
        }

        g.crouch = 0;
        const low = g.y > FLOOR - 200 && g.vy > 0;
        if (low) g.wait = Math.min(g.wait, 0.16);
        if (!g.aim && g.wait < 0.3) {
            g.aim = findHook(g);
            if (g.aim) {
                const across = (g.aim.x - g.x) / (g.y - g.aim.y);
                g.side = Math.abs(across) < 0.5 ? -g.side : Math.sign(across);
                g.wait = Math.max(g.wait, low ? 0.16 : 0.26);
            } else {
                g.wait = low ? 0.05 : 0.32;
                if (Math.random() < 0.08) g.dir *= -1;
            }
        }
        if (g.aim && g.wait <= 0) {
            const { x, y } = g.aim, length = Math.hypot(x - g.x, y - g.y);
            g.aim = null;
            if (length < REACH + 60 && length > 80 && y < g.y - 40) {
                g.hook = { x, y, length, age: 0, side: g.side, most: rand(1.2, 2.1), stuck: false };
            }
        }
        return g.dir;
    }

    function move(g, dt) {
        const push = decide(g, dt);
        const oldVx = g.vx, oldVy = g.vy;
        g.time += dt;

        g.vy += GRAVITY * dt;
        if (push && g.vx * push < g.speed) {
            const swing = g.hook && g.hook.stuck ? 380 * clamp((g.y - g.hook.y) / g.hook.length, 0, 1) : 110;
            g.vx += push * swing * dt;
        } else if (g.grounded) g.vx *= Math.exp(-7 * dt);
        const speed = Math.hypot(g.vx, g.vy);
        if (speed > TOP_SPEED) {
            g.vx *= TOP_SPEED / speed;
            g.vy *= TOP_SPEED / speed;
        }
        g.x += g.vx * dt;
        g.y += g.vy * dt;

        let pull = 0;
        if (g.hook) {
            const h = g.hook;
            h.age += dt;
            if (!h.stuck && h.age > 0.1) {
                h.stuck = true;
                h.length = Math.hypot(g.x - h.x, g.y - h.y);
            }
            if (h.stuck) {
                const reel = (h.length > FLOOR - 70 - h.y ? 320 : 90) * clamp((h.age - 0.1) * 4, 0, 1);
                h.length = Math.max(74, h.length - reel * dt);
                const dx = g.x - h.x, dy = g.y - h.y, d = Math.hypot(dx, dy) || 1;
                if (d > h.length) {
                    const nx = dx / d, ny = dy / d, out = g.vx * nx + g.vy * ny + reel;
                    g.x = h.x + nx * h.length;
                    g.y = h.y + ny * h.length;
                    if (out > 0) {
                        g.vx -= nx * out;
                        g.vy -= ny * out;
                    }
                    pull = clamp(ny, 0, 1) + (g.vx * g.vx + g.vy * g.vy) / h.length / GRAVITY;
                }
            }
        }
        g.pull += (pull - g.pull) * (1 - Math.exp(-14 * dt));

        const falling = g.vy;
        g.grounded = false;
        for (const s of solids) {
            const cx = clamp(g.x, s.x, s.x + s.w), cy = clamp(g.y, s.y, s.y + s.h);
            let nx = g.x - cx, ny = g.y - cy, d = Math.hypot(nx, ny);
            if (d >= R) continue;
            if (d === 0) {
                const side = [
                    [g.x - s.x, -1, 0], [s.x + s.w - g.x, 1, 0], [g.y - s.y, 0, -1], [s.y + s.h - g.y, 0, 1]
                ].sort((a, b) => a[0] - b[0])[0];
                nx = side[1];
                ny = side[2];
                d = -side[0];
            } else {
                nx /= d;
                ny /= d;
            }
            g.x += nx * (R - d);
            g.y += ny * (R - d);
            const into = g.vx * nx + g.vy * ny;
            if (into < 0) {
                g.vx -= nx * into * (Math.abs(nx) > 0.7 ? 1.3 : 1);
                g.vy -= ny * into;
            }
            if (ny < -0.6) g.grounded = true;
        }
        if (g.grounded) {
            if (g.airtime > 0.2) g.dipV += clamp(falling, 0, 500) * 0.45;
            g.airtime = 0;
        } else g.airtime += dt;

        const react = 1 - Math.exp(-25 * dt);
        g.ax += (clamp((g.vx - oldVx) / dt, -2500, 2500) - g.ax) * react;
        g.ay += (clamp((g.vy - oldVy) / dt, -2500, 2500) - g.ay) * react;
        pose(g, dt);
    }

    function spring(o, key, target, speed, firm, dt) {
        const v = key + "V";
        o[v] += ((target - o[key]) * speed * speed - 2 * firm * speed * o[v]) * dt;
        o[key] += o[v] * dt;
    }

    function shoulder(g, side) {
        const cos = Math.cos(g.tilt), sin = Math.sin(g.tilt);
        return [side * 8 * cos + 9 * sin, side * 8 * sin - 9 * cos + g.dip];
    }

    function bendArm(g, h) {
        const [sx, sy] = shoulder(g, h.side);
        const dx = h.x - sx, dy = h.y - sy, d = Math.hypot(dx, dy) || 1;
        const nx = dy / d, ny = -dx / d;
        const bend = Math.sqrt(Math.max(0, BONE * BONE - (d * d) / 4)) * h.elbow;
        return { sx, sy, ex: sx + dx / 2 + nx * bend, ey: sy + dy / 2 + ny * bend, nx, ny };
    }

    function pose(g, dt) {
        const ease = (speed) => 1 - Math.exp(-speed * dt);
        const target = g.hook || g.aim;
        g.loose *= Math.exp(-5 * dt);

        if (g.hook && g.hook.stuck) {
            const angle = Math.atan2(g.hook.y - g.y, g.hook.x - g.x) + Math.PI / 2;
            spring(g, "tilt", clamp(angle * 0.85, -1.1, 1.1), 9, 0.45, dt);
        } else if (g.grounded) spring(g, "tilt", clamp(g.vx / 1100, -0.4, 0.4), 13, 0.75, dt);
        else spring(g, "tilt", clamp(g.vx / 900, -0.35, 0.35), 6, 0.6, dt);

        g.tiltV = clamp(g.tiltV, -5, 5);

        spring(g, "dip", g.crouch > 0 ? 1 : 0, g.crouch > 0 ? 24 : 15, 0.6, dt);
        if (g.dip > 3) {
            g.dip = 3;
            g.dipV = Math.min(0, g.dipV);
        }

        let lookX = clamp(g.vx / 260, -1, 1) * 0.9, lookY = clamp(g.vy / 500, -0.6, 0.8);
        if (target && (g.aim || g.hook.age < 0.3)) {
            const d = Math.hypot(target.x - g.x, target.y - g.y) || 1;
            lookX = (target.x - g.x) / d;
            lookY = (target.y - g.y) / d;
        }
        spring(g, "lookX", lookX, 13, 0.9, dt);
        spring(g, "lookY", lookY, 13, 0.9, dt);
        spring(g, "head", g.tilt * 0.3 + g.lookX * g.lookY * -0.12, 14, 0.7, dt);

        for (const h of g.hands) {
            const [sx, sy] = shoulder(g, h.side);
            const holding = g.hook && g.hook.side === h.side, aiming = g.aim && g.side === h.side;
            let angle = null;

            if (holding || aiming) {
                const dx = target.x - g.x - sx, dy = target.y - g.y - sy, d = Math.hypot(dx, dy) || 1;
                const length = Math.min(aiming ? 54 : 47 + 11 * clamp(g.pull / 1.3, 0, 1), d - 14);
                const kick = holding ? 9 * Math.exp(-g.hook.age * 16) : 0;
                h.planted = false;
                spring(h, "x", sx + (dx / d) * (length - kick), holding ? 28 : 16, holding ? 0.9 : 0.75, dt);
                spring(h, "y", sy + (dy / d) * (length - kick), holding ? 28 : 16, holding ? 0.9 : 0.75, dt);
                angle = Math.atan2(target.y - g.y - h.y, target.x - g.x - h.x) + 0.13 * h.side;
            } else if (g.grounded) {
                if (!h.planted) {
                    h.planted = true;
                    h.plant = g.x + h.side * clamp(h.x * h.side, 14, 40);
                }
                const x = h.plant - g.x, y = 17;
                const far = Math.hypot(x - h.x, y - h.y), part = Math.min(1, (680 * dt) / (far || 1));
                h.xV = ((x - h.x) * part) / dt;
                h.yV = ((y - h.y) * part) / dt;
                h.x += (x - h.x) * part;
                h.y += (y - h.y) * part;
                angle = h.side > 0 ? 0 : Math.PI;
            } else {
                if (h.planted) {
                    h.planted = false;
                    h.xV = clamp(-g.vx * 0.4, -120, 120);
                    h.yV = 60;
                }
                const sway = Math.sin(g.time * 2.3 + h.side) * 2;
                const wall = h.side > 0 ? W - g.x : g.x, floor = FLOOR - g.y;
                let x, y, speed = 9, firm = 0.5;
                if (g.hook) {
                    x = sx + h.side * 25 - g.vx * 0.05;
                    y = sy + 45;
                    speed = 8;
                    firm = 0.35;
                } else if (g.airtime < 0.16 && g.vy < 0) {
                    x = h.side * 25 - g.vx * 0.05;
                    y = 42;
                    speed = 16;
                } else if (wall < 80 && g.vx * h.side > 50) {
                    x = h.side * Math.min(wall - 4, 56);
                    y = -12;
                    speed = 15;
                    firm = 0.8;
                } else if (g.vy > 40 && floor < 150) {
                    x = h.side * 28 + g.vx * 0.05;
                    y = Math.min(floor - 4, 42);
                    speed = 14;
                    firm = 0.8;
                } else {
                    x = h.side * (38 + clamp(g.vy / 40, -8, 10)) - g.vx * 0.03;
                    y = clamp(20 - g.vy / 16, -14, 34);
                }
                speed *= 1 - 0.5 * g.loose;
                h.xV -= g.ax * 0.3 * dt;
                h.yV -= g.ay * 0.2 * dt;
                spring(h, "x", x + sway, speed, firm, dt);
                spring(h, "y", y + sway * 0.6, speed, firm, dt);
            }

            const quick = Math.hypot(h.xV, h.yV);
            if (quick > 520 && !h.planted) {
                h.xV *= 520 / quick;
                h.yV *= 520 / quick;
            }

            const dx = h.x - sx, dy = h.y - sy, d = Math.hypot(dx, dy) || 1, most = BONE * 2 - 0.5;
            if (d > most) {
                const nx = dx / d, ny = dy / d, out = h.xV * nx + h.yV * ny;
                h.x = sx + nx * most;
                h.y = sy + ny * most;
                if (out > 0) {
                    h.xV -= nx * out;
                    h.yV -= ny * out;
                }
            }

            let arm = bendArm(g, h);
            const out = arm.nx * h.side - arm.ny * 0.45;
            if (Math.abs(out) > 0.12) h.elbowTo = Math.sign(out);
            spring(h, "elbow", h.elbowTo || 1, 13, 1, dt);
            arm = bendArm(g, h);
            if (angle === null) angle = Math.atan2(h.y - arm.ey, h.x - arm.ex);
            const turn = angle - h.angle;
            h.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease(holding ? 45 : 16);
        }
    }

    function paintPart(left, top, width, height, paint) {
        const image = document.createElement("canvas"), sharp = scale * 2;
        image.width = Math.ceil(width * sharp);
        image.height = Math.ceil(height * sharp);
        const c = image.getContext("2d");
        c.imageSmoothingQuality = "high";
        c.scale(sharp, sharp);
        c.translate(-left, -top);
        paint(c);
        return { image, left, top, width, height };
    }

    function furry(c, shape, color, shade) {
        const layer = document.createElement("canvas");
        layer.width = c.canvas.width;
        layer.height = c.canvas.height;
        const l = layer.getContext("2d");
        l.imageSmoothingQuality = "high";
        l.setTransform(c.getTransform());
        l.fillStyle = color;
        l.fillRect(-50, -50, 100, 100);
        l.globalCompositeOperation = "multiply";
        l.globalAlpha = 0.4;
        if (furTexture) l.drawImage(furTexture, -75, -75, 150, 150);
        l.globalAlpha = 1;
        l.fillStyle = shade;
        l.fillRect(-50, -50, 100, 100);
        l.globalCompositeOperation = "destination-in";
        l.fillStyle = "#000";
        l.beginPath();
        shape(l);
        l.fill();
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.drawImage(layer, 0, 0);
        c.restore();
    }

    function shading(gradient, ...stops) {
        for (const [at, color] of stops) gradient.addColorStop(at, color);
        return gradient;
    }

    function paintTube(length, r1, r2, color) {
        return paintPart(-r1 - 1, -r1 - 1, length + r1 + r2 + 2, r1 * 2 + 2, (c) => {
            furry(c, (s) => {
                s.arc(0, 0, r1, Math.PI / 2, Math.PI * 1.5);
                s.arc(length, 0, r2, -Math.PI / 2, Math.PI / 2);
            }, color, shading(c.createLinearGradient(0, -r1, 0, r1),
                [0, "#f4f4f4"], [0.3, "#ffffff"], [0.6, "#ffffff"], [1, "#cccccc"]));
        });
    }

    function paintGorilla(color) {
        const body = paintPart(-15, -17, 30, 40, (c) => {
            furry(c, (s) => {
                s.moveTo(-9, -15);
                s.bezierCurveTo(-13, -4, -13.5, 6, -12.5, 13);
                s.bezierCurveTo(-11, 23, 11, 23, 12.5, 13);
                s.bezierCurveTo(13.5, 6, 13, -4, 9, -15);
            }, color, shading(c.createLinearGradient(-13, 0, 13, 0),
                [0, "#d2d2d2"], [0.25, "#ffffff"], [0.75, "#ffffff"], [1, "#d2d2d2"]));
            furry(c, (s) => {
                s.moveTo(0, -6.5);
                s.bezierCurveTo(4, -6.5, 8, -10, 9, -5);
                s.bezierCurveTo(10.5, 2, 11.3, 8, 10.8, 13);
                s.bezierCurveTo(9.5, 21.5, -9.5, 21.5, -10.8, 13);
                s.bezierCurveTo(-11.3, 8, -10.5, 2, -9, -5);
                s.bezierCurveTo(-8, -10, -4, -6.5, 0, -6.5);
            }, GREY, shading(c.createRadialGradient(-2, 2, 4, 0, 5, 19),
                [0, "#ffffff"], [0.6, "#ffffff"], [1, "#dadada"]));
            c.globalCompositeOperation = "source-atop";
            c.fillStyle = shading(c.createLinearGradient(0, -14, 0, 0), [0, "rgba(0,0,0,0.25)"], [1, "rgba(0,0,0,0)"]);
            c.fillRect(-15, -17, 30, 17);
        });

        const rounded = (c) => shading(c.createRadialGradient(-2, -4, 5, 0, 0, 14.5),
            [0, "#ffffff"], [0.6, "#ffffff"], [1, "#d4d4d4"]);
        const head = paintPart(-18, -15, 36, 30, (c) => {
            for (const side of [-1, 1]) {
                furry(c, (s) => s.ellipse(side * 13, 0, 3.8, 4.6, 0, 0, Math.PI * 2), color, "#d0d0d0");
                furry(c, (s) => s.ellipse(side * 14, 0.2, 1.9, 3, 0, 0, Math.PI * 2), GREY, "#d0d0d0");
            }
            furry(c, (s) => s.ellipse(0, 0, 12.4, 13.2, 0, 0, Math.PI * 2), color, rounded(c));
        });

        const face = paintPart(-18, -15, 36, 30, (c) => {
            c.beginPath();
            c.moveTo(0, -9.8);
            c.bezierCurveTo(5, -11.4, 9.4, -9, 10.3, -3);
            c.bezierCurveTo(11, 3, 8.5, 11.8, 0, 11.8);
            c.bezierCurveTo(-8.5, 11.8, -11, 3, -10.3, -3);
            c.bezierCurveTo(-9.4, -9, -5, -11.4, 0, -9.8);
            c.clip();
            c.fillStyle = GREY;
            c.fillRect(-18, -15, 36, 30);
            if (faceTexture) c.drawImage(faceTexture, -18, -13.3, 36, 25.3);
            c.globalCompositeOperation = "multiply";
            c.fillStyle = rounded(c);
            c.fillRect(-18, -15, 36, 30);
        });

        return {
            body, head, face,
            upper: paintTube(BONE, 6.9, 5.9, color), lower: paintTube(BONE, 5.9, 4.3, color),
            finger: paintTube(11, 2, 1.7, color), thumb: paintTube(7.5, 1.9, 1.6, color)
        };
    }

    const place = (p) => ctx.drawImage(p.image, p.left, p.top, p.width, p.height);

    function placeTube(tube, x, y, angle, stretch = 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(stretch, 1);
        place(tube);
        ctx.restore();
    }

    function drawArm(g, h) {
        const { sx, sy, ex, ey } = bendArm(g, h), top = h.angle - 0.13 * h.side;
        placeTube(g.parts.thumb, h.x, h.y, h.angle - 1.05 * h.side);
        placeTube(g.parts.finger, h.x, h.y, h.angle + 0.17 * h.side);
        placeTube(g.parts.finger, h.x, h.y, top);
        placeTube(g.parts.lower, ex, ey, Math.atan2(h.y - ey, h.x - ex), Math.hypot(h.x - ex, h.y - ey) / BONE);
        placeTube(g.parts.upper, sx, sy, Math.atan2(ey - sy, ex - sx), Math.hypot(ex - sx, ey - sy) / BONE);
        return [h.x + Math.cos(top) * 12, h.y + Math.sin(top) * 12];
    }

    function drawGorilla(g) {
        ctx.save();
        ctx.translate(g.x, g.y);

        for (const h of g.hands) {
            const [tx, ty] = drawArm(g, h);
            if (!g.hook || g.hook.side !== h.side) continue;
            const out = Math.min(1, g.hook.age / 0.1);
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2.5;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx + (g.hook.x - g.x - tx) * out, ty + (g.hook.y - g.y - ty) * out);
            ctx.stroke();
        }

        ctx.translate(0, g.dip);
        ctx.rotate(g.tilt);
        ctx.save();
        ctx.scale(1 + Math.sin(g.time * 2.6) * 0.012, 1);
        place(g.parts.body);
        ctx.restore();
        ctx.translate(0, -12);
        ctx.rotate(g.head - g.tilt);
        ctx.translate(g.lookX * 1.2, -11 + g.lookY * 0.8);
        place(g.parts.head);
        ctx.translate(g.lookX * 1.5, g.lookY * 0.9);
        ctx.scale(1 - Math.abs(g.lookX) * 0.07, 1);
        place(g.parts.face);
        ctx.restore();
    }

    function draw() {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(scenery, 0, 0);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        for (const g of gorillas) drawGorilla(g);
    }

    function step(dt) {
        for (const g of gorillas) move(g, dt);
    }

    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let running = false, last = 0;

    function frame(now) {
        if (!running) return;
        requestAnimationFrame(frame);
        const passed = Math.min(0.05, Math.max(0, now - last) / 1000) * SPEED;
        const steps = Math.ceil(passed / STEP);
        last = now;
        for (let i = 0; i < steps; i++) step(passed / steps);
        draw();
    }

    function start() {
        build();
        for (let i = 0; i < 240; i++) step(STEP);
        draw();
    }

    const loadImage = (src) => new Promise((done) => {
        const image = new Image();
        image.onload = () => done(image);
        image.onerror = () => done(null);
        image.src = src;
    });

    [furTexture, faceTexture] = await Promise.all([loadImage("images/fur.png"), loadImage("images/face.png")]);

    try {
        await Promise.race([
            document.fonts.load("40px 'Jersey 10'", "GRAPPLING GORILLAS"),
            new Promise((done) => setTimeout(done, 2500))
        ]);
    } catch (e) {}

    start();
    document.documentElement.classList.add("ready");

    let width = canvas.clientWidth, height = canvas.clientHeight, timer;
    new ResizeObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            if (!canvas.clientWidth || !canvas.clientHeight) return;
            if (canvas.clientWidth === width && canvas.clientHeight === height) return;
            width = canvas.clientWidth;
            height = canvas.clientHeight;
            start();
        }, 200);
    }).observe(canvas);

    if (calm) return;
    new IntersectionObserver((entries) => {
        const seen = entries[entries.length - 1].isIntersecting;
        if (seen && !running) {
            last = performance.now();
            requestAnimationFrame(frame);
        }
        running = seen;
    }).observe(canvas);
})();
