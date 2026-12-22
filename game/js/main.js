// CRACKLINE GP — race state machine, input, camera, particles and the
// deterministic #shot= scene setups used for screenshots. Normal play
// (no hash) always starts at the menu.
'use strict';

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const view = { w: 1280, h: 720 };
  canvas.width = view.w; canvas.height = view.h;

  function mulberry(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const race = {
    state: 'menu', paused: false, shotMode: null,
    karts: [], player: null, standings: [],
    time: 0, raceTime: 0, countdown: 0, lastCountBeep: 9,
    totalLaps: 3, banner: '', bannerSub: '', bannerTimer: 0,
    toast: '', toastTimer: 0, particles: [], skids: [],
    cam: { x: 0, y: 0, w: view.w, h: view.h }, zoom: 1,
    rng: mulberry(7), finishOrder: 0,
  };

  const keys = {};
  let coinHomes = null;

  function setupRace(seed) {
    race.rng = mulberry(seed);
    Erosion.reset();
    Items.reset();
    if (!coinHomes) coinHomes = Track.COINS.map(c => ({ x: c.x, y: c.y }));
    Track.COINS.forEach((c, i) => { c.x = coinHomes[i].x; c.y = coinHomes[i].y; c.taken = false; });
    race.karts = Karts.createGrid(race.rng);
    race.player = race.karts[0];
    race.standings = [...race.karts];
    race.raceTime = 0; race.finishOrder = 0;
    race.particles = []; race.skids = [];
    race.banner = ''; race.bannerTimer = 0;
    race.toast = ''; race.toastTimer = 0;
    race.paused = false; race.zoom = 1;
    updateStandings();
    snapCamera();
  }

  function startCountdown() {
    setupRace((Math.random() * 1e9) | 0);
    race.state = 'countdown';
    race.countdown = 3.35;
    race.lastCountBeep = 9;
  }

  function snapCamera() {
    const p = race.player;
    race.cam.w = view.w / race.zoom; race.cam.h = view.h / race.zoom;
    race.cam.x = p.x - race.cam.w / 2;
    race.cam.y = p.y - race.cam.h / 2;
  }

  function updateCamera(dt) {
    const p = race.player;
    race.cam.w = view.w / race.zoom; race.cam.h = view.h / race.zoom;
    const lookX = p.x + p.vx * 0.32, lookY = p.y + p.vy * 0.32;
    const tx = lookX - race.cam.w / 2, ty = lookY - race.cam.h / 2;
    const k = Math.min(1, dt * 5.5);
    race.cam.x += (tx - race.cam.x) * k;
    race.cam.y += (ty - race.cam.y) * k;
  }

  function updateStandings() {
    race.standings = [...race.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    race.standings.forEach((k, i) => { k.place = i + 1; });
  }

  function showBanner(main, sub, dur = 2.8) {
    race.banner = main; race.bannerSub = sub; race.bannerTimer = dur;
  }
  function showToast(text, dur = 2.2) {
    race.toast = text; race.toastTimer = dur;
  }

  function spawnParticles(x, y, n, color, speed, life, r) {
    for (let i = 0; i < n; i++) {
      const a = race.rng() * Math.PI * 2, v = speed * (0.3 + race.rng());
      race.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.5 + race.rng() * 0.8), maxLife: life,
        color, r: r * (0.6 + race.rng() * 0.9),
      });
    }
    if (race.particles.length > 700) race.particles.splice(0, race.particles.length - 700);
  }

  const events = {
    tear(kart) {
      spawnParticles(kart.x, kart.y, 2, '#ffd23e', 90, 0.4, 3.5);
      spawnParticles(kart.x, kart.y, 1, '#8a6a48', 60, 0.55, 4.5);
      if (kart.isPlayer && race.rng() < 0.3) GameAudio.crackle();
    },
    bump(kart) {
      if (kart.isPlayer) GameAudio.thud();
      spawnParticles(kart.x, kart.y, 5, '#f4f1de', 120, 0.35, 3);
    },
  };

  function applyItem(kart) {
    if (!kart.item || kart.finished) return;
    const key = kart.item;
    kart.item = null;
    if (key === 'pepper') {
      kart.boostTimer = 2.3;
      if (kart.isPlayer) { GameAudio.boost(); showToast('▲ TURBO PEPPER!'); }
    } else if (key === 'oil') {
      Items.dropOil(kart);
      if (kart.isPlayer) showToast('● OIL SLICK DROPPED!');
    } else if (key === 'magnet') {
      kart.magnetTimer = 7;
      if (kart.isPlayer) { GameAudio.pickup(); showToast('◎ MAGNET COIN ACTIVE!'); }
    } else if (key === 'patch') {
      const fixed = Erosion.patchAround(kart.x, kart.y, 330);
      spawnParticles(kart.x, kart.y, 26, '#2ee6a8', 170, 0.8, 4.5);
      if (kart.isPlayer) {
        GameAudio.patch();
        showToast(fixed > 0 ? `✚ PATCHED ${fixed} CRACKS!` : '✚ PATCH KIT — NO CRACKS NEARBY');
      }
    }
  }

  function playerInput() {
    const steer = (keys.ArrowLeft || keys.KeyA ? -1 : 0) +
                  (keys.ArrowRight || keys.KeyD ? 1 : 0);
    const throttle = (keys.ArrowUp || keys.KeyW ? 1 : 0) +
                     (keys.ArrowDown || keys.KeyS ? -1 : 0);
    return { throttle, steer, drift: !!(keys.ShiftLeft || keys.ShiftRight || keys.Space) };
  }

  // Autopilot used only by #shot= scenes so screenshots show a real,
  // simulated race state. It drives through the same physics as a human.
  function autopilotInput(kart, dt, aggressive) {
    kart.lane = 0; kart.laneTimer = 999;
    const input = Karts.aiInput(kart, race, dt);
    input.throttle = 1;
    if (aggressive && Math.abs(input.steer) > 0.22 && kart.speed > 235) input.drift = true;
    return input;
  }

  function stepRace(dt, autopilotPlayer = false, aggressive = false) {
    race.time += dt;
    if (race.bannerTimer > 0) race.bannerTimer -= dt;
    if (race.toastTimer > 0) race.toastTimer -= dt;

    if (race.state === 'countdown') {
      race.countdown -= dt;
      const beep = Math.ceil(race.countdown - 0.35);
      if (beep !== race.lastCountBeep && beep >= 0) {
        race.lastCountBeep = beep;
        GameAudio.countdown(beep === 0);
      }
      if (race.countdown <= 0) {
        race.state = 'racing';
        showBanner('GO!', 'Lap 1 — drift tears the track', 1.4);
      }
      updateCamera(dt);
      return;
    }
    if (race.state !== 'racing' && race.state !== 'finished') return;
    if (race.state === 'racing') race.raceTime += dt;

    Items.update(dt);
    for (const kart of race.karts) {
      const prevLap = kart.lap;
      let input;
      if (kart.finished) {
        input = autopilotInput(kart, dt, false);
        input.throttle = 0.45;
      } else if (kart.isPlayer && !autopilotPlayer) {
        input = playerInput();
      } else if (kart.isPlayer) {
        input = autopilotInput(kart, dt, aggressive);
      } else {
        input = Karts.aiInput(kart, race, dt);
      }
      const beforeX = kart.x, beforeY = kart.y;
      Karts.update(kart, input, dt, race, events);

      if (kart.drifting && kart.speed > 160) {
        race.skids.push({ x1: beforeX, y1: beforeY, x2: kart.x, y2: kart.y, alpha: 0.5 });
        if (race.skids.length > 900) race.skids.shift();
        spawnParticles(kart.x - Math.cos(kart.angle) * 18, kart.y - Math.sin(kart.angle) * 18,
          1, 'rgba(240,240,235,1)', 42, 0.65, 8);
      }
      if (kart.offTrack && Math.abs(kart.speed) > 140 && race.rng() < 0.5) {
        spawnParticles(kart.x, kart.y, 1, '#7ac74f', 70, 0.5, 4);
      }
      if (kart.boostTimer > 0) {
        spawnParticles(kart.x - Math.cos(kart.angle) * 26, kart.y - Math.sin(kart.angle) * 26,
          2, '#ff9f2e', 60, 0.32, 5.5);
      }

      // Lap bookkeeping from unwrapped centerline progress.
      kart.lap = Math.max(1, Math.min(race.totalLaps + 1,
        Math.floor(kart.progress / Track.N) + 1));
      if (kart.isPlayer && kart.lap > prevLap && kart.lap <= race.totalLaps) {
        Erosion.deepenAll();
        GameAudio.lap();
        if (kart.lap === race.totalLaps) {
          showBanner('FINAL LAP!', 'Your cracks are now open holes — dodge or patch!');
        } else {
          showBanner(`LAP ${kart.lap} — CRACKS DEEPEN!`,
            'Fresh scars became rubble. The clean line is the wide line.');
        }
      }
      if (!kart.finished && kart.progress >= race.totalLaps * Track.N) {
        kart.finished = true;
        kart.finishTime = race.raceTime;
        race.finishOrder++;
        if (kart.isPlayer) {
          updateStandings();
          race.state = 'finished';
          GameAudio.fanfare(kart.place === 1);
          GameAudio.engineOff();
        }
      }

      // Pickups.
      const got = Items.tryPickup(kart, race.rng);
      if (got) {
        kart.itemUseTimer = 1.2 + race.rng() * 3.2;
        if (kart.isPlayer) {
          GameAudio.pickup();
          showToast(`${Items.TYPES[got].icon} ${Items.TYPES[got].label} — press E`);
        }
      }
      if (!kart.isPlayer && kart.item) {
        kart.itemUseTimer -= dt;
        if (kart.itemUseTimer <= 0) applyItem(kart);
      }
      // Coins, with magnet attraction.
      for (const c of Track.COINS) {
        if (c.taken) continue;
        const dx = kart.x - c.x, dy = kart.y - c.y;
        const d2 = dx * dx + dy * dy;
        if (kart.magnetTimer > 0 && d2 < 210 * 210 && d2 > 1) {
          const d = Math.sqrt(d2);
          c.x += dx / d * 330 * dt; c.y += dy / d * 330 * dt;
        }
        if (d2 < 34 * 34) {
          c.taken = true;
          kart.coins++;
          kart.vx += Math.cos(kart.angle) * 16;
          kart.vy += Math.sin(kart.angle) * 16;
          spawnParticles(c.x, c.y, 6, '#ffd23e', 90, 0.45, 3.5);
          if (kart.isPlayer) GameAudio.coin();
        }
      }
    }

    Items.updateSlicks(dt, race.karts, (kart) => {
      spawnParticles(kart.x, kart.y, 14, '#b388ff', 130, 0.6, 4.5);
      if (kart.isPlayer) { GameAudio.spin(); showToast('● OIL SLICK — SPIN OUT!'); }
    });

    // Kart-to-kart nudges so the pack feels physical.
    for (let i = 0; i < race.karts.length; i++) {
      for (let j = i + 1; j < race.karts.length; j++) {
        const a = race.karts[i], b = race.karts[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < 44 * 44) {
          const d = Math.sqrt(d2), push = (44 - d) / 2;
          const ux = dx / d, uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
          const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
          if (rel < 0) {
            a.vx += ux * rel * 0.45; a.vy += uy * rel * 0.45;
            b.vx -= ux * rel * 0.45; b.vy -= uy * rel * 0.45;
          }
        }
      }
    }

    for (const p of race.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92; p.life -= dt;
    }
    race.particles = race.particles.filter(p => p.life > 0);
    for (const s of race.skids) s.alpha -= dt * 0.035;
    race.skids = race.skids.filter(s => s.alpha > 0.03);

    updateStandings();
    updateCamera(dt);
    if (race.state === 'racing' && !race.shotMode) {
      GameAudio.engine(Math.min(1, Math.abs(race.player.speed) / 560), race.player.drifting);
    }
  }

  // ---- Screenshot scenes: simulate real gameplay, freeze on the moment.
  function seedCracksAround(indexFrom, indexTo, count, stage) {
    for (let i = 0; i < count; i++) {
      const idx = indexFrom + race.rng() * (indexTo - indexFrom);
      const p = Track.at(idx, (race.rng() - 0.5) * 105);
      Erosion.tear(p.x, p.y, p.angle, 0.55 + race.rng() * 0.45, race.rng);
      const c = Erosion.list()[Erosion.list().length - 1];
      if (c) c.stage = stage;
    }
  }

  function setupShot(mode) {
    race.shotMode = mode;
    setupRace(20261222);
    race.state = 'countdown';
    race.countdown = 3.35;
    if (mode === 'grid') {
      race.countdown = 2.6;
      snapCamera();
      return;
    }
    // Run the countdown + race headlessly through the real step function.
    const simulate = (seconds, aggressive) => {
      const steps = Math.floor(seconds * 60);
      for (let i = 0; i < steps; i++) stepRace(1 / 60, true, aggressive);
    };
    simulate(3.5, false); // countdown -> GO
    if (mode === 'race' || mode === 'items') {
      for (const k of race.karts) if (!k.isPlayer) k.skill *= 0.93;
      simulate(14, true);
      seedCracksAround(race.player.index - 34, race.player.index + 46, 16, 0);
      race.player.item = 'pepper';
      showToast('▲ TURBO PEPPER — press E', 9);
      race.banner = ''; race.bannerTimer = 0;
    } else if (mode === 'erosion') {
      // Two full laps of aggressive drifting, then freeze mid lap 3 in
      // the wreckage the field carved for itself.
      for (const k of race.karts) if (!k.isPlayer) k.skill *= 0.93;
      let guard = 0;
      while (race.player.lap < 3 && guard++ < 60 * 70) stepRace(1 / 60, true, true);
      simulate(2.5, true);
      // Guarantee the drama is in frame: deepen + add stage-2 holes on
      // the racing line around the player.
      seedCracksAround(race.player.index - 55, race.player.index + 85, 38, 2);
      seedCracksAround(race.player.index - 55, race.player.index + 85, 20, 1);
      seedCracksAround(0, Track.N, 70, 2);
      race.player.item = 'patch';
      race.player.drifting = true;
      race.player.speed = 332;
      race.player.vx = Math.cos(race.player.angle) * 332;
      race.player.vy = Math.sin(race.player.angle) * 332;
      spawnParticles(race.player.x, race.player.y, 16, 'rgba(240,240,235,1)', 55, 0.8, 9);
      race.zoom = 0.86;
      showBanner('LAP 3 — CRACKS DEEPEN!', 'The line you tore up is now the hazard', 9);
      showToast('✚ PATCH KIT — press E to repair', 9);
    } else if (mode === 'finish') {
      simulate(22, true);
      seedCracksAround(0, Track.N, 130, 2);
      seedCracksAround(0, Track.N, 60, 1);
      race.raceTime = 57.8;
      // Stage the final charge: player leads into the last stretch.
      const p = race.player;
      const spot = Track.at(Track.N - 95, -20);
      p.x = spot.x; p.y = spot.y; p.angle = spot.angle;
      p.index = Track.N - 95;
      p.progress = race.totalLaps * Track.N - 95;
      p.lap = race.totalLaps;
      p.vx = Math.cos(spot.angle) * 425;
      p.vy = Math.sin(spot.angle) * 425;
      p.item = 'pepper';
      for (const k of race.karts) {
        if (!k.isPlayer && k.progress > p.progress - 140) {
          k.progress = p.progress - 140 - race.rng() * 220;
        }
      }
      simulate(2.6, true); // cross the line -> results screen
      race.banner = ''; race.bannerTimer = 0;
      race.toast = ''; race.toastTimer = 0;
    }
    snapCamera();
    updateStandings();
  }

  // ---- Rendering
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1d7a4a';
    ctx.fillRect(0, 0, view.w, view.h);
    if (race.state === 'menu') {
      const scale = Math.min(view.w / Track.WORLD.w, view.h / Track.WORLD.h) * 1.04;
      const cam = { x: (Track.WORLD.w - view.w / scale) / 2,
                    y: (Track.WORLD.h - view.h / scale) / 2,
                    w: view.w / scale, h: view.h / scale };
      ctx.setTransform(scale, 0, 0, scale, -cam.x * scale, -cam.y * scale);
      Render.drawWorld(ctx, race, cam);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      Render.drawMenu(ctx, race, view);
      return;
    }
    ctx.setTransform(race.zoom, 0, 0, race.zoom,
      -race.cam.x * race.zoom, -race.cam.y * race.zoom);
    Render.drawWorld(ctx, race, race.cam);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Sunset vignette.
    const vg = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42,
                                        view.w / 2, view.h / 2, view.h * 0.95);
    vg.addColorStop(0, 'rgba(255,150,60,0)');
    vg.addColorStop(1, 'rgba(80,30,60,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, view.w, view.h);
    Render.drawHUD(ctx, race, view);
    Render.drawBanner(ctx, race, view);
    Render.drawToast(ctx, race, view);
    if (race.state === 'countdown') Render.drawCountdown(ctx, race, view);
    if (race.state === 'finished') Render.drawResults(ctx, race, view);
    if (race.paused) Render.drawPaused(ctx, view);
  }

  // ---- Input
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    keys[e.code] = true;
    GameAudio.ensure();
    if (e.code === 'Enter' && race.state === 'menu') startCountdown();
    else if (e.code === 'Enter' && race.state === 'finished') startCountdown();
    else if (e.code === 'KeyE' && race.state === 'racing' && !race.paused) applyItem(race.player);
    else if ((e.code === 'KeyP' || e.code === 'Escape') &&
             (race.state === 'racing' || race.state === 'countdown')) {
      race.paused = !race.paused;
      if (race.paused) GameAudio.engineOff();
    } else if (e.code === 'KeyR' && race.state !== 'menu') startCountdown();
    else if (e.code === 'KeyM') {
      showToast(GameAudio.toggleMute() ? '🔇 MUTED' : '🔊 SOUND ON');
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  canvas.addEventListener('pointerdown', (e) => {
    GameAudio.ensure();
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * view.w / rect.width;
    const y = (e.clientY - rect.top) * view.h / rect.height;
    const hit = (b) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    if (race.state === 'menu' && hit(Render.buttons.start)) startCountdown();
    else if (race.state === 'finished' && hit(Render.buttons.again)) startCountdown();
    else if (race.state === 'racing' && !race.paused) applyItem(race.player);
  });

  // ---- Boot
  const shot = (location.hash.match(/shot=(\w+)/) || [])[1];
  if (shot && ['grid', 'race', 'items', 'erosion', 'finish'].includes(shot)) {
    setupShot(shot);
  } else {
    setupRace(20261222);
    race.state = 'menu';
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!race.paused && !race.shotMode && race.state !== 'menu') {
      stepRace(dt / 2);
      stepRace(dt / 2);
    } else if (race.state === 'menu') {
      race.time += dt;
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
