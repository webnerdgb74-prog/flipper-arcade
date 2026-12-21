import * as THREE from 'three';
import type { ExtractedTable } from '../types.ts';
import { extractNumericSeries } from '../utils/csv.ts';
import type { StudioMaterialLibrary } from './materials.ts';
import { createTextLabelTexture, type StudioTextureSet } from './textures.ts';

export interface AnimatedPart {
  object: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
}

export interface ExplodablePart {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  offset: THREE.Vector3;
}

export interface BuiltStudioModel {
  group: THREE.Group;
  explodables: ExplodablePart[];
  animated: AnimatedPart[];
  dispose: () => void;
}

function registerPart(
  explodables: ExplodablePart[],
  object: THREE.Object3D,
  offset: THREE.Vector3,
  label: string,
  detail: string,
) {
  explodables.push({
    object,
    basePos: object.position.clone(),
    offset,
  });
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.layers.enable(1);
      child.userData.inspect = { name: label, detail };
    }
  });
}

function createGearGeometry(teeth: number, outerR: number, innerR: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.36;
    const a3 = a0 + step * 0.64;
    const a4 = a0 + step * 0.78;
    const rootR = outerR * 0.84;

    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  if (innerR > 0.01) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.14,
    bevelSize: thickness * 0.1,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

export function buildChronographModel(
  materials: StudioMaterialLibrary,
  textures: StudioTextureSet,
): BuiltStudioModel {
  const group = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const animated: AnimatedPart[] = [];
  const localDisposables: Array<{ dispose: () => void }> = [];

  const stand = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 0.24, 48), materials.darkAnodized);
  basePlate.position.y = 0.12;
  stand.add(basePlate);
  const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.55), materials.secondaryMetal);
  cradle.position.set(0, 0.5, 0);
  stand.add(cradle);
  registerPart(explodables, stand, new THREE.Vector3(0, -0.5, 0), 'Display Plinth', 'Anodized exhibition cradle');
  group.add(stand);

  const watchTilt = new THREE.Group();
  watchTilt.position.set(0, 2.55, 0);
  watchTilt.rotation.x = -0.22;
  group.add(watchTilt);

  // Case + beveled lugs
  const caseGroup = new THREE.Group();
  const mainCase = new THREE.Mesh(
    new THREE.TorusGeometry(1.78, 0.24, 24, 64),
    materials.primaryMetal,
  );
  caseGroup.add(mainCase);

  const lugShape = new THREE.Shape();
  lugShape.moveTo(-0.26, 0);
  lugShape.lineTo(0.26, 0);
  lugShape.lineTo(0.18, 0.85);
  lugShape.lineTo(-0.18, 0.85);
  lugShape.closePath();
  const lugGeo = new THREE.ExtrudeGeometry(lugShape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  lugGeo.translate(0, 0, -0.13);
  localDisposables.push(lugGeo);
  [
    [-1.08, 1.48, 0.18],
    [1.08, 1.48, -0.18],
    [-1.08, -1.48, Math.PI - 0.18],
    [1.08, -1.48, Math.PI + 0.18],
  ].forEach(([lx, ly, rot]) => {
    const lug = new THREE.Mesh(lugGeo, materials.primaryMetal);
    lug.position.set(lx, ly, -0.05);
    lug.rotation.z = rot;
    caseGroup.add(lug);
  });

  // Crown & pushers
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 28), materials.knurledMetal);
  crown.rotation.z = Math.PI / 2;
  crown.position.set(2.14, 0, 0);
  caseGroup.add(crown);
  [-0.75, 0.75].forEach((py) => {
    const pusher = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 18), materials.accentBrass);
    pusher.rotation.z = Math.PI / 2 - (py > 0 ? 0.35 : -0.35);
    pusher.position.set(1.94, py, 0);
    caseGroup.add(pusher);
  });
  registerPart(explodables, caseGroup, new THREE.Vector3(0, 0, -0.65), 'Titanium Case', 'Beveled lugs, knurled crown, and pushers');
  watchTilt.add(caseGroup);

  // Mainplate with Geneva stripes
  const plateGroup = new THREE.Group();
  const mainplate = new THREE.Mesh(new THREE.CylinderGeometry(1.64, 1.64, 0.18, 48), materials.genevaPlate);
  mainplate.rotation.x = Math.PI / 2;
  mainplate.position.z = -0.22;
  plateGroup.add(mainplate);
  registerPart(explodables, plateGroup, new THREE.Vector3(0, 0, -1.45), 'Geneva Mainplate', 'Côtes de Genève striped caliber bridge');
  watchTilt.add(plateGroup);

  // Gear train
  const gearsGroup = new THREE.Group();
  const gearSpecs = [
    { teeth: 24, r: 0.72, ir: 0.26, x: -0.45, y: 0.28, z: 0.04, speed: 0.55, mat: materials.accentBrass },
    { teeth: 18, r: 0.52, ir: 0.16, x: 0.58, y: 0.18, z: 0.1, speed: -0.73, mat: materials.primaryMetal },
    { teeth: 14, r: 0.38, ir: 0.1, x: 0.08, y: -0.62, z: 0.14, speed: 1.15, mat: materials.accentBrass },
  ];
  gearSpecs.forEach((g) => {
    const geo = createGearGeometry(g.teeth, g.r, g.ir, 0.12);
    localDisposables.push(geo);
    const mesh = new THREE.Mesh(geo, g.mat);
    mesh.position.set(g.x, g.y, g.z);
    gearsGroup.add(mesh);
    animated.push({ object: mesh, axis: 'z', speed: g.speed });

    const jewel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 16), materials.rubyJewel);
    jewel.rotation.x = Math.PI / 2;
    jewel.position.set(g.x, g.y, g.z + 0.02);
    gearsGroup.add(jewel);
  });

  // Balance spring spiral TubeGeometry
  const springPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 90; i++) {
    const a = i * 0.32;
    const rad = 0.12 + i * 0.004;
    springPts.push(new THREE.Vector3(Math.cos(a) * rad + 0.08, Math.sin(a) * rad - 0.62, 0.22));
  }
  const springGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(springPts), 84, 0.016, 6, false);
  localDisposables.push(springGeo);
  gearsGroup.add(new THREE.Mesh(springGeo, materials.bluedSteel));

  registerPart(explodables, gearsGroup, new THREE.Vector3(0, 0, 0.35), 'Gear Train & Balance', 'Involute wheels, ruby bearings, and blued hairspring');
  watchTilt.add(gearsGroup);

  // Chapter ring + dial markings
  const dialGroup = new THREE.Group();
  const dialMat = new THREE.MeshBasicMaterial({
    map: textures.chapterDial,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  localDisposables.push(dialMat);
  const dialPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 3.25), dialMat);
  dialPlane.position.z = 0.3;
  dialGroup.add(dialPlane);

  // Instanced micro screws around bezel edge
  const screwCount = 12;
  const screwGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12);
  localDisposables.push(screwGeo);
  const screws = new THREE.InstancedMesh(screwGeo, materials.bluedSteel, screwCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < screwCount; i++) {
    const angle = (i / screwCount) * Math.PI * 2;
    dummy.position.set(Math.cos(angle) * 1.56, Math.sin(angle) * 1.56, 0.28);
    dummy.rotation.x = Math.PI / 2;
    dummy.updateMatrix();
    screws.setMatrixAt(i, dummy.matrix);
  }
  screws.instanceMatrix.needsUpdate = true;
  screws.computeBoundingSphere();
  dialGroup.add(screws);
  registerPart(explodables, dialGroup, new THREE.Vector3(0, 0, 1.05), 'Chapter Ring & Screws', 'High-contrast dial indices with blued fasteners');
  watchTilt.add(dialGroup);

  // Blued steel hands
  const handsGroup = new THREE.Group();
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.96, 0.04), materials.bluedSteel);
  hourHand.position.set(0, 0.34, 0.36);
  const hPivot = new THREE.Group();
  hPivot.add(hourHand);
  hPivot.rotation.z = -0.8;
  handsGroup.add(hPivot);

  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.38, 0.04), materials.bluedSteel);
  minHand.position.set(0, 0.56, 0.42);
  const mPivot = new THREE.Group();
  mPivot.add(minHand);
  mPivot.rotation.z = 0.65;
  handsGroup.add(mPivot);
  animated.push({ object: mPivot, axis: 'z', speed: -0.22 });

  const secHand = new THREE.Mesh(new THREE.BoxGeometry(0.028, 1.58, 0.03), materials.accentBrass);
  secHand.position.set(0, 0.5, 0.47);
  const sPivot = new THREE.Group();
  sPivot.add(secHand);
  handsGroup.add(sPivot);
  animated.push({ object: sPivot, axis: 'z', speed: -1.0 });

  registerPart(explodables, handsGroup, new THREE.Vector3(0, 0, 1.55), 'Blued Steel Hands', 'Hours, minutes, and sweep seconds');
  watchTilt.add(handsGroup);

  // Domed sapphire crystal
  const crystalGroup = new THREE.Group();
  const crystal = new THREE.Mesh(
    new THREE.SphereGeometry(1.74, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.25),
    materials.sapphireGlass,
  );
  crystal.rotation.x = Math.PI / 2;
  crystal.position.z = -0.78;
  crystal.renderOrder = 10;
  crystalGroup.add(crystal);
  registerPart(explodables, crystalGroup, new THREE.Vector3(0, 0, 2.25), 'Sapphire Crystal', 'Domed anti-reflective optical lens');
  watchTilt.add(crystalGroup);

  return {
    group,
    explodables,
    animated,
    dispose: () => {
      localDisposables.forEach((d) => d.dispose());
    },
  };
}

