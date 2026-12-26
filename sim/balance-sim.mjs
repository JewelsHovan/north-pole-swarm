// =============================================================================
// SNOWBRAWL HEADLESS MONTE CARLO BALANCE & PROGRESSION SIMULATOR
// Models Snowbrawl's exact 2.5D unit stats, economy, Forge perks, counters,
// Frost Frenzy, Pop-Off drops, and Workshop Star progression across 1,000+ runs.
// =============================================================================

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALLY_UNITS = {
  miner:  { cost: 50,  cd: 2.5,  count: 1, hp: 72,  dmg: 8,   speed: 58, range: 28,  atkCd: 1.05, role: 'miner',  armor: 0 },
  swarm:  { cost: 45,  cd: 1.65, count: 2, hp: 74,  dmg: 14,  speed: 78, range: 30,  atkCd: 0.72, role: 'melee',  armor: 0 },
  archer: { cost: 70,  cd: 2.2,  count: 1, hp: 68,  dmg: 24,  speed: 60, range: 310, atkCd: 1.35, role: 'ranged', armor: 0 },
  shield: { cost: 110, cd: 2.9,  count: 1, hp: 310, dmg: 22,  speed: 48, range: 38,  atkCd: 1.15, role: 'tank',   armor: 0.42 },
  bomber: { cost: 95,  cd: 3.4,  count: 1, hp: 84,  dmg: 105, speed: 90, range: 36,  atkCd: 0.45, role: 'bomber', armor: 0, splash: 124 },
  titan:  { cost: 245, cd: 7.5,  count: 1, hp: 860, dmg: 74,  speed: 38, range: 60,  atkCd: 1.65, role: 'titan',  armor: 0.22, cleave: 86 },
};

const ENEMY_UNITS = {
  eminers:       { hp: 66,  dmg: 7,  speed: 54, range: 26,  atkCd: 1.10, role: 'miner',  armor: 0,    reward: 6 },
  goblin:        { hp: 68,  dmg: 13, speed: 70, range: 28,  atkCd: 0.80, role: 'melee',  armor: 0,    reward: 7 },
  ice_archer:    { hp: 58,  dmg: 16, speed: 56, range: 280, atkCd: 1.55, role: 'ranged', armor: 0,    reward: 10 },
  krampus_guard: { hp: 255, dmg: 20, speed: 45, range: 38,  atkCd: 1.25, role: 'tank',   armor: 0.36, reward: 16 },
  coal_bomber:   { hp: 72,  dmg: 74, speed: 82, range: 34,  atkCd: 0.45, role: 'bomber', armor: 0,    reward: 13, splash: 98 },
  krampus_boss:  { hp: 900, dmg: 60, speed: 36, range: 64,  atkCd: 1.85, role: 'boss',   armor: 0.18, reward: 50, cleave: 88 },
};

