// Estimating rules, not pressure ratings or production machining dimensions.
// Lengths are mm, ratios are dimensionless, densities are g/cm³.
export const shop = {
  wall: 2.5, blockStep: 1, hexLengthRatio: 0.6,
  hexAF: [12,14,17,19,22,24,27,30,32,36,41,46,50,55,60,65,70,75,80,90,100],
  engagementRatio: { Male: 0.65, Swivel: 0.75, Female: 0.8 }, minTurns: 5,
  collarRatio: 0.14, neckPitches: 1.5, neckRatio: 0.92, boreRatio: 0.58,
  drillRatio: 0.95, ferruleLengthRatio: 0.22, minCollar: 2,
  // Series numbers denote tube OD. Estimate outer ferrule clearance by radial build.
  ferruleBuild: { LL: 1, L: 1.5, S: 2.5 },
  // Included angles and axial machining allowances. Zero angle denotes a flat face.
  seats: {
    "BSP Degree": {angle:60, allowance:2},
    "UNF Degree": {angle:74, allowance:2.5},
    "Ferrule Degree": {angle:48, allowance:3},
    "O'Ring Face Groove": {angle:0, allowance:3},
    "No Degree (Only Chamfer)": {angle:0, allowance:0.75},
  },
  // Face features scaled to the annular land on each side of the opening.
  grooveLandFraction: 0.35, grooveDepthMax: 1.5, chamferMax: 0.75,
  seatMouthGrowth: 6, seatWall: 2.5, maxSeatFraction: 0.6,
  defaultDensity: 7.85,
};
