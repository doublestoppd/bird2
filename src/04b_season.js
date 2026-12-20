// ---------- the seasons: the meadow keeps the player's own calendar ----------
// The season comes from the real date (and the player's hemisphere, guessed from their time zone), so in December it
// is winter in Europe and North America and summer in Australia. It moves on slowly: each season has a settled middle
// and blends into the next over a few weeks, so the meadow turns rather than flips.
//   SEASON.p        position in the year: 0 midwinter, 1 midspring, 2 midsummer, 3 midautumn (wraps at 4)
//   SEASON.w        weights { winter, spring, summer, autumn }, summing to 1 (mostly one of them is 1)
//   SEASON.name     the strongest season
//   SEASON.at(n)    the weight of season n (a name)
//   SEASON.on(fn)   call fn() whenever the weights change enough to redraw the scenery (and once at boot)
// For testing: ?winter ?spring ?summer ?autumn pin a season; ?season=2.5 pins a position (late summer into autumn).
// Day length follows the season too: the real clock is warped so the player's actual sunrise and sunset (roughly, for a
// mid latitude) fall on the meadow's dawn and dusk. On a December afternoon it is dark by five, as it is outside.
const SEASON_N = ['winter', 'spring', 'summer', 'autumn'];
const SEASON = {
  p: 2, w: { winter: 0, spring: 0, summer: 1, autumn: 0 }, name: 'summer', south: false, pinned: false, key: '', fns: [],
  at(n) { return this.w[n] || 0; },
  on(fn) { this.fns.push(fn); },
  // the hemisphere: daylight saving in January means the south; with no saving, the time zone's name decides
  hemisphere() {
    try { const y = new Date().getFullYear(), j = new Date(y, 0, 1).getTimezoneOffset(), u = new Date(y, 6, 1).getTimezoneOffset();
      if (j !== u) return j < u; /* (an offset is minutes *behind* UTC: a smaller one in January is summer time then) */
      const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '');
      return /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Fiji|Noumea|Tongatapu|Apia|Efate)|^America\/(Sao_Paulo|Argentina|Buenos_Aires|Santiago|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas)|^Africa\/(Johannesburg|Maputo|Harare|Windhoek|Lusaka|Gaborone|Maseru|Mbabane|Blantyre)|^Indian\/(Mauritius|Reunion|Antananarivo)/.test(tz);
    } catch (e) { return false; }
  },
  // where in the year a date falls (0 midwinter ... 3 midautumn), in the player's hemisphere
  posOf(d) { const y0 = new Date(d.getFullYear(), 0, 1), doy = (d - y0) / 864e5; /* mid January is midwinter in the north */
    let p = ((doy - 15) / 365.25) * 4; if (this.south) p += 2; return ((p % 4) + 4) % 4; },
  // weights: each season holds for most of its three months, then blends smoothly into the next across the boundary
  weigh(p) { const w = { winter: 0, spring: 0, summer: 0, autumn: 0 }, i = Math.floor(p) % 4, f = p - Math.floor(p), u = smoothstep(0.36, 0.64, f); /* (the switch sits on the boundary, 1 Dec, 1 Mar, ..., blended over about three weeks) */
    w[SEASON_N[i]] += 1 - u; w[SEASON_N[(i + 1) % 4]] += u; return w; },
  set(p) { this.p = ((p % 4) + 4) % 4; this.w = this.weigh(this.p); let best = 'winter'; for (const n of SEASON_N) if (this.w[n] > this.w[best]) best = n; this.name = best;
    const key = SEASON_N.map(n => Math.round(this.w[n] * 20)).join(','); /* redraw only on a visible step (5%) */
    if (key !== this.key) { this.key = key; for (const fn of this.fns) try { fn(this); } catch (e) { console.error(e); } } },
  init() {
    this.south = this.hemisphere();
    const pin = SEASON_N.indexOf(SEASON_N.find(n => SEARCH.has(n)));
    if (pin >= 0) { this.pinned = true; this.p = pin; }
    else if (SEARCH.has('season')) { this.pinned = true; this.p = parseFloat(SEARCH.get('season')) || 0; }
    else this.p = this.posOf(new Date());
    this.key = ''; this.set(this.p);
  },
  update() { if (!this.pinned) this.set(this.posOf(new Date())); },
  // the player's day: hours of daylight and the clock time of solar noon, for a mid latitude (about 45°)
  daylight(d = new Date()) {
    const y0 = new Date(d.getFullYear(), 0, 1), doy = (d - y0) / 864e5, k = Math.cos(TAU * (doy - 172) / 365.25) * (this.south ? -1 : 1);
    const len = 12 + 3.2 * k; /* 8.8 h at midwinter, 15.2 h at midsummer */
    let dst = 0; try { const y = d.getFullYear(), std = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset()); dst = (std - d.getTimezoneOffset()) / 60; } catch (e) { }
    const noon = 12.2 + dst; return { rise: noon - len / 2, set: noon + len / 2, noon };
  },
  // warp a real time of day (0..1) so the real sunrise lands on the meadow's dawn (0.235) and sunset on its dusk (0.795)
  warp(T, d) {
    const L = this.daylight(d), r = L.rise / 24, s = L.set / 24, n = L.noon / 24, R = 0.235, S = 0.795, N = 0.5;
    if (T < r) return T / r * R;
    if (T < n) return R + (T - r) / (n - r) * (N - R);
    if (T < s) return N + (T - n) / (s - n) * (S - N);
    return S + (T - s) / (1 - s) * (1 - S);
  },
};
