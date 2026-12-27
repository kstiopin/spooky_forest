import { world, system, BlockVolume, GameMode } from "@minecraft/server";

const ALTAR = "spooky:necro_altar";

// How close a player must get to wake the Necromancer.
const WAKE_RADIUS = 14;
const WAKE_HEIGHT = 8;

function wake(dimension, altar) {
  const { x, y, z } = altar;
  try {
    dimension.spawnEntity("spooky:necromancer", { x: x + 0.5, y: y + 1, z: z + 0.5 });
    // The altar is used up, so each fortress has one Necromancer.
    dimension.getBlock(altar)?.setType("minecraft:crying_obsidian");
    dimension.playSound("mob.wither.spawn", altar);
  } catch {
    // Try again on the next check.
  }
}

system.runInterval(() => {
  // Hostile mobs cannot exist on Peaceful, so leave the altar for later.
  if (world.getDifficulty() === "Peaceful") return;
  const dimension = world.getDimension("overworld");
  for (const player of dimension.getPlayers()) {
    if (player.getGameMode() === GameMode.Spectator) continue;
    const { x, y, z } = player.location;
    const from = { x: Math.floor(x) - WAKE_RADIUS, y: Math.floor(y) - WAKE_HEIGHT, z: Math.floor(z) - WAKE_RADIUS };
    const to = { x: Math.floor(x) + WAKE_RADIUS, y: Math.floor(y) + WAKE_HEIGHT, z: Math.floor(z) + WAKE_RADIUS };
    const found = dimension.getBlocks(new BlockVolume(from, to), { includeTypes: [ALTAR] }, true);
    for (const location of found.getBlockLocationIterator()) wake(dimension, location);
  }
}, 40);
