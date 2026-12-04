"use strict";

/* ================= PRESETS ================= */
window.QRIFY_PRESETS = [
  { id: "pop", name: "POP SIGNAL", tag: "Playful", desc: "LOUD / PLAYFUL / BOLD", fg: "#15151F", bg: "#D7FF3A", fg2: "#FF7A59", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "square", eye: "square", cornerDot: "square", frame: "scan", round: 0 },
  { id: "dream", name: "SOFT DREAM", tag: "Soft", desc: "WARM / SOFT / FRIENDLY", fg: "#3D2B1F", bg: "#FBF6F0", fg2: "#FF7A59", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "rounded", eye: "extra-rounded", cornerDot: "dot", frame: "bubble", round: 0.42 },
  { id: "mono", name: "MONO OBJECT", tag: "Minimal", desc: "MINIMAL / CLEAN / SHARP", fg: "#15151F", bg: "#F4ECE1", fg2: "#FF7A59", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "classy", eye: "square", cornerDot: "square", frame: "none", round: 0 },
  { id: "acid", name: "ACID GREEN", tag: "Fresh", desc: "FRESH / BRIGHT / ODD", fg: "#15151F", bg: "#D7FF3A", fg2: "#FF7A59", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "extra-rounded", eye: "dot", cornerDot: "dot", frame: "label", round: 0 },
  { id: "ink", name: "NIGHT INK", tag: "Dark", desc: "DARK / CALM / PREMIUM", fg: "#F8E8B7", bg: "#15151F", fg2: "#D7FF3A", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "extra-rounded", eye: "extra-rounded", cornerDot: "dot", frame: "bubble", round: 0 },
  { id: "clay", name: "CLAY SAGE", tag: "Earthy", desc: "EARTHY / QUIET / NATURAL", fg: "#493A27", bg: "#E9EFE3", fg2: "#D7FF3A", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "classy", eye: "dot", cornerDot: "dot", frame: "none", round: 0 },
  { id: "sunset", name: "SUNSET CLAY", tag: "Warm", desc: "WARM / BOLD / RETRO", fg: "#7A2E1B", bg: "#FBF6F0", fg2: "#FF7A59", bg2: "#D7FF3A", fgGradient: false, bgGradient: false, dot: "rounded", eye: "extra-rounded", cornerDot: "dot", frame: "scan", round: 0 },
  { id: "ocean", name: "OCEAN BLUE", tag: "Cool", desc: "COOL / CLEAN / TRUST", fg: "#123A5C", bg: "#EEF7FF", fg2: "#FF7A59", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "dots", eye: "dot", cornerDot: "dot", frame: "none", round: 0 },
  { id: "berry", name: "BERRY POP", tag: "Vivid", desc: "VIVID / CUTE / LIVELY", fg: "#5A1A3A", bg: "#FBF6F0", fg2: "#D7FF3A", bg2: "#FF7A59", fgGradient: false, bgGradient: false, dot: "classy-rounded", eye: "extra-rounded", cornerDot: "dot", frame: "label", round: 0 },
  { id: "forest", name: "FOREST GREEN", tag: "Natural", desc: "NATURAL / FRESH / CALM", fg: "#1F3A2A", bg: "#F1F7EF", fg2: "#FF7A59", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "square", eye: "square", cornerDot: "square", frame: "bubble", round: 0 },
  { id: "coral", name: "CORAL POP", tag: "Bold", desc: "BRIGHT / WARM / LOUD", fg: "#8F1D09", bg: "#FFE3DA", fg2: "#D7FF3A", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "dots", eye: "extra-rounded", cornerDot: "dot", frame: "scan", round: 0 },
  { id: "lagoon", name: "LAGOON", tag: "Calm", desc: "OCEAN / CLEAN / QUIET", fg: "#0F3D3E", bg: "#E6FFFB", fg2: "#FF7A59", bg2: "#CCB8FF", fgGradient: false, bgGradient: false, dot: "rounded", eye: "dot", cornerDot: "dot", frame: "none", round: 0.42 }
];
window.QRIFY_PRESET_MAP = Object.fromEntries(window.QRIFY_PRESETS.map((p) => [p.id, p]));

