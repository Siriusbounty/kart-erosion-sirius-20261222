// CRACKLINE GP — the signature system: Lap Erosion.
// Aggressive drifting tears the asphalt. Fresh cracks are bright jagged
// scars; every new lap they deepen into rubble holes that slow and shake
// any kart that runs over them. The line you carved on lap 1 is the
// hazard you must dodge on laps 2 and 3.
'use strict';

const Erosion = (() => {
  const MAX_CRACKS = 750;
  let cracks = [];

  function reset() { cracks = []; }
  function list() { return cracks; }
  function count() { return cracks.length; }
  // Track damage meter: saturates once the circuit is properly wrecked.
  function damagePct() { return Math.min(100, Math.round(cracks.length / 4.2)); }

  // Called while a kart drifts hard. `strength` scales with speed so a
  // lazy slide scuffs while a full-lock hero drift rips the surface open.
  function tear(x, y, angle, strength, rng) {
    if (cracks.length >= MAX_CRACKS) cracks.shift();
    const spread = 12 + strength * 24;
    const branches = [];
    const nBranch = 2 + Math.floor(rng() * 3);
    for (let b = 0; b < nBranch; b++) {
      const pts = [{ dx: 0, dy: 0 }];
      let a = angle + (rng() - 0.5) * 2.4, px = 0, py = 0;
      const steps = 3 + Math.floor(rng() * 2);
      for (let s = 0; s < steps; s++) {
        a += (rng() - 0.5) * 1.1;
        const len = spread * (0.16 + rng() * 0.2);
        px += Math.cos(a) * len; py += Math.sin(a) * len;
        pts.push({ dx: px, dy: py });
      }
      branches.push(pts);
    }
    cracks.push({
      x, y, angle, stage: 0, born: performance.now(),
      r: 12 + strength * 16, branches,
      seed: rng() * Math.PI * 2,
    });
  }

  // A new lap deepens every existing crack one stage: scar -> broken
  // edge -> open rubble hole.
  function deepenAll() {
    for (const c of cracks) c.stage = Math.min(2, c.stage + 1);
  }

  // How badly the surface under (x,y) hurts right now: 0 clean,
  // 1 broken edge, 2 open hole. Fresh scars (stage 0) are harmless —
  // the punishment is deferred, which is the whole point.
  function hazardAt(x, y) {
    let worst = 0;
    for (const c of cracks) {
      if (c.stage === 0) continue;
      const dx = c.x - x, dy = c.y - y;
      const rr = c.r + 14;
      if (dx * dx + dy * dy < rr * rr && c.stage > worst) {
        worst = c.stage;
        if (worst === 2) break;
      }
    }
    return worst;
  }

  // Patch Kit: fills every crack within reach of the kart and reports
  // how many were repaired, for the HUD toast.
  function patchAround(x, y, radius) {
    const before = cracks.length;
    cracks = cracks.filter(c => {
      const dx = c.x - x, dy = c.y - y;
      return dx * dx + dy * dy > radius * radius;
    });
    return before - cracks.length;
  }

  function draw(ctx, cam) {
    for (const c of cracks) {
      if (c.x < cam.x - 160 || c.x > cam.x + cam.w + 160 ||
          c.y < cam.y - 160 || c.y > cam.y + cam.h + 160) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      if (c.stage === 2) {
        // Open hole: near-black pit with a hot cracked rim.
        ctx.fillStyle = '#120d0b';
        ctx.beginPath();
        for (let i = 0; i <= 9; i++) {
          const a = (i / 9) * Math.PI * 2 + c.seed;
          const rr = c.r * (0.75 + 0.35 * Math.sin(a * 3 + c.seed));
          const px = Math.cos(a) * rr * 1.25, py = Math.sin(a) * rr * 0.8;
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 3; ctx.stroke();
        // Rubble chunks inside the pit.
        ctx.fillStyle = '#5a4632';
        for (let i = 0; i < 5; i++) {
          const a = c.seed + i * 1.7;
          ctx.fillRect(Math.cos(a) * c.r * 0.5 - 4, Math.sin(a) * c.r * 0.3 - 3, 8, 6);
        }
      } else if (c.stage === 1) {
        ctx.fillStyle = 'rgba(18,13,11,0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, c.r * 1.05, c.r * 0.62, c.angle, 0, Math.PI * 2);
        ctx.fill();
      }
      // Bright fracture lines on top of every stage — readable at
      // thumbnail size against the dark asphalt.
      ctx.strokeStyle = c.stage === 0 ? '#ffe45e' : '#ffd23e';
      ctx.lineWidth = c.stage === 0 ? 2.8 : 2.1;
      ctx.lineCap = 'round';
      for (const branch of c.branches) {
        ctx.beginPath();
        branch.forEach((p, i) => i === 0 ? ctx.moveTo(p.dx, p.dy) : ctx.lineTo(p.dx, p.dy));
        ctx.stroke();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  return { reset, list, count, damagePct, tear, deepenAll, hazardAt, patchAround, draw };
})();
