// ---------- the nature journal: a little book of what happened in the meadow ----------
// The animals' minds already tell one-line stories of what they do to each other (chronicle(), 15m) and the world keeps
// its own counts (the nest, the owl's nights, the visitors, the hand). The journal listens to all of it and writes down
// only the notable things, in one warm, picture-book voice: firsts (the first owl, the first egg, the first time the
// squirrel takes food from your hand), milestones, and stories made of several steps (a theft and the taking back, a
// false alarm that stopped being believed, a night that ended in a mobbing, a cache war). Everything else feeds the
// stories or is let go. A small budget keeps it a curated diary (about 5-15 entries an hour, more when much happens).
// Entries are grouped by day under the real date, each with a time of day ("mid-morning", "dusk") and a paper doodle.
// Saved with the rest of the meadow (MEM.journal: the last 200 entries, compact, versioned and checked field by field).
// Other files may tell it things directly with journal(kind, data); it also hears every chronicle() line.
const J_MAX = 200, J_V = 1;
const J = { v: J_V, list: [], seen: {}, seq: 0, readN: 0, day: { key: '', n: {} }, tok: 2, cool: {}, rec: [], open: false, ready: false,
  pollT: 0, uiT: 0, prev: null, night: null, groups: new Set(), lastIn: 0, snap: null, hidAt: 0, hidMs: 0, tally: {}, lastPick: {}, el: {}, icons: {} };

// ---- the clock: real dates when the meadow keeps the player's time; in the quick test days, one sim day is one date ----
const J_DAY0 = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
const jNow = () => W.realTime ? Date.now() : J_DAY0 + (W.day + W.dayT) * 864e5;
const jDayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const J_WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const J_MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const jDate = t => { const d = new Date(t); return J_WD[d.getDay()] + ', ' + d.getDate() + ' ' + J_MO[d.getMonth()]; };
// the time of day, as a margin label and as words inside a sentence
function jWhen(h) {
  return h < 0.17 ? 'in the night' : h < 0.235 ? 'before dawn' : h < 0.28 ? 'first light' : h < 0.35 ? 'early morning' : h < 0.44 ? 'mid-morning' : h < 0.48 ? 'late morning'
    : h < 0.55 ? 'midday' : h < 0.64 ? 'afternoon' : h < 0.72 ? 'late afternoon' : h < 0.79 ? 'evening' : h < 0.84 ? 'dusk' : h < 0.92 ? 'after dark' : 'in the night';
}
function jAt(h) {
  return h < 0.17 ? 'in the night' : h < 0.235 ? 'before dawn' : h < 0.28 ? 'at first light' : h < 0.44 ? 'in the morning' : h < 0.55 ? 'around midday' : h < 0.72 ? 'in the afternoon'
    : h < 0.79 ? 'in the evening' : h < 0.84 ? 'at dusk' : 'in the night';
}

// ---- words ----
const jCap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const J_NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const jNum = n => J_NUM[n] || String(n);
const J_ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const jOrd = n => J_ORD[n] || n + 'th';
const jTimes = n => n === 1 ? 'once' : n === 2 ? 'twice' : jNum(n) + ' times';
const jA = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
const J_ITEM = { kernel: 'walnut kernel', worm: 'worm', grub: 'grub', beetle: 'beetle', berry: 'berry', acorn: 'acorn', walnut: 'walnut', moth: 'moth', seed: 'seed', treat: 'treat' };
const jItem = o => J_ITEM[o] || (o && /^[a-z]+$/.test(o) ? o : 'nut');
const J_PL = { goldcap: 'goldcaps', emberwren: 'emberwrens', sootwing: 'sootwings' };
const jPl = k => J_PL[k] || k + 's';
const jFlock = (k, n) => n <= 1 ? jA(k) : n === 2 ? 'a pair of ' + jPl(k) : jNum(n) + ' ' + jPl(k);
// pick a phrasing, never the same one twice running for the same kind of entry
function jPick(key, L) { if (L.length < 2) return L[0]; const last = J.lastPick[key]; let i = Math.floor(Math.random() * L.length); if (i === last) i = (i + 1 + Math.floor(Math.random() * (L.length - 1))) % L.length; J.lastPick[key] = i; return L[i]; }
const jRole = id => !id ? '' : id === 'jay:main' ? 'main' : id === 'jay:mate' ? 'mate' : /^jay:juv/.test(id) ? 'juv' : id === 'squirrel' ? 'sq' : id === 'owl' ? 'owl' : id === 'hand' ? 'hand' : J_PL[id] ? 'vis' : 'other';
const jHasJuv = () => FLOCK.some(f => f.role === 'juv');
// what to call someone; `by`: the one the sentence is about (so the young one's "father", the jay's "mate")
function jName(id, by) {
  const r = jRole(id), b = jRole(by);
  if (r === 'main') return b === 'juv' ? 'its father' : b === 'mate' ? 'her partner' : jHasJuv() && chance(0.6) ? 'the old jay' : 'the jay';
  if (r === 'mate') return b === 'juv' ? 'its mother' : b === 'main' ? 'his mate' : "the jay's mate";
  if (r === 'juv') return b === 'main' || b === 'mate' ? 'the young one' : 'the young jay';
  if (r === 'sq') return 'the squirrel'; if (r === 'owl') return 'the owl'; if (r === 'hand') return 'your hand';
  if (r === 'vis') return jA(id);
  return 'a bird';
}
const jHe = id => ({ main: 'he', mate: 'she' })[jRole(id)] || 'it', jHim = id => ({ main: 'him', mate: 'her' })[jRole(id)] || 'it', jHis = id => ({ main: 'his', mate: 'her' })[jRole(id)] || 'its';
const jSelf = id => jHim(id) + 'self';
// a list of names; the family in order (the jay first, so the others can be "his mate", "the young one")
const J_ORDER = { main: 0, mate: 1, juv: 2, sq: 3, vis: 4, owl: 5, other: 6 };
const jNames = (L, by) => { const u = [...new Set(L)].sort((a, b) => (J_ORDER[jRole(a)] ?? 6) - (J_ORDER[jRole(b)] ?? 6)), fam = u[0] === 'jay:main' && !by;
  const n = u.map((x, i) => i && fam && jRole(x) !== 'sq' ? jName(x, 'jay:main') : jName(x, by)); return n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]; };
const J_PLACE = [[640, 'the walnut', 330], [990, 'the stump', 60], [1255, 'the berry bush', 140], [1478, 'the anvil stone', 60], [1590, 'the tin', 50], [2030, 'the pond', 340], [2425, 'the waterfall', 50],
  [2540, 'the jar', 50], [2955, 'the old log', 200], [3205, 'the post', 50], [3435, 'the wall', 150], [3832, 'the oak', 330], [4382, 'the anthill', 60], [4622, 'the birdbath', 70], [4902, 'the feeder', 90],
  [5215, 'the sunflowers', 130], [5490, 'the dust patch', 60], [5765, 'the fence', 150]];
function jPlace(x) { let b = null, bd = 1e9; for (const [px, n, r] of J_PLACE) { const d = Math.abs(x - px); if (d < r + 60 && d / r < bd) { bd = d / r; b = n; } } return b; }
const jSurfPlace = id => !id ? null : /^branch/.test(id) ? 'the walnut' : /^oak/.test(id) ? 'the oak' : /^st\d/.test(id) ? 'the stepping stones' : id === 'roof' ? 'the feeder roof' : J_PLACE.find(p => p[1] === 'the ' + id) ? 'the ' + id : null;
const J_FOODPLACE = { feeder: 'the feeder', berries: 'the berry bush', sunflower: 'the sunflowers', item: 'a dropped nut' };

