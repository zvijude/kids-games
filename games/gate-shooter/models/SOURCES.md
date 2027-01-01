# 3D model sources

All files are CC0 1.0 (public domain), as stated on each model's own poly.pizza page. Files are unmodified apart from the name.

| File | Model name | Author | Source URL | Licence |
| --- | --- | --- | --- | --- |
| soldier.glb | Character Soldier | Quaternius | https://poly.pizza/m/PpLF4rt4ah | CC0 1.0 |
| zombie.glb | Zombie | Quaternius | https://poly.pizza/m/VlXjG0N8Eg | CC0 1.0 |
| container.glb | Shipping Container | Quaternius | https://poly.pizza/m/dQXRtm5GbO | CC0 1.0 |
| helicopter.glb | Helicopter | kazuma | https://poly.pizza/m/EQJ2MECUbx | CC0 1.0 |

## How `bridge-scene/` uses them

- Colours are changed when the models load, never in the files.
- The three kinds of giant bosses are `zombie.glb` with rescaled bones and a repainted skin (`boss-body.ts`, colours in `boss-look-by-kind.ts`):
  - the pink brute (`brute-figure.ts`);
  - the brown charger, bent forward, with horns, shoulder plates and a nose ring built in code (`charger-figure.ts`);
  - the blue-grey rock thrower, with stones on its shoulders and arms and the rock over its head built in code (`thrower-figure.ts`, `boss-rock.ts`).
- The runner is `zombie.glb` too, repainted magenta and leaning, with a picture sheet of its own for its walk, rear, run and fall (`runner-figures.ts`).
- Built in code:
  - the minigun on the container (`container-stacks.ts`);
  - the ice crystal, the bomb and the steel plates on the containers (`power-up-cargo-figures.ts`), and the barrier of the same plates around the soldier (`barrier-figure.ts`);
  - the shield of an armoured zombie (`armour-figures.ts`);
  - the panels with their target and gauge (`panel-queue.ts`, `panel-texture.ts`).
