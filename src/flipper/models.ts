import * as THREE from 'three';
import {
  createBrushedMetalRoughnessTexture,
  createBumperCapTexture,
  createJackpotDiscTexture,
  createMarqueeTexture,
  createPlayfieldTextures,
  createGoalNetTexture,
  createSoccerGoalSignTexture,
  createSoccerPitchTexture,
  createSynthUnitTexture,
} from './textures';

export const WORLD_SCALE = 0.04;
export const TABLE_W = 330 * WORLD_SCALE; // 13.2
export const TABLE_L = 400 * WORLD_SCALE; // 16.0

export function lxToX(lx: number): number {
  return (lx - 165) * WORLD_SCALE;
}

export function lyToZ(ly: number): number {
  return (ly - 200) * WORLD_SCALE;
}

export interface BumperRig {
  group: THREE.Group;
  capMesh: THREE.Mesh;
  skirtMat: THREE.MeshStandardMaterial;
  baseScale: number;
  light: THREE.PointLight;
}

export interface ObstacleRig {
  group: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  capMesh: THREE.Mesh;
}

export interface FlipperRig {
  pivot: THREE.Group;
  rubberMat: THREE.MeshStandardMaterial;
}

export interface LeoRig {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  screenMat: THREE.MeshStandardMaterial;
}

export interface JackpotRig {
  group: THREE.Group;
  dashedRing: THREE.Mesh;
  innerRingMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
  arrowGroup: THREE.Group;
}

export interface BackboxRig {
  gear: THREE.Group;
  chipLight: THREE.MeshStandardMaterial;
  bulbMats: THREE.MeshStandardMaterial[];
  statusLight: THREE.PointLight;
}

export interface SpringRig {
  coil: THREE.Mesh;
  cap: THREE.Group;
}