export function buildTurbineModel(materials: StudioMaterialLibrary): BuiltStudioModel {
  const group = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const animated: AnimatedPart[] = [];
  const localDisposables: Array<{ dispose: () => void }> = [];

  // Ground mounting cradle
  const cradle = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.28, 2.6), materials.darkAnodized);
  plinth.position.y = 0.14;
  cradle.add(plinth);
  [-1.2, 1.2].forEach((x) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.65, 1.15), materials.secondaryMetal);
    strut.position.set(x, 1.05, 0);
    cradle.add(strut);
  });
  registerPart(explodables, cradle, new THREE.Vector3(0, -0.55, 0), 'Test Rig Pylon', 'Structural ground mount cradle');
  group.add(cradle);

  const axisGroup = new THREE.Group();
  axisGroup.position.set(0, 2.35, 0);
  axisGroup.rotation.y = Math.PI / 4;
  group.add(axisGroup);

  // Outer intake nacelle ring
  const nacelle = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.68, 2.1, 48, 1, true), materials.primaryMetal);
  ring.rotation.z = Math.PI / 2;
  ring.material.side = THREE.DoubleSide;
  ring.position.x = -1.1;
  nacelle.add(ring);

  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.11, 16, 56), materials.primaryMetal);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = -2.14;
  nacelle.add(lip);
  registerPart(explodables, nacelle, new THREE.Vector3(-1.35, 0, 0), 'Intake Nacelle', 'Contoured titanium shroud & leading lip');
  axisGroup.add(nacelle);

  // Spinning fan assembly (24 instanced blades + nose cone)
  const fanGroup = new THREE.Group();
  const conePts = [
    new THREE.Vector2(0, 0.9),
    new THREE.Vector2(0.18, 0.65),
    new THREE.Vector2(0.42, 0.2),
    new THREE.Vector2(0.55, -0.35),
    new THREE.Vector2(0, -0.35),
  ];
  const coneGeo = new THREE.LatheGeometry(conePts, 32);
  localDisposables.push(coneGeo);
  const nose = new THREE.Mesh(coneGeo, materials.darkAnodized);
  nose.rotation.z = Math.PI / 2;
  nose.position.x = -1.6;
  fanGroup.add(nose);

  const bladeGeo = new THREE.BoxGeometry(0.12, 1.15, 0.34);
  localDisposables.push(bladeGeo);
  const blades = new THREE.InstancedMesh(bladeGeo, materials.primaryMetal, 24);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    dummy.position.set(-1.35, Math.cos(a) * 1.05, Math.sin(a) * 1.05);
    dummy.rotation.set(a, 0.45, 0);
    dummy.updateMatrix();
    blades.setMatrixAt(i, dummy.matrix);
  }
  blades.instanceMatrix.needsUpdate = true;
  blades.computeBoundingSphere();
  fanGroup.add(blades);
  animated.push({ object: fanGroup, axis: 'x', speed: 1.6 });
  registerPart(explodables, fanGroup, new THREE.Vector3(-2.35, 0, 0), 'Fan Rotor Stage', '24 swept titanium blades with spinner cone');
  axisGroup.add(fanGroup);

  // Core combustor housing
  const coreGroup = new THREE.Group();
  const coreBody = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 2.2, 36), materials.secondaryMetal);
  coreBody.rotation.z = Math.PI / 2;
  coreBody.position.x = 0.6;
  coreGroup.add(coreBody);

  const heatBand = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.55, 36), materials.heatGlow);
  heatBand.rotation.z = Math.PI / 2;
  heatBand.position.x = 1.05;
  coreGroup.add(heatBand);
  registerPart(explodables, coreGroup, new THREE.Vector3(0.45, 0.4, 0), 'Combustor Core', 'High-pressure chamber with thermal liner');
  axisGroup.add(coreGroup);

  // Exhaust nozzle petals
  const nozzleGroup = new THREE.Group();
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.72, 1.45, 32, 1, true), materials.accentBrass);
  exhaust.rotation.z = -Math.PI / 2;
  exhaust.material.side = THREE.DoubleSide;
  exhaust.position.x = 2.38;
  nozzleGroup.add(exhaust);
  registerPart(explodables, nozzleGroup, new THREE.Vector3(1.9, 0, 0), 'Exhaust Nozzle', 'Variable-area convergent brass cone');
  axisGroup.add(nozzleGroup);

  return {
    group,
    explodables,
    animated,
    dispose: () => {
      localDisposables.forEach((d) => d.dispose());
    },
  };
}

