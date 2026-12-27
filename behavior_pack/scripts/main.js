import { world, system, GameMode } from "@minecraft/server";
import "./necromancer.js";
import "./bone_staff.js";
import "./fortress.js";

const VAMPIRE = "spooky:vampire";

// Tuning. 20 ticks = 1 second.
const DODGE_COOLDOWN = 60;
const AMBUSH_COOLDOWN = 120;
const AMBUSH_MIN_DISTANCE = 5;
const AMBUSH_MAX_DISTANCE = 16;
const LIFE_STEAL = 6;
const BAT_COUNT = 6;
const BAT_LIFETIME = 30;
const BAT_TAG = "spooky_vampire_bat";

const lastDodge = new Map();
const lastAmbush = new Map();

function ready(map, id, cooldown) {
  return system.currentTick - (map.get(id) ?? -cooldown) >= cooldown;
}

function burstIntoBats(dimension, location) {
  const bats = [];
  for (let i = 0; i < BAT_COUNT; i++) {
    try {
      const bat = dimension.spawnEntity("minecraft:bat", { x: location.x, y: location.y + 1, z: location.z });
      bat.addTag(BAT_TAG);
      bats.push(bat);
    } catch {
      // Unloaded chunk or no room. The teleport still happens.
    }
  }
  system.runTimeout(() => {
    for (const bat of bats) if (bat.isValid) bat.remove();
  }, BAT_LIFETIME);
}

// A spot is safe if there is solid ground with two blocks of air above it.
function safeSpot(dimension, x, y, z) {
  for (let dy = 2; dy >= -2; dy--) {
    const at = { x: Math.floor(x), y: Math.floor(y) + dy, z: Math.floor(z) };
    try {
      const feet = dimension.getBlock(at);
      const head = feet?.above();
      const ground = feet?.below();
      if (feet?.isAir && head?.isAir && ground && !ground.isAir && !ground.isLiquid) {
        return { x: at.x + 0.5, y: at.y, z: at.z + 0.5 };
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function blink(vampire, destination, facing) {
  const dimension = vampire.dimension;
  burstIntoBats(dimension, vampire.location);
  vampire.teleport(destination, facing ? { facingLocation: facing } : undefined);
  vampire.addEffect("invisibility", 15, { showParticles: false });
  burstIntoBats(dimension, destination);
  dimension.playSound("mob.bat.takeoff", destination);
}

// Skill 1: escape to a random nearby spot when hurt.
function dodge(vampire) {
  if (!ready(lastDodge, vampire.id, DODGE_COOLDOWN)) return;
  const { x, y, z } = vampire.location;
  for (let attempt = 0; attempt < 10; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 4 + Math.random() * 5;
    const spot = safeSpot(vampire.dimension, x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius);
    if (!spot) continue;
    lastDodge.set(vampire.id, system.currentTick);
    blink(vampire, spot);
    return;
  }
}

function canSee(vampire, player) {
  const from = vampire.getHeadLocation();
  const to = player.getHeadLocation();
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const length = Math.hypot(d.x, d.y, d.z);
  return !vampire.dimension.getBlockFromRay(from, d, { maxDistance: length, includePassableBlocks: false });
}

// Skill 2: reappear behind a player who is keeping their distance.
function ambush(vampire) {
  if (!ready(lastAmbush, vampire.id, AMBUSH_COOLDOWN)) return;
  const [player] = vampire.dimension
    .getPlayers({ location: vampire.location, maxDistance: AMBUSH_MAX_DISTANCE, minDistance: AMBUSH_MIN_DISTANCE, closest: 4 })
    .filter((p) => [GameMode.Survival, GameMode.Adventure].includes(p.getGameMode()));
  if (!player || !canSee(vampire, player)) return;

  const view = player.getViewDirection();
  const flat = Math.hypot(view.x, view.z) || 1;
  const { x, y, z } = player.location;
  const spot = safeSpot(player.dimension, x - (view.x / flat) * 2, y, z - (view.z / flat) * 2);
  if (!spot) return;
  lastAmbush.set(vampire.id, system.currentTick);
  blink(vampire, spot, player.location);
}

world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource }) => {
  const attacker = damageSource.damagingEntity;

  // Skill 3: life steal.
  if (attacker?.isValid && attacker.typeId === VAMPIRE) {
    const health = attacker.getComponent("minecraft:health");
    if (health) health.setCurrentValue(Math.min(health.effectiveMax, health.currentValue + LIFE_STEAL));
  }

  // Only dodge attacks from something, not fire or falling.
  if (attacker && hurtEntity.isValid && hurtEntity.typeId === VAMPIRE) {
    const health = hurtEntity.getComponent("minecraft:health");
    if (health && health.currentValue > 0) dodge(hurtEntity);
  }
});

system.runInterval(() => {
  const dimension = world.getDimension("overworld");
  // Remove bats left behind if the world closed mid-teleport.
  if (system.currentTick % 200 === 0) {
    for (const bat of dimension.getEntities({ type: "minecraft:bat", tags: [BAT_TAG] })) bat.remove();
  }
  for (const vampire of dimension.getEntities({ type: VAMPIRE })) ambush(vampire);
}, 20);