export function buildCabinetAndBackbox(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): {
  group: THREE.Group;
  backbox: BackboxRig;
  glassMesh: THREE.Mesh;
  badgeMesh: THREE.Mesh;
} {
  const root = new THREE.Group();
  const brushedRough = createBrushedMetalRoughnessTexture();
  const pfTex = createPlayfieldTextures(maxAnisotropy);

  // Playfield bed surface
  const bedGeo = new THREE.BoxGeometry(TABLE_W, 0.5, TABLE_L);
  const bedMat = new THREE.MeshPhysicalMaterial({
    map: pfTex.map,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: pfTex.emissiveMap,
    emissiveIntensity: 0.24,
    roughnessMap: pfTex.roughnessMap,
    roughness: 0.36,
    metalness: 0.16,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });
  const bed = new THREE.Mesh(bedGeo, bedMat);
  bed.position.set(0, -0.25, 0);
  bed.receiveShadow = true;
  root.add(bed);

  // Dark satin lacquer structural base skirt
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x0b0618,
    roughness: 0.55,
    metalness: 0.35,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.94,
    roughness: 0.18,
    roughnessMap: brushedRough,
    clearcoat: 0.4,
    anisotropy: 0.65,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x16112b,
    metalness: 0.78,
    roughness: 0.38,
  });
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xe11d48,
    emissiveIntensity: 0.78,
    roughness: 0.28,
    metalness: 0.2,
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.78,
    roughness: 0.28,
    metalness: 0.2,
  });
  const neonVioletMat = new THREE.MeshStandardMaterial({
    color: 0x8b5cf6,
    emissive: 0x8b5cf6,
    emissiveIntensity: 0.75,
    roughness: 0.32,
    metalness: 0.2,
  });
  const boneIvoryMat = new THREE.MeshStandardMaterial({
    color: 0xe7dec8,
    roughness: 0.52,
    metalness: 0.06,
  });
  const rubyDomeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  // Heavy lower chassis under playfield
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(TABLE_W + 1.4, 2.2, TABLE_L + 1.4),
    skirtMat
  );
  chassis.position.set(0, -1.62, 0.15);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  root.add(chassis);

  // Side walls with neon edge rails and brushed chrome top trim
  const sideLen = TABLE_L + 1.2;
  [-1, 1].forEach((side) => {
    const sx = side * (TABLE_W / 2 + 0.55);

    // Painted lacquer side panel
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.05, sideLen), darkMetalMat);
    wall.position.set(sx, 0.45, 0.05);
    wall.castShadow = true;
    wall.receiveShadow = true;
    root.add(wall);

    // Brushed chrome top handrail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, sideLen + 0.1), chromeMat);
    rail.position.set(sx, 1.54, 0.05);
    rail.castShadow = true;
    root.add(rail);

    // Glowing inner neon tube lining the playfield wall
    const innerTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, TABLE_L, 12),
      side < 0 ? neonPinkMat : neonCyanMat
    );
    innerTube.rotation.x = Math.PI / 2;
    innerTube.position.set(side * (TABLE_W / 2 - 0.08), 0.32, 0);
    root.add(innerTube);

    // Outer neon accent strip
    const outerStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.16, TABLE_L + 0.5),
      side < 0 ? neonCyanMat : neonPinkMat
    );
    outerStrip.position.set(side * (TABLE_W / 2 + 1.05), 0.88, 0.05);
    root.add(outerStrip);
  });

  // Instanced industrial hex bolts along left and right rails
  const boltGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.12, 6);
  const boltCount = 12;
  const bolts = new THREE.InstancedMesh(boltGeo, chromeMat, boltCount);
  const dummy = new THREE.Object3D();
  let bi = 0;
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 6; i++) {
      const z = -TABLE_L / 2 + 1.2 + i * 2.7;
      dummy.position.set(side * (TABLE_W / 2 + 0.55), 1.69, z);
      dummy.rotation.set(0, (i * 0.45) % Math.PI, 0);
      dummy.updateMatrix();
      bolts.setMatrixAt(bi++, dummy.matrix);
    }
  });
  bolts.instanceMatrix.needsUpdate = true;
  bolts.computeBoundingSphere();
  root.add(bolts);

  // Back top wall
  const topWall = new THREE.Mesh(
    new THREE.BoxGeometry(TABLE_W + 2.0, 2.05, 0.8),
    darkMetalMat
  );
  topWall.position.set(0, 0.45, -TABLE_L / 2 - 0.4);
  topWall.castShadow = true;
  root.add(topWall);

  // Curved top wireform arch over shooter lane so ball curves left visually
  const archPts = [
    new THREE.Vector3(lxToX(322), 0.42, lyToZ(96)),
    new THREE.Vector3(lxToX(318), 0.42, lyToZ(36)),
    new THREE.Vector3(lxToX(292), 0.42, lyToZ(12)),
    new THREE.Vector3(lxToX(244), 0.42, lyToZ(10)),
  ];
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archMesh = new THREE.Mesh(
    new THREE.TubeGeometry(archCurve, 24, 0.14, 10, false),
    chromeMat
  );
  archMesh.castShadow = true;
  root.add(archMesh);

  // Shooter lane inner divider wall (x = 282, y = 95..392)
  const divLen = (392 - 95) * WORLD_SCALE;
  const divWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.82, divLen),
    chromeMat
  );
  divWall.position.set(lxToX(282), 0.41, lyToZ((95 + 392) / 2));
  divWall.castShadow = true;
  root.add(divWall);

  const divGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.12, divLen + 0.08),
    neonCyanMat
  );
  divGlow.position.set(lxToX(282), 0.84, lyToZ((95 + 392) / 2));
  root.add(divGlow);

  // Top bevel rounded ruby end-cap on shooter divider
  const divCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.92, 16), rubyDomeMat);
  divCap.position.set(lxToX(282), 0.46, lyToZ(95));
  root.add(divCap);

  // Glossy Ruby-Red Dome Spot-Posts scattered along lanes & corners (signature mockup accent)
  const rubyPostCoords: [number, number][] = [
    [22, 146],
    [22, 266],
    [268, 188],
    [268, 264],
    [24, 34],
    [260, 34],
    [82, 290],
    [214, 290],
  ];
  const postStemGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.62, 12);
  const postDomeGeo = new THREE.SphereGeometry(0.26, 16, 16);
  rubyPostCoords.forEach(([px, py]) => {
    const stem = new THREE.Mesh(postStemGeo, darkMetalMat);
    stem.position.set(lxToX(px), 0.31, lyToZ(py));
    stem.castShadow = true;
    root.add(stem);

    const dome = new THREE.Mesh(postDomeGeo, rubyDomeMat);
    dome.position.set(lxToX(px), 0.72, lyToZ(py));
    dome.castShadow = true;
    root.add(dome);
  });

  // Glowing Violet Coffin Lock Box on mid-left lane (signature mockup element)
  const coffinGroup = new THREE.Group();
  coffinGroup.position.set(lxToX(20), 0.02, lyToZ(206));
  coffinGroup.rotation.y = 0.08;
  const coffinShape = new THREE.Shape();
  coffinShape.moveTo(-0.36, -0.95);
  coffinShape.lineTo(0.36, -0.95);
  coffinShape.lineTo(0.54, -0.25);
  coffinShape.lineTo(0.32, 0.95);
  coffinShape.lineTo(-0.32, 0.95);
  coffinShape.lineTo(-0.54, -0.25);
  coffinShape.closePath();

  const coffinGeo = new THREE.ExtrudeGeometry(coffinShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  coffinGeo.rotateX(Math.PI / 2);
  const coffinBody = new THREE.Mesh(
    coffinGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0x4c1d95,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.48,
      roughness: 0.32,
      metalness: 0.25,
      clearcoat: 0.75,
    })
  );
  coffinBody.position.y = 0.48;
  coffinBody.castShadow = true;
  coffinGroup.add(coffinBody);

  const coffinLidCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.05), boneIvoryMat);
  coffinLidCrossV.position.set(0, 0.56, -0.05);
  coffinGroup.add(coffinLidCrossV);
  const coffinLidCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.12), boneIvoryMat);
  coffinLidCrossH.position.set(0, 0.56, -0.28);
  coffinGroup.add(coffinLidCrossH);

  const coffinLight = new THREE.PointLight(0x8b5cf6, 0.95, 5.4, 2);
  coffinLight.position.set(0.35, 1.15, 0);
  coffinGroup.add(coffinLight);
  root.add(coffinGroup);

  // Flanking Bone-Shaped Slingshot Assemblies above Left & Right Flippers
  const slimeMat = new THREE.MeshStandardMaterial({
    color: 0x65a30d,
    emissive: 0x4d7c0f,
    emissiveIntensity: 0.32,
    roughness: 0.24,
  });
  [
    { lx: 64, ly: 294, rot: -0.45 },
    { lx: 230, ly: 294, rot: 0.45 },
  ].forEach((sl) => {
    const sg = new THREE.Group();
    sg.position.set(lxToX(sl.lx), 0.02, lyToZ(sl.ly));
    sg.rotation.y = sl.rot;

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 1.85), boneIvoryMat);
    plate.position.y = 0.22;
    plate.castShadow = true;
    sg.add(plate);

    const rubber = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.08, 8, 18),
      rubyDomeMat
    );
    rubber.rotation.x = Math.PI / 2;
    rubber.scale.set(0.68, 1.75, 1);
    rubber.position.y = 0.16;
    sg.add(rubber);

    const monsterCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), slimeMat);
    monsterCap.scale.set(1, 0.72, 1);
    monsterCap.position.set(0, 0.42, 0.28);
    sg.add(monsterCap);
    root.add(sg);
  });

  // Sculpted Upper-Left Skull-Dragon Archway Head perched above Left Ramp
  const skullGroup = new THREE.Group();
  skullGroup.position.set(lxToX(44), 1.85, lyToZ(74));
  skullGroup.rotation.set(0.28, 0.12, 0);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.86, 18, 16), boneIvoryMat);
  cranium.scale.set(0.95, 0.88, 1.15);
  cranium.castShadow = true;
  skullGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.48, 0.92), boneIvoryMat);
  jaw.position.set(0, -0.58, 0.26);
  skullGroup.add(jaw);

  // Curved horns flanking skull
  [-1, 1].forEach((s) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.92, 10), boneIvoryMat);
    horn.position.set(s * 0.68, 0.56, -0.25);
    horn.rotation.set(-0.45, 0, -s * 0.68);
    skullGroup.add(horn);

    // Glowing crimson eye sockets
    const eyeSocket = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x160408 })
    );
    eyeSocket.position.set(s * 0.34, 0.08, 0.78);
    skullGroup.add(eyeSocket);

    const eyeGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff2233,
        emissive: 0xff1e2e,
        emissiveIntensity: 1.15,
        roughness: 0.15,
      })
    );
    eyeGlow.position.set(s * 0.34, 0.08, 0.9);
    skullGroup.add(eyeGlow);
  });

  const skullSpot = new THREE.PointLight(0xef4444, 1.1, 6.2, 2);
  skullSpot.position.set(0, -0.35, 1.15);
  skullGroup.add(skullSpot);
  root.add(skullGroup);

  // Sloped front lockdown bar (arcade metal hand rest)
  const lockdownBar = new THREE.Mesh(
    new THREE.BoxGeometry(TABLE_W + 2.25, 0.95, 1.45),
    chromeMat
  );
  lockdownBar.position.set(0, 0.95, TABLE_L / 2 + 0.82);
  lockdownBar.rotation.x = 0.28;
  lockdownBar.castShadow = true;
  root.add(lockdownBar);

  const lockdownTrim = new THREE.Mesh(
    new THREE.BoxGeometry(TABLE_W + 2.28, 0.14, 0.22),
    neonPinkMat
  );
  lockdownTrim.position.set(0, 1.38, TABLE_L / 2 + 1.15);
  root.add(lockdownTrim);

  // Sculpted front angled apron medallion housing the attached "CAN'T STOP THE FUN" badge
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x140b29,
    roughness: 0.42,
    metalness: 0.45,
  });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W * 0.62, 0.28, 1.05), apronMat);
  apron.position.set(0, 1.44, TABLE_L / 2 + 0.72);
  apron.rotation.x = 0.28;
  root.add(apron);

  // Badge image mesh on apron / front deck
  const badgeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.15,
    transparent: true,
    alphaTest: 0.08,
  });
  const badgeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), badgeMat);
  badgeMesh.position.set(-4.2, 2.02, TABLE_L / 2 + 0.35);
  badgeMesh.rotation.x = -0.35;
  badgeMesh.renderOrder = 3;
  root.add(badgeMesh);

  // Load user's attached badge texture directly from public assets
  const loader = new THREE.TextureLoader();
  loader.load(
    '/assets/aistudio/image_1_71625b83.png',
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.max(1, Math.min(maxAnisotropy, 16));
      badgeMat.map = tex;
      badgeMat.needsUpdate = true;
    },
    undefined,
    () => {
      badgeMesh.visible = false;
    }
  );

  // Cabinet angled legs (grounded visual framing)
  const legGeo = new THREE.CylinderGeometry(0.32, 0.24, 9.5, 12);
  const legPos: [number, number][] = [
    [-TABLE_W / 2 - 0.5, TABLE_L / 2 - 0.5],
    [TABLE_W / 2 + 0.5, TABLE_L / 2 - 0.5],
    [-TABLE_W / 2 - 0.5, -TABLE_L / 2 + 0.5],
    [TABLE_W / 2 + 0.5, -TABLE_L / 2 + 0.5],
  ];
  legPos.forEach(([x, z]) => {
    const leg = new THREE.Mesh(legGeo, chromeMat);
    leg.position.set(x, -6.4, z);
    root.add(leg);
  });

  // Backbox (illuminated marquee + MK-84 Synth Unit + cables)
  const backboxGroup = new THREE.Group();
  backboxGroup.position.set(0, 4.1, -TABLE_L / 2 - 1.1);
  backboxGroup.rotation.x = 0.08;
  root.add(backboxGroup);

  const boxHousing = new THREE.Mesh(
    new THREE.BoxGeometry(TABLE_W + 1.8, 7.6, 2.2),
    darkMetalMat
  );
  boxHousing.castShadow = true;
  boxHousing.receiveShadow = true;
  backboxGroup.add(boxHousing);

  // Backbox neon side frame strips
  [-1, 1].forEach((side) => {
    const frameStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 7.7, 0.18),
      side < 0 ? neonPinkMat : neonCyanMat
    );
    frameStrip.position.set(side * (TABLE_W / 2 + 0.92), 0, 1.12);
    backboxGroup.add(frameStrip);
  });
  const topStrip = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W + 2.0, 0.18, 0.18), neonCyanMat);
  topStrip.position.set(0, 3.82, 1.12);
  backboxGroup.add(topStrip);

  // Marquee panel
  const marqueeTex = createMarqueeTexture(maxAnisotropy);
  const marqueeMat = new THREE.MeshStandardMaterial({
    map: marqueeTex,
    emissive: 0xffffff,
    emissiveMap: marqueeTex,
    emissiveIntensity: 0.52,
    roughness: 0.22,
    metalness: 0.1,
  });
  const marquee = new THREE.Mesh(new THREE.PlaneGeometry(TABLE_W + 0.6, 3.15), marqueeMat);
  marquee.position.set(0, 1.8, 1.14);
  backboxGroup.add(marquee);

  // Twin speaker grilles
  [-5.2, 5.2].forEach((sx) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 10, 24), chromeMat);
    ring.position.set(sx, -1.55, 1.16);
    backboxGroup.add(ring);

    const cone = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 24),
      new THREE.MeshStandardMaterial({ color: 0x090414, roughness: 0.9, metalness: 0.1 })
    );
    cone.position.set(sx, -1.55, 1.14);
    backboxGroup.add(cone);

    const dust = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 14),
      sx < 0 ? neonPinkMat : neonCyanMat
    );
    dust.scale.set(1, 1, 0.45);
    dust.position.set(sx, -1.55, 1.18);
    backboxGroup.add(dust);
  });

  // Recessed MK-84 Synth Unit panel
  const synthTex = createSynthUnitTexture(maxAnisotropy);
  const chipLight = new THREE.MeshStandardMaterial({
    map: synthTex,
    emissive: 0xffffff,
    emissiveMap: synthTex,
    emissiveIntensity: 0.42,
    roughness: 0.32,
    metalness: 0.35,
  });
  const synthPlate = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.85, 0.22), chipLight);
  synthPlate.position.set(0, -1.55, 1.12);
  backboxGroup.add(synthPlate);

  // 3D spinning metallic gear mounted on Synth Unit
  const gear = new THREE.Group();
  gear.position.set(2.45, -1.55, 1.32);
  const gearCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.16, 16),
    neonVioletMat
  );
  gearCore.rotation.x = Math.PI / 2;
  gear.add(gearCore);
  for (let i = 0; i < 8; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.16), chromeMat);
    const a = (Math.PI * 2 * i) / 8;
    tooth.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0);
    tooth.rotation.z = a;
    gear.add(tooth);
  }
  backboxGroup.add(gear);

  // Vacuum tube indicator bulbs
  const bulbMats: THREE.MeshStandardMaterial[] = [];
  [-2.65, -2.05].forEach((bx, idx) => {
    const bMat = new THREE.MeshStandardMaterial({
      color: idx === 0 ? 0xff2a85 : 0x00f0ff,
      emissive: idx === 0 ? 0xff2a85 : 0x00f0ff,
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.1,
    });
    bulbMats.push(bMat);
    const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.55, 6, 12), bMat);
    tube.position.set(bx, -1.55, 1.3);
    backboxGroup.add(tube);
  });

  // Backbox status point light (flashes on bumper scoring)
  const statusLight = new THREE.PointLight(0x00f0ff, 0.75, 14, 2);
  statusLight.position.set(0, -1.4, 2.4);
  backboxGroup.add(statusLight);

  // Intertwining hanging plasma cables connecting backbox down into playfield
  const cableConfigs = [
    { x0: -4.1, x1: -2.6, col: neonCyanMat },
    { x0: -3.7, x1: -3.1, col: neonPinkMat },
    { x0: -0.35, x1: 0.35, col: neonVioletMat },
    { x0: 0.35, x1: -0.35, col: neonCyanMat },
    { x0: 3.7, x1: 3.0, col: neonPinkMat },
    { x0: 4.1, x1: 2.7, col: neonCyanMat },
  ];
  cableConfigs.forEach((cc, i) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cc.x0, 1.0, -TABLE_L / 2 - 0.15),
      new THREE.Vector3((cc.x0 + cc.x1) / 2 + (i % 2 === 0 ? 0.55 : -0.55), 0.25, -TABLE_L / 2 + 0.35),
      new THREE.Vector3(cc.x1, 0.08, -TABLE_L / 2 + 0.9),
    ]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.1, 8, false), cc.col);
    root.add(cable);
  });

  // Clear protective playfield glass sheet (subtle specular sheen, zero z-fighting)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff7ff,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.03 : 0.04,
    clearcoat: 0.65,
    clearcoatRoughness: 0.08,
    depthWrite: false,
  });
  const glassMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(TABLE_W - 0.1, TABLE_L - 0.1),
    glassMat
  );
  glassMesh.rotation.x = -Math.PI / 2;
  glassMesh.position.set(0, 1.48, 0);
  glassMesh.renderOrder = 10;
  root.add(glassMesh);

  return {
    group: root,
    backbox: { gear, chipLight, bulbMats, statusLight },
    glassMesh,
    badgeMesh,
  };
}