export function buildPavilionModel(materials: StudioMaterialLibrary): BuiltStudioModel {
  const group = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const animated: AnimatedPart[] = [];

  // Stepped travertine plinth
  const plinth = new THREE.Group();
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.3, 4.8), materials.travertine);
  step1.position.y = 0.15;
  plinth.add(step1);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 3.8), materials.travertine);
  step2.position.y = 0.42;
  plinth.add(step2);
  registerPart(explodables, plinth, new THREE.Vector3(0, -0.5, 0), 'Travertine Plinth', 'Stepped honed stone podium');
  group.add(plinth);

  // Reflecting pool
  const pool = new THREE.Group();
  const water = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 2.1), materials.tintedGlass);
  water.position.set(-1.3, 0.32, 0.9);
  pool.add(water);
  registerPart(explodables, pool, new THREE.Vector3(-0.75, 0, 0.6), 'Reflecting Basin', 'Tinted glass architectural water plane');
  group.add(pool);

  // Curtain wall & interior glow
  const core = new THREE.Group();
  const glassBox = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.85, 2.4), materials.tintedGlass);
  glassBox.position.set(0.4, 1.48, -0.2);
  glassBox.renderOrder = 8;
  core.add(glassBox);

  const glowColumn = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.8), materials.warmEmissive);
  glowColumn.position.set(0.9, 1.3, -0.45);
  core.add(glowColumn);

  // Bronze mullions
  [-1.2, 0, 1.2, 2.0].forEach((mx) => {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.08), materials.accentBrass);
    mullion.position.set(mx, 1.48, 0.98);
    core.add(mullion);
  });
  registerPart(explodables, core, new THREE.Vector3(0, 0.6, 0), 'Glazed Curtain Wall', 'Bronze mullions with warm hearth core');
  group.add(core);

  // Cantilevered concrete roof slab
  const roof = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.34, 4.1), materials.concrete);
  slab.position.set(-0.2, 2.58, 0);
  roof.add(slab);
  const soffit = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.08, 3.8), materials.accentBrass);
  soffit.position.set(-0.2, 2.38, 0);
  roof.add(soffit);
  registerPart(explodables, roof, new THREE.Vector3(0, 1.55, 0), 'Cantilevered Roof', 'Board-formed concrete canopy with bronze soffit');
  group.add(roof);

  // Sculptural stair column
  const stair = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.3, 18), materials.primaryMetal);
  pole.position.set(-2.1, 1.4, -0.7);
  stair.add(pole);
  for (let i = 0; i < 10; i++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.28), materials.travertine);
    const a = i * 0.45;
    tread.position.set(-2.1 + Math.cos(a) * 0.42, 0.65 + i * 0.17, -0.7 + Math.sin(a) * 0.42);
    tread.rotation.y = -a;
    stair.add(tread);
  }
  registerPart(explodables, stair, new THREE.Vector3(-1.2, 0.35, -0.4), 'Spiral Stair', 'Helical travertine treads around steel column');
  group.add(stair);

  return { group, explodables, animated, dispose: () => {} };
}