// ---- the curator ----
// pri 3: always written (firsts, the family, good stories); 2: notable (if the budget allows, not too soon after the same
// kind); 1: everyday (only when it has been quiet, and seldom the same kind twice); 0: never on its own
const jFirst = key => !J.seen[key];
function jToday(kind) { const k = jDayKey(jNow()); if (J.day.key !== k) J.day = { key: k, n: {} }; return J.day.n[kind] = (J.day.n[kind] || 0) + 1; }
function jWrite(c) {
  if (!c || !c.text) return false;
  const text = jCap(c.text.trim()).replace(/\s+/g, ' ').replace(/'/g, '\u2019');
  if (J.list.slice(-14).some(e => e.s === text)) return false;
  const coolFor = c.pri >= 3 ? 0 : c.pri === 2 ? 900 : 2400, last = J.cool[c.k];
  if (c.once && J.seen[c.first]) return false;
  if (c.pri < 3) { if (last != null && W.t - last < coolFor) return false; if (c.pri === 2 ? J.tok < 0.6 : J.tok < 1.4) return false; }
  J.tok = Math.max(-3, J.tok - (c.pri >= 3 ? 0.7 : 1)); J.cool[c.k] = W.t;
  if (c.first) J.seen[c.first] = 1; J.seq++;
  const e = { t: Math.round(jNow()), h: Math.round(W.dayT * 1000) / 1000, i: c.icon || 'note', s: text, k: c.k, n: J.seq };
  J.list.push(e); if (J.list.length > J_MAX) J.list.splice(0, J.list.length - J_MAX);
  if (SEARCH.has('chronicle')) console.log('t=' + Math.round(W.t) + 's JOURNAL [' + c.pri + '] ' + text);
  jUiAdded(); return true;
}
// recent raw events, for the stories that take several steps
const jRec = (k, d) => { J.rec.push({ k, t: W.t, d }); if (J.rec.length > 80) J.rec.shift(); J.tally[k] = (J.tally[k] || 0) + 1; };
const jRecent = (k, secs, f) => J.rec.filter(r => r.k === k && W.t - r.t < secs && (!f || f(r.d)));

// ---- what each kind of event becomes ----
const JH = {
  // caches, thefts and deceit
  fake(d) { const w = d.watchers || [], wn = jNames(w.length ? w : ['squirrel'], d.who), it = jItem(d.item), f = jFirst('fake:' + jRole(d.who));
    return { k: 'fake', pri: f ? 3 : jRecent('fakeEv', 5400).length > 1 ? 1 : 2, first: 'fake:' + jRole(d.who), icon: jRole(d.who) === 'juv' ? 'juv' : 'jay', text: jPick('fake', [
      `${jName(d.who)} pretended to bury ${jA(it)} while ${wn} watched, then hid it somewhere else.`,
      `${wn} was watching, so ${jName(d.who)} made a show of burying ${jA(it)} — and carried it off to hide it properly.`,
      `${jName(d.who)} pushed ${jA(it)} into the ground with ${wn} looking on, took it out again, and hid it out of sight.`]) + (f ? ' A trick we had not seen before.' : '') }; },
  fakeSq(d) { const wn = jNames(d.watchers && d.watchers.length ? d.watchers : ['jay:main'], 'squirrel'), f = jFirst('fake:sq');
    jRec('fakeSq', {}); return { k: 'fakeSq', pri: f ? 3 : jRecent('fakeSq', 5400).length > 1 ? 1 : 2, first: 'fake:sq', icon: 'squirrel', text: jPick('fakeSq', [
      `The squirrel dug a hole and pretended to bury ${jA(jItem(d.item))} while ${wn} watched — then slipped away with it.`,
      `With ${wn} watching, the squirrel buried nothing at all, very carefully.`, `The squirrel patted down an empty hole for ${wn}'s benefit, and kept its nut.`]) + (f ? ' It is learning who to hide from.' : '') }; },
  sqCarry(d) { return { k: 'sqCarry', pri: 1, icon: 'squirrel', text: `The squirrel would not bury its ${jItem(d.item)} with ${jName(d.from, 'squirrel')} watching, and carried it off somewhere private.` }; },
  moved(d) { return { k: 'moved', pri: 1, icon: jRole(d.who) === 'juv' ? 'juv' : 'jay', text: jPick('moved', [
    `${jName(d.who)} went back for the ${jItem(d.item)} ${jNames(d.watchers, d.who)} had seen ${jHim(d.who)} bury, and hid it again elsewhere.`,
    `Not trusting ${jNames(d.watchers, d.who)}, ${jName(d.who)} dug up the ${jItem(d.item)} and moved it.`]) }; },
  theft(d) {
    const tr = jRole(d.thief), vr = jRole(d.victim);
    jRec('theft', d);
    // a cache war: thefts both ways between the squirrel and the jays, several in a short while
    const L = jRecent('theft', 1500), bySq = L.filter(r => jRole(r.d.thief) === 'sq').length, byJ = L.filter(r => jRole(r.d.thief) !== 'sq' && jRole(r.d.victim) === 'sq').length;
    if (bySq >= 2 && byJ >= 1 && L.length >= 4 && !jRecent('war', 5400).length) { jRec('war', {});
      return { k: 'war', pri: 3, first: 'war', icon: 'walnut', text: jPick('war', [
        `A cache war ${jAt(W.dayT)}: the squirrel and the jays kept digging up each other's stores — ${jNum(L.length)} thefts, and nobody ahead.`,
        `The squirrel and the jays spent ${jAt(W.dayT).replace(/^(in |at |around )(the )?/, 'the ')} robbing each other's hiding places, ${jNum(L.length)} times in all.`]) }; }
    if (tr === 'sq') { const f = jFirst('theft:sq');
      return { k: 'theftSq', pri: f ? 3 : 1, first: 'theft:sq', icon: 'squirrel', text: jPick('theftSq', [
        `The squirrel had watched ${jName(d.victim)} bury ${jA(jItem(d.item))}, and dug it up the moment ${jHe(d.victim)} had gone.`,
        `The squirrel dug up ${jA(jItem(d.item))} it had seen ${jName(d.victim)} hide.`]) + (f ? ' It has learnt to watch where the jays hide things.' : '') }; }
    if (vr === 'sq') { const f = jFirst('theft:jsq');
      return { k: 'theftJ', pri: f ? 3 : 1, first: 'theft:jsq', icon: tr === 'juv' ? 'juv' : 'jay', text: jPick('theftJ', [
        `${jName(d.thief)} raided one of the squirrel's caches.`, `${jName(d.thief)} found where the squirrel had buried something, and helped ${jSelf(d.thief)}.`]) + (f && jRecent('theft', 3600, x => jRole(x.thief) === 'sq' && x.victim === d.thief).length ? ` Fair's fair: the squirrel had robbed ${jHim(d.thief)} first.` : '') }; }
    if (tr === 'juv' && (vr === 'main' || vr === 'mate')) { const f = jFirst('theft:juv'); if (!f && !chance(0.3)) return null;
      return { k: 'theftJuv', pri: f ? 3 : 1, first: 'theft:juv', icon: 'juv', text: `The young jay dug up ${jA(jItem(d.item))} it had watched ${jName(d.victim, d.thief)} bury` + (f ? ' — it is learning the family trade.' : '.') }; }
    if ((tr === 'main' || tr === 'mate') && vr !== 'sq') { const f = jFirst('theft:jj'); if (!f) return null;
      return { k: 'theftJJ', pri: 3, first: 'theft:jj', icon: 'jay', text: `${jName(d.thief)} dug up ${jA(jItem(d.item))} that ${jName(d.victim, d.thief)} had hidden. Even in a family, a cache is fair game.` }; }
    return null; },
  sawTheft(d) { jRec('sawTheft', d); return null; },
  tookBack(d) { const by = jName(d.who), f = jFirst('tookBack');
    return { k: 'tookBack', pri: f ? 3 : 2, first: 'tookBack', icon: jRole(d.who) === 'juv' ? 'juv' : 'jay', text: `${jName(d.thief)} dug up ${by === 'his mate' ? "his mate's" : by + "'s"} ${jItem(d.item)} right in front of ${jHim(d.who)} — and ${jHe(d.who)} went straight over and took it back.` }; },
  blame(d) { if (!d.blamed || !d.blamed.length) return null; const f = jFirst('blame');
    return { k: 'blame', pri: f ? 3 : 1, first: 'blame', icon: 'alarm', text: `${jName(d.who)} found ${jHis(d.who)} hiding place empty and blamed ${jNames(d.blamed, d.who)}, who had watched ${jHim(d.who)} bury it.` }; },
  sqBlame(d) { return { k: 'sqBlame', pri: 1, icon: 'squirrel', text: `The squirrel found one of its caches empty and scolded ${jName(d.blamed, 'squirrel')} for it.` }; },
  sqRecache(d) { return { k: 'sqRecache', pri: 1, icon: 'squirrel', text: `The squirrel went back for the ${jItem(d.item)} ${jName(d.seer, 'squirrel')} had seen it bury, and hid it somewhere new.` }; },
  sqRecacheGone(d) { return { k: 'sqRecache', pri: 2, icon: 'squirrel', text: `The squirrel went back for the nut ${jName(d.seer, 'squirrel')} had seen it bury — too late. It was gone, and the squirrel knew who to blame.` }; },
  dugNothing(d) { const fake = jRecent('fakeEv', 900, x => x.who === d.owner).length;
    if (!fake) return null;
    const f = jFirst('fooled'), who = jName(d.who), own = jName(d.owner, d.who);
    return { k: 'fooled', pri: f ? 3 : jRecent('fooledEv', 5400).length ? 1 : 2, first: 'fooled', icon: jRole(d.who) === 'juv' ? 'juv' : 'jay', text: (jRec('fooledEv', {}), f ? `${who} dug where ${own} had been burying something — and found nothing. It had only been a pretend.`
      : jPick('fooled', [`${who} dug where ${own} had been burying something — and found nothing. It had only been a pretend.`, `Fooled again: ${who} searched the spot where ${own} had buried something, and came up empty.`, `${who} fell for ${own}'s pretend burial and dug up nothing but earth.`])) }; },
  // alarms
  trick(d) { jRec('trick', d); const n = jToday('trick'), f = jFirst('trick');
    if (!f && n !== 3) return { k: 'trick', pri: 1, icon: 'alarm', text: `${jName(d.who)} cried “hawk!” again to clear ${jName(d.dupe, d.who)} from ${J_FOODPLACE[d.place] || 'the food'}.` };
    return { k: 'trick', pri: f ? 3 : 2, first: 'trick', icon: 'alarm', text: f ? `${jName(d.who)} cried “hawk!” though there was no hawk, and while ${jName(d.dupe, d.who)} fled, took its place at ${J_FOODPLACE[d.place] || 'the food'}.`
      : `${jName(d.who)} played the false-alarm trick on ${jName(d.dupe, d.who)} for the third time today.` }; },
  notFooled(d) { if (!jRecent('trick', 3600).length) return null; return { k: 'notFooled', pri: 2, icon: 'alarm', text: `${jName(d.who)} cried “hawk!” to scare ${jName(d.dupe, d.who)} off the food, but ${jHe(d.dupe)} didn't budge.` }; },
  disbelieve(d) { const n = jRecent('trick', 7200, x => x.who === d.of).length;
    return { k: 'disbelieve', pri: 3, icon: 'alarm', text: (n > 1 ? `After ${jNum(n)} false alarms, ` : 'After one false alarm too many, ') + `${jName(d.who)} has stopped believing ${jName(d.of, d.who)}'s cries of “hawk!”.` }; },
  believe(d) { return { k: 'believe', pri: 2, icon: 'alarm', text: `${jName(d.who)} has started to believe ${jName(d.of, d.who)}'s alarms again.` }; },
  sqIgnore(d) { return { k: 'sqIgnore', pri: 3, once: true, first: 'sqIgnore:' + d.who, icon: 'squirrel', text: `The squirrel no longer bolts when ${jName(d.who, 'squirrel')} calls the alarm — too many of them came to nothing.` }; },
  sqHeed(d) { return { k: 'sqHeed', pri: 3, once: true, first: 'sqHeed:' + d.who, icon: 'squirrel', text: `When ${jName(d.who, 'squirrel')} calls the alarm now, the squirrel runs for the trunk at once. Those alarms have always been true.` }; },
  visGiveUp(d) { return { k: 'visGiveUp', pri: 1, icon: d.kind, text: `${jCap(jFlock(d.kind, d.n || 2))} gave up and left early — one alarm too many.`.replace(/^A pair/, 'A pair') }; },
  visFear(d) { return { k: 'visFear', pri: 2, icon: d.kind, text: `The ${jPl(d.kind)} have learnt to keep away from ${jName(d.jay)}, after being chased.` }; },
  // learning from each other
  learnPlace(d) { const p = J_FOODPLACE[d.place]; if (!p || d.place === 'item') return null; const key = 'learn:' + d.place;
    return { k: 'learn', pri: jFirst(key) ? 3 : 1, first: key, icon: 'juv', text: `The young jay learnt to find food at ${p} by watching ${jName(d.from, 'jay:juv1')}.` }; },
  learnAnvil(d) { const key = 'anvil:' + jRole(d.who); if (jRole(d.who) === 'main') J.seen['skill:nut'] = 1; /* (no second entry when he first cracks one himself) */
    return { k: 'learnAnvil', pri: jFirst(key) ? 3 : 1, first: key, icon: 'walnut', text: `${jName(d.who)} watched ${jName(d.from, d.who)} crack a walnut on the anvil stone, and learnt the trick.` }; },
  learnHand(d) { return { k: 'learnHand', pri: 3, once: true, first: 'learnHand:' + jRole(d.who), icon: 'hand', text: `${jName(d.who)} watched ${jName(d.from, d.who)} take food from your hand, and has stopped being afraid of it.` }; },
  wean(d) { const f = jFirst('wean');
    return { k: 'wean', pri: f ? 3 : 1, first: 'wean', icon: 'gape', text: f ? `${jName(d.who)} ignored the young one's begging today. It is old enough to feed itself.` : `The young one begged, and ${jName(d.who)} looked the other way.` }; },
  displace(d) { if (jRole(d.who) === 'juv' || !chance(0.5)) return null;
    return { k: 'displace', pri: 1, icon: 'jay', text: `${jName(d.who)} landed beside ${jName(d.from, d.who)} at ${J_FOODPLACE[d.place] || 'the food'} and simply took ${d.item ? 'its ' + jItem(d.item) : 'the place'}.` }; },
  faceoff(d) { return { k: 'faceoff', pri: 1, icon: 'jay', text: `${jName(d.a)} and ${jName(d.b, d.a)} squared up over the food; ${jHe(d.win)} won.` }; },
  followCall(d) { return { k: 'followCall', pri: 1, icon: jRole(d.who) === 'juv' ? 'juv' : 'note', text: `${jName(d.who)} heard ${jName(d.from, d.who)}'s food call and followed it to ${J_FOODPLACE[d.place] || 'the food'}.` }; },
  // the owl's nights
  owlArrive(d) { J.night = { h: W.dayT, perch: d.perch, woke: [], found: [], mob: [], vis: [], sq: 0, done: false }; return null; },
  owlPerched(d) { if (!jFirst('owl')) return null;
    return { k: 'owl', pri: 3, first: 'owl', icon: 'owl', text: `An owl came to the meadow ${jAt(W.dayT)} — the first we have seen. It sat on ${d.perch || 'a branch'}, very still, and watched the grass.` }; },
  owlWoke(d) { if (J.night) J.night.woke.push(d.who); return null; },
  owlFound(d) { if (J.night) J.night.found.push(d.who); return null; },
  owlMob(d) { if (J.night) J.night.mob.push(d.who); return null; },
  sqOwl() { if (J.night) J.night.sq++; return null; },
  visOwl(d) { if (J.night) J.night.vis.push(d.kind); return null; },
  owlGivenAway() { const N = J.night; if (!N || N.gave) return null; N.gave = true; const w = [...N.found, ...N.mob];
    return { k: 'owlGive', pri: 2, icon: 'owl', text: w.length ? `${jNames(w)} raised the alarm, and the owl, given away, slipped off somewhere quieter.` : 'The alarms gave the owl away, and it slipped off somewhere quieter.' }; },
  owlMobbedOut(d) { const N = J.night || { h: null, mob: [], vis: [], found: [], woke: [], sq: 0 }; N.done = true; const f = jFirst('mobbed');
    const jays = [...new Set([...N.found, ...N.mob])], vis = [...new Set(N.vis)].map(k => 'the ' + jPl(k)), all = [...(jays.length ? [jNames(jays).replace(/^the old jay/, 'the jay')] : []), ...(N.sq ? ['the squirrel'] : []), ...vis];
    const n = jays.length + (N.sq ? 1 : 0) + vis.length, by = n > 2 ? ' — ' + all.join(', ').replace(/, ([^,]*)$/, ' and $1') + ' all joined in' : all.length ? ' by ' + all.join(' and ') : '';
    const when = N.h != null ? jAt(N.h) : null, place = d.perch || 'its perch', list = all.join(', ').replace(/, ([^,]*)$/, ' and $1'), at = d.dawn ? 'at first light' : 'before it had settled';
    const text = !all.length ? (when ? `An owl came ${when} and was mobbed off ${place} ${at}.` : `The owl was mobbed off ${place} ${at}.`)
      : d.dawn ? `An owl came ${when || 'in the night'}, and at first light ${list} mobbed it off ${place}.` : `An owl came ${when || 'at dusk'}, and ${list} mobbed it off ${place} before it had settled.`;
    return { k: 'owlMob', pri: f ? 3 : 2, first: 'mobbed', icon: 'owl', text: text + (f ? ' It will not sit there again for a while.' : '') }; },
  owlLeaves(d) { const N = J.night; if (N && N.done) return null; if (N) N.done = true; const c = d.catches || 0, w = N ? [...new Set(N.woke)] : [];
    if (!c && !w.length) return null;
    const caught = c === 1 ? 'caught something small' : 'made ' + jNum(c) + ' catches';
    const newWoke = w.some(x => jFirst('woke:' + x)); w.forEach(x => { J.seen['woke:' + x] = 1; });
    return { k: 'owlNight', pri: c > 2 || newWoke ? 2 : 1, icon: 'owl', text: (c ? jPick('owlNight', [`The owl hunted the meadow through the night and ${caught}`, `A quiet night for us, a busy one for the owl: it ${caught}`, `The owl was out over the grass until first light, and ${caught}`]) : 'The owl was about in the night') + (w.length ? `; ${jNames(w)} woke to it, and will remember where it hunted.` : '.') }; },
  // the small visitors
  visArrive(d) { const key = 'vis:' + d.kind, f = jFirst(key), n = jToday('arrive:' + d.kind);
    if (f) return { k: 'vis:' + d.kind, pri: 3, first: key, icon: d.kind, text: `${jCap(jFlock(d.kind, d.n))} came to the meadow for the first time` + ({ goldcap: ' — bright yellow, with little black caps.', emberwren: ' — tiny, and red as embers.', sootwing: ' — sooty black, flicking after insects.' }[d.kind] || '.') };
    if (n !== 1) return null;
    return { k: 'vis:' + d.kind, pri: 1, icon: d.kind, text: jPick('visBack', [`The ${jPl(d.kind)} were back today.`, `${jCap(jFlock(d.kind, d.n))} dropped in.`, `${jCap(jFlock(d.kind, d.n))} came by.`]) }; },
  visKnown(d) { const p = jPlace(d.x); if (!p) return null; return { k: 'visKnown', pri: 1, icon: d.kind, text: `${jCap(jFlock(d.kind, d.n))} flew straight to ${p} — ${d.n > 1 ? 'they' : 'it'} remembered the place.` }; },
  visMixed(d) { return { k: 'visMixed', pri: 1, icon: d.kind, text: `${jCap(jA(d.kind))} joined the ${jPl(d.other)}, and a little mixed flock fed together.` }; },
  visFed(d) { const key = 'visFed:' + d.kind, f = jFirst(key), n = jToday(key);
    if (!f && n !== 3) return null;
    return { k: key, pri: f ? 3 : 2, first: key, icon: 'hand', text: f ? (d.finger ? `${jCap(jA(d.kind))} sat on your finger for the first time.` : `${jCap(jA(d.kind))} came down for food your hand had dropped — the first of its kind to dare.`) : `The ${jPl(d.kind)} came to your hand for the third time today.` }; },
  // the hand
  handFed(d) { const r = jRole(d.who), key = 'fed:' + r, f = jFirst(key), n = jToday(key);
    if (!f && n !== 3 && n !== 10) return null;
    return { k: key, pri: f ? 3 : 2, first: key, icon: 'hand', text: f ? `${jName(d.who)} took food from your hand for the first time.` : `${jName(d.who)} came to your hand again — the ${jOrd(n)} time today.` }; },
  sqHandWait() { jRec('sqWait', {}); return null; },
  sqHandFed(d) { const f = jFirst('fed:sq'), n = jToday('fed:sq'), waited = jRecent('sqWait', 90).length, it = jItem(d.item);
    if (!f && n !== 3 && n !== 10) return null;
    return { k: 'fed:sq', pri: f ? 3 : 2, first: 'fed:sq', icon: 'squirrel', text: f ? `The squirrel took ${jA(it)} from your hand for the first time${waited ? ', after waiting a long while underneath it' : ''}.`
      : `The squirrel ${waited ? 'waited under your hand and ' : ''}took ${jA(it)} — the ${jOrd(n)} time today.` }; },
  sqSnatch(d) { const f = jFirst('snatch'); return { k: 'snatch', pri: f ? 3 : 1, first: 'snatch', icon: 'squirrel', text: `The squirrel snatched the kernel ${jName(d.from, 'squirrel')} had only just cracked.` + (f ? ' Cheek.' : '') }; },
  sqFollow(d) { const f = jFirst('sqFollow'); if (!f && !chance(0.4)) return null; return { k: 'sqFollow', pri: f ? 3 : 1, first: 'sqFollow', icon: 'squirrel', text: f ? `The squirrel has started following ${jName(d.who, 'squirrel')} about. Where the jays go, food turns up.` : `The squirrel tagged along behind ${jName(d.who, 'squirrel')}, hoping for leftovers.` }; },
  sqMobbed(d) { const f = jFirst('sqMobbed');
    return { k: 'sqMobbed', pri: f ? 3 : 1, first: 'sqMobbed', icon: 'alarm', text: f ? 'The jays mobbed the squirrel, scolding from every side, until it gave up and slunk off.' : jPick('sqMobbed', ['The jays ganged up on the squirrel again, and it gave way.', 'Too many jays, too much scolding: the squirrel left them to it.']) }; },
  sqLean() { return { k: 'sqLean', pri: 2, icon: 'squirrel', text: 'Food is getting scarce, and the squirrel has grown bolder at the feeder and around the jays\u2019 caches.' }; },
  sqLate(d) { return { k: 'sqLate', pri: 1, icon: 'squirrel', text: `The squirrel stayed in its den late this morning${/owl/.test(d.why || '') ? ' — it had heard the owl in the night' : ''}.` }; },
  trust(d) { return { k: 'trust', pri: 3, once: true, first: 'trust:' + d.lvl, icon: 'hand', text: d.lvl === 'warm' ? 'The jay is beginning to trust your hand.' : d.lvl === 'close' ? 'The jay trusts you now; he comes when your hand appears.' : 'The jay has grown wary of your hand.' }; },
  skill(d) { const T = { nut: 'The jay cracked a walnut on the anvil stone for the first time.', jar: 'The jay worked out the jar, and fished out what was inside.', tin: 'The jay prised the tin open by himself.', gift: 'The jay brought you a present, and left it by your hand.', pet: 'The jay let you stroke his head, and closed his eyes.', thrown: 'Something thrown hit the jay. He will not forget it soon.', stolen: 'The jay saw you dig up one of his hiding places, and scolded you for it.' };
    const icon = { nut: 'walnut', jar: 'shiny', tin: 'shiny', gift: 'shiny', pet: 'heart', thrown: 'alarm', stolen: 'alarm' }[d.what];
    return T[d.what] ? { k: 'skill:' + d.what, pri: 3, once: true, first: 'skill:' + d.what, icon, text: T[d.what] } : null; },
  // the family
  nest(d) { const p = /^oak/.test(NEST.surfId) ? 'the oak' : 'the walnut', f = jFirst('nest');
    const same = J.nestAt === p; J.nestAt = p;
    return { k: 'nest', pri: f ? 3 : 2, first: 'nest', icon: 'nest', text: f ? `The jay and his mate have started a nest in ${p}, twig by twig.` : same ? `The pair are building a new nest in ${p}.` : `The pair are building again, in ${p} this time.` }; },
  nestDone() { return { k: 'nestDone', pri: 1, icon: 'nest', text: 'The nest is finished: a deep cup of twigs, lined soft.' }; },
  egg() { const f = jFirst('egg'); return { k: 'egg', pri: f ? 3 : 1, first: 'egg', icon: 'nest', text: f ? 'The first egg! Pale blue, speckled, in the middle of the nest.' : jPick('egg', ['A new clutch: the first egg is in the nest.', 'An egg in the nest again.', 'She has laid again — one egg so far.']) }; },
  clutch(d) { return { k: 'clutch', pri: 1, icon: 'nest', text: `${jCap(jNum(d.n))} eggs now. She sits on them and he brings her food.` }; },
  hatch(d) { const f = jFirst('hatch'), n = jNum(d.n), c = d.n > 1 ? 'chicks' : 'chick';
    return { k: 'hatch', pri: f ? 3 : 2, first: 'hatch', icon: 'gape', text: f ? `The eggs hatched: ${n} ${c}, all open mouths. The parents are busy now.`
      : jPick('hatch', [`The eggs hatched: ${n} ${c}, all open mouths.`, `${jCap(n)} new ${c} in the nest, bald and loud.`, `Hatching day: ${n} ${c}, and both parents back and forth with food.`]) }; },
  fledge(d) { return { k: 'fledge', pri: d.stay ? 3 : 2, icon: 'juv', text: d.stay ? `The chicks left the nest today. One stayed with its parents; ${d.n > 1 ? 'the others flew off over the trees' : 'it will grow up here'}.`
    : jPick('fledge', ['The chicks have fledged and flown off over the trees.', 'The nest is empty again: this brood has flown.', `The young ones left the nest and were gone by ${jAt(W.dayT).replace(/^(in |at |around )(the )?/, '')}.`]) }; },
  juvAge(d) { return { k: 'juvAge', pri: d.lvl === 'grown' ? 3 : 2, once: true, first: 'juv:' + d.lvl, icon: 'juv', text: d.lvl === 'grown' ? 'The young jay is fully grown, as blue as its father.' : 'The young jay\u2019s blue is coming in. It feeds itself more every day.' }; },
  bond(d) { return { k: 'bond', pri: 2, once: true, first: 'bond:' + d.lvl, icon: 'heart', text: d.lvl === 'pair' ? 'The jay and his mate spend their days together now, preening each other.' : 'The jay and his mate are fond of each other.' }; },
  // the meadow
  mast(d) { if (d.st === 'fair') return null; const t = d.tree === 'walnut' ? 'walnut' : 'oak';
    return { k: 'mast:' + t, pri: 1, icon: t === 'walnut' ? 'walnut' : 'acorn', text: d.st === 'good' ? (t === 'walnut' ? 'The walnut is heavy with nuts.' : 'The oak is dropping acorns everywhere.') : (t === 'walnut' ? 'The walnut has few nuts left.' : 'The oak has little to give now.') }; },
  feederEmpty(d) { const r = jRole(d.top), top = r === 'vis' ? 'the ' + jPl(d.top) : r && r !== 'other' ? jName(d.top) : null;
    return { k: 'feeder', pri: 1, icon: 'seeds', text: `The feeder was empty ${jAt(W.dayT)}` + (top ? ` — ${top} had most of it.` : '.') }; },
  berries(d) { return { k: 'berries', pri: 1, icon: 'berry', text: `The berry bush is red again${d.n ? ': ' + jNum(Math.min(12, d.n)) + (d.n > 12 ? ' or more' : '') + ' ripe berries' : ''}.` }; },
  worms() { return { k: 'worms', pri: 1, icon: 'bug', text: 'After the rain the worms came up, and the jays went down to the grass for them.' }; },
  hawk(d) { if ((d.n || 0) < 5) return null; return { k: 'hawk', pri: 1, icon: 'bug', text: `${d.who === 'sootwing' ? 'The sootwing' : jName(d.who)} hawked ${d.pond ? 'midges over the pond' : 'gnats'} and caught ${jNum(Math.min(12, d.n))}${d.n > 12 ? ' or more' : ''}.` }; },
  away(d) { return { k: 'away', pri: 3, icon: d.night ? 'moon' : 'sun', text: d.text }; },
  // the year's turning points (15p), each once a season: first snow, the pond freezing, blossom, the first walnuts, ...
  season(d) { return d.text && d.key ? { k: 'season:' + d.ev, pri: 3, once: true, first: d.key, icon: d.icon || 'note', text: d.text } : null; },
};
// the API: tell the journal something happened (kind: a key of JH)
function journal(kind, data) {
  try { if (!J.ready || !JH[kind]) return; const c = JH[kind](data || {}); if (c) jWrite(c); } catch (err) { if (!J.err) { J.err = 1; console.error(err); } }
}

// ---- hearing the chronicle ----
// each line is turned back into an event; lines it does not know are ignored, so the chronicle may change freely
const JID = '(jay:\\w+|squirrel)';
const J_RX = [
  [new RegExp('^' + JID + ', watched by (.+?), pretended to bury its (\\w+)'), m => { const w = m[2].split(' & ').map(x => x === 'squirrel' ? 'squirrel' : x); jRec('fakeEv', { who: m[1] }); return ['fake', { who: m[1], watchers: w, item: m[3] }]; }],
  [/^squirrel fakes a burial at x=\d+: (.+?) watching/, m => ['fakeSq', { watchers: m[1].split(/ & |, /) }]],
  [/^squirrel carries its (\w+) away from (\S+?)'s eyes/, m => ['sqCarry', { item: m[1], from: m[2] }]],
  [new RegExp('^' + JID + ' dug up the (\\w+) that (.+?) had watched it bury'), m => ['moved', { who: m[1], item: m[2], watchers: m[3].split(' & ') }]],
  [new RegExp('^' + JID + ' dug where it saw ' + JID + ' bury something'), m => ['dugNothing', { who: m[1], owner: m[2] }]],
  [new RegExp('^' + JID + ' pilfered ' + JID + "'s (\\w+)"), m => ['theft', { thief: m[1], victim: m[2], item: m[3] }]],
  [new RegExp('^' + JID + " raided the squirrel's cache"), m => ['theft', { thief: m[1], victim: 'squirrel', item: 'nut' }]],
  [/^squirrel digs up the (\w+) it watched (jay:\w+) bury/, m => ['theft', { thief: 'squirrel', victim: m[2], item: m[1] }]],
  [new RegExp('^' + JID + ' saw the squirrel dig up its cache'), m => ['sawTheft', { owner: m[1], thief: 'squirrel' }]],
  [new RegExp('^' + JID + ' took its (\\w+) back from ' + JID), m => ['tookBack', { who: m[1], item: m[2], thief: m[3] }]],
  [new RegExp('^' + JID + ' finds its cache at x=\\d+ empty → blames (.+?) \\('), m => ['blame', { who: m[1], blamed: m[2].split(' & ') }]],
  [/^squirrel finds its cache at x=\d+ empty and blames (jay:\w+)/, m => ['sqBlame', { blamed: m[1] }]],
  [/^squirrel goes back for the nut (\S+) saw it bury: already gone/, m => ['sqRecacheGone', { seer: m[1] }]],
  [/^squirrel digs up the (\w+) (jay:\w+) saw it bury at x=\d+, and hides it again/, m => ['sqRecache', { item: m[1], seer: m[2] }]],
  [new RegExp('^' + JID + ' cried "hawk" \\(no hawk\\) → ' + JID + ' \\(belief [\\d.]+\\) fled the (\\w+)'), m => ['trick', { who: m[1], dupe: m[2], place: m[3] }]],
  [new RegExp('^' + JID + ' cried "hawk" but ' + JID + ' was not fooled'), m => ['notFooled', { who: m[1], dupe: m[2] }]],
  [new RegExp('^' + JID + ' stops believing ' + JID + "'s alarms"), m => ['disbelieve', { who: m[1], of: m[2] }]],
  [new RegExp('^' + JID + ' believes ' + JID + "'s alarms again"), m => ['believe', { who: m[1], of: m[2] }]],
  [/^squirrel has learnt to ignore (\S+?)'s alarms/, m => ['sqIgnore', { who: m[1] }]],
  [/^squirrel now heeds (\S+?)'s alarms/, m => ['sqHeed', { who: m[1] }]],
  [new RegExp('^' + JID + ' learnt the (\\w+) by watching ' + JID + ' feed there'), m => ['learnPlace', { who: m[1], place: m[2], from: m[3] }]],
  [new RegExp('^' + JID + ' learnt the anvil stone by watching ' + JID), m => ['learnAnvil', { who: m[1], from: m[2] }]],
  [new RegExp('^' + JID + ' has come to trust the hand by watching ' + JID), m => ['learnHand', { who: m[1], from: m[2] }]],
  [new RegExp('^' + JID + ' ignores the begging of ' + JID), m => ['wean', { who: m[1], young: m[2] }]],
  [new RegExp('^' + JID + ' displaced ' + JID + '(?: and took its (\\w+)| from the (\\w+))'), m => ['displace', { who: m[1], from: m[2], item: m[3], place: m[4] }]],
  [new RegExp('^' + JID + ' and ' + JID + ' face off at the food: ' + JID + ' wins'), m => ['faceoff', { a: m[1], b: m[2], win: m[3] }]],
  [new RegExp('^' + JID + ' followed ' + JID + "'s food call to the (\\w+)"), m => ['followCall', { who: m[1], from: m[2], place: m[3] }]],
  [new RegExp('^' + JID + ' woken by the owl'), m => ['owlWoke', { who: m[1] }]],
  [new RegExp('^' + JID + ' found the owl'), m => ['owlFound', { who: m[1] }]],
  [new RegExp('^' + JID + ' (?:mobs the owl|helped drive the owl off|answered .* came to the owl)'), m => ['owlMob', { who: m[1] }]],
  [/^squirrel (?:spots the owl|scolds the owl)/, () => ['sqOwl', {}]],
  [/^(\w+) #\d+ finds the owl/, m => ['visOwl', { kind: m[1] }]],
  [/^the owl is mobbed off its perch at x=\d+(?: \((\w+)\))? at (dawn|dusk)/, m => ['owlMobbedOut', { perch: jSurfPlace(m[1]), dawn: m[2] === 'dawn' }]],
  [/^the owl, given away/, () => ['owlGivenAway', {}]],
  [/^the owl leaves for the (day|night): (\d+) catches/, m => ['owlLeaves', { catches: +m[2] }]],
  [/^(\d+) (\w+?)s? arrive and head for a place their kind has fed well before \(x=(\d+)/, m => ['visKnown', { n: +m[1], kind: m[2], x: +m[3] }]],
  [/^an? (\w+) party (?:follows an? (\w+)'s food call|goes to keep company with the (\w+?)s)/, m => ['visMixed', { kind: m[1], other: m[2] || m[3] }]],
  [/^an? (\w+) party \((\d+)\) gives up and leaves early/, m => ['visGiveUp', { kind: m[1], n: +m[2] }]],
  [/^an? (\w+) party has learnt to fear (jay:\w+)/, m => ['visFear', { kind: m[1], jay: m[2] }]],
  [/^(\w+) #\d+ (ate the \w+ the hand dropped|sat calmly on the finger)/, m => ['visFed', { kind: m[1], finger: /finger/.test(m[2]) }]],
  [/^squirrel comes to wait under the hand/, () => ['sqHandWait', {}]],
  [/^squirrel eats an? (\w+) from the hand \(fed (\d+)x/, m => ['sqHandFed', { item: m[1], n: +m[2] }]],
  [/^squirrel snatches the kernel (jay:\w+) just cracked/, m => ['sqSnatch', { from: m[1] }]],
  [/^squirrel follows (jay:\w+)/, m => ['sqFollow', { who: m[1] }]],
  [/^squirrel: food is scarce/, () => ['sqLean', {}]],
  [/^squirrel gives way to the jays mobbing it/, () => ['sqMobbed', {}]],
  [/^squirrel comes out late \(dayT [\d.]+\): (.*)/, m => ['sqLate', { why: m[1] }]],
  [/^eco: the (walnut|oak)'s crop turns (\w+)/, m => ['mast', { tree: m[1], st: m[2] }]],
  [/^eco: the feeder is empty at [\d:]+ \(eaten since it was filled: ([\w:]+)/, m => ['feederEmpty', { top: m[1] }]],
  [/^eco: a fresh berry crop: (\d+) ripe/, m => ['berries', { n: +m[1] }]],
  [/^eco: rain on the meadow: worms come up/, () => ['worms', {}]],
  [/^eco: (\S+) hawks (midges over the pond|gnats) at x=\d+: (\d+) caught/, m => ['hawk', { who: m[1], pond: /pond/.test(m[2]), n: +m[3] }]],
];
function jHear(text) {
  if (typeof text !== 'string') return;
  for (const [rx, f] of J_RX) { const m = rx.exec(text); if (m) { const r = f(m); if (r) journal(r[0], r[1]); return; } }
}
{ const c0 = chronicle; chronicle = t => { c0(t); if (J.ready) try { jHear(t); } catch (err) { } }; } /* (var chronicle, 15m: every caller now reaches the journal too) */

// ---- watching the world for what nobody announces: the family, the owl's comings, visitors, the hand ----
function jPoll() {
  const N = FAM.nest, P = J.prev || (J.prev = {}), first = !P.init; P.init = true;
  const st = N ? N.stage : 'none', eggs = N ? N.eggs : 0, ch = N ? N.chicks.length : 0;
  if (!first) {
    if (st === 'build' && P.st !== 'build') journal('nest', {});
    if (st === 'lay' && P.st === 'build') journal('nestDone', {});
    if (eggs === 1 && P.eggs === 0 && st === 'lay') journal('egg', {});
    if (st === 'incubate' && P.st === 'lay') journal('clutch', { n: eggs });
    if (st === 'rear' && P.st === 'incubate') journal('hatch', { n: ch });
    if (FAM.broods > P.broods) journal('fledge', { n: P.ch, stay: FLOCK.some(f => f.role === 'juv') && !P.juv });
  }
  Object.assign(P, { st, eggs, ch, broods: FAM.broods, juv: FLOCK.some(f => f.role === 'juv') });
  const jv = roleOf('juv'), age = jv && jv.b.juv ? jv.b.juv.age : -1;
  if (!first && age >= 0.5 && P.age < 0.5 && P.age >= 0) journal('juvAge', { lvl: 'half' });
  if (!first && age >= 1 && P.age < 1 && P.age >= 0) journal('juvAge', { lvl: 'grown' });
  P.age = age;
  if (!first && FAM.bond >= 0.45 && P.bond < 0.45) journal('bond', { lvl: 'fond' });
  if (!first && FAM.bond >= 0.7 && P.bond < 0.7) journal('bond', { lvl: 'pair' });
  P.bond = FAM.bond;
  // the owl
  if (OWL.here && !P.owl) journal('owlArrive', { perch: OWL.perch && OWL.perch.surf ? jSurfPlace(OWL.perch.surf.id) : null, first });
  if (OWL.here && OWL.perch && J.night && !J.night.ann) { J.night.ann = true; J.night.perch = J.night.perch || jSurfPlace(OWL.perch.surf.id); journal('owlPerched', { perch: J.night.perch }); }
  P.owl = OWL.here;
  // visitors: a new party
  for (const v of VISITORS) { const g = v.group; if (!g || J.groups.has(g.id)) continue; J.groups.add(g.id); if (J.groups.size > 60) J.groups.delete(J.groups.values().next().value); if (!first) journal('visArrive', { kind: v.kind, n: g.n || 1 }); }
  // the hand and the jays: feeding, gifts, skills, trust
  for (const f of FLOCK) { if (!f.m || !f.m.mem) continue; const k = 'fed:' + f.m.relId, c = f.m.mem.counts || {};
    if (P[k] != null && c.fed > P[k]) journal('handFed', { who: f.m.relId }); P[k] = c.fed; }
  const C = MEM.counts || {}, S = { nut: 'nutsCracked', jar: 'jarSolved', tin: 'tinOpened', gift: 'gifts', pet: 'petted', thrown: 'thrownAt', stolen: 'stolen' };
  for (const w in S) { const n = C[S[w]] || 0; if (!first && P['c' + w] != null && n > P['c' + w]) journal('skill', { what: w }); P['c' + w] = n; }
  const tr = MEM.trust;
  if (!first && P.trust != null) { if (tr >= 0.3 && P.trust < 0.3) journal('trust', { lvl: 'warm' }); if (tr >= 0.65 && P.trust < 0.65) journal('trust', { lvl: 'close' }); if (tr <= -0.3 && P.trust > -0.3) journal('trust', { lvl: 'wary' }); }
  P.trust = tr;
}

// ---- while you were away ----
const jDur = s => s < 1500 ? 'a quarter of an hour' : s < 2400 ? 'half an hour' : s < 3300 ? 'about forty minutes' : s < 4800 ? 'an hour' : s < 6600 ? 'an hour and a half'
  : s < 3600 * 11 ? jNum(Math.round(s / 3600)) + ' hours' : s < 3600 * 20 ? 'most of a day' : s < 3600 * 36 ? 'a day' : s < 864e2 * 6 ? jNum(Math.round(s / 864e2)) + ' days' : s < 864e2 * 10 ? 'a week' : 'a long while';
// counts of things that happened, read straight from the world's own tallies (nothing is made up)
function jTallies() {
  const S = typeof SOCN !== 'undefined' ? SOCN : {}, T = J.tally, sc = sqMind && sqMind.mem && sqMind.mem.counts || {};
  return { goldcap: S['vis.arrive.goldcap'] || 0, emberwren: S['vis.arrive.emberwren'] || 0, sootwing: S['vis.arrive.sootwing'] || 0, owlCatch: S['owl.catch'] || 0,
    sqCached: sc.cached || 0, sqNuts: sc.nuts || 0, theft: T.theft || 0, trick: T.trick || 0, entries: J.list.length };
}
function jAwaySummary(secs, ran) {
  const a = J.snap, b = jTallies(), d = k => Math.max(0, (b[k] || 0) - (a ? a[k] || 0 : b[k] || 0)), L = [];
  if (ran) {
    const vis = ['goldcap', 'emberwren', 'sootwing'].filter(k => d(k) > 0).map((k, i) => `${jPl(k)}${i ? '' : ' came by'} ${jTimes(d(k))}`); if (vis.length) L.push(vis.join(', '));
    if (d('sqCached') > 1) L.push(`the squirrel buried ${jNum(d('sqCached'))} nuts`); else if (d('sqNuts') > 1) L.push(`the squirrel ate ${jNum(d('sqNuts'))} nuts`);
    if (d('theft') > 1) L.push(`${jNum(d('theft'))} hiding places were robbed`);
    if (d('owlCatch') > 0) L.push(`the owl caught ${d('owlCatch') === 1 ? 'something' : jNum(d('owlCatch')) + ' things'} in the grass`);
  }
  const n = Math.max(0, b.entries - (a ? a.entries : b.entries));
  const head = `You were away for ${jDur(secs)}.`;
  const body = !ran ? ' The meadow keeps still while the book is closed; the jays and the squirrel were where you had left them.'
    : L.length ? ' While you were gone, ' + (L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0]) + '.' : ' The meadow was quiet.';
  return head + body + (n > 1 ? ` ${jCap(jNum(n))} new pages below.` : n === 1 ? ' One new page below.' : '');
}
function jInput() {
  const now = Date.now(), idle = now - (J.lastIn || now);
  if (J.ready && idle > 10 * 60e3) { const hid = J.hidMs; journal('away', { text: jAwaySummary(idle / 1000, idle - hid > 5 * 60e3), night: W.night > 0.5 }); }
  if (idle > 10 * 60e3 || now - (J.snapAt || 0) > 4000) { J.snap = jTallies(); J.snapAt = now; J.hidMs = 0; }
  J.lastIn = now;
}

// ---- save and load ----
const J_ICONS = new Set([...TH_ICONS, 'owl', 'juv', 'mate', 'goldcap', 'emberwren', 'sootwing']);
const jClean = s => String(s).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 320);
const Journal = {
  save() { return { v: J_V, e: J.list.map(e => [e.t, e.h, e.i, e.s, e.k || '', e.n]), seen: J.seen, seq: J.seq, r: J.readN, day: J.day, na: J.nestAt || '' }; },
  load(M) {
    const s = M && M.journal; J.list = []; J.seen = {}; J.seq = 0; J.readN = 0;
    if (s && typeof s === 'object' && s.v === J_V) {
      if (Array.isArray(s.e)) for (const x of s.e.slice(-J_MAX)) { if (!Array.isArray(x) || !Number.isFinite(x[0]) || typeof x[3] !== 'string' || !jClean(x[3])) continue;
        J.list.push({ t: x[0], h: Number.isFinite(x[1]) ? clamp(x[1]) : 0.5, i: J_ICONS.has(x[2]) ? x[2] : 'note', s: jClean(x[3]), k: typeof x[4] === 'string' ? x[4].slice(0, 40) : '', n: Number.isFinite(x[5]) ? x[5] : 0 }); }
      if (s.seen && typeof s.seen === 'object' && !Array.isArray(s.seen)) for (const k of Object.keys(s.seen).slice(0, 400)) if (k.length < 60) J.seen[k] = 1;
      J.seq = Math.max(Number.isFinite(s.seq) ? s.seq : 0, ...J.list.map(e => e.n)); if (Number.isFinite(s.r)) J.readN = Math.min(s.r, J.seq);
      if (s.na === 'the oak' || s.na === 'the walnut') J.nestAt = s.na;
      if (s.day && typeof s.day.key === 'string' && s.day.n && typeof s.day.n === 'object') { J.day = { key: s.day.key.slice(0, 12), n: {} }; for (const k in s.day.n) if (Number.isFinite(s.day.n[k])) J.day.n[k.slice(0, 40)] = s.day.n[k]; }
    }
    J.ready = true; J.lastIn = Date.now(); J.snap = jTallies(); J.snapAt = Date.now();
    // the first page; or, back after a while, a note of how long the book was closed
    const away = M && Number.isFinite(M.lastSeen) && M.sessions > 1 ? (Date.now() - M.lastSeen) / 1000 : 0;
    if (!J.list.length && jFirst('open')) jWrite({ k: 'open', pri: 3, first: 'open', icon: 'jay', text: 'A new journal. A blue jay and his mate live in the old walnut; a red squirrel keeps its den in the trunk. We shall see what happens.' });
    else if (away > 30 * 60 && J.list.length) jWrite({ k: 'away', pri: 3, icon: W.night > 0.5 ? 'moon' : 'sun', text: jAwaySummary(away, false) });
    jUiInit();
  },
  update(dt) {
    if (!J.ready) return;
    J.tok = Math.min(2.5, J.tok + dt / 360); /* (about ten everyday entries an hour at most) */
    J.pollT -= dt; if (J.pollT <= 0) { J.pollT = 1; try { jPoll(); } catch (err) { if (!J.err) { J.err = 1; console.error(err); } } }
    const now = performance.now(); if (now - J.uiT > 400) { J.uiT = now; jUiTick(); }
    if (window.__az && !window.__az.Journal) window.__az.Journal = Journal;
  },
  dump() { return J.list.map(e => jDate(e.t) + ' | ' + jWhen(e.h) + ' | ' + e.i + ' | ' + e.s); },
  open() { jOpen(); }, close() { jClose(); }, get J() { return J; }, add: (k, d) => journal(k, d), hear: t => jHear(t), /* (for testing) */
};
window.__journal = Journal;

// ---- the book on screen ----
// a ribbon bookmark out from under the frame's right band (the sound ribbon's twin, on the other side), with a small
// paper notebook on it and a dot when there is something new; it opens a page of the journal over the scene
function jPlaceBtn() {
  const el = J.el.btn; if (!el || !View.sw) return; const v = View, { u, t, ah } = bookMetrics(), i = t * 3, r = clamp(u * 0.09, 24, 60) + i * 0.4;
  const sr = SAFE.r, sb = SAFE.b;
  const foot = v.sh - Math.max(i, sb) - r - 6, hi = i + ah + r + 12;
  el.style.top = Math.round(Math.max(hi, foot - 50)) + 'px'; el.style.right = Math.round(Math.max(i, sr)) + 'px';
}
function jIcon(name) {
  if (J.icons[name]) return J.icons[name];
  const css = 40, d = 3, c = makeCanvas(css * d, css * d), g = c.getContext('2d');
  g.setTransform(d, 0, 0, d, css / 2 * d, css / 2 * d);
  g.save(); g.shadowColor = 'rgba(104,64,88,0.2)'; g.shadowBlur = 0; g.shadowOffsetX = 1.2 * d; g.shadowOffsetY = 2 * d; g.fillStyle = '#fbe1da'; g.beginPath(); g.arc(0, 0, 17.5, 0, TAU); g.fill(); g.restore();
  g.save();
  if (name === 'owl' || name === 'juv' || name === 'mate') { const B = typeof tabBox === 'function' ? tabBox(name) : { cx: 0, cy: 0, w: 24, h: 24 }, k = Math.min(1.4, 25 / B.h, 28 / B.w); g.scale(k, k); g.translate(-B.cx, -B.cy); g.shadowColor = 'rgba(90,58,100,0.26)'; g.shadowOffsetX = 0.6 * d; g.shadowOffsetY = 1.2 * d; drawTabHead(g, name); }
  else if (VSPEC[name]) { g.scale(1.15, 1.15); jVisHead(g, name, d); }
  else { g.scale(1.12, 1.12); thIcon(g, TH_ICONS.includes(name) ? name : 'note', false, d * 1.12); }
  g.restore();
  return J.icons[name] = c.toDataURL();
}
// the small visitors' heads, as the tabs show the jays': a few flat shapes in their own colours
function jVisHead(g, kind, d) {
  const C = VSPEC[kind].col, P = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
  g.shadowColor = 'rgba(90,58,100,0.26)'; g.shadowOffsetX = 0.5 * d; g.shadowOffsetY = 1 * d;
  if (kind === 'goldcap') { P(C.body, () => g.arc(-1, 1, 9, 0, TAU)); g.shadowColor = 'transparent'; P(C.cap, () => { g.arc(-1, 1, 9, PI * 1.06, PI * 1.86); g.closePath(); }); P(C.bill, () => { g.moveTo(7, -1.5); g.lineTo(12.5, 1); g.lineTo(7, 3); }); P(C.eye, () => g.arc(2.6, 0, 1.5, 0, TAU)); P(C.belly, () => g.ellipse(1, 6, 5, 2.8, 0, 0, TAU)); }
  else if (kind === 'emberwren') { P(C.head, () => g.arc(-1, 1, 9, 0, TAU)); g.shadowColor = 'transparent'; P(C.belly, () => g.ellipse(1.5, 6.2, 5.5, 3, 0, 0, TAU)); P(C.ring, () => g.arc(2.6, -0.4, 2.6, 0, TAU)); P(C.eye, () => g.arc(2.6, -0.4, 1.4, 0, TAU)); P(C.bill, () => { g.moveTo(7.4, -1); g.lineTo(13, 0.6); g.lineTo(7.4, 2.2); }); }
  else { P(C.body, () => g.arc(-1, 1, 9, 0, TAU)); g.shadowColor = 'transparent'; P(C.sheen, () => g.ellipse(-4, -3, 4, 2.4, -0.5, 0, TAU)); P(C.vent, () => g.ellipse(2, 7, 3.4, 1.8, 0, 0, TAU)); P('#f4e7e4', () => g.arc(2.8, -0.6, 2.2, 0, TAU)); P(C.eye, () => g.arc(2.8, -0.6, 1.4, 0, TAU)); P('#3a3d47', () => { g.moveTo(7.4, -0.8); g.lineTo(11.6, 0.6); g.lineTo(7.4, 2); }); }
}
function jUiInit() {
  const btn = document.getElementById('jbtn'), book = document.getElementById('jbook'); if (!btn || !book || J.el.btn) return;
  J.el = { btn, book, page: document.getElementById('jpage'), list: book.querySelector('.jscroll'), dot: btn.querySelector('.jdot') };
  const op = e => { e.preventDefault(); e.stopPropagation(); J.kb = e.type === 'keydown'; J.open ? jClose() : jOpen(); };
  btn.addEventListener('click', op); btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') op(e); });
  for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend', 'wheel']) { btn.addEventListener(ev, e => e.stopPropagation(), { passive: true }); J.el.page.addEventListener(ev, e => e.stopPropagation(), { passive: true }); }
  book.addEventListener('click', e => { if (e.target === book) jClose(); });
  book.querySelector('.jclose').addEventListener('click', e => { e.preventDefault(); jClose(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && J.open) { e.preventDefault(); jClose(); } });
  for (const ev of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(ev, jInput, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) J.hidAt = Date.now(); else if (J.hidAt) { J.hidMs += Date.now() - J.hidAt; J.hidAt = 0; } });
  window.addEventListener('resize', () => requestAnimationFrame(jPlaceBtn));
  jPlaceBtn();
}
function jUiTick() {
  const el = J.el; if (!el.btn) return;
  let show = false; try { show = started && introGone; } catch (e) { }
  el.btn.classList.toggle('on', show); if (show && !J.placed) { J.placed = 1; jPlaceBtn(); }
  const unread = J.list.some(e => e.n > J.readN && e.k !== 'open');
  el.dot.classList.toggle('on', unread && !J.open);
}
function jUiAdded() {
  const el = J.el; if (J.open) { jRender(); J.readN = J.seq; return; }
  if (el.btn && !matchMedia('(prefers-reduced-motion:reduce)').matches) { el.btn.classList.remove('nudge'); void el.btn.offsetWidth; el.btn.classList.add('nudge'); }
}
function jRender() {
  const box = J.el.list; if (!box) return; box.textContent = '';
  if (!J.list.length) { const p = document.createElement('p'); p.className = 'jempty'; p.textContent = 'Nothing written yet. Watch the meadow: what happens there will be set down here.'; box.appendChild(p); return; }
  let day = null, ul = null, fresh = 0;
  for (let n = J.list.length - 1; n >= 0; n--) { const e = J.list[n], dk = jDayKey(e.t);
    if (dk !== day) { day = dk; const h = document.createElement('h3'); h.className = 'jday'; const s = document.createElement('span'); s.textContent = jDate(e.t); h.appendChild(s); box.appendChild(h); ul = document.createElement('ul'); box.appendChild(ul); }
    const li = document.createElement('li'); if (e.n > J.readN && e.k !== 'open' && fresh++ < 5) li.className = 'new'; /* (a few marked new, not a whole page of them) */
    const img = document.createElement('img'); img.alt = ''; img.src = jIcon(e.i); img.width = img.height = 40;
    const tx = document.createElement('div'), w = document.createElement('span'), p = document.createElement('p');
    w.className = 'jwhen'; w.textContent = jWhen(e.h); p.textContent = e.s; tx.appendChild(w); tx.appendChild(p); li.appendChild(img); li.appendChild(tx); ul.appendChild(li); }
}
function jOpen() {
  const el = J.el; if (!el.book || J.open) return; J.open = true; jRender(); el.list.scrollTop = 0;
  el.book.style.display = 'block'; void el.book.offsetWidth; el.book.classList.add('on'); el.btn.setAttribute('aria-expanded', 'true');
  J.readN = J.seq; el.dot.classList.remove('on');
  J.focus = document.activeElement; const kb = J.kb; setTimeout(() => { try { (kb ? el.book.querySelector('.jclose') : el.list).focus({ preventScroll: true }); } catch (e) { } }, 30);
}
function jClose() {
  const el = J.el; if (!el.book || !J.open) return; J.open = false; el.book.classList.remove('on'); el.btn.setAttribute('aria-expanded', 'false');
  setTimeout(() => { if (!J.open) el.book.style.display = 'none'; }, 260);
  try { if (J.focus && J.focus.focus) J.focus.focus({ preventScroll: true }); } catch (e) { }
}