export function buildPopBumper(
  lx: number,
  ly: number,
  lr: number,
  colorHex: string,
  textColor: string,
  pts: number,
  maxAnisotropy: number
): BumperRig {
  const group = new THREE.Group();
  const r = lr * WORLD_SCALE;
  group.position.set(lxToX(lx), 0, lyToZ(ly));

  const color = new THREE.Color(colorHex);

  // Machined metallic lower pedestal
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.96, r * 1.12, 0.28, 24),
    new THREE.MeshStandardMaterial({ color: 0x1a1333, metalness: 0.85, roughness: 0.28 })
  );
  base.position.y = 0.14;
  base.receiveShadow = true;
  group.add(base);

  // Glowing translucent skirt ring
  const skirtMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.65,
    roughness: 0.24,
    metalness: 0.1,
  });
  const skirt = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, r * 0.16, 12, 28), skirtMat);
  skirt.rotation.x = Math.PI / 2;
  skirt.position.y = 0.36;
  group.add(skirt);

  // Fluted metallic inner column
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.62, r * 0.72, 0.56, 16),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.24 })
  );
  col.position.y = 0.56;
  col.castShadow = true;
  group.add(col);

  // Sculpted domed mushroom cap
  const capTex = createBumperCapTexture(pts, colorHex, textColor, maxAnisotropy);
  const capGeo = new THREE.CylinderGeometry(r * 1.02, r * 0.88, 0.26, 28);
  const capSideMat = new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.75,
  });
  const capTopMat = new THREE.MeshPhysicalMaterial({
    map: capTex,
    emissive: 0xffffff,
    emissiveMap: capTex,
    emissiveIntensity: 0.28,
    roughness: 0.2,
    metalness: 0.18,
    clearcoat: 0.75,
  });
  const capMesh = new THREE.Mesh(capGeo, [capSideMat, capTopMat, capSideMat]);
  capMesh.position.y = 0.94;
  capMesh.castShadow = true;
  group.add(capMesh);

  // Chrome center finial stud
  const stud = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.18, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.94, roughness: 0.14 })
  );
  stud.scale.set(1, 0.55, 1);
  stud.position.y = 1.09;
  group.add(stud);

  // Local bounce point light
  const light = new THREE.PointLight(color, 0.55, 4.8, 2);
  light.position.y = 1.45;
  group.add(light);

  return { group, capMesh, skirtMat, baseScale: 1, light };
}

export function buildObstaclePost(
  lx: number,
  ly: number,
  lr: number,
  colorHex: string
): ObstacleRig {
  const group = new THREE.Group();
  const r = lr * WORLD_SCALE;
  group.position.set(lxToX(lx), 0, lyToZ(ly));

  const color = new THREE.Color(colorHex);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.85, r * 1.02, 0.78, 18),
    new THREE.MeshStandardMaterial({ color: 0x160f2c, metalness: 0.7, roughness: 0.35 })
  );
  base.position.y = 0.39;
  base.castShadow = true;
  group.add(base);

  const ringMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.65,
    roughness: 0.28,
    metalness: 0.15,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, r * 0.22, 10, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.44;
  group.add(ring);

  const capMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.7, r * 0.9, 0.16, 18),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.18 })
  );
  capMesh.position.y = 0.86;
  capMesh.castShadow = true;
  group.add(capMesh);

  return { group, ringMat, capMesh };
}