export function buildMicroscopeModel(
  materials: StudioMaterialLibrary,
  textures: StudioTextureSet,
): BuiltStudioModel {
  const group = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const animated: AnimatedPart[] = [];
  const localDisposables: Array<{ dispose: () => void }> = [];

  // Heavy horseshoe base
  const base = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.34, 3.1), materials.darkAnodized);
  basePlate.position.set(0, 0.17, 0);
  base.add(basePlate);
  const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 28), materials.sapphireGlass);
  mirror.position.set(0, 0.68, 0.45);
  mirror.rotation.x = 0.55;
  base.add(mirror);
  registerPart(explodables, base, new THREE.Vector3(0, -0.5, 0), 'Weighted Base', 'Cast aluminum plinth with gimballed mirror');
  group.add(base);

  // Curved arm column
  const arm = new THREE.Group();
  const armShape = new THREE.Shape();
  armShape.moveTo(-0.28, 0.34);
  armShape.lineTo(0.28, 0.34);
  armShape.quadraticCurveTo(0.55, 2.2, 0.15, 3.45);
  armShape.lineTo(-0.32, 3.45);
  armShape.quadraticCurveTo(-0.08, 2.2, -0.28, 0.34);
  const armGeo = new THREE.ExtrudeGeometry(armShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelSegments: 2,
  });
  armGeo.translate(0, 0, -0.21);
  armGeo.rotateY(Math.PI / 2);
  localDisposables.push(armGeo);
  const armMesh = new THREE.Mesh(armGeo, materials.primaryMetal);
  armMesh.position.set(0, 0, -0.82);
  arm.add(armMesh);

  [-0.52, 0.52].forEach((kx) => {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 28), materials.knurledMetal);
    knob.rotation.z = Math.PI / 2;
    knob.position.set(kx, 1.38, -0.82);
    arm.add(knob);
  });
  registerPart(explodables, arm, new THREE.Vector3(0, 0, -0.9), 'Column & Focus Rack', 'Beveled arm with coaxial knurled focus knobs');
  group.add(arm);

  // Mechanical XY Stage with vernier scale
  const stage = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 1.56), materials.darkAnodized);
  plate.position.set(0, 1.75, 0.25);
  stage.add(plate);
  const vernMat = new THREE.MeshBasicMaterial({ map: textures.vernierScale });
  localDisposables.push(vernMat);
  const vernStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.16), vernMat);
  vernStrip.position.set(0, 1.83, 0.9);
  vernStrip.rotation.x = -Math.PI / 2;
  stage.add(vernStrip);
  registerPart(explodables, stage, new THREE.Vector3(0, 0, 0.95), 'XY Mechanical Stage', 'Calibrated vernier specimen platform');
  group.add(stage);

  // Revolving turret & objectives
  const turret = new THREE.Group();
  turret.position.set(0, 2.75, 0.45);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 0.18, 28), materials.secondaryMetal);
  turret.add(disc);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const obj = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.085, 0.62 - i * 0.1, 20),
      i === 0 ? materials.accentBrass : materials.primaryMetal,
    );
    obj.position.set(Math.sin(a) * 0.28, -0.32, Math.cos(a) * 0.28);
    obj.rotation.x = Math.cos(a) * 0.22;
    obj.rotation.z = -Math.sin(a) * 0.22;
    turret.add(obj);
  }
  animated.push({ object: turret, axis: 'y', speed: 0.25 });
  registerPart(explodables, turret, new THREE.Vector3(0, 0.45, 0.6), 'Objective Turret', 'Tri-lens brass and titanium nosepiece');
  group.add(turret);

  // Binocular eyepiece head
  const head = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.46, 1.3), materials.primaryMetal);
  body.position.set(0, 3.38, -0.05);
  head.add(body);
  [-0.28, 0.28].forEach((ex) => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.85, 24), materials.darkAnodized);
    tube.position.set(ex, 3.85, 0.45);
    tube.rotation.x = 0.65;
    head.add(tube);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 10, 24), materials.accentBrass);
    collar.position.set(ex, 4.18, 0.72);
    collar.rotation.x = 0.65 + Math.PI / 2;
    head.add(collar);
  });
  registerPart(explodables, head, new THREE.Vector3(0, 1.25, 0.3), 'Binocular Head', 'Dual angled optical eyepieces with brass trim');
  group.add(head);

  return {
    group,
    explodables,
    animated,
    dispose: () => {
      localDisposables.forEach((d) => d.dispose());
    },
  };
}

