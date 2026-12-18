# Azurine

A browser-based artificial-life simulation of a single blue corvid of a fictional species.
There's no score, no meters and no goal. You watch it, reach in with your hand, and it decides what you are.

**Play:** open `index.html` in any modern browser. It is a single self-contained file that needs no server, network, build or install. It is designed for phones (touch) and also works with a mouse.

## Controls

> **Currently switched off:** the opening screen and the hand. Add `?intro` and/or `?hand` to the URL to turn them back on (for example `index.html?hand`). Without the hand you can look around and zoom; the hand controls below apply only with `?hand`.

| | |
|---|---|
| drag the world | look around |
| pinch / scroll | come closer / step back |
| press and hold | reach in with your hand, then drag it (slowly) |
| tap something | reach for it and pick it up (berries, nuts, pebbles, the treat tin…) |
| tap your hand | let go / grasp what is under it / snap your fingers |
| flick while holding | throw |
| tap the blue dot at the screen edge | find the bird when it is off-screen |

Hold your hand still and it extends a finger. A bird that trusts you may land on it.

## What is in it

- **The bird**: a procedurally drawn, articulated body: a 3D-projected wing model with layered, barred feathers, an IK-driven legs-and-toes rig, a saccadic head with stabilisation during walking, crest, eyelids and nictitating membrane, breathing, a fluffing and wet plumage, and a reflection in the pond. It walks, hops, flies with planned flight paths and landing flares, hovers to pluck berries and catch moths, bathes, preens, scratches, stretches, sunbathes and sleeps with its head tucked in.
- **The mind**: drives (hunger, thirst, energy, cleanliness, play, social, exploration), fast emotions (fear, anger, joy, curiosity, frustration, contentment, wariness), salience-based attention, utility-based choice of about 30 behaviours with visible deliberation, a per-type and per-object memory of familiarity and learnt affordances, and cue→outcome learning (it can learn that a finger snap or the tin's sound means food).
- **Intelligence on display**: it drops walnuts from height onto stone to crack them, and learns where and from how high. It solves the "Aesop's jar" puzzle by dropping pebbles to raise the water. It caches food and re-caches when watched, notices when caches are stolen, collects shiny things on the stump, steals from your hand, brings you gifts, solicits head scratches, mimics sounds it has heard, and answers distant birds.
- **Relationship**: trust and familiarity grow or erode with what your hand does. They persist between visits in `localStorage`, as do its skills, its caches and its collection. Add `?reset` to the URL to meet a new bird.
- **Audio**: everything is synthesised live with Web Audio. The voice uses a two-source syrinx model with formant filtering, rasp and jitter, and its prosody follows the bird's emotional state. Its repertoire includes contact calls, alarms, rattles, bell-like calls, soft coos and churrs, begging, a quiet rambling "subsong" and mimicry. Wind, leaves, rain, the trickle into the pond, crickets, frogs and distant songbirds are synthesised too.
- **World**: a walnut tree, a berry bush, an anvil stone, a pond fed by a spring, a glass jar, a treat tin, a log and a ruined wall. The scenery is a fixed, hand-authored vector illustration: outlines, leaf masses, rocks, trees and their placements are written out as point lists and motifs in `src/06_scenery.js` (nothing is randomly generated), with small hand-made repeating patterns for turf, bark and stone grain. It has a day/night cycle, rain and gusts, parallax layers rendered into cached tiles, sunbeams through the canopy and mist. Small lives fill the margins: dust motes, dragonflies over the pond, butterflies on the flowers, gnat swarms, dandelion seeds, pond skaters, fireflies, bats at dusk and distant flocks.

## Development

Sources live in `src/` and `./build.sh` concatenates them into `index.html`.
Useful URL flags: `?intro` and `?hand` (re-enable the opening screen and the hand), `?debug` (shows the mind's state), `?fast=4` (time-lapse), `?noon`, `?dusk`, `?night`, `?rain`, `?trust=0.8`, `?reset`.
