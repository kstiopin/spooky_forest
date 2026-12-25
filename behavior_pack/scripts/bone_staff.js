import { world, system, GameMode } from "@minecraft/server";

const STAFF = "spooky:bone_staff";

// Tuning. 20 ticks = 1 second.
const COOLDOWN = 30;
const RANGE = 24;
const DAMAGE = 6;
const WITHER_TICKS = 100;

const lastCast = new Map();

function firstTarget(player, from, direction) {
  const wall = player.dimension.getBlockFromRay(from, direction, { maxDistance: RANGE, includePassableBlocks: false });
  let limit = RANGE;
  if (wall) {
    const hit = {
      x: wall.block.location.x + wall.faceLocation.x,
      y: wall.block.location.y + wall.faceLocation.y,
      z: wall.block.location.z + wall.faceLocation.z,
    };
    limit = Math.hypot(hit.x - from.x, hit.y - from.y, hit.z - from.z);
  }
  const hits = player.dimension
    .getEntitiesFromRay(from, direction, { maxDistance: limit })
    .filter(({ entity }) => entity.id !== player.id && entity.getComponent("minecraft:health"))
    .sort((a, b) => a.distance - b.distance);
  return { target: hits[0]?.entity, distance: hits[0]?.distance ?? limit };
}

// Each cast costs 1 durability, except in creative.
function wear(player) {
  if (player.getGameMode() === GameMode.Creative) return;
  const container = player.getComponent("minecraft:inventory")?.container;
  const item = container?.getItem(player.selectedSlotIndex);
  const durability = item?.getComponent("minecraft:durability");
  if (!container || !item || item.typeId !== STAFF || !durability) return;
  if (durability.damage + 1 >= durability.maxDurability) {
    container.setItem(player.selectedSlotIndex, undefined);
    player.dimension.playSound("random.break", player.location);
    return;
  }
  durability.damage += 1;
  container.setItem(player.selectedSlotIndex, item);
}

world.afterEvents.itemUse.subscribe(({ source: player, itemStack }) => {
  if (itemStack.typeId !== STAFF) return;
  if (system.currentTick - (lastCast.get(player.id) ?? -COOLDOWN) < COOLDOWN) return;
  lastCast.set(player.id, system.currentTick);
  player.startItemCooldown("spooky_bone_staff", COOLDOWN);

  const from = player.getHeadLocation();
  const direction = player.getViewDirection();
  const { target, distance } = firstTarget(player, from, direction);

  for (let d = 1; d <= distance; d += 0.75) {
    try {
      player.dimension.spawnParticle("minecraft:soul_particle", {
        x: from.x + direction.x * d,
        y: from.y + direction.y * d,
        z: from.z + direction.z * d,
      });
    } catch {
      break;
    }
  }
  player.dimension.playSound("mob.wither.shoot", player.location, { volume: 0.6 });

  if (target) {
    target.addEffect("wither", WITHER_TICKS, { amplifier: 1 });
    target.applyDamage(DAMAGE, { cause: "magic", damagingEntity: player });
  }
  wear(player);
});