export function buildJackpotHole(
  lx: number,
  ly: number,
  lr: number,
  maxAnisotropy: number
): JackpotRig {
  const group = new THREE.Group();
  const r = lr * WORLD_SCALE;
  group.position.set(lxToX(lx), 0.02, lyToZ(ly));

  // Recessed glowing saucer bowl
  const discTex = createJackpotDiscTexture(maxAnisotropy);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(r * 0.96, 32),
    new THREE.MeshStandardMaterial({
      map: discTex,
      emissive: 0xffffff,
      emissiveMap: discTex,
      emissiveIntensity: 0.52,
      roughness: 0.28,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  group.add(disc);

  // Outer beveled metallic bezel
  const bezel = new THREE.Mesh(
    new THREE.TorusGeometry(r * 1.06, 0.12, 12, 32),
    new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 0.72, roughness: 0.25 })
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = 0.09;
  group.add(bezel);

  // Rotating dashed neon-pink ring made of arc segments
  const dashedRing = new THREE.Mesh(
    new THREE.TorusGeometry(r * 1.28, 0.08, 10, 36),
    new THREE.MeshStandardMaterial({ color: 0xff2a85, emissive: 0xff2a85, emissiveIntensity: 0.85, roughness: 0.25 })
  );
  // Replace solid ring with segmented dashed ring group rotated via parent mesh
  dashedRing.visible = false;
  group.add(dashedRing);

  const dashContainer = new THREE.Group();
  const segCount = 8;
  const segMat = new THREE.MeshStandardMaterial({
    color: 0xff2a85,
    emissive: 0xff2a85,
    emissiveIntensity: 0.88,
    roughness: 0.25,
  });
  for (let i = 0; i < segCount; i++) {
    const seg = new THREE.Mesh(new THREE.TorusGeometry(r * 1.32, 0.085, 8, 10, Math.PI / segCount), segMat);
    seg.rotation.x = Math.PI / 2;
    seg.rotation.z = (Math.PI * 2 * i) / segCount;
    seg.position.y = 0.16;
    dashContainer.add(seg);
  }
  group.add(dashContainer);
  // Store dashContainer as userData on dashedRing for clean rotation
  dashedRing.userData.container = dashContainer;

  // Inner glowing pulse ring
  const innerRingMat = new THREE.MeshStandardMaterial({
    color: 0x9d4edd,
    emissive: 0x9d4edd,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.55,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.92, r * 1.45, 32), innerRingMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.03;
  group.add(innerRing);

  // Floating bobbing neon arrow beacon pointing down into Jackpot saucer
  const arrowGroup = new THREE.Group();
  arrowGroup.position.set(0, 1.55, 0);
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.62, 4),
    new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 0.82,
      roughness: 0.2,
    })
  );
  cone.rotation.x = Math.PI;
  arrowGroup.add(cone);

  const shaft = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.55, 0.24),
    new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff2a85,
      emissiveIntensity: 0.78,
      roughness: 0.25,
    })
  );
  shaft.position.y = 0.45;
  arrowGroup.add(shaft);
  group.add(arrowGroup);

  const light = new THREE.PointLight(0xff2a85, 0.8, 6.2, 2);
  light.position.y = 1.6;
  group.add(light);

  return { group, dashedRing, innerRingMat, light, arrowGroup };
}

export function buildFlipperPaddle(
  pivotLx: number,
  pivotLy: number,
  lengthLogical: number,
  colorHex: string,
  isLeft: boolean
): FlipperRig {
  const pivot = new THREE.Group();
  pivot.position.set(lxToX(pivotLx), 0, lyToZ(pivotLy));

  const len = lengthLogical * WORLD_SCALE;
  const rPivot = 0.38;
  const rTip = 0.23;

  // Tapered teardrop paddle shape along +X (for left) or -X (for right)
  const dir = isLeft ? 1 : -1;
  const shape = new THREE.Shape();
  shape.moveTo(0, -rPivot);
  shape.lineTo(dir * len, -rTip);
  shape.absarc(dir * len, 0, rTip, -Math.PI / 2, Math.PI / 2, !isLeft);
  shape.lineTo(0, rPivot);
  shape.absarc(0, 0, rPivot, Math.PI / 2, (Math.PI * 3) / 2, !isLeft);

  const paddleGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  paddleGeo.rotateX(Math.PI / 2);

  const color = new THREE.Color(colorHex);
  const rubberMat = new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.26,
    roughness: 0.28,
    metalness: 0.2,
    clearcoat: 0.65,
  });
  const body = new THREE.Mesh(paddleGeo, rubberMat);
  body.position.y = 0.62;
  body.castShadow = true;
  body.receiveShadow = true;
  pivot.add(body);

  // White top inlay plate
  const inlayShape = new THREE.Shape();
  const inLen = len * 0.82;
  inlayShape.moveTo(dir * 0.14, -rPivot * 0.48);
  inlayShape.lineTo(dir * inLen, -rTip * 0.5);
  inlayShape.absarc(dir * inLen, 0, rTip * 0.5, -Math.PI / 2, Math.PI / 2, !isLeft);
  inlayShape.lineTo(dir * 0.14, rPivot * 0.48);
  inlayShape.absarc(dir * 0.14, 0, rPivot * 0.48, Math.PI / 2, (Math.PI * 3) / 2, !isLeft);

  const inlayGeo = new THREE.ExtrudeGeometry(inlayShape, {
    depth: 0.06,
    bevelEnabled: false,
  });
  inlayGeo.rotateX(Math.PI / 2);
  const inlay = new THREE.Mesh(
    inlayGeo,
    new THREE.MeshStandardMaterial({
      color: 0xede4d0,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.05,
      roughness: 0.32,
      metalness: 0.12,
    })
  );
  inlay.position.y = 0.72;
  pivot.add(inlay);

  // Chrome pivot cap bolt
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.96, roughness: 0.12 })
  );
  cap.position.y = 0.74;
  pivot.add(cap);

  return { pivot, rubberMat };
}

export function buildCoiledSpring(): SpringRig {
  const pts: THREE.Vector3[] = [];
  const turns = 6.5;
  const totalLen = 2.8;
  const segs = 72;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(angle) * 0.38, 0.38 + Math.sin(angle) * 0.24, -t * totalLen));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const coilGeo = new THREE.TubeGeometry(curve, 96, 0.065, 8, false);
  const coil = new THREE.Mesh(
    coilGeo,
    new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff2a85,
      emissiveIntensity: 0.72,
      metalness: 0.6,
      roughness: 0.24,
    })
  );
  // Anchor base at bottom of launch lane (ly = 384)
  coil.position.set(lxToX(304), 0, lyToZ(384));

  const cap = new THREE.Group();
  const plungerHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 0.34, 20),
    new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff2a85,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.4,
    })
  );
  plungerHead.rotation.x = Math.PI / 2;
  cap.add(plungerHead);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.06, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.92, roughness: 0.14 })
  );
  rim.position.z = -0.15;
  cap.add(rim);

  cap.position.set(lxToX(304), 0.42, lyToZ(312));

  return { coil, cap };
}

export function buildLeoMascot(): LeoRig {
  const group = new THREE.Group();
  group.position.set(lxToX(150), 0, lyToZ(368));

  const bodyShape = new THREE.Shape();
  const w = 0.62;
  const h = 0.84;
  const cr = 0.22;
  bodyShape.moveTo(-w + cr, -h);
  bodyShape.lineTo(w - cr, -h);
  bodyShape.quadraticCurveTo(w, -h, w, -h + cr);
  bodyShape.lineTo(w, h - cr);
  bodyShape.quadraticCurveTo(w, h, w - cr, h);
  bodyShape.lineTo(-w + cr, h);
  bodyShape.quadraticCurveTo(-w, h, -w, h - cr);
  bodyShape.lineTo(-w, -h + cr);
  bodyShape.quadraticCurveTo(-w, -h, -w + cr, -h);

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  bodyGeo.center();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x100824,
    metalness: 0.65,
    roughness: 0.25,
    clearcoat: 0.9,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.set(0, 0.92, 0);
  body.rotation.x = -0.35;
  body.castShadow = true;
  group.add(body);

  // Outer cyan rim
  const rimMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.045, 10, 28),
    new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 0.72,
    })
  );
  rimMesh.position.set(0, 0.92, 0.26);
  rimMesh.rotation.x = -0.35;
  rimMesh.scale.set(0.92, 1.18, 1);
  group.add(rimMesh);

  // Screen face
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.1,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.68), screenMat);
  screen.position.set(0, 1.06, 0.28);
  screen.rotation.x = -0.35;
  group.add(screen);

  // Eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x05020a });
  [-0.22, 0.22].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), eyeMat);
    eye.scale.set(1, 1.15, 0.4);
    eye.position.set(ex, 1.1, 0.3);
    group.add(eye);
  });

  // Articulated neon arms
  const armGeo = new THREE.CapsuleGeometry(0.11, 0.85, 6, 12);
  const armMat = new THREE.MeshStandardMaterial({
    color: 0xff2a85,
    emissive: 0xff2a85,
    emissiveIntensity: 0.65,
    roughness: 0.28,
  });

  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(-0.92, 0.82, -0.15);
  leftArm.rotation.set(0, 0, Math.PI / 2.2);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(0.92, 0.82, -0.15);
  rightArm.rotation.set(0, 0, -Math.PI / 2.2);
  group.add(rightArm);

  return { group, leftArm, rightArm, screenMat };
}

