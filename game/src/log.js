// STELLAR DRIFT — the Discovery Log: every scan writes one procedural field report.
// Each entry is built from the site's own rolled facts (kind, temperature, moons,
// surface feature), so two planets never read the same, and the log is the game's
// memory: the dossier at the end is just these entries, collected.
import { pick } from './random.js';

const KIND_LINES = {
  desert: [
    'Dune seas stretch to every horizon. Wind-carved arches, no water, no mercy.',
    'Surface reads as baked silicate. Ancient riverbeds, dry for a billion years.',
    'Glass dunes catch the starlight and throw it back in long amber bands.',
  ],
  ocean: [
    'One ocean, no continents. Storm cells the size of moons roll the surface.',
    'Deep water, warm currents, and something large moving below the thermocline.',
    'Salt spray in the upper air. The sea glows faintly where the currents turn.',
  ],
  volcanic: [
    'Lava lakes breathe under a sulphur sky. The ground is younger than we are.',
    'Eruptions on a ten-minute cycle. Ash falls like grey snow on the lander.',
    'Magma tubes run for kilometres. The crust here is a thin rumour.',
  ],
  ice: [
    'A frozen ocean under a cracked shell. Geysers vent nitrogen into the dark.',
    'Ice cliffs a kilometre high, blue as deep water, silent as a held breath.',
    'Subglacial sea detected. Warm vents on the floor — chemistry worth a return.',
  ],
  asteroid: [
    'A rubble pile held together by habit. Rich ore veins, poor manners.',
    'Tumbled rock, old impacts, fresh fractures. The belt keeps its secrets.',
    'Metal-rich fragments, some older than the star they orbit.',
  ],
  anomaly: [
    'Readings refuse to agree with each other. The instruments are not broken.',
    'Something here bends the local field. Cause unknown. Recommend a second pass.',
    'A signal with no source, repeating on a prime-number cadence. Logged, not solved.',
  ],
};

const VERDICTS = [
  'Worth a colony beacon.',
  'Worth a return survey.',
  'Flag for the cartography guild.',
  'Log it and move on — the sector is wide.',
  'Mark it amber: valuable, not safe.',
  'Mark it green: safe harbour, thin pickings.',
];

/** One log entry for a freshly scanned site. `seed` keeps the wording stable. */
export function buildLogEntry(site, seed) {
  // A tiny per-site RNG so the entry depends only on the site, not on scan order.
  let a = (seed ^ (site.x * 31 + site.y * 17 + site.name.length * 7)) >>> 0;
  const rng = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const lines = KIND_LINES[site.kind] || KIND_LINES.anomaly;
  const body = pick(rng, lines);
  const verdict = pick(rng, VERDICTS);
  const moons = site.moons === 0 ? 'no moons' : `${site.moons} moon${site.moons > 1 ? 's' : ''}`;
  const temp = site.temp >= 0 ? `+${site.temp}°C` : `${site.temp}°C`;
  return {
    site: site.name,
    kind: site.kind,
    text: `${site.name} — ${site.feature}. ${body} Surface ${temp}, ${moons}. ${verdict}`,
    anomaly: site.anomaly,
  };
}
