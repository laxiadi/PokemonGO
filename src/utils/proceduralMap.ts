export interface MapFeatureData {
  originLat: number;
  originLng: number;
  source: 'osm' | 'procedural';
  roads: { points: [number, number][]; width: number; isMajor: boolean }[];
  paths: { points: [number, number][] }[];
  buildings: { polygon: [number, number][]; height: number }[];
  parks: { polygon: [number, number][] }[];
  waters: { polygon: [number, number][] }[];
}

/** Client-side terrain used when the OSM map-features server is unavailable. */
export function buildProceduralFallback(oLat: number, oLng: number): MapFeatureData {
  const seed = Math.abs(Math.round(oLat * 1000) * 31 + Math.round(oLng * 1000) * 17);
  const angleOff = ((seed % 36) - 18) * (Math.PI / 180);
  const rot = (x: number, z: number): [number, number] => [
    Number((x * Math.cos(angleOff) - z * Math.sin(angleOff)).toFixed(2)),
    Number((x * Math.sin(angleOff) + z * Math.cos(angleOff)).toFixed(2)),
  ];

  const roads: MapFeatureData['roads'] = [
    { points: [-240, -140, -60, 15, 95, 190, 260].map((v, i) => rot(v, Math.sin(i * 0.6) * 28 - 18)), width: 10, isMajor: true },
    { points: [-240, -120, -25, 45, 130, 230].map((v, i) => rot(Math.cos(i * 0.5) * 22 + 22, v)), width: 9.5, isMajor: true },
    { points: [-220, -110, 0, 110, 220].map((v) => rot(v, -108)), width: 7.5, isMajor: false },
    { points: [-220, -110, 0, 110, 220].map((v) => rot(v, 96)), width: 7.5, isMajor: false },
    { points: [-200, -90, 10, 110, 210].map((v) => rot(-102, v)), width: 7, isMajor: false },
    { points: [-200, -90, 10, 110, 210].map((v) => rot(118, v)), width: 7, isMajor: false },
  ];

  const paths: MapFeatureData['paths'] = [
    { points: [rot(-65, -75), rot(-32, -45), rot(-15, -18), rot(12, 18), rot(48, 52)] },
    { points: [rot(35, -82), rot(65, -48), rot(88, -12), rot(76, 38)] },
  ];

  const parks: MapFeatureData['parks'] = [
    { polygon: [rot(-95, -95), rot(-22, -95), rot(-15, -30), rot(-88, -28)] },
    { polygon: [rot(38, 26), rot(108, 22), rot(112, 86), rot(34, 88)] },
    { polygon: [rot(-175, 25), rot(-112, 20), rot(-110, 88), rot(-175, 85)] },
  ];

  const waters: MapFeatureData['waters'] = [
    {
      polygon: [rot(48, -88), rot(92, -92), rot(106, -54), rot(85, -34), rot(45, -45)],
    },
  ];

  const buildings: MapFeatureData['buildings'] = [];
  const blocks: [number, number, number, number, number][] = [
    [-68, 42, 22, 18, 12],
    [-36, 46, 18, 24, 16],
    [-74, 72, 26, 16, 10],
    [48, -12, 20, 18, 14],
    [78, -6, 22, 16, 19],
    [-140, -68, 24, 22, 14],
    [-136, -34, 20, 18, 11],
    [136, -64, 24, 20, 15],
    [142, 36, 22, 26, 18],
    [-55, -142, 28, 18, 13],
    [25, -140, 24, 20, 17],
    [12, 125, 26, 18, 12],
    [-48, 128, 22, 20, 15],
  ];
  for (const [cx, cz, w, d, h] of blocks) {
    buildings.push({
      height: h,
      polygon: [
        rot(cx - w / 2, cz - d / 2),
        rot(cx + w / 2, cz - d / 2),
        rot(cx + w / 2, cz + d / 2),
        rot(cx - w / 2, cz + d / 2),
      ],
    });
  }

  return { originLat: oLat, originLng: oLng, source: 'procedural', roads, paths, buildings, parks, waters };
}