export function buildButtonPinballMesh(radiusLogical: number): {
  group: THREE.Group;
  faceMat: THREE.MeshPhysicalMaterial;
  rimMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const r = radiusLogical * WORLD_SCALE;

  // Rounded square button puck shape
  const s = r * 0.92;
  const cr = r * 0.42;
  const shape = new THREE.Shape();
  shape.moveTo(-s + cr, -s);
  shape.lineTo(s - cr, -s);
  shape.quadraticCurveTo(s, -s, s, -s + cr);
  shape.lineTo(s, s - cr);
  shape.quadraticCurveTo(s, s, s - cr, s);
  shape.lineTo(-s + cr, s);
  shape.quadraticCurveTo(-s, s, -s, s - cr);
  shape.lineTo(-s, -s + cr);
  shape.quadraticCurveTo(-s, -s, -s + cr, -s);

  const puckGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 4,
  });
  puckGeo.rotateX(Math.PI / 2);
  puckGeo.center();

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.92,
    roughness: 0.18,
    emissive: 0x00f0ff,
    emissiveIntensity: 0.16,
  });
  const puck = new THREE.Mesh(puckGeo, rimMat);
  puck.castShadow = true;
  group.add(puck);

  // Glossy UI button face plate on top
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.24,
    roughness: 0.2,
    metalness: 0.08,
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
  });
  const topPlate = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.92, s * 1.92), faceMat);
  topPlate.rotation.x = -Math.PI / 2;
  topPlate.position.y = 0.39;
  group.add(topPlate);

  // Subtle underside glow halo on playfield
  const glowDisc = new THREE.Mesh(
    new THREE.RingGeometry(r * 0.72, r * 1.18, 24),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = -0.32;
  group.add(glowDisc);

  return { group, faceMat, rimMat };
}

export interface WireformTunnelRig {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  ribMats: THREE.MeshStandardMaterial[];
  entryLight: THREE.PointLight;
  exitLx: number;
  exitLy: number;
  exitVx: number;
  exitVy: number;
  entryLx: number;
  entryLy: number;
  accentHex: string;
}

/**
 * Builds an elevated twin-rail brushed chrome wireform ramp with cross-rungs,
 * support stanchions, and glowing arched gallery tunnel ribs.
 */
export function buildWireformGallery(
  controlPoints: [number, number, number][],
  accentHex: string,
  entryLx: number,
  entryLy: number,
  exitLx: number,
  exitLy: number,
  exitVx: number,
  exitVy: number
): WireformTunnelRig {
  const group = new THREE.Group();
  const worldPts = controlPoints.map(
    ([lx, y, ly]) => new THREE.Vector3(lxToX(lx), y, lyToZ(ly))
  );
  const curve = new THREE.CatmullRomCurve3(worldPts, false, 'catmullrom', 0.45);

  const railChromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 0.55,
  });
  const stanchionMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.85,
    roughness: 0.34,
  });
  const accentColor = new THREE.Color(accentHex);

  // Sample offset twin rails (lower left/right cradle rails + upper guide rails)
  const samples = 44;
  const halfGap = 0.46;
  const leftLow: THREE.Vector3[] = [];
  const rightLow: THREE.Vector3[] = [];
  const leftHigh: THREE.Vector3[] = [];
  const rightHigh: THREE.Vector3[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pt = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const side = new THREE.Vector3().crossVectors(up, tangent).normalize();
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);

    leftLow.push(pt.clone().addScaledVector(side, -halfGap * 0.72));
    rightLow.push(pt.clone().addScaledVector(side, halfGap * 0.72));
    leftHigh.push(pt.clone().addScaledVector(side, -halfGap).add(new THREE.Vector3(0, 0.36, 0)));
    rightHigh.push(pt.clone().addScaledVector(side, halfGap).add(new THREE.Vector3(0, 0.36, 0)));
  }

  // 4 chrome wireform rods forming the real pinball rail cradle
  [leftLow, rightLow, leftHigh, rightHigh].forEach((pts, idx) => {
    const c = new THREE.CatmullRomCurve3(pts);
    const radius = idx < 2 ? 0.075 : 0.052;
    const railMesh = new THREE.Mesh(
      new THREE.TubeGeometry(c, 52, radius, 8, false),
      railChromeMat
    );
    railMesh.castShadow = true;
    group.add(railMesh);
  });

  // Wireform cross-rungs along the elevated track
  const rungGeo = new THREE.CylinderGeometry(0.036, 0.036, halfGap * 1.48, 6);
  for (let i = 2; i < samples; i += 3) {
    const t = i / samples;
    const pt = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const side = new THREE.Vector3().crossVectors(up, tangent).normalize();
    const rung = new THREE.Mesh(rungGeo, railChromeMat);
    rung.position.copy(pt).add(new THREE.Vector3(0, -0.02, 0));
    rung.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), side);
    group.add(rung);
  }

  // Vertical chrome support stanchions anchored to playfield bed (y=0)
  for (let i = 6; i < samples - 4; i += 10) {
    const t = i / samples;
    const pt = curve.getPoint(t);
    if (pt.y > 0.65) {
      const postH = pt.y;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.09, postH, 8),
        stanchionMat
      );
      post.position.set(pt.x, postH / 2, pt.z);
      post.castShadow = true;
      group.add(post);

      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12),
        railChromeMat
      );
      foot.position.set(pt.x, 0.04, pt.z);
      group.add(foot);
    }
  }

  // Smoky translucent polycarbonate chute bed inside the wireform cradle (mockup look)
  const chuteMat = new THREE.MeshPhysicalMaterial({
    color: 0xfde6d8,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.26,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    depthWrite: false,
  });
  const chuteMesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 52, 0.48, 10, false),
    chuteMat
  );
  chuteMesh.position.y = 0.14;
  group.add(chuteMesh);

  // Sculpted ivory-bone segmented vertebrae / ribcage arches wrapping the tunnel!
  const ribMats: THREE.MeshStandardMaterial[] = [];
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xe5dcc5,
    roughness: 0.48,
    metalness: 0.06,
  });
  const boneRibGeo = new THREE.TorusGeometry(0.68, 0.12, 8, 18, Math.PI * 1.08);
  const innerGlowGeo = new THREE.TorusGeometry(0.56, 0.045, 8, 18, Math.PI);
  for (let i = 3; i <= samples - 3; i += 4) {
    const t = i / samples;
    const pt = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const lookTarget = pt.clone().add(tangent);

    // Outer sculpted bone rib arch
    const boneArch = new THREE.Mesh(boneRibGeo, boneMat);
    boneArch.position.copy(pt).add(new THREE.Vector3(0, 0.16, 0));
    boneArch.lookAt(lookTarget.x, pt.y + 0.16, lookTarget.z);
    boneArch.scale.set(1.08, 0.95, 1.45);
    boneArch.castShadow = true;
    group.add(boneArch);

    // Top spine vertebra ridge nub along crown
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), boneMat);
    knob.scale.set(0.9, 0.72, 1.25);
    knob.position.copy(pt).add(new THREE.Vector3(0, 0.8, 0));
    group.add(knob);

    // Subtle glowing inner accent ring reflecting inside translucent ramp
    const ribMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.2,
    });
    ribMats.push(ribMat);

    const glowArch = new THREE.Mesh(innerGlowGeo, ribMat);
    glowArch.position.copy(pt).add(new THREE.Vector3(0, 0.14, 0));
    glowArch.lookAt(lookTarget.x, pt.y + 0.14, lookTarget.z);
    group.add(glowArch);
  }

  // Subtle glowing entry archway frame + beacon light
  const entryPt = curve.getPoint(0);
  const entryMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.72,
    roughness: 0.22,
  });
  const entryArch = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.095, 10, 24, Math.PI),
    entryMat
  );
  const eTan = curve.getTangent(0).normalize();
  entryArch.position.set(entryPt.x, 0.12, entryPt.z);
  entryArch.lookAt(entryPt.x + eTan.x, 0.12, entryPt.z + eTan.z);
  group.add(entryArch);

  const entryLight = new THREE.PointLight(accentColor, 0.65, 4.8, 2);
  entryLight.position.set(entryPt.x, 1.15, entryPt.z);
  group.add(entryLight);

  return {
    group,
    curve,
    ribMats,
    entryLight,
    entryLx,
    entryLy,
    exitLx,
    exitLy,
    exitVx,
    exitVy,
    accentHex,
  };
}

