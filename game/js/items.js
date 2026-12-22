// CRACKLINE GP — item boxes and the four pickups. The Patch Kit is the
// erosion counter-play; the rest are classic kart chaos.
'use strict';

const Items = (() => {
  const TYPES = {
    patch:  { label: 'PATCH KIT',    icon: '✚', color: '#2ee6a8' },
    pepper: { label: 'TURBO PEPPER', icon: '▲', color: '#ff5a3c' },
    oil:    { label: 'OIL SLICK',    icon: '●', color: '#b388ff' },
    magnet: { label: 'MAGNET COIN',  icon: '◎', color: '#ffd23e' },
  };
  const KEYS = Object.keys(TYPES);
  let boxes = [], slicks = [];

  function reset() {
    boxes = Track.ITEM_SPOTS.map(s => {
      const p = Track.at(s.index, s.lateral);
      return { x: p.x, y: p.y, active: true, timer: 0, spin: Math.random() * 6 };
    });
    slicks = [];
  }

  function update(dt) {
    for (const b of boxes) {
      b.spin += dt * 2.4;
      if (!b.active) {
        b.timer -= dt;
        if (b.timer <= 0) b.active = true;
      }
    }
  }

  // Returns the granted item key when a kart with an empty slot touches
  // an active box. Patch Kits get likelier as the track falls apart.
  function tryPickup(kart, rng) {
    if (kart.item || kart.finished) return null;
    for (const b of boxes) {
      if (!b.active) continue;
      const dx = b.x - kart.x, dy = b.y - kart.y;
      if (dx * dx + dy * dy < 42 * 42) {
        b.active = false; b.timer = 6;
        const damage = Erosion.damagePct();
        const roll = rng();
        let key;
        if (damage > 35 && roll < 0.42) key = 'patch';
        else key = KEYS[Math.floor(rng() * KEYS.length)];
        kart.item = key;
        return key;
      }
    }
    return null;
  }

  function dropOil(kart) {
    slicks.push({
      x: kart.x - Math.cos(kart.angle) * 46,
      y: kart.y - Math.sin(kart.angle) * 46,
      owner: kart.id, age: 0,
    });
  }

  function updateSlicks(dt, karts, onSpin) {
    for (const s of slicks) {
      s.age += dt;
      for (const k of karts) {
        if (k.spinTimer > 0 || k.finished) continue;
        if (s.age < 0.8 && s.owner === k.id) continue;
        const dx = s.x - k.x, dy = s.y - k.y;
        if (dx * dx + dy * dy < 34 * 34) {
          k.spinTimer = 1.15;
          onSpin(k);
        }
      }
    }
    slicks = slicks.filter(s => s.age < 26);
  }

  function drawBoxes(ctx, cam, time) {
    for (const b of boxes) {
      if (!b.active) continue;
      if (b.x < cam.x - 90 || b.x > cam.x + cam.w + 90 ||
          b.y < cam.y - 90 || b.y > cam.y + cam.h + 90) continue;
      const bob = Math.sin(time * 3 + b.spin) * 5;
      ctx.save();
      ctx.translate(b.x, b.y + bob);
      ctx.rotate(Math.sin(b.spin) * 0.35);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(0, 26 - bob, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
      const grad = ctx.createLinearGradient(-24, -24, 24, 24);
      grad.addColorStop(0, '#ffe45e'); grad.addColorStop(0.55, '#ff9f2e'); grad.addColorStop(1, '#ff5a3c');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(-25, -25, 50, 50, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#173b3f';
      ctx.font = '900 34px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 2);
      ctx.restore();
    }
  }

  function drawSlicks(ctx, cam) {
    for (const s of slicks) {
      if (s.x < cam.x - 80 || s.x > cam.x + cam.w + 80 ||
          s.y < cam.y - 80 || s.y > cam.y + cam.h + 80) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = 'rgba(24,16,44,0.92)';
      ctx.beginPath(); ctx.ellipse(0, 0, 34, 22, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(150,110,255,0.5)';
      ctx.beginPath(); ctx.ellipse(-9, -6, 15, 7, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  return { TYPES, reset, update, tryPickup, dropOil, updateSlicks, drawBoxes, drawSlicks,
           boxes: () => boxes, slicks: () => slicks };
})();
