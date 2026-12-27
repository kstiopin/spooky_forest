# Spooky Forest

A Minecraft Bedrock add-on that adds the `spooky:spooky_forest` biome.
Targets Bedrock 1.26.0 or later. No experimental toggles needed.

## Try it

1. Run `powershell -ExecutionPolicy Bypass -File .\deploy.ps1`
2. Create a **new** world with cheats on, and activate both Spooky Forest packs.
3. Run `/locate biome spooky:spooky_forest`, then teleport there.

Existing chunks do not change, so use a new world (or unexplored land) after editing generation.
Turn on the content log (Settings > Creator) to see JSON errors.

## Mobs

`spooky:forest_wraith` is a hostile ghost that spawns on the surface in low light.
Summon one with `/summon spooky:forest_wraith`.
Stats are in `behavior_pack/entities/`, spawn rate in `behavior_pack/spawn_rules/`,
and looks in the resource pack (`textures/`, `models/`, `animations/`).

`spooky:vampire` lives in caves under Spooky Forest. It bursts into bats to dodge attacks and
to appear behind players, and heals when it bites. Tune its skills at the top of
`behavior_pack/scripts/main.js`.

Wraith variants:

| Mob | Spawns | On hit |
|---|---|---|
| `spooky:forest_wraith` | Spooky Forest, dark | weakness |
| `spooky:day_wraith` | Spooky Forest, daylight | weakness |
| `spooky:chill_wraith` | cold and frozen biomes, dark | slowness |

`spooky:necromancer` is a rare mini-boss in Spooky Forest. It fires wither bolts, raises
skeletons, curses players with darkness, blasts back anyone close, and sacrifices its
minions to heal. Tune it at the top of `behavior_pack/scripts/necromancer.js`.

## Items

`spooky:bone_staff` drops from the Necromancer. Use it to fire a wither bolt.
It lasts 100 casts and is repaired with bones on an anvil.

Arachnids spawn in Spooky Forest in the dark, above and below ground.
`spooky:arachnid_spearman` has a long reach and poisons. `spooky:arachnid_archer` shoots arrows.

## Cursed Fortress

`spooky:cursed_fortress` generates in Spooky Forest with three loot chests. Walking near
its altar wakes a Necromancer, once per fortress. Find one with
`/locate structure spooky:cursed_fortress`.

## Layout

| Path | What to change there |
|---|---|
| `behavior_pack/biomes/` | Ground blocks, climate, where the biome appears |
| `behavior_pack/features/` | What gets placed: tree, dead bush, mushroom, cobweb, jack o'lantern |
| `behavior_pack/feature_rules/` | How often each feature is placed |
| `resource_pack/biomes/` | Sky, grass and leaf colors, sounds |
| `resource_pack/fogs/` | Fog color and distance |

## Tuning

In `minecraft:replace_biomes`:
- `amount` (up to 1.0): how much of the target biomes is replaced.
- `noise_frequency_scale` (up to 100): higher gives smaller, more frequent patches.

## Differences from the Microsoft tutorial

- Uses `minecraft:replace_biomes` instead of `minecraft:overworld_generation_rules`.
- Uses `minecraft:surface_builder` instead of `minecraft:surface_parameters`.
- Client biome is `resource_pack/biomes/*.client_biome.json`, and fog is set there.

## References

- https://learn.microsoft.com/en-us/minecraft/creator/documents/biomes/biomeoverview
- https://learn.microsoft.com/en-us/minecraft/creator/documents/biomes/custombiometutorial
- https://wiki.bedrock.dev/world-generation/biomes