export interface SpinnerRig {
  group: THREE.Group;
  plate: THREE.Mesh;
  plateMat: THREE.MeshStandardMaterial;
  lx: number;
  ly: number;
  angle: number;
  angVel: number;
  lastHalfTurn: number;
}

/**
 * Builds a mechanical pinball spinner gate mounted on a chrome dual-post gantry.
 */
export function buildSpinningGate(lx: number, ly: number): SpinnerRig {
  const group = new THREE.Group();
  group.position.set(lxToX(lx), 0, lyToZ(ly));

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.94,
    roughness: 0.18,
  });

  // Dual mounting gantry posts
  [-0.56, 0.56].forEach((px) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.085, 1.25, 10),
      chromeMat
    );
    post.position.set(px, 0.625, 0);
    post.castShadow = true;
    group.add(post);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.17, 0.08, 12),
      chromeMat
    );
    base.position.set(px, 0.04, 0);
    group.add(base);
  });

  // Crossbar axle
  const axle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.24, 10),
    chromeMat
  );
  axle.rotation.z = Math.PI / 2;
  axle.position.y = 1.04;
  group.add(axle);

  // Overhead neon arch label bar
  const topBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.09, 0.14),
    new THREE.MeshStandardMaterial({
      color: 0xffe600,
      emissive: 0xffe600,
      emissiveIntensity: 0.72,
      roughness: 0.25,
    })
  );
  topBar.position.y = 1.26;
  group.add(topBar);

  // Spinning double-sided beveled neon plate
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveIntensity: 0.65,
    metalness: 0.65,
    roughness: 0.2,
  });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.72, 0.07), plateMat);
  plate.position.y = 0.76;
  plate.castShadow = true;
  group.add(plate);

  // Center neon pink stripe band across spinner plate
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.18, 0.09),
    new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff2a85,
      emissiveIntensity: 0.8,
      roughness: 0.22,
    })
  );
  plate.add(band);

  return {
    group,
    plate,
    plateMat,
    lx,
    ly,
    angle: 0,
    angVel: 0,
    lastHalfTurn: 0,
  };
}

export interface BonusWheelRig {
  group: THREE.Group;
  rotor: THREE.Group;
  bulbMats: THREE.MeshStandardMaterial[];
  speed: number;
}

/**
 * Builds a dramatic rotating 3D Bonus Wheel mounted above the upper playfield arch.
 */
export function buildBonusWheel(): BonusWheelRig {
  const group = new THREE.Group();
  // Suspended cleanly centered below the backbox marquee
  group.position.set(lxToX(145), 2.35, lyToZ(16));
  group.rotation.x = 0.26;

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.94,
    roughness: 0.18,
  });

  // Twin rear support struts
  [-0.9, 0.9].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.14), chromeMat);
    strut.position.set(sx, -1.0, -0.25);
    group.add(strut);
  });

  // Outer stationary chrome bezel ring
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.13, 12, 36),
    chromeMat
  );
  group.add(outerRing);

  // Top stationary pointer needle
  const pointer = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.52, 4),
    new THREE.MeshStandardMaterial({
      color: 0xffe600,
      emissive: 0xffe600,
      emissiveIntensity: 0.82,
      roughness: 0.2,
    })
  );
  pointer.rotation.x = Math.PI;
  pointer.position.set(0, 1.62, 0.18);
  group.add(pointer);

  // Rotating wheel rotor with 8 neon wedges & rim chase bulbs
  const rotor = new THREE.Group();
  const wedgeColors = [0xff2a85, 0x00f0ff, 0x9d4edd, 0xffe600];
  const wedgeCount = 8;
  const bulbMats: THREE.MeshStandardMaterial[] = [];

  for (let i = 0; i < wedgeCount; i++) {
    const a0 = (Math.PI * 2 * i) / wedgeCount;
    const a1 = (Math.PI * 2 * (i + 1)) / wedgeCount;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.absarc(0, 0, 1.38, a0 + 0.04, a1 - 0.04, false);
    shape.lineTo(0, 0);

    const wGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: false,
    });
    const hex = wedgeColors[i % wedgeColors.length];
    const wMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.42,
      roughness: 0.3,
      metalness: 0.25,
    });
    const wedge = new THREE.Mesh(wGeo, wMat);
    wedge.position.z = -0.06;
    rotor.add(wedge);

    // Chase bulb on outer spoke tip
    const mid = (a0 + a1) / 2;
    const bMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.72,
      roughness: 0.2,
    });
    bulbMats.push(bMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), bMat);
    bulb.position.set(Math.cos(mid) * 1.48, Math.sin(mid) * 1.48, 0.14);
    rotor.add(bulb);
  }

  // Central chrome hub cap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.42, 0.28, 20),
    chromeMat
  );
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.08;
  rotor.add(hub);

  const hubGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.32, 16),
    new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 0.8,
    })
  );
  hubGlow.rotation.x = Math.PI / 2;
  hubGlow.position.z = 0.09;
  rotor.add(hubGlow);

  group.add(rotor);

  return { group, rotor, bulbMats, speed: 0.85 };
}

export interface PanicMonsterRig {
  group: THREE.Group;
  headGroup: THREE.Group;
  jaw: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  eyeMats: THREE.MeshStandardMaterial[];
  light: THREE.PointLight;
}

/**
 * Builds a giant horned arcade monster hidden behind the backbox that bursts up,
 * wraps huge clawed arms outside the backbox to grip both side rails, and shakes the cabinet.
 */
