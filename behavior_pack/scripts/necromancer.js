import { world, system, GameMode } from "@minecraft/server";

const NECROMANCER = "spooky:necromancer";

// Tuning. 20 ticks = 1 second.
const RANGE = 20;
const CAST_GAP = 60;
const ENRAGED_CAST_GAP = 40;
const MAX_MINIONS = 4;
const COOLDOWNS = { raise: 300, curse: 240, nova: 160, bolt: 60 };

const nextCast = new Map();
const readyAt = new Map();
const cheatedDeath = "spooky_cheated_death";

const minionTag = (necromancer) => `spooky_minion_${necromancer.id}`;

function minions(necromancer) {
  return necromancer.dimension.getEntities({ tags: [minionTag(necromancer)] });
}

function isTarget(player) {
  return [GameMode.Survival, GameMode.Adventure].includes(player.getGameMode());
}

function targets(necromancer, maxDistance) {
  return necromancer.dimension
    .getPlayers({ location: necromancer.location, maxDistance })
    .filter(isTarget);
}

function canSee(necromancer, player) {
  const from = necromancer.getHeadLocation();
  const to = player.getHeadLocation();
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const length = Math.hypot(d.x, d.y, d.z);
  return !necromancer.dimension.getBlockFromRay(from, d, { maxDistance: length, includePassableBlocks: false });
}

function particle(dimension, name, location) {
  try {
    dimension.spawnParticle(name, location);
  } catch {
    // Outside loaded chunks.
  }
}

function announceCast(necromancer, sound) {
  necromancer.playAnimation("animation.spooky.necromancer.cast");
  necromancer.dimension.playSound(sound, necromancer.location);
}

// Ability 1: a wither bolt that flies along the line of sight.
function witherBolt(necromancer, player) {
  announceCast(necromancer, "mob.wither.shoot");
  const from = necromancer.getHeadLocation();
  const to = player.getHeadLocation();
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    particle(necromancer.dimension, "minecraft:soul_particle", {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
      z: from.z + (to.z - from.z) * t,
    });
  }
  player.addEffect("wither", 100, { amplifier: 1 });
  player.applyDamage(4, { cause: "magic", damagingEntity: necromancer });
}

// Ability 2: raise skeletons from the ground.
function raiseDead(necromancer) {
  const missing = MAX_MINIONS - minions(necromancer).length;
  if (missing <= 0) return false;
  announceCast(necromancer, "mob.evocation_illager.prepare_summon");
  const { x, y, z } = necromancer.location;
  for (let i = 0; i < Math.min(missing, 2); i++) {
    const spot = { x: x + (Math.random() * 4 - 2), y, z: z + (Math.random() * 4 - 2) };
    try {
      const at = necromancer.dimension.getBlock(spot);
      const safe = at?.isAir && at.above()?.isAir;
      const skeleton = necromancer.dimension.spawnEntity("minecraft:skeleton", safe ? spot : necromancer.location);
      skeleton.addTag(minionTag(necromancer));
      particle(necromancer.dimension, "minecraft:soul_particle", skeleton.location);
    } catch {
      // No room or unloaded.
    }
  }
  return true;
}

// Ability 3: darkness and slowness.
function graveCurse(necromancer, players) {
  announceCast(necromancer, "mob.evocation_illager.cast_spell");
  for (const player of players) {
    player.addEffect("darkness", 120);
    player.addEffect("slowness", 80);
  }
}

// Ability 4: throw back anyone who gets too close.
function boneNova(necromancer, players) {
  announceCast(necromancer, "mob.wither.hurt");
  const { x, y, z } = necromancer.location;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    particle(necromancer.dimension, "minecraft:soul_particle", { x: x + Math.cos(angle) * 2, y: y + 0.5, z: z + Math.sin(angle) * 2 });
  }
  for (const player of players) {
    const dx = player.location.x - x;
    const dz = player.location.z - z;
    const length = Math.hypot(dx, dz) || 1;
    player.applyKnockback({ x: (dx / length) * 2, z: (dz / length) * 2 }, 0.5);
    player.applyDamage(5, { cause: "magic", damagingEntity: necromancer });
  }
}

// Ability 5: once per life, consume all minions to heal when badly hurt.
function cheatDeath(necromancer, health) {
  if (necromancer.hasTag(cheatedDeath) || health.currentValue > health.effectiveMax * 0.3) return;
  const servants = minions(necromancer);
  if (servants.length === 0) return;
  necromancer.addTag(cheatedDeath);
  announceCast(necromancer, "mob.wither.ambient");
  for (const servant of servants) {
    particle(necromancer.dimension, "minecraft:soul_particle", servant.location);
    servant.kill();
  }
  health.setCurrentValue(Math.min(health.effectiveMax, health.currentValue + servants.length * 15));
  necromancer.addEffect("resistance", 100, { amplifier: 2 });
}

function think(necromancer) {
  const health = necromancer.getComponent("minecraft:health");
  if (!health || health.currentValue <= 0) return;
  cheatDeath(necromancer, health);

  const now = system.currentTick;
  if (now < (nextCast.get(necromancer.id) ?? 0)) return;
  const players = targets(necromancer, RANGE).filter((p) => canSee(necromancer, p));
  if (players.length === 0) return;

  const ready = (spell) => now >= (readyAt.get(necromancer.id + spell) ?? 0);
  const used = (spell) => {
    readyAt.set(necromancer.id + spell, now + COOLDOWNS[spell]);
    // Ability 6: below half health it casts faster.
    const enraged = health.currentValue < health.effectiveMax / 2;
    nextCast.set(necromancer.id, now + (enraged ? ENRAGED_CAST_GAP : CAST_GAP));
  };

  const close = players.filter((p) => Math.hypot(p.location.x - necromancer.location.x, p.location.y - necromancer.location.y, p.location.z - necromancer.location.z) < 4);
  if (close.length && ready("nova")) {
    boneNova(necromancer, close);
    used("nova");
  } else if (ready("raise") && raiseDead(necromancer)) {
    used("raise");
  } else if (ready("curse")) {
    graveCurse(necromancer, players);
    used("curse");
  } else if (ready("bolt")) {
    witherBolt(necromancer, players[Math.floor(Math.random() * players.length)]);
    used("bolt");
  }
}

// Minions crumble when their master dies.
world.afterEvents.entityDie.subscribe(
  ({ deadEntity }) => {
    for (const minion of deadEntity.dimension.getEntities({ tags: [minionTag(deadEntity)] })) minion.kill();
  },
  { entityTypes: [NECROMANCER] }
);

system.runInterval(() => {
  for (const necromancer of world.getDimension("overworld").getEntities({ type: NECROMANCER })) think(necromancer);
}, 10);