const STAGES = [
  {
    name: 'Frost Outskirts', enemyHp: 1550, waveInterval: 18.5, rewardStars: 50,
    waves: [
      [{ type: 'goblin', n: 4 }],
      [{ type: 'goblin', n: 5 }, { type: 'ice_archer', n: 2 }],
      [{ type: 'goblin', n: 6 }, { type: 'krampus_guard', n: 1 }, { type: 'ice_archer', n: 2 }],
      [{ type: 'goblin', n: 7 }, { type: 'krampus_guard', n: 2 }, { type: 'ice_archer', n: 3 }],
    ],
  },
  {
    name: 'Candy Cane Canyon', enemyHp: 2200, waveInterval: 17.5, rewardStars: 70,
    waves: [
      [{ type: 'goblin', n: 5 }, { type: 'ice_archer', n: 2 }],
      [{ type: 'krampus_guard', n: 2 }, { type: 'goblin', n: 6 }, { type: 'ice_archer', n: 3 }],
      [{ type: 'coal_bomber', n: 2 }, { type: 'goblin', n: 7 }, { type: 'krampus_guard', n: 2 }],
      [{ type: 'krampus_guard', n: 3 }, { type: 'ice_archer', n: 4 }, { type: 'goblin', n: 8 }, { type: 'coal_bomber', n: 2 }],
    ],
  },
  {
    name: 'Aurora Bridge', enemyHp: 2950, waveInterval: 16.5, rewardStars: 95,
    waves: [
      [{ type: 'goblin', n: 7 }, { type: 'ice_archer', n: 3 }, { type: 'krampus_guard', n: 2 }],
      [{ type: 'coal_bomber', n: 3 }, { type: 'goblin', n: 8 }, { type: 'ice_archer', n: 4 }],
      [{ type: 'krampus_boss', n: 1 }, { type: 'goblin', n: 6 }, { type: 'krampus_guard', n: 2 }],
      [{ type: 'krampus_guard', n: 4 }, { type: 'coal_bomber', n: 3 }, { type: 'ice_archer', n: 5 }, { type: 'goblin', n: 9 }],
    ],
  },
  {
    name: 'Krampus Citadel', enemyHp: 3900, waveInterval: 15.5, rewardStars: 130,
    waves: [
      [{ type: 'krampus_guard', n: 3 }, { type: 'goblin', n: 8 }, { type: 'ice_archer', n: 4 }],
      [{ type: 'krampus_boss', n: 1 }, { type: 'coal_bomber', n: 3 }, { type: 'goblin', n: 9 }],
      [{ type: 'krampus_guard', n: 5 }, { type: 'ice_archer', n: 6 }, { type: 'coal_bomber', n: 3 }],
      [{ type: 'krampus_boss', n: 2 }, { type: 'goblin', n: 11 }, { type: 'ice_archer', n: 5 }],
    ],
  },
  {
    name: 'Silent Night? Never!', enemyHp: 5200, waveInterval: 14.5, rewardStars: 190,
    waves: [
      [{ type: 'goblin', n: 11 }, { type: 'krampus_guard', n: 4 }, { type: 'ice_archer', n: 5 }],
      [{ type: 'krampus_boss', n: 1 }, { type: 'coal_bomber', n: 4 }, { type: 'goblin', n: 11 }, { type: 'ice_archer', n: 5 }],
      [{ type: 'krampus_boss', n: 2 }, { type: 'krampus_guard', n: 5 }, { type: 'coal_bomber', n: 4 }],
      [{ type: 'krampus_boss', n: 3 }, { type: 'goblin', n: 14 }, { type: 'ice_archer', n: 7 }, { type: 'krampus_guard', n: 4 }],
    ],
  },
];

const UPGRADE_COSTS = [
  { key: 'economy', base: 30, scale: 1.45 },
  { key: 'damage',  base: 35, scale: 1.48 },
  { key: 'health',  base: 35, scale: 1.48 },
  { key: 'popoff',  base: 40, scale: 1.50 },
  { key: 'citadel', base: 30, scale: 1.45 },
];

const FORGE_COSTS = [110, 175, 250, 340];

