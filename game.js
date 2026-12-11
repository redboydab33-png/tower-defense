(() => {
  'use strict';

  // --- AUDIO SYSTEM ---
  let audioCtx = null;
  function initAudio() {
    if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) audioCtx = new AC(); }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{});
  }
  function playSound(freq, endFreq, duration, type, vol) {
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime, osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, now); osc.frequency.exponentialRampToValueAtTime(Math.max(10, endFreq), now + duration);
      gain.gain.setValueAtTime(vol, now); gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + duration);
    } catch(e) {}
  }
  const sfx = {
    shoot: () => playSound(600, 100, 0.1, 'sawtooth', 0.05),
    towerShoot: () => playSound(800, 400, 0.08, 'square', 0.04),
    hit: () => playSound(1200, 1600, 0.05, 'triangle', 0.08),
    build: () => playSound(300, 800, 0.15, 'sine', 0.1),
    buy: () => { playSound(500, 900, 0.1, 'sine', 0.12); setTimeout(()=>playSound(900, 1200, 0.15, 'sine', 0.12), 100); },
    error: () => playSound(200, 150, 0.15, 'sawtooth', 0.1),
    baseDamage: () => playSound(150, 50, 0.4, 'sawtooth', 0.2),
    levelUp: () => { playSound(400, 800, 0.15, 'triangle', 0.12); setTimeout(()=>playSound(600, 1200, 0.25, 'triangle', 0.12), 150); },
    waveStart: () => { playSound(400, 600, 0.2, 'triangle', 0.1); setTimeout(()=>playSound(600, 800, 0.3, 'triangle', 0.1), 200); }
  };

  // --- TOWER CATALOG ---
  const TOWER_TYPES = {
    NOOBIE: {
      id: 'NOOBIE', name: 'NOOBIE TOWER', buildCost: 50, storePrice: 0,
      range: 5.5, damage: 7, fireRate: 0.55, color: '#38ff9c',
      desc: 'Build: $50 | Range: 5.5<br>Dmg: 7 | Speed: Normal'
    },
    SNIPER: {
      id: 'SNIPER', name: 'SNIPER TOWER', buildCost: 100, storePrice: 100,
      range: 11.0, damage: 38, fireRate: 1.4, color: '#00f0ff',
      desc: 'Build: $100 | Range: 11.0<br>Dmg: 38 | Long Range'
    },
    RAPID: {
      id: 'RAPID', name: 'RAPID BLASTER', buildCost: 125, storePrice: 200,
      range: 4.5, damage: 5, fireRate: 0.18, color: '#ff3385',
      desc: 'Build: $125 | Range: 4.5<br>Dmg: 5 | Ultra Fast Fire'
    }
  };

  // --- PLAYER PROGRESSION (XP, LEVEL, COINS, INVENTORY) ---
  let playerProfile = {
    level: 1, xp: 0, maxXp: 100, coins: 100,
    ownedTowers: ['NOOBIE'], equippedTower: 'NOOBIE'
  };

  try {
    const saved = localStorage.getItem('neonTD_profile');
    if (saved) {
      const parsed = JSON.parse(saved);
      playerProfile = { ...playerProfile, ...parsed };
      if (!playerProfile.ownedTowers.includes(playerProfile.equippedTower)) {
        playerProfile.equippedTower = 'NOOBIE'; // Safety reset
      }
    }
  } catch (e) {}

  function saveProfile() {
    try { localStorage.setItem('neonTD_profile', JSON.stringify(playerProfile)); } catch (e) {}
  }

  function addXP(amount) {
    playerProfile.xp += amount;
    let leveledUp = false;
    while (playerProfile.xp >= playerProfile.maxXp) {
      playerProfile.xp -= playerProfile.maxXp;
      playerProfile.level++;
      playerProfile.maxXp = Math.floor(playerProfile.maxXp * 1.35);
      playerProfile.coins += 50;
      leveledUp = true;
    }
    if (leveledUp) {
      sfx.levelUp();
      showBanner(`LEVEL UP! LEVEL ${playerProfile.level} (+50 COINS)`, '3s');
    }
    saveProfile();
    updateProfileUI();
  }

  function updateProfileUI() {
    const pct = Math.min(100, (playerProfile.xp / playerProfile.maxXp) * 100);
    if(document.getElementById('uiLevel')) document.getElementById('uiLevel').textContent = playerProfile.level;
    if(document.getElementById('uiXpText')) document.getElementById('uiXpText').textContent = `${playerProfile.xp} / ${playerProfile.maxXp} XP`;
    if(document.getElementById('uiXpFill')) document.getElementById('uiXpFill').style.width = `${pct}%`;
    if(document.getElementById('menuLevel')) document.getElementById('menuLevel').textContent = playerProfile.level;
    if(document.getElementById('menuCoins')) document.getElementById('menuCoins').textContent = playerProfile.coins;
    if(document.getElementById('menuXpText')) document.getElementById('menuXpText').textContent = `${playerProfile.xp} / ${playerProfile.maxXp} XP`;
    if(document.getElementById('menuXpFill')) document.getElementById('menuXpFill').style.width = `${pct}%`;
    if(document.getElementById('storeCoins')) document.getElementById('storeCoins').textContent = playerProfile.coins;
  }

  // --- RENDER INVENTORY & STORE UIS ---
  function renderInventory() {
    const grid = document.getElementById('inventoryGrid');
    if(!grid) return;
    grid.innerHTML = '';
    for (const id of playerProfile.ownedTowers) {
      const t = TOWER_TYPES[id];
      if (!t) continue;
      const isEquipped = playerProfile.equippedTower === id;
      const card = document.createElement('div');
      card.className = `tower-card ${isEquipped ? 'equipped-card' : ''}`;
      card.innerHTML = `
        <div class="tower-name" style="color:${t.color}">${t.name}</div>
        <div class="tower-stats">${t.desc}</div>
        <button class="btn-card ${isEquipped ? 'btn-equip-active' : 'btn-equip-ready'}">
          ${isEquipped ? 'EQUIPPED' : 'EQUIP'}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        if (playerProfile.equippedTower !== id) {
          playerProfile.equippedTower = id;
          saveProfile();
          sfx.hit();
          renderInventory();
        }
      });
      grid.appendChild(card);
    }
  }

  function renderStore() {
    updateProfileUI();
    const grid = document.getElementById('storeGrid');
    if(!grid) return;
    grid.innerHTML = '';
    for (const id of Object.keys(TOWER_TYPES)) {
      const t = TOWER_TYPES[id];
      if (t.storePrice === 0) continue; 
      const owned = playerProfile.ownedTowers.includes(id);
      const canAfford = playerProfile.coins >= t.storePrice;

      const card = document.createElement('div');
      card.className = 'tower-card store-card';
      card.innerHTML = `
        <div class="tower-name" style="color:${t.color}">${t.name}</div>
        <div class="tower-stats">${t.desc}</div>
        <button class="btn-card ${owned ? 'btn-owned' : 'btn-buy'}" ${(!owned && !canAfford) ? 'disabled' : ''}>
          ${owned ? 'OWNED' : `BUY (${t.storePrice} COINS)`}
        </button>
      `;
      if (!owned && canAfford) {
        card.querySelector('button').addEventListener('click', () => {
          if (playerProfile.coins >= t.storePrice && !playerProfile.ownedTowers.includes(id)) {
            playerProfile.coins -= t.storePrice;
            playerProfile.ownedTowers.push(id);
            saveProfile();
            sfx.buy();
            renderStore();
          }
        });
      }
      grid.appendChild(card);
    }
  }

  // --- MAP & PATH (24x24) ---
  const MAP_SIZE = 24;
  const MAP_DATA = [
    "111111111111111111111111", "100000000000000000000001", "100422222200000000000001", "100000000200000000000001",
    "100000000222222200000001", "100000000000000200000001", "100022222222200200000001", "100020000002000200000001",
    "100020000002222200000001", "100020000000000000000001", "100022222222222222000001", "100000000000000002000001",
    "100000000000000002000001", "100000000000000002222001", "100000000000000000002001", "100222222222000000002001",
    "100200000002000000002001", "100200000002222222222001", "100200000000000000000001", "100222222222222220000001",
    "100000000000000020000001", "100000000000000022223001", "100000000000000000000001", "111111111111111111111111"
  ];
  
  const WORLD = [];
  const PATH_TILES = {}; 
  
  for(let y=0; y<MAP_SIZE; y++) {
    WORLD[y] = [];
    for(let x=0; x<MAP_SIZE; x++) {
      let char = MAP_DATA[y][x];
      WORLD[y][x] = char === '1' ? 1 : 0; 
      if (char === '2' || char === '4' || char === '3') PATH_TILES[`${x},${y}`] = true;
    }
  }

  const PATH_WAYPOINTS = [
    {x:3.5, y:2.5}, {x:9.5, y:2.5}, {x:9.5, y:4.5}, {x:15.5, y:4.5}, 
    {x:15.5, y:8.5}, {x:11.5, y:8.5}, {x:11.5, y:6.5}, {x:4.5, y:6.5}, 
    {x:4.5, y:10.5}, {x:17.5, y:10.5}, {x:17.5, y:13.5}, {x:20.5, y:13.5}, 
    {x:20.5, y:17.5}, {x:11.5, y:17.5}, {x:11.5, y:15.5}, {x:3.5, y:15.5}, 
    {x:3.5, y:19.5}, {x:16.5, y:19.5}, {x:16.5, y:21.5}, {x:20.5, y:21.5}
  ];

  // --- GAME STATE ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  
  let state = 'MENU', lastTime = 0;
  let previousMenu = 'START';
  const MAX_TOWERS = 15;
  
  const game = {
    cash: 200, hp: 100, wave: 1, maxWaves: 5,
    enemies: [], towers: [], particles: [], projectiles: [],
    spawnQueue: [], spawnTimer: 0, shake: 0
  };

  const p = { x: 12.5, y: 12.5, angle: 0, pitch: 0, speed: 5.5, fireCooldown: 0 }; 
  const keys = {};
  let isPointerLocked = false;
  
  const uiCash = document.getElementById('uiCash'), uiHp = document.getElementById('uiHp');
  const uiWave = document.getElementById('uiWave'), buildPrompt = document.getElementById('buildPrompt');
  const uiTowers = document.getElementById('uiTowers'), waveBanner = document.getElementById('waveBanner');

  // --- WAVE CONFIGS ---
  const WAVES = [
    { count: 12, type: 'CUBE', hp: 40, speed: 2.0, rate: 1.2, reward: 10 },
    { count: 18, type: 'CUBE', hp: 55, speed: 2.2, rate: 1.0, reward: 10 },
    { count: 25, type: 'FAST', hp: 25, speed: 3.5, rate: 0.8, reward: 12 },
    { count: 20, type: 'TANK', hp: 180, speed: 1.2, rate: 1.5, reward: 25 },
    { count: 50, type: 'MIX',  hp: 85, speed: 2.5, rate: 0.5, reward: 15 }
  ];

  function showBanner(text, durationStr = '2s') {
    if(!waveBanner) return;
    waveBanner.textContent = text; waveBanner.style.opacity = '1';
    setTimeout(() => waveBanner.style.opacity = '0', parseFloat(durationStr)*1000);
  }

  function updateHUD() {
    if(uiCash) uiCash.textContent = game.cash;
    if(uiHp) uiHp.textContent = Math.max(0, game.hp);
    if(uiTowers) uiTowers.textContent = `${game.towers.length} / ${MAX_TOWERS}`;
    updateProfileUI();
  }

  function startWave(w) {
    game.wave = w; 
    if(uiWave) uiWave.textContent = `${w} / ${game.maxWaves}`;
    const cfg = WAVES[w-1];
    game.spawnQueue = [];
    for(let i=0; i<cfg.count; i++) {
      let t = cfg.type;
      if (t === 'MIX') { const r = Math.random(); t = r < 0.3 ? 'TANK' : (r < 0.6 ? 'FAST' : 'CUBE'); }
      game.spawnQueue.push(t);
    }
    game.spawnTimer = 2.0;
    sfx.waveStart(); showBanner(`WAVE ${w} STARTED!`, '2.5s');
  }

  function spawnEnemy(type) {
    let hp = 40, speed = 2.0, color = '#ff3385', reward = 10, xpReward = 12, scale = 0.5;
    if (type === 'FAST') { hp = 25; speed = 3.8; color = '#fff200'; reward = 12; xpReward = 15; scale = 0.35; }
    if (type === 'TANK') { hp = 180; speed = 1.2; color = '#00f0ff'; reward = 30; xpReward = 35; scale = 0.7; }
    if (game.wave === 5) hp *= 1.2; 

    game.enemies.push({
      x: PATH_WAYPOINTS[0].x, y: PATH_WAYPOINTS[0].y,
      hp, maxHp: hp, speed, color, reward, xpReward, scale, wpIdx: 1, hitFlash: 0
    });
  }

  function spawnParticles(x, y, color, count) {
    for(let i=0; i<count; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2;
      game.particles.push({ x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s, color, life: 0.2 + Math.random()*0.2, maxLife: 0.4 });
    }
  }

  function buildTower(tx, ty) {
    const tStats = TOWER_TYPES[playerProfile.equippedTower] || TOWER_TYPES.NOOBIE;
    if (game.towers.length >= MAX_TOWERS || game.cash < tStats.buildCost) { sfx.error(); return; }
    const key = `${tx},${ty}`;
    if (PATH_TILES[key] || game.towers.find(tw => tw.tx === tx && tw.ty === ty) || WORLD[ty]?.[tx] === 1) { sfx.error(); return; } 
    
    game.cash -= tStats.buildCost;
    sfx.build();
    game.towers.push({
      tx, ty, x: tx+0.5, y: ty+0.5, cooldown: 0,
      range: tStats.range, damage: tStats.damage, fireRate: tStats.fireRate, color: tStats.color
    });
    spawnParticles(tx+0.5, ty+0.5, tStats.color, 15);
    updateHUD();
  }

  // --- INPUTS ---
  window.addEventListener('keydown', e => { keys[e.code] = true; if(e.code==='Space') e.preventDefault(); });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  
  if (canvas) {
    canvas.addEventListener('mousedown', e => {
      if (state !== 'PLAYING') return;
      initAudio();
      if (!isPointerLocked && canvas.requestPointerLock) canvas.requestPointerLock();
      if (e.button === 0 && p.fireCooldown <= 0) playerShoot(); 
      else if (e.button === 2) attemptBuild(); 
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('mousemove', e => {
      if (state !== 'PLAYING' || !isPointerLocked) return;
      p.angle += e.movementX * 0.002; p.pitch -= e.movementY * 1.5; p.pitch = Math.max(-200, Math.min(200, p.pitch));
    });
  }
  
  window.addEventListener('keydown', e => { if (state === 'PLAYING' && e.code === 'KeyE') attemptBuild(); });
  document.addEventListener('pointerlockchange', () => isPointerLocked = document.pointerLockElement === canvas);

  // --- CORE MECHANICS ---
  function attemptBuild() {
    const bx = Math.floor(p.x + Math.cos(p.angle) * 1.5), by = Math.floor(p.y + Math.sin(p.angle) * 1.5);
    buildTower(bx, by);
  }

  function playerShoot() {
    p.fireCooldown = 0.2; game.shake = 3; sfx.shoot();
    let bestDist = 20, hitEnemy = null;
    const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
    for(const e of game.enemies) {
      const ex = e.x - p.x, ey = e.y - p.y;
      const proj = ex*dx + ey*dy;
      if (proj > 0 && proj < bestDist) {
        const perp = ex*ex + ey*ey - proj*proj;
        if (perp < e.scale * e.scale) { bestDist = proj; hitEnemy = e; }
      }
    }
    const endX = p.x + dx*bestDist, endY = p.y + dy*bestDist;
    game.projectiles.push({x1: p.x+dx*0.3, y1: p.y+dy*0.3, x2: endX, y2: endY, color: '#00f0ff', life: 0.1});
    if (hitEnemy) {
      hitEnemy.hp -= 15; hitEnemy.hitFlash = 0.1; sfx.hit(); spawnParticles(endX, endY, hitEnemy.color, 5);
      if (hitEnemy.hp <= 0) killEnemy(hitEnemy);
    }
  }

  function killEnemy(e) {
    spawnParticles(e.x, e.y, e.color, 15);
    game.cash += e.reward; addXP(e.xpReward); updateHUD();
    game.enemies = game.enemies.filter(en => en !== e);
  }

  function baseTakeDamage(dmg) {
    game.hp -= dmg; updateHUD(); sfx.baseDamage(); game.shake = 10;
    if (game.hp <= 0) {
      state = 'GAMEOVER';
      if(buildPrompt) buildPrompt.style.display = 'none';
      if(document.getElementById('endTitle')) {
        document.getElementById('endTitle').textContent = 'DEFEAT';
        document.getElementById('endTitle').style.background = '#ff3385';
        document.getElementById('endTitle').style.webkitTextFillColor = 'transparent';
      }
      if(document.getElementById('endStats')) document.getElementById('endStats').textContent = `Base Destroyed on Wave ${game.wave}`;
      if(document.getElementById('endMenu')) document.getElementById('endMenu').classList.remove('hidden');
      if (document.exitPointerLock) document.exitPointerLock();
    }
  }

  function update(dt) {
    let fb = 0, lr = 0;
    if (keys['KeyW']) fb += 1; if (keys['KeyS']) fb -= 1;
    if (keys['KeyA']) lr -= 1; if (keys['KeyD']) lr += 1;
    
    const len = Math.hypot(fb, lr);
    if (len > 0) {
      fb /= len; lr /= len;
      const dx = Math.cos(p.angle)*fb - Math.sin(p.angle)*lr, dy = Math.sin(p.angle)*fb + Math.cos(p.angle)*lr;
      const nx = p.x + dx * p.speed * dt, ny = p.y + dy * p.speed * dt;
      if (WORLD[Math.floor(p.y)][Math.floor(nx)] === 0 || PATH_TILES[`${Math.floor(nx)},${Math.floor(p.y)}`]) p.x = nx;
      if (WORLD[Math.floor(ny)][Math.floor(p.x)] === 0 || PATH_TILES[`${Math.floor(p.x)},${Math.floor(ny)}`]) p.y = ny;
    }
    if (p.fireCooldown > 0) p.fireCooldown -= dt;
    if (game.shake > 0) game.shake = Math.max(0, game.shake - 30*dt);

    if (buildPrompt) {
      const bx = Math.floor(p.x + Math.cos(p.angle) * 1.5), by = Math.floor(p.y + Math.sin(p.angle) * 1.5);
      const key = `${bx},${by}`;
      const tStats = TOWER_TYPES[playerProfile.equippedTower] || TOWER_TYPES.NOOBIE;
      buildPrompt.style.display = 'block';
      if (game.towers.length >= MAX_TOWERS) {
        buildPrompt.classList.add('invalid'); buildPrompt.textContent = 'TOWER LIMIT REACHED (15 / 15)';
      } else if (PATH_TILES[key] || WORLD[by]?.[bx] === 1 || game.towers.find(tw=>tw.tx===bx&&tw.ty===by)) {
        buildPrompt.classList.add('invalid'); buildPrompt.textContent = 'CANNOT BUILD HERE (Check Radar & Path)';
      } else {
        buildPrompt.classList.remove('invalid'); buildPrompt.textContent = `[E] / Right-Click to Build ${tStats.name} ($${tStats.buildCost})`;
      }
    }

    if (game.spawnQueue.length > 0) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) { spawnEnemy(game.spawnQueue.shift()); game.spawnTimer = WAVES[game.wave-1].rate; }
    } else if (game.enemies.length === 0) {
      if(buildPrompt) buildPrompt.style.display = 'none';
      const waveCoins = 25 * game.wave;
      playerProfile.coins += waveCoins; addXP(50 * game.wave);

      if (game.wave >= game.maxWaves) {
        state = 'GAMEOVER'; 
        if(document.getElementById('endTitle')) {
          document.getElementById('endTitle').textContent = 'VICTORY';
          document.getElementById('endTitle').style.background = 'linear-gradient(90deg, #00f0ff, #fff, #38ff9c)';
          document.getElementById('endTitle').style.webkitTextFillColor = 'transparent';
        }
        if(document.getElementById('endStats')) document.getElementById('endStats').textContent = `All 5 Waves Cleared! Earned +${waveCoins} Coins!`;
        if(document.getElementById('endMenu')) document.getElementById('endMenu').classList.remove('hidden'); 
        if(document.exitPointerLock) document.exitPointerLock();
      } else {
        state = 'INTERMISSION';
        if(document.getElementById('intermissionSubtitle')) document.getElementById('intermissionSubtitle').textContent = `Wave ${game.wave} Cleared! (+${waveCoins} Coins & +${50 * game.wave} XP)`;
        if(document.getElementById('intCash')) document.getElementById('intCash').textContent = `$${game.cash}`;
        if(document.getElementById('intHp')) document.getElementById('intHp').textContent = `${Math.max(0, game.hp)} / 100`;
        if(document.getElementById('intermissionMenu')) document.getElementById('intermissionMenu').classList.remove('hidden');
        if(document.exitPointerLock) document.exitPointerLock();
      }
    }

    for (let i = game.enemies.length-1; i>=0; i--) {
      const e = game.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const wp = PATH_WAYPOINTS[e.wpIdx], ex = wp.x - e.x, ey = wp.y - e.y, dist = Math.hypot(ex, ey);
      if (dist < 0.1) {
        e.wpIdx++;
        if (e.wpIdx >= PATH_WAYPOINTS.length) { baseTakeDamage(10); game.enemies.splice(i, 1); continue; }
      } else { e.x += (ex/dist) * e.speed * dt; e.y += (ey/dist) * e.speed * dt; }
    }

    for (const t of game.towers) {
      if (t.cooldown > 0) t.cooldown -= dt;
      if (t.cooldown <= 0) {
        let target = null, bestD = t.range;
        for (const e of game.enemies) {
          const d = Math.hypot(e.x - t.x, e.y - t.y);
          if (d < bestD) { bestD = d; target = e; }
        }
        if (target) {
          t.cooldown = t.fireRate; sfx.towerShoot(); target.hp -= t.damage; target.hitFlash = 0.1;
          game.projectiles.push({x1: t.x, y1: t.y, x2: target.x, y2: target.y, color: t.color, life: 0.1});
          spawnParticles(target.x, target.y, t.color, 4);
          if (target.hp <= 0) killEnemy(target);
        }
      }
    }

    for(let i=game.projectiles.length-1; i>=0; i--) { game.projectiles[i].life -= dt; if (game.projectiles[i].life <= 0) game.projectiles.splice(i,1); }
    for(let i=game.particles.length-1; i>=0; i--) {
      const pt = game.particles[i]; pt.x += pt.vx*dt; pt.y += pt.vy*dt; pt.life -= dt;
      if(pt.life <= 0) game.particles.splice(i,1);
    }
  }

  // --- TEXTURE CACHE FOR FLOOR ---
  const texSize = 64;
  const pathTex = new Uint32Array(texSize * texSize);
  const floorTex = new Uint32Array(texSize * texSize);
  for (let y = 0; y < texSize; y++) {
    for (let x = 0; x < texSize; x++) {
      const isAlt = ((x >> 4) + (y >> 4)) & 1; 
      pathTex[y * texSize + x] = isAlt ? 0xFF14243B : 0xFF182A45; 
      floorTex[y * texSize + x] = isAlt ? 0xFF30160b : 0xFF241008; 
    }
  }

  // --- RENDERER ---
  const zBuffer = new Float32Array(2000);
  function drawView() {
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const imgData = ctx.createImageData(W, H), pixels = new Uint32Array(imgData.data.buffer);
    const shakeX = (Math.random()-0.5)*game.shake, shakeY = (Math.random()-0.5)*game.shake, horizon = Math.floor(H/2 + p.pitch + shakeY);

    for (let y = 0; y < horizon; y++) {
      if (y < 0 || y >= H) continue;
      const ratio = y / horizon, r = 2 + (11 - 2) * ratio, g = 4 + (24 - 4) * ratio, b = 10 + (48 - 10) * ratio;
      const color = 0xFF000000 | (Math.floor(b)<<16) | (Math.floor(g)<<8) | Math.floor(r);
      for (let x = 0; x < W; x++) pixels[y * W + x] = color;
    }

    const dirX = Math.cos(p.angle), dirY = Math.sin(p.angle), planeX = -dirY * 0.9, planeY = dirX * 0.9, step = W > 1000 ? 2 : 1;
    for (let y = horizon; y < H; y++) {
      const pY = y - horizon; if (pY <= 0) continue;
      const rowDistance = (H/2) / pY, floorStepX = rowDistance * (planeX * 2) / W, floorStepY = rowDistance * (planeY * 2) / W;
      let floorX = p.x + rowDistance * (dirX - planeX), floorY = p.y + rowDistance * (dirY - planeY), fog = Math.max(0.1, 1 - rowDistance/18);
      for (let x = 0; x < W; x++) {
        let mapX = Math.floor(floorX), mapY = Math.floor(floorY), tx = Math.floor((floorX - mapX) * texSize) & (texSize - 1), ty = Math.floor((floorY - mapY) * texSize) & (texSize - 1), c = 0xFF000000;
        if (mapX >= 0 && mapY >= 0 && mapX < MAP_SIZE && mapY < MAP_SIZE && WORLD[mapY][mapX] === 0) c = PATH_TILES[`${mapX},${mapY}`] ? pathTex[ty * texSize + tx] : floorTex[ty * texSize + tx];
        let r = (c & 0xFF) * fog, g = ((c >> 8) & 0xFF) * fog, b = ((c >> 16) & 0xFF) * fog;
        pixels[y * W + x] = 0xFF000000 | (b<<16) | (g<<8) | r;
        floorX += floorStepX; floorY += floorStepY;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    for (let x = 0; x < W; x+=step) {
      const camX = 2 * x / W - 1, rayX = dirX + planeX * camX, rayY = dirY + planeY * camX;
      let mapX = Math.floor(p.x), mapY = Math.floor(p.y);
      const dDX = Math.abs(1/rayX), dDY = Math.abs(1/rayY);
      let sX, sY, sDX, sDY, side = 0;
      if (rayX<0){sX=-1;sDX=(p.x-mapX)*dDX;}else{sX=1;sDX=(mapX+1-p.x)*dDX;}
      if (rayY<0){sY=-1;sDY=(p.y-mapY)*dDY;}else{sY=1;sDY=(mapY+1-p.y)*dDY;}

      let hit = 0;
      while(hit === 0) {
        if(sDX<sDY){sDX+=dDX;mapX+=sX;side=0;}else{sDY+=dDY;mapY+=sY;side=1;}
        if(mapX<0||mapY<0||mapX>=MAP_SIZE||mapY>=MAP_SIZE) hit=1; else hit = WORLD[mapY][mapX];
      }
      const dist = side === 0 ? (sDX-dDX) : (sDY-dDY);
      for(let k=0; k<step; k++) zBuffer[x+k] = dist;

      const lh = H / Math.max(0.1, dist), fog = Math.max(0.1, 1 - dist/18);
      let r=0,g=130,b=165; if (side===1) { r=0; g=80; b=110; }
      r*=fog; g*=fog; b*=fog;
      ctx.fillStyle = `rgb(${Math.floor(r)},${Math.floor(g)},${Math.floor(b)})`; ctx.fillRect(x + shakeX, horizon - lh/2, step, lh);
      if (dist < 15) { ctx.fillStyle = `rgba(0, 240, 255, ${fog})`; const th = Math.max(1.5, lh*0.025); ctx.fillRect(x + shakeX, horizon - lh/2, step, th); ctx.fillRect(x + shakeX, horizon + lh/2 - th, step, th); }
    }

    const sprites = [];
    for(const t of game.towers) sprites.push({ type: 'TOWER', o: t, x: t.x, y: t.y, dist: Math.hypot(t.x-p.x, t.y-p.y) });
    for(const e of game.enemies) sprites.push({ type: 'ENEMY', o: e, x: e.x, y: e.y, dist: Math.hypot(e.x-p.x, e.y-p.y) });
    for(const pt of game.particles) sprites.push({ type: 'PARTICLE', o: pt, x: pt.x, y: pt.y, dist: Math.hypot(pt.x-p.x, pt.y-p.y) });
    sprites.sort((a,b) => b.dist - a.dist);

    const invDet = 1.0 / (planeX * dirY - dirX * planeY);
    for(const sp of sprites) {
      const sx = sp.x - p.x, sy = sp.y - p.y, tx = invDet * (dirY * sx - dirX * sy), ty = invDet * (-planeY * sx + planeX * sy);
      if (ty <= 0.1) continue;
      const scX = Math.floor((W/2) * (1 + tx/ty));
      if (ty >= zBuffer[Math.max(0, Math.min(W-1, scX))]) continue;

      const size = Math.abs(Math.floor((H / ty)));
      if (sp.type === 'ENEMY') {
        const e = sp.o, sh = size * e.scale, sw = sh * 0.6, dx = scX - sw/2 + shakeX, dy = horizon - sh/2;
        ctx.fillStyle = e.hitFlash > 0 ? '#fff' : e.color; ctx.fillRect(dx, dy, sw, sh);
        ctx.fillStyle = '#000'; ctx.fillRect(dx+sw*0.2, dy+sh*0.2, sw*0.6, sh*0.2); 
        ctx.fillStyle = '#000'; ctx.fillRect(dx, dy-10, sw, 5); ctx.fillStyle = '#ff3385'; ctx.fillRect(dx, dy-10, sw*(e.hp/e.maxHp), 5);
      } else if (sp.type === 'TOWER') {
        const t = sp.o, sh = size * 0.6, sw = sh * 0.4, dx = scX - sw/2 + shakeX, dy = horizon - sh/2 + size*0.2;
        ctx.fillStyle = 'rgba(0, 30, 60, 0.9)'; ctx.fillRect(dx, dy, sw, sh);
        ctx.strokeStyle = t.color; ctx.lineWidth = 2; ctx.strokeRect(dx, dy, sw, sh);
        ctx.fillStyle = t.color; ctx.fillRect(dx+sw/4, dy+sh/4, sw/2, sh/2);
      } else if (sp.type === 'PARTICLE') {
        const sz = Math.max(2, size * 0.05); ctx.fillStyle = sp.o.color; ctx.fillRect(scX - sz/2 + shakeX, horizon - sz/2, sz, sz);
      }
    }

    const gunW = Math.min(150, W*0.2), gunH = Math.min(150, H*0.3);
    const gx = W/2 + gunW*0.3 + shakeX, gy = H - gunH + (p.fireCooldown>0?20:0) + Math.abs(Math.sin(Date.now()*0.005)*5);
    ctx.fillStyle = '#0d172a'; ctx.strokeStyle = '#00f0ff'; ctx.lineWidth=2; ctx.fillRect(gx, gy, gunW*0.4, gunH); ctx.strokeRect(gx, gy, gunW*0.4, gunH);
    ctx.fillStyle = '#00f0ff'; ctx.fillRect(gx+gunW*0.1, gy+15, gunW*0.2, gunH*0.7);

    if (game.shake > 5 && game.hp < 100) { ctx.fillStyle = 'rgba(255, 0, 0, 0.2)'; ctx.fillRect(0,0,W,H); }
    drawMinimap(W, H);
  }

  function drawMinimap(W, H) {
    const mapSize = Math.min(200, W * 0.25), pad = 15, cell = mapSize / MAP_SIZE;
    ctx.fillStyle = 'rgba(4, 10, 20, 0.85)'; ctx.fillRect(pad, pad, mapSize, mapSize);
    ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 1.5; ctx.strokeRect(pad, pad, mapSize, mapSize);

    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        if (WORLD[y][x] === 1) { ctx.fillStyle = '#0b1830'; ctx.fillRect(pad + x*cell, pad + y*cell, cell+0.5, cell+0.5); }
        else if (PATH_TILES[`${x},${y}`]) { ctx.fillStyle = 'rgba(255, 196, 0, 0.5)'; ctx.fillRect(pad + x*cell, pad + y*cell, cell+0.5, cell+0.5); }
      }
    }

    for (const t of game.towers) { ctx.fillStyle = t.color; ctx.fillRect(pad + t.tx*cell, pad + t.ty*cell, cell, cell); }
    ctx.fillStyle = '#ff3385';
    for (const e of game.enemies) { ctx.beginPath(); ctx.arc(pad + e.x*cell, pad + e.y*cell, cell*0.4, 0, Math.PI*2); ctx.fill(); }

    const bx = Math.floor(p.x + Math.cos(p.angle) * 1.5), by = Math.floor(p.y + Math.sin(p.angle) * 1.5);
    const isInvalid = PATH_TILES[`${bx},${by}`] || WORLD[by]?.[bx] === 1 || game.towers.find(tw=>tw.tx===bx&&tw.ty===by) || game.towers.length >= MAX_TOWERS;
    ctx.fillStyle = isInvalid ? 'rgba(255, 51, 133, 0.7)' : 'rgba(56, 255, 156, 0.7)';
    ctx.fillRect(pad + bx*cell, pad + by*cell, cell, cell);
    
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(pad + p.x*cell, pad + p.y*cell, cell*0.6, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'; ctx.beginPath(); ctx.moveTo(pad + p.x*cell, pad + p.y*cell);
    ctx.lineTo(pad + (p.x + Math.cos(p.angle)*3)*cell, pad + (p.y + Math.sin(p.angle)*3)*cell); ctx.stroke();
  }

  // --- LOOP ---
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (canvas && (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight)) {
      canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    }
    if (state === 'PLAYING') { update(dt); drawView(); }
  }

  // --- BUTTONS & MENU NAVIGATION ---
  function safeAddEvent(id, ev, cb) {
    const el = document.getElementById(id);
    if(el) el.addEventListener(ev, cb);
  }

  function openInventoryFrom(source) {
    initAudio(); previousMenu = source; renderInventory();
    if(document.getElementById('startMenu')) document.getElementById('startMenu').classList.add('hidden');
    if(document.getElementById('intermissionMenu')) document.getElementById('intermissionMenu').classList.add('hidden');
    if(document.getElementById('inventoryMenu')) document.getElementById('inventoryMenu').classList.remove('hidden');
  }

  function openStoreFrom(source) {
    initAudio(); previousMenu = source; renderStore();
    if(document.getElementById('startMenu')) document.getElementById('startMenu').classList.add('hidden');
    if(document.getElementById('intermissionMenu')) document.getElementById('intermissionMenu').classList.add('hidden');
    if(document.getElementById('storeMenu')) document.getElementById('storeMenu').classList.remove('hidden');
  }

  safeAddEvent('btnOpenInventory', 'click', () => openInventoryFrom('START'));
  safeAddEvent('btnOpenStore', 'click', () => openStoreFrom('START'));
  safeAddEvent('btnIntInventory', 'click', () => openInventoryFrom('INTERMISSION'));
  safeAddEvent('btnIntStore', 'click', () => openStoreFrom('INTERMISSION'));

  safeAddEvent('btnBackFromInv', 'click', () => {
    if(document.getElementById('inventoryMenu')) document.getElementById('inventoryMenu').classList.add('hidden');
    if (previousMenu === 'INTERMISSION' && document.getElementById('intermissionMenu')) document.getElementById('intermissionMenu').classList.remove('hidden');
    else if(document.getElementById('startMenu')) document.getElementById('startMenu').classList.remove('hidden');
  });

  safeAddEvent('btnBackFromStore', 'click', () => {
    if(document.getElementById('storeMenu')) document.getElementById('storeMenu').classList.add('hidden');
    if (previousMenu === 'INTERMISSION' && document.getElementById('intermissionMenu')) document.getElementById('intermissionMenu').classList.remove('hidden');
    else if(document.getElementById('startMenu')) document.getElementById('startMenu').classList.remove('hidden');
  });

  safeAddEvent('btnStart', 'click', () => {
    initAudio(); state = 'PLAYING';
    if(document.getElementById('startMenu')) document.getElementById('startMenu').classList.add('hidden'); 
    if(document.getElementById('inventoryMenu')) document.getElementById('inventoryMenu').classList.add('hidden');
    if(document.getElementById('storeMenu')) document.getElementById('storeMenu').classList.add('hidden');
    if(document.getElementById('hud')) document.getElementById('hud').classList.remove('hidden');
    game.cash = 200; game.hp = 100; game.enemies = []; game.towers = []; game.projectiles = [];
    updateHUD(); startWave(1);
    if(canvas && canvas.requestPointerLock) canvas.requestPointerLock();
  });

  safeAddEvent('btnRestart', 'click', () => {
    state = 'PLAYING'; 
    if(document.getElementById('endMenu')) document.getElementById('endMenu').classList.add('hidden');
    game.cash = 200; game.hp = 100; game.enemies = []; game.towers = []; game.projectiles = [];
    updateHUD(); startWave(1);
    if(canvas && canvas.requestPointerLock) canvas.requestPointerLock();
  });

  safeAddEvent('btnNextWave', 'click', () => {
    if(document.getElementById('intermissionMenu')) document.getElementById('intermissionMenu').classList.add('hidden');
    state = 'PLAYING'; startWave(game.wave + 1);
    if(canvas && canvas.requestPointerLock) canvas.requestPointerLock();
  });

  updateProfileUI();
  requestAnimationFrame(loop);
})();
