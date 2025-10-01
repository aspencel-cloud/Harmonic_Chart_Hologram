export const WAVE_RULES: Record<number, {
  baseHue: number;
  shape: 'sphere' | 'icosa' | 'dodeca' | 'tetra' | 'torus';
  motion: 'pulse' | 'swirl' | 'spiral' | 'edgeflip' | 'breath';
  orbitJitter: number;
  chord: string[];
}> = {
  1: { baseHue: 20,  shape: 'tetra',  motion: 'pulse',    orbitJitter: 0.010, chord: ['C','E','G'] },
  2: { baseHue: 300, shape: 'torus',  motion: 'swirl',    orbitJitter: 0.015, chord: ['D','F','A'] },
  3: { baseHue: 190, shape: 'icosa',  motion: 'spiral',   orbitJitter: 0.018, chord: ['E','G','B'] },
  4: { baseHue: 50,  shape: 'dodeca', motion: 'breath',   orbitJitter: 0.014, chord: ['F','A','C'] },
  5: { baseHue: 0,   shape: 'tetra',  motion: 'edgeflip', orbitJitter: 0.022, chord: ['G','B','D'] },
  6: { baseHue: 230, shape: 'torus',  motion: 'spiral',   orbitJitter: 0.012, chord: ['A','C','E'] },
  7: { baseHue: 140, shape: 'icosa',  motion: 'breath',   orbitJitter: 0.013, chord: ['B','D','F'] },
  8: { baseHue: 270, shape: 'dodeca', motion: 'swirl',    orbitJitter: 0.011, chord: ['C','F','G'] },
  9: { baseHue: 320, shape: 'torus',  motion: 'pulse',    orbitJitter: 0.017, chord: ['D','G','A'] },
  10:{ baseHue: 90,  shape: 'icosa',  motion: 'spiral',   orbitJitter: 0.016, chord: ['E','A','B'] },
};

export const DECAN_RULES: Record<string, {
  tempo: number;
  ease: 'linear'|'inOut'|'soft';
  shader: 'bloom'|'glint'|'grain'|'prism';
}> = {
  'Aries I':   { tempo: 1.10, ease: 'linear', shader: 'glint' },
  'Aries II':  { tempo: 1.00, ease: 'linear', shader: 'bloom' },
  'Aries III': { tempo: 0.95, ease: 'soft',   shader: 'grain' },
  'Leo I':     { tempo: 0.95, ease: 'soft',   shader: 'bloom' },
  'Leo II':    { tempo: 0.85, ease: 'inOut',  shader: 'prism' },
  'Leo III':   { tempo: 0.90, ease: 'inOut',  shader: 'glint' },
  // add the rest as you go
};

export const PLANET_RULES: Record<string, {
  radius: number;
  glow: number;
  behavior: Array<'burst'|'gravity'|'breath'|'lattice'|'attract'>;
}> = {
  Sun:    { radius: 0.23, glow: 1.0, behavior: ['breath','gravity'] },
  Moon:   { radius: 0.18, glow: 0.8, behavior: ['breath'] },
  Mercury:{ radius: 0.12, glow: 0.6, behavior: ['attract'] },
  Venus:  { radius: 0.16, glow: 0.9, behavior: ['attract','breath'] },
  Mars:   { radius: 0.15, glow: 0.8, behavior: ['burst'] },
  Jupiter:{ radius: 0.22, glow: 0.8, behavior: ['gravity'] },
  Saturn: { radius: 0.20, glow: 0.7, behavior: ['lattice'] },
  Uranus: { radius: 0.18, glow: 0.7, behavior: ['burst'] },
  Neptune:{ radius: 0.18, glow: 0.7, behavior: ['breath'] },
  Pluto:  { radius: 0.12, glow: 0.7, behavior: ['burst'] },
};

export const SIGN_INDEX: Record<string, number> = {
  Aries:0, Taurus:1, Gemini:2, Cancer:3, Leo:4, Virgo:5, Libra:6, Scorpio:7, Sagittarius:8, Capricorn:9, Aquarius:10, Pisces:11
};

export function degreeToPitch(deg: number): number {
  return 220 * Math.pow(2, (deg % 30) / 30);
}
export const PLANET_GLYPH: Record<string, string> = {
  Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂",
  Jupiter: "♃", Saturn: "♄", Uranus: "♅", Neptune: "♆", Pluto: "♇",
  Node: "☊", "North Node": "☊", "South Node": "☋"
};

export const SIGN_GLYPH: Record<string, string> = {
  Aries:"♈", Taurus:"♉", Gemini:"♊", Cancer:"♋", Leo:"♌", Virgo:"♍",
  Libra:"♎", Scorpio:"♏", Sagittarius:"♐", Capricorn:"♑", Aquarius:"♒", Pisces:"♓"
};
// === Planet archetypal colors (tweak to taste)
export const PLANET_COLOR: Record<string, string> = {
  Sun: "#E6B800",       // gold
  Moon: "#CFCFD6",      // silver
  Mercury: "#8BB7FF",   // quicksilver blue
  Venus: "#4FA3FF",     // azure
  Mars: "#FF4D4D",      // red
  Jupiter: "#C48FFF",   // royal violet
  Saturn: "#AFAFAF",    // lead/pewter
  Uranus: "#6FE0FF",    // electric cyan
  Neptune: "#8CC6FF",   // oceanic blue
  Pluto: "#FF7AB3",     // magenta-rose
  Node: "#FFFFFF"
};

// === Wave palette (replace with your custom colors from last night)
export const WAVE_COLORS: Record<number, string> = {
  1: "#8B0000", // darkred
  2: "#FFB347", // apricot
  3: "#9ACD32", // yellowgreen
  4: "#8A2BE2", // blueviolet
  5: "#808080", // mid gray (black/white gradient avg)
  6: "#5DADE2", // light steel blue
  7: "#FF69B4", // hotpink
  8: "#ADD8E6", // light blue (avg of white→light-blue)
  9: "#B8860B", // dark goldenrod
  10:"#9B59B6", // pleasant purple for rainbow stand-in
};
