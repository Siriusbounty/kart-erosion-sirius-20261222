// CRACKLINE GP — all drawing: sunset circuit, karts, erosion scars,
// HUD (lap / position / damage / minimap / item slot) and screens.
'use strict';

const Render = (() => {
  const buttons = {};   // filled each frame for mouse hit-testing

  function ordinal(n) {
    return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
  }
  function fmtTime(sec) {
    const m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + s.toFixed(2).padStart(5, '0');
  }

  function trackPath(ctx) {
    ctx.beginPath();
    Track.SAMPLES.forEach((s, i) => i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y));
    ctx.closePath();
  }

  function drawWorld(ctx, race, cam) {
    // Grass base + mown patches.
    ctx.fillStyle = '#2e9e63';
    ctx.fillRect(cam.x - 40, cam.y - 40, cam.w + 80, cam.h + 80);
    for (const p of Track.GRASS_PATCHES) {
      if (p.x < cam.x - 260 || p.x > cam.x + cam.w + 260 ||
          p.y < cam.y - 260 || p.y > cam.y + cam.h + 260) continue;
      ctx.fillStyle = p.tone > 0.5 ? 'rgba(255,214,120,0.06)' : 'rgba(10,80,50,0.08)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    // Kerbs: white apron, red dashes, then asphalt with a worn centre.
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    trackPath(ctx);
    ctx.strokeStyle = '#f4f1de'; ctx.lineWidth = Track.WIDTH + 22; ctx.stroke();
    ctx.setLineDash([44, 44]);
    trackPath(ctx);
    ctx.strokeStyle = '#d64541'; ctx.lineWidth = Track.WIDTH + 22; ctx.stroke();
    ctx.setLineDash([]);
    trackPath(ctx);
    ctx.strokeStyle = '#33383f'; ctx.lineWidth = Track.WIDTH; ctx.stroke();
    trackPath(ctx);
    ctx.strokeStyle = 'rgba(255,255,255,0.055)'; ctx.lineWidth = Track.WIDTH * 0.62; ctx.stroke();
    ctx.setLineDash([34, 40]);
    trackPath(ctx);
    ctx.strokeStyle = 'rgba(255,246,216,0.4)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.setLineDash([]);

    drawFinishLine(ctx);
    Erosion.draw(ctx, cam);
    Items.drawSlicks(ctx, cam);

    // Coins (magnet targets / small speed snack).
    for (const c of Track.COINS) {
      if (c.taken) continue;
      if (c.x < cam.x - 60 || c.x > cam.x + cam.w + 60 ||
          c.y < cam.y - 60 || c.y > cam.y + cam.h + 60) continue;
      const squash = Math.abs(Math.cos(race.time * 4 + c.phase));
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(0.35 + squash * 0.65, 1);
      ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#b97e10'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b97e10';
      ctx.font = '900 15px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 1);
      ctx.restore();
    }
    Items.drawBoxes(ctx, cam, race.time);

    // Tyre stacks + cones around the apron.
    for (const t of Track.TYRES) {
      if (t.x < cam.x - 70 || t.x > cam.x + cam.w + 70 ||
          t.y < cam.y - 70 || t.y > cam.y + cam.h + 70) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(t.x + 3, t.y + 5, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = t.red ? '#d64541' : '#f4f1de';
      ctx.beginPath(); ctx.arc(t.x, t.y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#23262c';
      ctx.beginPath(); ctx.arc(t.x, t.y, 7.5, 0, Math.PI * 2); ctx.fill();
    }
    for (const c of Track.CONES) {
      if (c.x < cam.x - 50 || c.x > cam.x + cam.w + 50 ||
          c.y < cam.y - 50 || c.y > cam.y + cam.h + 50) continue;
      ctx.fillStyle = '#ff7a2e';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 13); ctx.lineTo(c.x + 10, c.y + 9); ctx.lineTo(c.x - 10, c.y + 9);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6d8'; ctx.fillRect(c.x - 6, c.y - 1, 12, 4.5);
    }
    // Trees with sunset-lit canopies.
    for (const t of Track.TREES) {
      if (t.x < cam.x - 110 || t.x > cam.x + cam.w + 110 ||
          t.y < cam.y - 110 || t.y > cam.y + cam.h + 110) continue;
      ctx.fillStyle = 'rgba(16,60,40,0.35)';
      ctx.beginPath(); ctx.ellipse(t.x + 12, t.y + 14, t.r, t.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = t.tone > 0.5 ? '#1f7a4d' : '#17603e';
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,170,80,0.35)';
      ctx.beginPath(); ctx.arc(t.x - t.r * 0.35, t.y - t.r * 0.35, t.r * 0.55, 0, Math.PI * 2); ctx.fill();
    }

    // Skid marks fading under the karts.
    for (const s of race.skids) {
      ctx.strokeStyle = `rgba(12,12,14,${s.alpha})`;
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
    }
    // Particles: drift smoke, dust, sparks, patch sparkles.
    for (const p of race.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.75;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    const sorted = [...race.karts].sort((a, b) => a.y - b.y);
    for (const k of sorted) Karts.drawKart(ctx, k, race.time);
    drawFinishBanner(ctx);
  }

  function drawFinishLine(ctx) {
    const s = Track.SAMPLES[0];
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.angle);
    const cols = 8, rows = 3, cw = Track.WIDTH / cols, ch = 13;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#14161a' : '#fbf7e8';
        ctx.fillRect(-ch * rows / 2 + r * ch, -Track.WIDTH / 2 + c * cw, ch, cw);
      }
    }
    ctx.restore();
  }

  function drawFinishBanner(ctx) {
    const s = Track.SAMPLES[0];
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.angle + Math.PI / 2);
    ctx.fillStyle = '#173b3f';
    ctx.fillRect(-Track.WIDTH / 2 - 34, -9, 14, 18);
    ctx.fillRect(Track.WIDTH / 2 + 20, -9, 14, 18);
    const g = ctx.createLinearGradient(-Track.WIDTH / 2, 0, Track.WIDTH / 2, 0);
    g.addColorStop(0, '#ff5a3c'); g.addColorStop(0.5, '#ffb02e'); g.addColorStop(1, '#ff5a3c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-Track.WIDTH / 2 - 26, -24, Track.WIDTH + 52, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#173b3f';
    ctx.font = '900 21px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★ CRACKLINE GP ★', 0, -6);
    ctx.restore();
  }

  function panel(ctx, x, y, w, h, alpha = 0.82) {
    ctx.fillStyle = `rgba(13,38,42,${alpha})`;
    ctx.strokeStyle = 'rgba(255,246,216,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
  }

  function drawHUD(ctx, race, view) {
    const p = race.player;
    ctx.textBaseline = 'alphabetic';
    // Top-left: lap + clock + track damage.
    panel(ctx, 18, 16, 252, 134);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe45e';
    ctx.font = '900 40px "Trebuchet MS", sans-serif';
    ctx.fillText(`LAP ${Math.min(p.lap, race.totalLaps)}/${race.totalLaps}`, 34, 60);
    ctx.fillStyle = '#fff6d8';
    ctx.font = '700 21px "Trebuchet MS", sans-serif';
    ctx.fillText('⏱ ' + fmtTime(race.raceTime), 34, 90);
    const dmg = Erosion.damagePct();
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = dmg > 55 ? '#ff7a5c' : '#9fe8c9';
    ctx.fillText(`TRACK DAMAGE ${dmg}%`, 34, 114);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(34, 122, 220, 11, 6); ctx.fill();
    ctx.fillStyle = dmg > 55 ? '#ff5a3c' : '#ffb02e';
    if (dmg > 0) { ctx.beginPath(); ctx.roundRect(34, 122, 220 * dmg / 100, 11, 6); ctx.fill(); }

    // Top-right: live position + standings.
    panel(ctx, view.w - 196, 16, 178, 218);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe45e';
    ctx.font = '900 52px "Trebuchet MS", sans-serif';
    ctx.fillText(ordinal(p.place), view.w - 107, 74);
    ctx.fillStyle = '#fff6d8';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText('of 8 KARTS', view.w - 107, 96);
    ctx.textAlign = 'left';
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    race.standings.forEach((k, i) => {
      const y = 122 + i * 14.5;
      ctx.fillStyle = k.color;
      ctx.beginPath(); ctx.arc(view.w - 172, y - 5, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = k.isPlayer ? '#ffe45e' : '#e8f2ec';
      ctx.fillText(`${i + 1}. ${k.name}`, view.w - 160, y);
    });

    // Bottom-left: minimap with kart dots + crack specks.
    const mw = 252, mh = 168, mx = 18, my = view.h - mh - 16;
    panel(ctx, mx, my, mw, mh, 0.78);
    const ms = Math.min((mw - 24) / Track.WORLD.w, (mh - 34) / Track.WORLD.h);
    const sx = ms, sy = ms;
    const ox = mx + (mw - Track.WORLD.w * ms) / 2;
    const oy = my + 24 + (mh - 34 - Track.WORLD.h * ms) / 2;
    ctx.beginPath();
    Track.SAMPLES.forEach((s, i) => {
      const px = ox + s.x * sx, py = oy + s.y * sy;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = '#f4f1de'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = '#33383f'; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    for (const c of Erosion.list()) {
      if (c.stage === 0) continue;
      ctx.fillRect(ox + c.x * sx - 1.6, oy + c.y * sy - 1.6, 3.2, 3.2);
    }
    for (const k of race.karts) {
      ctx.fillStyle = k.color;
      ctx.strokeStyle = k.isPlayer ? '#173b3f' : 'rgba(0,0,0,0.4)';
      ctx.lineWidth = k.isPlayer ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.arc(ox + k.x * sx, oy + k.y * sy, k.isPlayer ? 6 : 4.4, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#fff6d8';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CRACK MAP', mx + 14, my + 20);

    // Bottom-right: speedometer + item slot + coins.
    panel(ctx, view.w - 252, view.h - 168, 234, 152);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff6d8';
    ctx.font = '900 38px "Trebuchet MS", sans-serif';
    ctx.fillText(String(Math.max(0, Math.round(Math.abs(p.speed) * 0.36))), view.w - 88, view.h - 34);
    ctx.font = '800 16px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#9fe8c9';
    ctx.fillText('km/h', view.w - 36, view.h - 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText(`◎ ${p.coins} coins`, view.w - 232, view.h - 40);
    // Item slot
    const ix = view.w - 232, iy = view.h - 156;
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeStyle = p.item ? Items.TYPES[p.item].color : 'rgba(255,246,216,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(ix, iy, 62, 62, 12); ctx.fill(); ctx.stroke();
    if (p.item) {
      const t = Items.TYPES[p.item];
      ctx.fillStyle = t.color;
      ctx.font = '900 34px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t.icon, ix + 31, iy + 44);
      ctx.font = '900 16px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(t.label, ix + 74, iy + 28);
      ctx.fillStyle = '#fff6d8';
      ctx.font = '700 14px "Trebuchet MS", sans-serif';
      ctx.fillText('press E / click', ix + 74, iy + 50);
    } else {
      ctx.fillStyle = 'rgba(255,246,216,0.55)';
      ctx.font = '900 30px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', ix + 31, iy + 42);
      ctx.font = '700 14px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('grab a ? box', ix + 74, iy + 38);
    }
    if (p.drifting) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe45e';
      ctx.font = '900 26px "Trebuchet MS", sans-serif';
      ctx.fillText('⚠ TEARING THE TRACK!', view.w / 2, view.h - 28);
    }
  }

  function drawBanner(ctx, race, view) {
    if (!race.banner || race.bannerTimer <= 0) return;
    const a = Math.min(1, race.bannerTimer / 0.4);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = '900 45px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(13,38,42,0.9)';
    ctx.strokeText(race.banner, view.w / 2, 72);
    ctx.fillStyle = '#ffe45e';
    ctx.fillText(race.banner, view.w / 2, 72);
    if (race.bannerSub) {
      ctx.font = '800 23px "Trebuchet MS", sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeText(race.bannerSub, view.w / 2, 106);
      ctx.fillStyle = '#fff6d8';
      ctx.fillText(race.bannerSub, view.w / 2, 106);
    }
    ctx.restore();
  }

  function drawToast(ctx, race, view) {
    if (!race.toast || race.toastTimer <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, race.toastTimer / 0.35);
    ctx.textAlign = 'center';
    ctx.font = '900 27px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(13,38,42,0.9)';
    ctx.strokeText(race.toast, view.w / 2, view.h - 118);
    ctx.fillStyle = '#9fe8c9';
    ctx.fillText(race.toast, view.w / 2, view.h - 118);
    ctx.restore();
  }

  function drawMenu(ctx, race, view) {
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, 'rgba(13,38,42,0.55)');
    g.addColorStop(0.55, 'rgba(13,38,42,0.28)');
    g.addColorStop(1, 'rgba(13,38,42,0.78)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = 'center';
    ctx.font = '900 96px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 16; ctx.strokeStyle = '#173b3f';
    ctx.strokeText('CRACKLINE GP', view.w / 2, 148);
    const tg = ctx.createLinearGradient(0, 60, 0, 150);
    tg.addColorStop(0, '#ffe45e'); tg.addColorStop(1, '#ff7a2e');
    ctx.fillStyle = tg;
    ctx.fillText('CRACKLINE GP', view.w / 2, 148);
    ctx.font = 'italic 800 30px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fff6d8';
    ctx.fillText('the track remembers every drift', view.w / 2, 192);

    panel(ctx, view.w / 2 - 430, 222, 860, 132, 0.86);
    ctx.font = '700 21px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#e8f2ec';
    const lines = [
      'Drift hard and you TEAR the asphalt. Next lap your own cracks',
      'deepen into rubble holes that slow and shake anyone who hits them.',
      'Race the clean wide line — or grab a ✚ PATCH KIT and repair your mess.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, view.w / 2, 262 + i * 32));

    // Start button
    const bw = 420, bh = 76, bx = view.w / 2 - bw / 2, by = 392;
    buttons.start = { x: bx, y: by, w: bw, h: bh };
    const bg = ctx.createLinearGradient(0, by, 0, by + bh);
    bg.addColorStop(0, '#ffb02e'); bg.addColorStop(1, '#ff5a3c');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#173b3f';
    ctx.font = '900 35px "Trebuchet MS", sans-serif';
    ctx.fillText('🏁 START — 3 LAPS', view.w / 2, by + 50);

    panel(ctx, view.w / 2 - 430, 496, 860, 118, 0.86);
    ctx.fillStyle = '#ffe45e';
    ctx.font = '900 19px "Trebuchet MS", sans-serif';
    ctx.fillText('CONTROLS', view.w / 2, 528);
    ctx.fillStyle = '#e8f2ec';
    ctx.font = '700 20px "Trebuchet MS", sans-serif';
    ctx.fillText('WASD / Arrows drive   •   SHIFT or SPACE drift (tears track!)   •   E use item', view.w / 2, 562);
    ctx.fillText('P pause   •   R restart   •   M mute   •   8 karts, items, coins, one fragile circuit', view.w / 2, 594);
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255,246,216,0.75)';
    ctx.fillText('press ENTER or click START', view.w / 2, 652);
  }

  function drawCountdown(ctx, race, view) {
    const label = race.countdown > 0.35 ? String(Math.ceil(race.countdown - 0.35)) : 'GO!';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 150px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(13,38,42,0.92)';
    ctx.strokeText(label, view.w / 2, 252);
    ctx.fillStyle = label === 'GO!' ? '#2ee6a8' : '#ffe45e';
    ctx.fillText(label, view.w / 2, 252);
    ctx.font = '900 30px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 8;
    const sub = 'LAP 1 — drift tears the track. Lap 2 it bites back.';
    ctx.strokeText(sub, view.w / 2, 306);
    ctx.fillStyle = '#fff6d8';
    ctx.fillText(sub, view.w / 2, 306);
    ctx.restore();
  }

  function drawResults(ctx, race, view) {
    ctx.fillStyle = 'rgba(10,30,34,0.62)';
    ctx.fillRect(0, 0, view.w, view.h);
    const p = race.player;
    const pw = 620, ph = 540, px = view.w / 2 - pw / 2, py = view.h / 2 - ph / 2;
    panel(ctx, px, py, pw, ph, 0.94);
    ctx.textAlign = 'center';
    ctx.font = '900 62px "Trebuchet MS", sans-serif';
    ctx.fillStyle = p.place === 1 ? '#ffe45e' : '#fff6d8';
    ctx.fillText(p.place === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(p.place)}`, view.w / 2, py + 78);
    ctx.font = '800 23px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#9fe8c9';
    ctx.fillText(
      `Time ${fmtTime(p.finishTime || race.raceTime)}  •  Coins ◎ ${p.coins}  •  Track damage ${Erosion.damagePct()}%`,
      view.w / 2, py + 118);
    ctx.textAlign = 'left';
    ctx.font = '700 22px "Trebuchet MS", sans-serif';
    race.standings.forEach((k, i) => {
      const y = py + 162 + i * 36;
      if (k.isPlayer) {
        ctx.fillStyle = 'rgba(255,228,94,0.18)';
        ctx.beginPath(); ctx.roundRect(px + 36, y - 26, pw - 72, 34, 9); ctx.fill();
      }
      ctx.fillStyle = k.color;
      ctx.beginPath(); ctx.arc(px + 66, y - 8, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = k.isPlayer ? '#ffe45e' : '#e8f2ec';
      ctx.fillText(`${ordinal(i + 1)}   ${k.name}`, px + 92, y);
      ctx.textAlign = 'right';
      ctx.fillText(k.finished ? fmtTime(k.finishTime) : 'racing…', px + pw - 56, y);
      ctx.textAlign = 'left';
    });
    const bw = 320, bh = 64, bx = view.w / 2 - bw / 2, by = py + ph - 86;
    buttons.again = { x: bx, y: by, w: bw, h: bh };
    const bg = ctx.createLinearGradient(0, by, 0, by + bh);
    bg.addColorStop(0, '#ffb02e'); bg.addColorStop(1, '#ff5a3c');
    ctx.fillStyle = bg; ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#173b3f';
    ctx.font = '900 30px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↻ RACE AGAIN', view.w / 2, by + 42);
  }

  function drawPaused(ctx, view) {
    ctx.fillStyle = 'rgba(10,30,34,0.55)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = 'center';
    ctx.font = '900 72px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffe45e';
    ctx.fillText('PAUSED', view.w / 2, view.h / 2);
    ctx.font = '800 24px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fff6d8';
    ctx.fillText('P / Esc resume   •   R restart   •   M mute', view.w / 2, view.h / 2 + 48);
  }

  return { buttons, ordinal, fmtTime, drawWorld, drawHUD, drawBanner,
           drawToast, drawMenu, drawCountdown, drawResults, drawPaused };
})();