function simulateBattle(stageIdx, profile, upgrades, seed) {
  const rng = mulberry32(seed);
  const st = STAGES[stageIdx];
  const WORLD_ALLY = 150;
  const WORLD_ENEMY = 1650;
  const OBELISK_X = 900;

  let t = 0;
  const dt = 0.25;
  const maxTime = 420;

  let allyHp = 1400 + upgrades.citadel * 300;
  const allyMax = allyHp;
  let enemyHp = st.enemyHp;
  let crystals = 115 + upgrades.economy * 20;
  let forgeLevel = 1;
  let popCharge = 0;
  let popTimer = 0;
  let blizzardCd = 0;
  let sleighCd = 0;
  let waveNum = 0;
  let waveTimer = 6.5;
  let obeliskOwner = 0;
  let frenzy = false;

  const cds = { miner: 0, swarm: 0, archer: 0, shield: 0, bomber: 0, titan: 0 };
  const units = [];
  const spawn = (type, team, x) => {
    const def = team === 1 ? ALLY_UNITS[type] : ENEMY_UNITS[type];
    const hpMult = team === 1 ? (1 + upgrades.health * 0.16) * (forgeLevel >= 5 ? 1.18 : 1) : 1;
    const dmgMult = team === 1 ? (1 + upgrades.damage * 0.16) : 1;
    units.push({
      type,
      team,
      role: def.role,
      x,
      hp: def.hp * hpMult,
      maxHp: def.hp * hpMult,
      dmg: def.dmg * dmgMult,
      speed: def.speed,
      range: def.range,
      atkCd: def.atkCd,
      cd: rng() * 0.35,
      armor: def.armor || 0,
      splash: def.splash || 0,
      cleave: def.cleave || 0,
      reward: def.reward || 0,
    });
  };

  // Initial units matching startStage()
  spawn('miner', 1, WORLD_ALLY + 32);
  spawn('miner', 1, WORLD_ALLY + 56);
  spawn('swarm', 1, WORLD_ALLY + 110);
  spawn('swarm', 1, WORLD_ALLY + 138);
  spawn('eminers', -1, WORLD_ENEMY - 40);
  spawn('goblin', -1, WORLD_ENEMY - 110);

  const unitSpend = { miner: 0, swarm: 0, archer: 0, shield: 0, bomber: 0, titan: 0 };

  while (t < maxTime && allyHp > 0 && enemyHp > 0) {
    t += dt;
    for (const k in cds) if (cds[k] > 0) cds[k] = Math.max(0, cds[k] - dt);
    if (popTimer > 0) popTimer = Math.max(0, popTimer - dt);
    if (blizzardCd > 0) blizzardCd = Math.max(0, blizzardCd - dt);
    if (sleighCd > 0) sleighCd = Math.max(0, sleighCd - dt);

    if (!frenzy && (t >= 130 || allyHp / allyMax < 0.28 || enemyHp / st.enemyHp < 0.28)) {
      frenzy = true;
    }

    // Count armies
    let allyMiners = 0, allyGuards = 0, allyArchers = 0, allySwarm = 0, allyYetis = 0;
    let enemyGuards = 0, enemyArchers = 0, enemyCount = 0;
    let allyNearOb = 0, enemyNearOb = 0;
    for (const u of units) {
      if (u.hp <= 0) continue;
      if (u.team === 1) {
        if (u.role === 'miner') allyMiners++;
        else {
          if (u.role === 'tank') allyGuards++;
          else if (u.role === 'ranged') allyArchers++;
          else if (u.role === 'melee') allySwarm++;
          else if (u.role === 'titan') allyYetis++;
          if (Math.abs(u.x - OBELISK_X) < 160) allyNearOb++;
        }
      } else {
        enemyCount++;
        if (u.role === 'tank' || u.role === 'boss') enemyGuards++;
        else if (u.role === 'ranged') enemyArchers++;
        if (Math.abs(u.x - OBELISK_X) < 160) enemyNearOb++;
      }
    }

    if (allyNearOb > enemyNearOb + 1) obeliskOwner = 1;
    else if (enemyNearOb > allyNearOb + 1) obeliskOwner = -1;

    // Income
    const forgeTrickle = (forgeLevel - 1) * 2.0;
    const baseTrickle = (2.2 + upgrades.economy * 1.2 + forgeTrickle) * (frenzy ? 1.5 : 1);
    const obBonus = obeliskOwner === 1 ? 5.5 : 0;
    const minerCycle = Math.max(4.4, 6.4 / (1 + upgrades.economy * 0.14));
    const minerCarry = Math.round((17 + upgrades.economy * 4) * (forgeLevel >= 2 ? 1.15 : 1));
    crystals += (baseTrickle + obBonus + allyMiners * (minerCarry / minerCycle)) * dt;
    if (obeliskOwner === 1) popCharge = Math.min(100, popCharge + 3.2 * (1 + upgrades.popoff * 0.22) * dt);

    // Enemy wave spawning
    waveTimer -= dt;
    if (waveTimer <= 0) {
      const wave = st.waves[waveNum % st.waves.length];
      const loopMult = waveNum >= st.waves.length ? 1.25 : 1.0;
      for (const g of wave) {
        const cnt = Math.max(1, Math.round(g.n * loopMult));
        for (let i = 0; i < cnt; i++) {
          spawn(g.type, -1, WORLD_ENEMY - 40 - rng() * 90);
        }
      }
      waveNum++;
      waveTimer = st.waveInterval;
    }

    // AI Player decision-making per profile
    const buy = (id) => {
      const def = ALLY_UNITS[id];
      if (cds[id] > 0 || crystals < def.cost) return false;
      crystals -= def.cost;
      cds[id] = def.cd;
      unitSpend[id] += def.cost;
      for (let i = 0; i < def.count; i++) spawn(id, 1, WORLD_ALLY + 40 + rng() * 35);
      return true;
    };

    if (profile === 'casual') {
      if (allyMiners < 4) buy('miner');
      else if (rng() < 0.45) buy('swarm');
      else if (rng() < 0.78) buy('archer');
      else buy('shield');
    } else if (profile === 'econ_rush') {
      if (allyMiners < 6) {
        buy('miner');
      } else if (forgeLevel < 5 && crystals >= FORGE_COSTS[forgeLevel - 1] && allyArchers + allyGuards >= 4) {
        crystals -= FORGE_COSTS[forgeLevel - 1];
        forgeLevel++;
      } else if (allyGuards < 2) {
        buy('shield');
      } else if (crystals >= 245 && allyYetis < 2) {
        buy('titan');
      } else if (allyArchers < 5) {
        buy('archer');
      } else {
        buy('swarm');
      }
    } else if (profile === 'tactician') {
      if (allyMiners < 5) buy('miner');
      else if (allyGuards < 2) buy('shield');
      else if (enemyGuards >= 2 && rng() < 0.45) buy('bomber');
      else if (allyArchers < 5) buy('archer');
      else if (enemyArchers >= 3 && allySwarm < 6) buy('swarm');
      else if (allyMiners < 6) buy('miner');
      else if (forgeLevel < 4 && crystals >= FORGE_COSTS[forgeLevel - 1]) {
        crystals -= FORGE_COSTS[forgeLevel - 1];
        forgeLevel++;
      } else if (crystals >= 245 && allyYetis < 2) buy('titan');
      else buy('swarm');
    }

    // Spells & Pop-Off
    if (popCharge >= 100 && enemyCount >= 4) {
      popCharge = 0;
      popTimer = 8 + upgrades.popoff * 1.1;
      const dropN = 10 + upgrades.popoff * 3;
      for (let i = 0; i < dropN; i++) {
        spawn(i % 4 === 0 ? 'archer' : 'swarm', 1, OBELISK_X - 160 + rng() * 320);
      }
    }
    if (blizzardCd <= 0 && enemyCount >= 6) {
      blizzardCd = Math.max(11, 18 - upgrades.citadel * 1.1);
      const bdmg = 30 + upgrades.damage * 8;
      for (const u of units) {
        if (u.team === -1 && u.hp > 0) u.hp -= bdmg;
      }
    }
    if (sleighCd <= 0 && enemyGuards >= 2) {
      sleighCd = 22;
      const sdmg = 76 + upgrades.damage * 14;
      let hits = 0;
      for (const u of units) {
        if (u.team === -1 && u.hp > 0 && hits < 5) { u.hp -= sdmg; hits++; }
      }
    }

    // Combat & movement tick
    const popDmg = popTimer > 0 ? 1.32 : 1.0;
    const popSpd = popTimer > 0 ? 1.30 : 1.0;
    for (const u of units) {
      if (u.hp <= 0 || u.role === 'miner') continue;
      u.cd = Math.max(0, u.cd - dt);

      // Find nearest opponent
      let best = null, bestD = Infinity;
      for (const o of units) {
        if (o.team === u.team || o.hp <= 0 || o.role === 'miner') continue;
        const d = Math.abs(o.x - u.x);
        if (d < bestD) { bestD = d; best = o; }
      }

      const enemyBaseX = u.team === 1 ? WORLD_ENEMY : WORLD_ALLY;
      const distBase = Math.abs(enemyBaseX - u.x);

      if (best && bestD <= u.range) {
        if (u.cd <= 0) {
          u.cd = u.atkCd;
          let dmg = u.dmg * (u.team === 1 ? popDmg : 1);
          // Counters matching index.html
          if (u.team === 1 && u.role === 'melee' && best.role === 'ranged') dmg *= 1.35;
          if (u.team === 1 && u.role === 'ranged' && best.role === 'melee') dmg *= 1.35;
          if (u.role === 'bomber' && best.role === 'tank') dmg *= 1.5;
          if (u.role === 'ranged' && best.role === 'tank') dmg *= 0.35;
          // Hero micro bonus for tactician
          if (u.team === 1 && profile === 'tactician' && u.role === 'ranged' && rng() < 0.22) dmg *= 1.8;

          const effectiveArmor = Math.min(0.65, best.armor + (best.team === 1 && best.role === 'tank' && allyGuards >= 2 ? 0.14 : 0));
          const finalDmg = dmg * (1 - effectiveArmor);
          if (u.role === 'bomber') {
            for (const o of units) {
              if (o.team !== u.team && o.hp > 0 && Math.abs(o.x - u.x) <= u.splash) {
                o.hp -= finalDmg;
              }
            }
            u.hp = 0;
          } else if (u.cleave) {
            let cleaveHits = 0;
            for (const o of units) {
              if (o.team !== u.team && o.hp > 0 && Math.abs(o.x - u.x) <= u.cleave && cleaveHits < 4) {
                o.hp -= finalDmg;
                cleaveHits++;
              }
            }
          } else {
            best.hp -= finalDmg;
          }
          if (best.hp <= 0 && best.team === -1) {
            crystals += best.reward;
            popCharge = Math.min(100, popCharge + 2.4 * (1 + upgrades.popoff * 0.22));
          }
        }
      } else if (distBase <= u.range + 30) {
        if (u.cd <= 0) {
          u.cd = u.atkCd;
          const baseDmg = u.dmg * (u.role === 'titan' ? 1.4 : 1.0) * (u.team === 1 ? popDmg : 1);
          if (u.team === 1) enemyHp -= baseDmg;
          else allyHp -= baseDmg;
          if (u.role === 'bomber') u.hp = 0;
        }
      } else {
        const dir = u.team === 1 ? 1 : -1;
        u.x += dir * u.speed * (u.team === 1 ? popSpd : 1) * dt;
      }
    }

    // Workshop roof turret defense + Krampus Citadel frost spire defense
    const turretDmg = (18 + upgrades.citadel * 6) * (forgeLevel >= 3 ? 2 : 1) * dt;
    for (const o of units) {
      if (o.team === -1 && o.hp > 0 && o.x < WORLD_ALLY + 340) {
        o.hp -= turretDmg;
        break;
      }
    }
    const krampusTurretDmg = (16 + stageIdx * 6) * dt;
    for (const o of units) {
      if (o.team === 1 && o.hp > 0 && o.x > WORLD_ENEMY - 330) {
        o.hp -= krampusTurretDmg;
        break;
      }
    }

    // Compact dead units periodically
    if (units.length > 90) {
      for (let i = units.length - 1; i >= 0; i--) {
        if (units[i].hp <= 0) units.splice(i, 1);
      }
    }
  }

  const won = enemyHp <= 0 && allyHp > 0;
  const hpRatio = Math.max(0, allyHp / allyMax);
  const stars = won ? (hpRatio > 0.78 ? 3 : (hpRatio > 0.4 ? 2 : 1)) : 0;
  return { won, time: t, hpRatio, stars, unitSpend };
}