export function buildDataSculptureModel(
  table: ExtractedTable | null,
  materials: StudioMaterialLibrary,
): BuiltStudioModel {
  const group = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const animated: AnimatedPart[] = [];
  const localDisposables: Array<{ dispose: () => void }> = [];

  const series = table ? extractNumericSeries(table) : null;

  // Fallback sample sculpture if no table uploaded yet
  const labels = series ? series.labels : ['Q1', 'Q2', 'Q3', 'Q4'];
  const seriesNames = series ? series.seriesNames : ['Revenue', 'Margin'];
  const matrix = series
    ? series.matrix
    : [
        [42, 18],
        [58, 26],
        [51, 22],
        [76, 35],
      ];
  const maxAbs = series ? series.maxAbs : 76;

  const rowCount = labels.length;
  const colCount = seriesNames.length;
  const spacingX = Math.max(0.75, Math.min(1.4, 7.6 / Math.max(1, rowCount)));
  const spacingZ = Math.max(0.68, Math.min(1.15, 4.2 / Math.max(1, colCount)));
  const plinthW = Math.max(5.5, rowCount * spacingX + 1.8);
  const plinthD = Math.max(3.6, colCount * spacingZ + 1.8);

  // Slate exhibition plinth
  const plinthGroup = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(plinthW, 0.28, plinthD), materials.darkAnodized);
  base.position.y = 0.14;
  plinthGroup.add(base);
  registerPart(explodables, plinthGroup, new THREE.Vector3(0, -0.45, 0), table?.title || 'Sample Data Matrix', 'Machined slate presentation base');
  group.add(plinthGroup);

  const barColors = [0xf59e0b, 0x38bdf8, 0x10b981, 0xa78bfa, 0xfb7185, 0x94a3b8];
  const barMats = seriesNames.map((_n, idx) => {
    const m = new THREE.MeshPhysicalMaterial({
      color: barColors[idx % barColors.length],
      metalness: 0.72,
      roughness: 0.24,
      clearcoat: 0.35,
      clearcoatRoughness: 0.2,
    });
    localDisposables.push(m);
    return m;
  });

  const maxH = 3.85;
  const barW = spacingX * 0.62;
  const barD = spacingZ * 0.62;

  for (let r = 0; r < rowCount; r++) {
    const x = (r - (rowCount - 1) / 2) * spacingX;

    // Row plaque label on front face of plinth
    const labelTex = createTextLabelTexture(labels[r], {
      width: 256,
      height: 64,
      fontSize: 28,
      color: '#e2e8f0',
    });
    localDisposables.push(labelTex);
    const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true });
    localDisposables.push(labelMat);
    const labelMesh = new THREE.Mesh(new THREE.PlaneGeometry(spacingX * 0.9, 0.26), labelMat);
    labelMesh.position.set(x, 0.31, plinthD / 2 - 0.38);
    labelMesh.rotation.x = -Math.PI / 2;
    group.add(labelMesh);

    for (let c = 0; c < colCount; c++) {
      const val = matrix[r][c] ?? 0;
      const norm = Math.max(0.06, Math.abs(val) / maxAbs);
      const h = norm * maxH;
      const z = (c - (colCount - 1) / 2) * spacingZ;

      const barGeo = new THREE.BoxGeometry(barW, h, barD);
      localDisposables.push(barGeo);
      const bar = new THREE.Mesh(barGeo, barMats[c]);
      bar.position.set(x, 0.28 + h / 2, z);
      bar.castShadow = true;
      bar.receiveShadow = true;
      bar.layers.enable(1);
      bar.userData.inspect = {
        name: `${labels[r]} · ${seriesNames[c]}`,
        detail: `${table?.title || 'Sample Data'}`,
        value: val.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      };

      explodables.push({
        object: bar,
        basePos: bar.position.clone(),
        offset: new THREE.Vector3(0, c * 0.35, (c - (colCount - 1) / 2) * 0.35),
      });
      group.add(bar);
    }
  }

  return {
    group,
    explodables,
    animated,
    dispose: () => {
      localDisposables.forEach((d) => d.dispose());
    },
  };
}