export function buildPanicMonster(): PanicMonsterRig {
  const group = new THREE.Group();
  // Starts tucked behind the backbox; bursts up to y = 7.6 on Panic Tilt
  group.position.set(0, -6.0, -TABLE_L / 2 - 2.9);
  group.visible = false;

  const hideMat = new THREE.MeshPhysicalMaterial({
    color: 0x22c55e,
    emissive: 0x15803d,
    emissiveIntensity: 0.56,
    roughness: 0.42,
    metalness: 0.08,
    clearcoat: 0.4,
    fog: false,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x9333ea,
    emissive: 0x6b21a8,
    emissiveIntensity: 0.48,
    roughness: 0.46,
    fog: false,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0x92400e,
    emissiveIntensity: 0.28,
    roughness: 0.32,
    metalness: 0.06,
    fog: false,
  });
  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.55,
    roughness: 0.36,
    fog: false,
  });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.62,
    roughness: 0.22,
    metalness: 0.32,
    fog: false,
  });

  // Hulking hunched torso & towering broad shoulders rising right above the backbox
  const torso = new THREE.Mesh(new THREE.BoxGeometry(12.6, 6.2, 3.8), hideMat);
  torso.position.set(0, 0.7, 0);
  group.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(4.6, 16, 14), bellyMat);
  chest.scale.set(1.22, 0.88, 0.58);
  chest.position.set(0, 1.35, 1.35);
  group.add(chest);

  // Broad muscular shoulder caps + orange monster spikes outside the backbox width
  [-1, 1].forEach((side) => {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(2.45, 14, 12), hideMat);
    shoulder.position.set(side * 6.9, 2.3, 0.25);
    group.add(shoulder);

    for (let s = 0; s < 2; s++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.0 - s * 0.35, 7), spikeMat);
      sp.position.set(side * (6.2 + s * 1.45), 4.55 - s * 0.45, 0.25);
      sp.rotation.z = -side * (0.28 + s * 0.32);
      group.add(sp);
    }
  });

  // Articulated menacing head group scaled large to loom over the marquee
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 4.9, 1.55);
  headGroup.scale.setScalar(1.26);
  group.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 16), hideMat);
  skull.scale.set(1.18, 0.96, 1.06);
  headGroup.add(skull);

  // Orange dorsal mohawk crest spikes down center of head
  for (let i = 0; i < 3; i++) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.65 - i * 0.22, 7), spikeMat);
    crest.position.set(0, 2.45 - i * 0.28, 0.35 - i * 0.95);
    crest.rotation.x = -0.25 - i * 0.3;
    headGroup.add(crest);
  }

  // Heavy furrowed angry brow ridge
  const brow = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.78, 1.45), bellyMat);
  brow.position.set(0, 0.74, 1.98);
  brow.rotation.x = 0.28;
  headGroup.add(brow);

  // Curved giant ivory horns reaching dramatically skyward
  [-1, 1].forEach((side) => {
    const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.72, 3.2, 10), hornMat);
    hornBase.position.set(side * 2.35, 2.1, -0.1);
    hornBase.rotation.set(-0.22, 0, -side * 0.68);
    headGroup.add(hornBase);

    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.46, 2.2, 8), hornMat);
    hornTip.position.set(side * 3.55, 3.7, 0.45);
    hornTip.rotation.set(0.32, 0, -side * 0.28);
    headGroup.add(hornTip);
  });

  // Blazing yellow-crimson arcade eyes
  const eyeMats: THREE.MeshStandardMaterial[] = [];
  [-1, 1].forEach((side) => {
    const socket = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x090306, fog: false })
    );
    socket.position.set(side * 1.12, 0.3, 2.1);
    headGroup.add(socket);

    const eMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xff2a00,
      emissiveIntensity: 1.9,
      roughness: 0.1,
      fog: false,
    });
    eyeMats.push(eMat);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 12), eMat);
    eye.position.set(side * 1.12, 0.28, 2.46);
    headGroup.add(eye);
  });

  // Articulated roaring lower jaw with glowing magma throat & razor ivory fangs
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.32, 2.25), hideMat);
  jaw.position.set(0, -1.45, 1.2);
  headGroup.add(jaw);

  const mouthInner = new THREE.Mesh(
    new THREE.BoxGeometry(3.15, 1.05, 0.48),
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xff1e00,
      emissiveIntensity: 1.15,
      fog: false,
    })
  );
  mouthInner.position.set(0, -0.78, 2.1);
  headGroup.add(mouthInner);

  for (let i = -3; i <= 3; i++) {
    const topFang = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.66, 6), hornMat);
    topFang.rotation.x = Math.PI;
    topFang.position.set(i * 0.44, -0.52, 2.38);
    headGroup.add(topFang);

    const botFang = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 6), hornMat);
    botFang.position.set(i * 0.4, 0.62, 0.96);
    jaw.add(botFang);
  }

  // Helper to orient a muscular capsule cleanly between any two 3D joints
  const makeLimb = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    radius: number,
    mat: THREE.Material
  ): THREE.Mesh => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = Math.max(0.2, dir.length() - radius * 1.1);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, len, 8, 12), mat);
    mesh.position.copy(p1).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  };

  // Two giant clawed arms wrapping OUTSIDE the backbox (x = ±8.45) onto the side rails (±7.2)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 8.45, 2.1, 0.35);

    const shoulderPt = new THREE.Vector3(0, 0, 0);
    const elbowPt = new THREE.Vector3(side * 0.75, -3.2, 3.0);
    const wristPt = new THREE.Vector3(-side * 1.15, -6.5, 6.2);

    arm.add(makeLimb(shoulderPt, elbowPt, 1.05, hideMat));

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(1.12, 12, 10), bellyMat);
    elbowJoint.position.copy(elbowPt);
    arm.add(elbowJoint);

    arm.add(makeLimb(elbowPt, wristPt, 0.96, hideMat));

    // Massive purple clawed fist gripping straight down over the brushed-steel side rail
    const fist = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.65, 2.3), bellyMat);
    fist.position.set(-side * 1.25, -7.05, 6.65);
    arm.add(fist);

    // 4 curved crimson talons gripping tightly around the top & inner lip of the rail
    for (let c = 0; c < 4; c++) {
      const cz = 5.8 + c * 0.56;
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 6), clawMat);
      talon.rotation.set(0.15, 0, Math.PI + side * 0.42);
      talon.position.set(-side * 1.85, -7.85, cz);
      arm.add(talon);
    }

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  group.add(leftArm);
  group.add(rightArm);

  // Fiery panic spotlight illuminating both the monster face and upper cabinet marquee
  const light = new THREE.PointLight(0xff3b30, 0, 28, 1.3);
  light.position.set(0, 4.8, 4.2);
  group.add(light);

  // Ensure Three.js never frustum-culls any monster limb as it bursts upward
  group.traverse((obj) => {
    obj.frustumCulled = false;
  });

  return { group, headGroup, jaw, leftArm, rightArm, eyeMats, light };
}

export const UPPER_DECK_Y = 2.65;

export interface UpperDeckRig {
  group: THREE.Group;
  edgeMats: THREE.MeshStandardMaterial[];
  leftFlipper: FlipperRig;
  rightFlipper: FlipperRig;
  bumperRigs: BumperRig[];
  holeLight: THREE.PointLight;
  targetMats: THREE.MeshStandardMaterial[];
  chevronMats: THREE.MeshStandardMaterial[];
  goalieGroup: THREE.Group;
  goalNetGroup: THREE.Group;
  goalFlashMats: THREE.MeshStandardMaterial[];
}

/**
 * Builds the elevated upper playfield deck (Level 2) transformed into a 3D
 * soccer penalty-kick pitch with turf markings, white goalposts, translucent net,
 * animated goalkeeper, corner "INCROCIO" bonus targets, and dedicated flippers.
 */