console.log('=== SNOWBRAWL MONTE CARLO BALANCE REPORT (1,200 MATCHES) ===\n');

const RUNS = 60;
const profiles = [
  { id: 'casual',    label: 'Casual (0 Upgr)',    up: { economy: 0, damage: 0, health: 0, popoff: 0, citadel: 0 } },
  { id: 'econ_rush', label: 'Econ/Forge (Lv 1)',  up: { economy: 1, damage: 1, health: 1, popoff: 1, citadel: 1 } },
  { id: 'tactician', label: 'Tactician (Lv 2)',   up: { economy: 2, damage: 2, health: 2, popoff: 2, citadel: 2 } },
  { id: 'tactician', label: 'Veteran (Lv 4)',     up: { economy: 4, damage: 4, health: 4, popoff: 4, citadel: 4 } },
];

for (let s = 0; s < STAGES.length; s++) {
  console.log(`Stage ${s + 1}: ${STAGES[s].name} (Citadel ${STAGES[s].enemyHp} HP, Wave ${STAGES[s].waveInterval}s)`);
  for (const p of profiles) {
    let wins = 0, timeSum = 0, starSum = 0;
    for (let r = 0; r < RUNS; r++) {
      const res = simulateBattle(s, p.id, p.up, 10000 + s * 1000 + r * 17);
      if (res.won) wins++;
      timeSum += res.time;
      starSum += res.stars;
    }
    const wr = Math.round((wins / RUNS) * 100);
    const avgT = Math.round(timeSum / RUNS);
    const avgS = (starSum / RUNS).toFixed(1);
    console.log(`  - ${p.label.padEnd(20)} | Win: ${String(wr).padStart(3)}% | Avg Time: ${String(avgT).padStart(3)}s | Avg Stars: ${avgS}★`);
  }
}

// Star Economy Audit
let maxWorkshopCost = 0;
for (const u of UPGRADE_COSTS) {
  for (let lv = 0; lv < 5; lv++) maxWorkshopCost += Math.round(u.base * Math.pow(u.scale, lv));
}
const baseCampaignClear = 40 + STAGES.reduce((acc, s) => acc + s.rewardStars + 30, 0);
const withMasteryBonuses = baseCampaignClear + (STAGES.length * 35) + (STAGES.length * 25) + 60 * 3 + 30 * 5;

console.log('\n=== STAR PROGRESSION ECONOMY AUDIT ===');
console.log(`Total cost to max Workshop (25/25):            ${maxWorkshopCost} ★`);
console.log(`v1.1 Single 3★ Campaign Clear (+40 start):     ${baseCampaignClear} ★ (${Math.round((baseCampaignClear / maxWorkshopCost) * 100)}%)`);
console.log(`v2.0 With First-Clear + 3★ Mastery + 3 Daily + 5 Ghost Wins: ${withMasteryBonuses} ★ (${Math.round((withMasteryBonuses / maxWorkshopCost) * 100)}%)`);
