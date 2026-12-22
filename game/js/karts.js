// CRACKLINE GP — kart physics and AI drivers. Velocity is a real vector:
// drifting drops lateral grip so the kart slides, and sliding hard at
// speed is exactly what tears the track open (see erosion.js).
'use strict';

const Karts = (() => {
  const ROSTER = [
    { name: 'YOU',  color: '#ffcf3f', accent: '#173b3f', player: true },
    { name: 'VEX',  color: '#ff5a3c', accent: '#fff3d6' },
    { name: 'MISO', color: '#2ee6a8', accent: '#0d3b2e' },
    { name: 'JUNO', color: '#4cc9f0', accent: '#123a5c' },
    { name: 'PICO', color: '#ff7ab6', accent: '#5c123a' },
    { name: 'RUE',  color: '#b388ff', accent: '#2c1454' },
    { name: 'TAZO', color: '#8be04e', accent: '#2c4a12' },
    { name: 'NOVA', color: '#f4f1de', accent: '#c1443c' },
  ];

  function createGrid(rng) {
    return ROSTER.map((r, i) => {
      // Two columns behind the finish line, player starts 4th so the
      // opening seconds are a fight through traffic, not a parade.
      const slot = i === 0 ? 3 : (i <= 3 ? i - 1 : i);
      const row = Math.floor(slot / 2), col = slot % 2;
      const back = 26 + row * 30;                    // samples behind line
      const lateral = col === 0 ? -42 : 42;
      const p = Track.at(Track.N - back, lateral);
      return {
        id: i, name: r.name, color: r.color, accent: r.accent,
        isPlayer: !!r.player,
        x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
        index: Track.N - back, progress: -back, lap: 1,
        item: null, itemUseTimer: 0, boostTimer: 0, spinTimer: 0,
        magnetTimer: 0, coins: 0, shake: 0, drifting: false,
        tearTimer: 0, finished: false, finishTime: 0, place: slot + 1,
        skill: 0.9 + rng() * 0.14, aggression: 0.35 + rng() * 0.6,
        lane: (rng() - 0.5) * 70, laneTimer: rng() * 4,
        offTrack: false, hazard: 0, speed: 0, wheelSpin: 0,
      };
    });
  }

  const MAX_SPEED = 430;

  function update(kart, input, dt, race, events) {
    const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
    let fwd = kart.vx * fx + kart.vy * fy;
    let lat = -kart.vx * fy + kart.vy * fx;

    const near = Track.nearest(kart.x, kart.y, kart.index);
    // Unwrap progress across the start/finish seam.
    let delta = near.index - kart.index;
    if (delta > Track.N / 2) delta -= Track.N;
    if (delta < -Track.N / 2) delta += Track.N;
    kart.progress += delta;
    kart.index = near.index;
    kart.offTrack = near.dist > Track.WIDTH / 2 - 6;
    kart.hazard = Erosion.hazardAt(kart.x, kart.y);

    if (kart.spinTimer > 0) {
      kart.spinTimer -= dt;
      kart.angle += dt * 11;
      fwd *= Math.pow(0.12, dt); lat *= Math.pow(0.12, dt);
    } else {
      const steerAuthority = Math.min(1, Math.abs(fwd) / 130);
      const wantDrift = input.drift && Math.abs(input.steer) > 0.15 && fwd > 190;
      kart.drifting = wantDrift;
      const turnRate = (wantDrift ? 3.35 : 2.45) * steerAuthority;
      kart.angle += input.steer * turnRate * dt * (fwd < 0 ? -1 : 1);

      let top = MAX_SPEED * (kart.isPlayer ? 1 : kart.skill);
      if (kart.boostTimer > 0) { top += 210; kart.boostTimer -= dt; }
      if (kart.offTrack) top = Math.min(top, 185);
      if (kart.hazard === 2) top = Math.min(top, 215);
      else if (kart.hazard === 1) top = Math.min(top, 300);

      if (input.throttle > 0) {
        const accel = kart.boostTimer > 0 ? 560 : 385;
        fwd += accel * input.throttle * dt * Math.max(0, 1 - fwd / (top * 1.12));
      } else if (input.throttle < 0) {
        fwd += (fwd > 12 ? -560 : -210) * dt;   // brake, then reverse
      }
      // Rolling drag toward the surface-imposed top speed.
      if (fwd > top) fwd -= (fwd - top) * Math.min(1, dt * 2.6);
      fwd -= fwd * dt * 0.22;

      // Lateral grip: the heart of the drift. Low grip while drifting
      // keeps the slide (and the asphalt damage) going.
      const grip = wantDrift ? 1.5 : 8.5;
      lat *= Math.exp(-grip * dt);
      if (wantDrift) fwd -= fwd * dt * 0.16;
    }

    const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
    kart.vx = nfx * fwd - nfy * lat;
    kart.vy = nfy * fwd + nfx * lat;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    kart.speed = fwd;
    kart.wheelSpin += fwd * dt * 0.09;
    kart.shake = Math.max(0, kart.shake - dt * 3.2);
    if (kart.hazard === 2 && Math.abs(fwd) > 120) kart.shake = Math.min(1, kart.shake + dt * 5);
    if (kart.magnetTimer > 0) kart.magnetTimer -= dt;

    // Tyre-wall boundary: soft push back onto the circuit apron.
    const wall = Track.nearest(kart.x, kart.y, kart.index);
    const limit = Track.WIDTH / 2 + 64;
    if (wall.dist > limit) {
      const c = Track.SAMPLES[wall.index];
      const dx = kart.x - c.x, dy = kart.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      kart.x = c.x + dx / d * limit;
      kart.y = c.y + dy / d * limit;
      kart.vx *= 0.55; kart.vy *= 0.55;
      events.bump(kart);
    }

    // THE TEAR: drifting fast rips fresh cracks into the racing line.
    if (kart.drifting && fwd > 215) {
      kart.tearTimer -= dt;
      if (kart.tearTimer <= 0) {
        kart.tearTimer = 0.11;
        const strength = Math.min(1, (fwd - 200) / 240) * (0.7 + kart.aggression * 0.5);
        Erosion.tear(
          kart.x - nfx * 16 + (race.rng() - 0.5) * 22,
          kart.y - nfy * 16 + (race.rng() - 0.5) * 22,
          kart.angle, strength, race.rng);
        events.tear(kart);
      }
    }
  }

  // AI: chase a lookahead point on its personal lane, brake for bends,
  // drift the fast ones (and wreck the track doing it), dodge the worst
  // holes when it can, rubber-band gently toward the player.
  function aiInput(kart, race, dt) {
    kart.laneTimer -= dt;
    if (kart.laneTimer <= 0) {
      kart.laneTimer = 2.5 + race.rng() * 3.5;
      kart.lane = (race.rng() - 0.5) * 84;
    }
    const lookAhead = 26 + Math.abs(kart.speed) * 0.085;
    let lane = kart.lane;
    // Steer around open holes directly ahead — imperfectly.
    const aheadX = kart.x + Math.cos(kart.angle) * 90;
    const aheadY = kart.y + Math.sin(kart.angle) * 90;
    if (Erosion.hazardAt(aheadX, aheadY) === 2) lane += lane >= 0 ? -58 : 58;

    const target = Track.at(kart.index + lookAhead, lane);
    let diff = Math.atan2(target.y - kart.y, target.x - kart.x) - kart.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const bend = Math.abs(Track.SAMPLES[(kart.index + 30) % Track.N].curve);
    let throttle = 1;
    if (bend > 0.85 && kart.speed > 300) throttle = 0.25;
    else if (bend > 0.55 && kart.speed > 360) throttle = 0.55;

    // Rubber band: trailing AI finds a little extra, leaders ease off.
    const gap = race.player.progress - kart.progress;
    kart.skill = Math.max(0.86, Math.min(1.06,
      kart.skill + Math.max(-0.0016, Math.min(0.0016, gap * 0.000004))));

    const drift = Math.abs(diff) > 0.42 && kart.speed > 265 &&
      race.rng() < kart.aggression;
    return { throttle, steer: Math.max(-1, Math.min(1, diff * 2.6)), drift };
  }

  function drawKart(ctx, kart, time) {
    ctx.save();
    const shakeX = kart.shake > 0 ? (Math.random() - 0.5) * 7 * kart.shake : 0;
    const shakeY = kart.shake > 0 ? (Math.random() - 0.5) * 7 * kart.shake : 0;
    ctx.translate(kart.x + shakeX, kart.y + shakeY);
    // Shadow + boost flame live under the body.
    ctx.fillStyle = 'rgba(20,26,24,0.35)';
    ctx.beginPath(); ctx.ellipse(4, 7, 27, 17, kart.angle, 0, Math.PI * 2); ctx.fill();
    if (kart.boostTimer > 0) {
      ctx.save(); ctx.rotate(kart.angle);
      const flame = 26 + Math.sin(time * 40 + kart.id) * 9;
      const g = ctx.createLinearGradient(-22, 0, -22 - flame, 0);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ff9f2e'); g.addColorStop(1, 'rgba(255,60,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-20, -8); ctx.lineTo(-22 - flame, 0); ctx.lineTo(-20, 8);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.rotate(kart.angle);
    // Wheels
    ctx.fillStyle = '#1b1e24';
    for (const [wx, wy] of [[14, -17], [14, 17], [-15, -17], [-15, 17]]) {
      ctx.beginPath(); ctx.roundRect(wx - 8, wy - 5.5, 16, 11, 4); ctx.fill();
    }
    // Body: rounded nose, side pods, rear wing.
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = 'rgba(15,30,34,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-23, -14, 48, 28, 11); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(10, -10, 18, 20, 8); ctx.fill();
    ctx.fillStyle = kart.accent;
    ctx.beginPath(); ctx.roundRect(-26, -19, 9, 38, 3); ctx.fill();   // wing
    ctx.beginPath(); ctx.roundRect(-6, -8, 20, 16, 6); ctx.fill();    // cockpit tub
    // Driver helmet with visor stripe.
    ctx.fillStyle = kart.isPlayer ? '#fff6d8' : kart.accent;
    ctx.beginPath(); ctx.arc(2, 0, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#173b3f';
    ctx.beginPath(); ctx.roundRect(4, -6.5, 6, 13, 3); ctx.fill();
    // Racing stripe
    ctx.fillStyle = kart.accent;
    ctx.fillRect(14, -3, 13, 6);
    ctx.restore();

    // Name plate — rivals stay identifiable in the pack.
    ctx.save();
    ctx.font = '800 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    const label = kart.isPlayer ? '▼ YOU' : kart.name;
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = kart.isPlayer ? 'rgba(255,207,63,0.95)' : 'rgba(16,42,46,0.78)';
    ctx.beginPath(); ctx.roundRect(kart.x - w / 2, kart.y - 52, w, 20, 9); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#173b3f' : '#fff6d8';
    ctx.fillText(label, kart.x, kart.y - 38);
    ctx.restore();
  }

  return { ROSTER, MAX_SPEED, createGrid, update, aiInput, drawKart };
})();
