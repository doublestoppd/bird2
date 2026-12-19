# Azurine

A browser-based artificial-life simulation of a single blue corvid of a fictional species.
There's no score, no meters and no goal. You watch it, reach in with your hand, and it decides what you are.

**Play:** open `index.html` in any modern browser. It is a single self-contained file that needs no server, network, build or install. It is designed for phones (touch) and also works with a mouse.

## Controls

> **Currently switched off:** the opening screen (add `?intro` to the URL to bring it back). The hand is on; `?nohand` turns it off.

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
- **The squirrel**: a red squirrel lives in the hollow of the walnut tree, simulated the same way as the bird. Its body is a posed skeleton with a bushy tail simulated as a springy chain (it streams behind when bounding, curls over its back when sitting, flicks in alarm); it bounds along the ground and branches, climbs the trunk (head first on the way down), leaps between branches and onto the stump, the stone and the bush, and slips into its den, peeking out. Its mind has drives, emotions, attention, a scored choice of behaviours (foraging, gnawing walnuts open, burying caches and searching for them later, berries, grooming, sprawling in the sun, play, sleeping in the den, alarm barks and scolding chatter) and a memory that persists between visits.
- **The bird and the squirrel**: each watches the other and keeps a relationship with it, built from what happens between them. They compete for walnuts, kernels, berries and treats; each raids the other's caches when it has watched them being made (and the squirrel fakes its burials when the bird watches, once it has been robbed); the squirrel learns where the bird cracks walnuts and dashes in for the kernels; the bird snatches food from the squirrel's paws, mobs it, and teases it by pecking its tail; the squirrel chases the bird off its tree and den, and sometimes they play chase; and each takes the other's alarm calls seriously.
- **A mate and a family**: a second Azurine, a female, shares the tree: like a female cardinal she is paler than the male, a soft grey-buff with the blue kept for her crest, wings and tail. The pair grow closer by spending calm time together and through courtship: displays (crest up, bobbing, soft calls), preening each other and feeding each other. Once the bond is strong they build a nest of sticks on a fork of the walnut tree, she lays two to four eggs, and they take turns sitting on them (she sleeps on them at night). The chicks hatch together, beg with bright open mouths, and both parents bring them grubs dug from the soil until they fledge. The first young bird ever raised stays, a son or a daughter: grey at first, it follows and begs from its parents and slowly grows into its colours. Every fledgling after that flies off into the wider world and is gone. The parents mob the squirrel or a hand that comes too near the nest, alarm calls from one bird alarm the others, and contact calls get answered. Each bird has its own memory, personality and trust in the hand; the family is saved with everything else.
- **Visitors**: by day, small songbirds drop in from off screen every few minutes, stay a few minutes and move on. Three species, each with its own shape, posture, flight and song: the *goldcap*, a plump yellow finch with a black cap and wings that comes in little flocks with a bouncing flight and clings to flower heads (bending them) to pick seeds; the *emberwren*, a round red-breasted bird with a cocked, barred tail and a thin curved bill that hops through the grass flicking leaves aside and raids the berry bush; and the *sootwing*, a slim, upright, glossy-black flycatcher with a long forked tail and red eyes that sallies out after dragonflies and butterflies from high perches. They drink at the pond's edge and take crumbs lying about. They flee a fast hand, a running squirrel, a sudden noise or a jay coming at them (and the whole flock goes up together); the jays chase them off food and away from the nest, while small birds scold a jay that settles near them and the sootwing harries one in flight. Their alarm calls put the jays on guard, the young jay watches them with interest, and the jays learn their songs and sometimes mimic them. Keep a finger very still and one may land on it.
- **Relationship**: trust and familiarity grow or erode with what your hand does. They persist between visits in `localStorage`, as do its skills, its caches and its collection. Add `?reset` to the URL to meet a new bird.
- **Audio**: everything is synthesised live with Web Audio. The voice uses a two-source syrinx model with formant filtering, rasp and jitter, and its prosody follows the bird's emotional state. Its repertoire includes contact calls, alarms, rattles, bell-like calls, soft coos and churrs, begging, a quiet rambling "subsong" and mimicry. Wind, leaves, rain, the trickle into the pond, crickets, frogs and distant songbirds are synthesised too.
- **World**: a walnut tree, a berry bush, an anvil stone, a pond fed by a spring, a glass jar, a treat tin, a log and a ruined wall. The scenery is a fixed, hand-authored vector illustration: outlines, leaf masses, rocks, trees and their placements are written out as point lists and motifs in `src/06_scenery.js` (nothing is randomly generated), with small hand-made repeating patterns for turf, bark and stone grain. It has a day/night cycle, rain and gusts, parallax layers rendered into cached tiles, sunbeams through the canopy and mist. Small lives fill the margins: dust motes, dragonflies over the pond, butterflies on the flowers, gnat swarms, dandelion seeds, pond skaters, fireflies, bats at dusk and distant flocks.

## Development

Sources live in `src/` and `./build.sh` concatenates them into `index.html`.
Useful URL flags: `?intro` (the opening screen), `?nohand` (no hand), `?debug` (shows the mind's state), `?fast=4` (time-lapse), `?noon`, `?dusk`, `?night`, `?rain`, `?trust=0.8`, `?reset`.