export function buildUpperPlayfieldDeck(maxAnisotropy: number): UpperDeckRig {
  const group = new THREE.Group();
  const y = UPPER_DECK_Y;

  const minLx = 54;
  const maxLx = 236;
  const minLy = 24;
  const maxLy = 160;
  const width = (maxLx - minLx) * WORLD_SCALE;
  const length = (maxLy - minLy) * WORLD_SCALE;
  const cx = lxToX((minLx + maxLx) / 2);
  const cz = lyToZ((minLy + maxLy) / 2);

  // Lush mowed soccer pitch surface (slightly translucent so lower playfield glows faintly underneath)
  const pitchTex = createSoccerPitchTexture(maxAnisotropy);
  const deckMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: 0.62,
    metalness: 0.04,
    transparent: true,
    opacity: 0.92,
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, length), deckMat);
  deck.position.set(cx, y - 0.07, cz);
  deck.receiveShadow = true;
  group.add(deck);

  // Stadium pitch side boards (emerald & crisp white!)
  const edgeMats: THREE.MeshStandardMaterial[] = [];
  const makeEdgeMat = (hex: number) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.42,
      roughness: 0.28,
      metalness: 0.15,
    });
    edgeMats.push(m);
    return m;
  };
  const whiteTrimMat = makeEdgeMat(0xf8fafc);
  const pitchBorderMat = makeEdgeMat(0x22c55e);

  const railH = 0.42;
  const wallThick = 0.14;

  // Left & Right side walls
  [-1, 1].forEach((side) => {
    const wx = side < 0 ? lxToX(minLx) : lxToX(maxLx);
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(wallThick, railH, length),
      side < 0 ? pitchBorderMat : whiteTrimMat
    );
    wall.position.set(wx, y + railH / 2, cz);
    group.add(wall);
  });

  // Back top wall behind the goal
  const topWall = new THREE.Mesh(
    new THREE.BoxGeometry(width + wallThick, railH, wallThick),
    pitchBorderMat
  );
  topWall.position.set(cx, y + railH / 2, lyToZ(minLy));
  group.add(topWall);

  // Lower apron rails framing the center drop chute (gap lx 118..172)
  const leftApronW = (118 - minLx) * WORLD_SCALE;
  const leftApron = new THREE.Mesh(
    new THREE.BoxGeometry(leftApronW, railH * 0.85, wallThick),
    whiteTrimMat
  );
  leftApron.position.set(lxToX((minLx + 118) / 2), y + railH * 0.42, lyToZ(maxLy));
  group.add(leftApron);

  const rightApronW = (maxLx - 172) * WORLD_SCALE;
  const rightApron = new THREE.Mesh(
    new THREE.BoxGeometry(rightApronW, railH * 0.85, wallThick),
    whiteTrimMat
  );
  rightApron.position.set(lxToX((172 + maxLx) / 2), y + railH * 0.42, lyToZ(maxLy));
  group.add(rightApron);

  // Chrome support stanchions anchored cleanly down to lower playfield bed
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.2,
  });
  [
    [minLx + 4, minLy + 4],
    [maxLx - 4, minLy + 4],
    [minLx + 4, maxLy - 4],
    [maxLx - 4, maxLy - 4],
  ].forEach(([sx, sy]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, y, 10), chromeMat);
    post.position.set(lxToX(sx), y / 2, lyToZ(sy));
    post.castShadow = true;
    group.add(post);
  });

  // === 3D SOCCER GOAL (Porta da Calcio) lx: 94..196, ly: 24..44 ===
  const goalLeftLx = 94;
  const goalRightLx = 196;
  const goalFrontLy = 44;
  const goalBackLy = 24;
  const goalW = (goalRightLx - goalLeftLx) * WORLD_SCALE;
  const goalD = (goalFrontLy - goalBackLy) * WORLD_SCALE;
  const goalH = 1.62;
  const goalCx = lxToX((goalLeftLx + goalRightLx) / 2);
  const goalFrontZ = lyToZ(goalFrontLy);
  const goalBackZ = lyToZ(goalBackLy);
  const goalMidZ = (goalFrontZ + goalBackZ) / 2;

  const postMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.24,
    roughness: 0.2,
    metalness: 0.35,
  });
  const goalFlashMats: THREE.MeshStandardMaterial[] = [postMat];

  // Left & Right front white goalposts
  [goalLeftLx, goalRightLx].forEach((px) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, goalH, 14), postMat);
    p.position.set(lxToX(px), y + goalH / 2, goalFrontZ);
    p.castShadow = true;
    group.add(p);

    // Back vertical support bar
    const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, goalH * 0.92, 10), postMat);
    bp.position.set(lxToX(px), y + goalH * 0.46, goalBackZ);
    group.add(bp);

    // Top side depth bar
    const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, goalD, 10), postMat);
    sb.rotation.x = Math.PI / 2;
    sb.position.set(lxToX(px), y + goalH * 0.96, goalMidZ);
    group.add(sb);
  });

  // White Crossbar (Traversa)
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, goalW + 0.14, 14), postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(goalCx, y + goalH, goalFrontZ);
  crossbar.castShadow = true;
  group.add(crossbar);

  // Translucent woven soccer goal net (shakes on GOAL!)
  const goalNetGroup = new THREE.Group();
  const netTex = createGoalNetTexture(maxAnisotropy);
  const netMat = new THREE.MeshBasicMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalH), netMat);
  backNet.position.set(goalCx, y + goalH / 2, goalBackZ);
  goalNetGroup.add(backNet);

  const roofNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalD), netMat);
  roofNet.rotation.x = Math.PI / 2;
  roofNet.position.set(goalCx, y + goalH, goalMidZ);
  goalNetGroup.add(roofNet);

  [lxToX(goalLeftLx), lxToX(goalRightLx)].forEach((sx) => {
    const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(goalD, goalH), netMat);
    sideNet.rotation.y = Math.PI / 2;
    sideNet.position.set(sx, y + goalH / 2, goalMidZ);
    goalNetGroup.add(sideNet);
  });
  group.add(goalNetGroup);

  // Two golden glowing "INCROCIO!" bonus corner targets inside the top corners of the goal
  [-1, 1].forEach((side) => {
    const cornerMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.05,
      roughness: 0.2,
    });
    goalFlashMats.push(cornerMat);
    const corner = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 18), cornerMat);
    corner.position.set(goalCx + side * (goalW / 2 - 0.5), y + goalH - 0.48, goalFrontZ - 0.22);
    group.add(corner);
  });

  // Overhead stadium sign "⚽ RIGORI! ⚽"
  const signTex = createSoccerGoalSignTexture(maxAnisotropy);
  const signBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 1.12),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
  );
  signBoard.position.set(goalCx, y + goalH + 0.78, goalBackZ);
  signBoard.rotation.x = -0.18;
  group.add(signBoard);

  // === ARTICULATED 3D GOALKEEPER (moves side to side across goal line ly = 52) ===
  const goalieGroup = new THREE.Group();
  goalieGroup.position.set(goalCx, y, lyToZ(52));

  const jerseyMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    roughness: 0.38,
  });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.5 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.25,
    roughness: 0.28,
  });
  goalFlashMats.push(jerseyMat);

  // Legs
  [-0.18, 0.18].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.42, 8), shortsMat);
    leg.position.set(lx, 0.21, 0);
    goalieGroup.add(leg);
  });
  // Torso (bright yellow goalkeeper jersey)
  const goalieBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.28), jerseyMat);
  goalieBody.position.set(0, 0.64, 0);
  goalieBody.castShadow = true;
  goalieGroup.add(goalieBody);

  // Head
  const goalieHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skinMat);
  goalieHead.position.set(0, 1.08, 0);
  goalieGroup.add(goalieHead);

  // Outstretched arms + big white goalkeeper gloves
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.42, 8), jerseyMat);
    arm.rotation.z = side * (Math.PI / 2.2);
    arm.position.set(side * 0.44, 0.72, 0.04);
    goalieGroup.add(arm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), gloveMat);
    glove.position.set(side * 0.64, 0.76, 0.08);
    goalieGroup.add(glove);
  });
  group.add(goalieGroup);

  // Glowing penalty spot ring & animated directional shot arrows toward the goal
  const spotRing = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.34, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  spotRing.rotation.x = -Math.PI / 2;
  spotRing.position.set(lxToX(145), y + 0.025, lyToZ(118));
  group.add(spotRing);

  const chevronMats: THREE.MeshStandardMaterial[] = [];
  [78, 92, 106].forEach((cy) => {
    const cMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfacc15,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    chevronMats.push(cMat);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 3), cMat);
    arrow.rotation.x = -Math.PI / 2;
    arrow.scale.set(1.2, 1.0, 0.2);
    arrow.position.set(lxToX(145), y + 0.045, lyToZ(cy));
    group.add(arrow);
  });

  // Stadium spotlight illuminating the goal mouth & goalkeeper
  const holeLight = new THREE.PointLight(0xffffff, 1.85, 9.5, 1.5);
  holeLight.position.set(goalCx, y + 2.2, lyToZ(48));
  group.add(holeLight);

  // Two side BONUS stand-up targets at (74, 92) and (216, 92)
  const targetMats: THREE.MeshStandardMaterial[] = [];
  [
    { x: 74, y: 92, color: 0x38bdf8 },
    { x: 216, y: 92, color: 0xfacc15 },
  ].forEach((t, idx) => {
    const tMat = new THREE.MeshStandardMaterial({
      color: t.color,
      emissive: t.color,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.2,
    });
    targetMats.push(tMat);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 1.2), tMat);
    pad.position.set(lxToX(t.x), y + 0.32, lyToZ(t.y));
    pad.rotation.y = idx === 0 ? 0.32 : -0.32;
    group.add(pad);
  });

  // Two wide defender mini pop-bumpers (leaves a clean central lane for penalty shots!)
  const upperB1 = buildPopBumper(102, 82, 14, '#EF4444', '#FFFFFF', 80, maxAnisotropy);
  upperB1.group.position.y = y;
  upperB1.group.scale.set(0.82, 0.7, 0.82);
  group.add(upperB1.group);

  const upperB2 = buildPopBumper(188, 82, 14, '#2563EB', '#FFFFFF', 80, maxAnisotropy);
  upperB2.group.position.y = y;
  upperB2.group.scale.set(0.82, 0.7, 0.82);
  group.add(upperB2.group);

  // Dedicated Upper Left & Right Flipper Paddles (gold rubber!)
  const leftFlipper = buildFlipperPaddle(84, 134, 46, '#FACC15', true);
  leftFlipper.pivot.position.y = y;
  leftFlipper.pivot.scale.set(1, 0.78, 0.86);
  group.add(leftFlipper.pivot);

  const rightFlipper = buildFlipperPaddle(206, 134, 46, '#FACC15', false);
  rightFlipper.pivot.position.y = y;
  rightFlipper.pivot.scale.set(1, 0.78, 0.86);
  group.add(rightFlipper.pivot);

  return {
    group,
    edgeMats,
    leftFlipper,
    rightFlipper,
    bumperRigs: [upperB1, upperB2],
    holeLight,
    targetMats,
    chevronMats,
    goalieGroup,
    goalNetGroup,
    goalFlashMats,
  };
}



