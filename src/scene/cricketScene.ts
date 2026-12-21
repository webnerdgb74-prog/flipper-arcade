import * as THREE from 'three';
import type { BallOutcomeKind, DeliveryPlan, PitchId, ShotType, TimingQuality, WeatherId } from '../types.ts';
import { PITCH_CONFIGS, WEATHER_CONFIGS } from '../cricket/config.ts';

function createTurfTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const stripes = 18;
  const sw = 1024 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#85a676' : '#739565';
    ctx.fillRect(i * sw, 0, sw, 1024);
  }
  // Subtle organic turf speckle
  for (let i = 0; i < 6500; i++) {
    const a = Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,240,${a})` : `rgba(30,45,25,${a})`;
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

function createPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  // Rolled clay deck
  ctx.fillStyle = '#c8b28d';
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle clay variation & bowler footmarks
  for (let i = 0; i < 4800; i++) {
    const alpha = Math.random() * 0.09;
    ctx.fillStyle = Math.random() > 0.48 ? `rgba(250,242,226,${alpha})` : `rgba(110,92,65,${alpha})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 1024, 3, 4);
  }

  // Soft worn patches near good-length zones
  const patchGrad1 = ctx.createRadialGradient(256, 220, 12, 256, 220, 95);
  patchGrad1.addColorStop(0, 'rgba(130, 108, 76, 0.28)');
  patchGrad1.addColorStop(1, 'rgba(130, 108, 76, 0)');
  ctx.fillStyle = patchGrad1;
  ctx.fillRect(140, 100, 232, 240);

  const patchGrad2 = ctx.createRadialGradient(256, 804, 12, 256, 804, 95);
  patchGrad2.addColorStop(0, 'rgba(130, 108, 76, 0.28)');
  patchGrad2.addColorStop(1, 'rgba(130, 108, 76, 0)');
  ctx.fillStyle = patchGrad2;
  ctx.fillRect(140, 680, 232, 240);

  // Crisp chalk white creases
  ctx.strokeStyle = 'rgba(250, 252, 255, 0.94)';
  ctx.lineWidth = 10;

  const drawCreaseSet = (yBase: number, dir: number) => {
    // Bowling crease
    ctx.beginPath();
    ctx.moveTo(96, yBase);
    ctx.lineTo(416, yBase);
    ctx.stroke();

    // Popping crease (in front)
    const yPop = yBase + dir * 64;
    ctx.beginPath();
    ctx.moveTo(46, yPop);
    ctx.lineTo(466, yPop);
    ctx.stroke();

    // Return creases
    ctx.beginPath();
    ctx.moveTo(96, yBase - dir * 34);
    ctx.lineTo(96, yPop);
    ctx.moveTo(416, yBase - dir * 34);
    ctx.lineTo(416, yPop);
    ctx.stroke();
  };

  drawCreaseSet(118, 1);
  drawCreaseSet(906, -1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

function createCricketerGroup(options: {
  jerseyColor: number;
  padColor: number;
  helmetColor?: number;
  isBatsman: boolean;
}): {
  group: THREE.Group;
  rightArmPivot: THREE.Group;
  batPivot: THREE.Group;
  torsoPivot: THREE.Group;
} {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc69070, roughness: 0.65, metalness: 0.02 });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: options.jerseyColor,
    roughness: 0.78,
    metalness: 0.04,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: 0xe6e8ed,
    roughness: 0.85,
    metalness: 0.02,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: options.padColor,
    roughness: 0.42,
    metalness: 0.06,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1e242e,
    roughness: 0.55,
    metalness: 0.1,
  });
  const willowMat = new THREE.MeshStandardMaterial({
    color: 0xd9be8c,
    roughness: 0.52,
    metalness: 0.02,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.9,
    metalness: 0.0,
  });

  // Legs + batting pads
  [-0.17, 0.17].forEach((xOff) => {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), shoeMat);
    shoe.position.set(xOff, 0.05, 0.04);
    shoe.castShadow = true;
    group.add(shoe);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.78, 12), trouserMat);
    leg.position.set(xOff, 0.46, 0);
    leg.castShadow = true;
    group.add(leg);

    if (options.isBatsman) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.62, 0.12), padMat);
      pad.position.set(xOff, 0.42, 0.09);
      pad.castShadow = true;
      group.add(pad);
    }
  });

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.88, 0);
  group.add(torsoPivot);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.62, 14), jerseyMat);
  torso.position.set(0, 0.31, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Collar trim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.026, 8, 18), trouserMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.62, 0);
  torsoPivot.add(collar);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), skinMat);
  head.position.set(0, 0.8, 0);
  head.castShadow = true;
  torsoPivot.add(head);

  if (options.helmetColor !== undefined) {
    const helmetMat = new THREE.MeshPhysicalMaterial({
      color: options.helmetColor,
      roughness: 0.25,
      metalness: 0.25,
      clearcoat: 0.75,
      clearcoatRoughness: 0.15,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
      helmetMat,
    );
    dome.position.set(0, 0.82, -0.01);
    dome.castShadow = true;
    torsoPivot.add(dome);

    // Visor brim
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.14), helmetMat);
    brim.position.set(0, 0.82, 0.16);
    brim.rotation.x = 0.2;
    torsoPivot.add(brim);

    // Steel grille
    const grille = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.012, 6, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.9, roughness: 0.25 }),
    );
    grille.position.set(0, 0.72, 0.12);
    grille.rotation.x = Math.PI * 0.48;
    torsoPivot.add(grille);
  } else {
    // Bowler cap
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
      jerseyMat,
    );
    cap.position.set(0, 0.83, 0);
    torsoPivot.add(cap);
  }

  // Left arm
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.56, 10), skinMat);
  leftArm.position.set(-0.29, 0.34, options.isBatsman ? 0.1 : 0);
  leftArm.rotation.z = 0.2;
  leftArm.rotation.x = options.isBatsman ? -0.55 : 0;
  leftArm.castShadow = true;
  torsoPivot.add(leftArm);

  // Right arm pivot (for bowling wheel or batting swing)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.27, 0.54, 0);
  torsoPivot.add(rightArmPivot);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.54, 10), skinMat);
  rightArm.position.set(0.02, -0.24, 0.06);
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);

  // Bat pivot attached to hands for batsman
  const batPivot = new THREE.Group();
  batPivot.position.set(-0.08, -0.45, 0.18);
  rightArmPivot.add(batPivot);

  if (options.isBatsman) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.32, 10), gripMat);
    handle.position.set(0, 0.05, 0);
    batPivot.add(handle);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.085, 0);
    bladeShape.lineTo(0.085, 0);
    bladeShape.lineTo(0.09, -0.68);
    bladeShape.quadraticCurveTo(0, -0.74, -0.09, -0.68);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.022);
    const blade = new THREE.Mesh(bladeGeo, willowMat);
    blade.position.set(0, -0.1, 0);
    blade.castShadow = true;
    batPivot.add(blade);
  }

  return { group, rightArmPivot, batPivot, torsoPivot };
}

interface BailPhysics {
  mesh: THREE.Mesh;
  originPos: THREE.Vector3;
  originRot: THREE.Euler;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  flying: boolean;
}

export interface CricketSceneController {
  root: THREE.Group;
  applyConditions: (weatherId: WeatherId, pitchId: PitchId) => void;
  startDelivery: (plan: DeliveryPlan) => void;
  triggerShotOutcome: (
    shot: ShotType,
    outcome: BallOutcomeKind,
    timingQuality: TimingQuality,
    plan: DeliveryPlan,
  ) => void;
  resetReady: () => void;
  update: (dt: number, elapsed: number) => void;
  getBackgroundColor: () => number;
  getFogParams: () => { color: number; density: number };
  dispose: () => void;
}

export function buildCricketStadium(
  maxAnisotropy: number,
  initialWeather: WeatherId,
  initialPitch: PitchId,
): CricketSceneController {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const turfTexture = track(createTurfTexture(maxAnisotropy));
  const pitchTexture = track(createPitchTexture(maxAnisotropy));

  // 1. Outfield turf (extended generously beyond boundary)
  const outfieldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: turfTexture,
      roughness: WEATHER_CONFIGS[initialWeather].turfRoughness,
      metalness: 0.0,
      clearcoat: WEATHER_CONFIGS[initialWeather].turfClearcoat,
      clearcoatRoughness: 0.25,
    }),
  );
  const outfieldGeo = track(new THREE.CircleGeometry(68, 64));
  const outfield = new THREE.Mesh(outfieldGeo, outfieldMat);
  outfield.rotation.x = -Math.PI / 2;
  outfield.receiveShadow = true;
  root.add(outfield);

  // Subtle 30-yard fielding circle
  const circleLineMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const circleLine = new THREE.Mesh(track(new THREE.RingGeometry(19.85, 20.02, 72)), circleLineMat);
  circleLine.rotation.x = -Math.PI / 2;
  circleLine.position.y = 0.015;
  root.add(circleLine);

  // Boundary rope (white cushion ring)
  const ropeMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 }));
  const rope = new THREE.Mesh(track(new THREE.TorusGeometry(32.5, 0.16, 10, 96)), ropeMat);
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 0.12;
  root.add(rope);

  // 2. Central 22-yard clay pitch (raised slightly so zero z-fighting)
  const pitchMat = track(
    new THREE.MeshPhysicalMaterial({
      color: PITCH_CONFIGS[initialPitch].pitchTint,
      map: pitchTexture,
      roughness: PITCH_CONFIGS[initialPitch].pitchRoughness,
      metalness: 0.02,
      clearcoat: initialWeather === 'rainy' ? 0.35 : 0.0,
      clearcoatRoughness: 0.35,
    }),
  );
  const pitchGeo = track(new THREE.BoxGeometry(3.2, 0.04, 21.5));
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.position.set(0, 0.02, 0);
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);

  // 3. Wooden stumps & bails at both ends
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0xead4ab, roughness: 0.48, metalness: 0.02 }));
  const strikerBails: BailPhysics[] = [];

  const addWicket = (zPos: number, trackBails: boolean) => {
    const stumpGroup = new THREE.Group();
    stumpGroup.position.set(0, 0.04, zPos);
    [-0.14, 0, 0.14].forEach((x) => {
      const stump = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.028, 0.028, 0.92, 12)),
        woodMat,
      );
      stump.position.set(x, 0.46, 0);
      stump.castShadow = true;
      stumpGroup.add(stump);
    });

    [-0.07, 0.07].forEach((x) => {
      const bail = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.017, 0.017, 0.135, 10)),
        track(new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.35 })),
      );
      bail.rotation.z = Math.PI / 2;
      bail.position.set(x, 0.935, 0);
      bail.castShadow = true;
      stumpGroup.add(bail);
      if (trackBails) {
        strikerBails.push({
          mesh: bail,
          originPos: bail.position.clone(),
          originRot: bail.rotation.clone(),
          vel: new THREE.Vector3(),
          angVel: new THREE.Vector3(),
          flying: false,
        });
      }
    });

    root.add(stumpGroup);
  };

  addWicket(8.6, true); // Striker end (near batsman)
  addWicket(-8.6, false); // Non-striker / bowler end

  // 4. Sightscreens behind each wicket
  const sightMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.7 }));
  const frameMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 }));
  [-34.2, 34.2].forEach((z) => {
    const screen = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 4.2, 0.25)), sightMat);
    screen.position.set(0, 2.2, z);
    screen.castShadow = true;
    root.add(screen);
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(8.9, 0.22, 0.35)), frameMat);
    bar.position.set(0, 0.12, z);
    root.add(bar);
  });

  // 5. Tiered stadium bowl + instanced crowd + advertising boards
  const bowlMat = track(new THREE.MeshStandardMaterial({ color: 0x363d48, roughness: 0.88, metalness: 0.08 }));
  for (let tier = 0; tier < 3; tier++) {
    const innerR = 35.5 + tier * 3.8;
    const height = 2.0 + tier * 1.4;
    const ring = new THREE.Mesh(
      track(new THREE.CylinderGeometry(innerR + 2.6, innerR, height, 48, 1, true)),
      bowlMat,
    );
    ring.position.y = height * 0.5;
    ring.material.side = THREE.DoubleSide;
    root.add(ring);
  }

  // Boundary hoardings
  const hoardingMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.2 }),
  );
  const hoarding = new THREE.Mesh(
    track(new THREE.CylinderGeometry(34.1, 34.1, 1.05, 64, 1, true)),
    hoardingMat,
  );
  hoarding.position.y = 0.52;
  hoarding.material.side = THREE.BackSide;
  root.add(hoarding);

  // Instanced spectators for rich match-day atmosphere
  const specCount = 260;
  const specGeo = track(new THREE.CapsuleGeometry(0.26, 0.45, 4, 8));
  const specMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
  const spectators = new THREE.InstancedMesh(specGeo, specMat, specCount);
  const dummy = new THREE.Object3D();
  const palette = [0x3b82f6, 0xef4444, 0xf59e0b, 0xe2e8f0, 0x10b981, 0x6366f1, 0xec4899, 0x64748b];
  const color = new THREE.Color();
  for (let i = 0; i < specCount; i++) {
    const angle = (i / specCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
    // Leave gaps behind sightscreens
    if (Math.abs(Math.sin(angle)) > 0.94 && Math.abs(Math.cos(angle)) < 0.22) {
      dummy.position.set(0, -10, 0);
      dummy.scale.setScalar(0.01);
    } else {
      const tier = i % 3;
      const r = 36.2 + tier * 3.8 + Math.random() * 1.1;
      dummy.position.set(Math.cos(angle) * r, 1.2 + tier * 1.35, Math.sin(angle) * r);
      dummy.rotation.y = -angle;
      const s = 0.85 + Math.random() * 0.3;
      dummy.scale.set(s, s, s);
    }
    dummy.updateMatrix();
    spectators.setMatrixAt(i, dummy.matrix);
    color.setHex(palette[i % palette.length]);
    spectators.setColorAt(i, color);
  }
  spectators.instanceMatrix.needsUpdate = true;
  if (spectators.instanceColor) spectators.instanceColor.needsUpdate = true;
  spectators.computeBoundingSphere();
  root.add(spectators);

  // 6. Four stadium floodlight pylons
  const poleMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.45 }));
  const lampHeadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfff0d0,
      emissiveIntensity: WEATHER_CONFIGS[initialWeather].floodlightIntensity,
      roughness: 0.2,
    }),
  );
  const floodLights: THREE.PointLight[] = [];

  [
    [-29, -29],
    [29, -29],
    [-29, 29],
    [29, 29],
  ].forEach(([px, pz]) => {
    const pylon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.52, 22, 10)), poleMat);
    pylon.position.set(px, 11, pz);
    root.add(pylon);

    const bank = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 2.2, 0.65)), lampHeadMat);
    bank.position.set(px, 21.8, pz);
    bank.lookAt(0, 0, 0);
    root.add(bank);

    const pLight = new THREE.PointLight(0xfff4df, WEATHER_CONFIGS[initialWeather].floodlightIntensity * 26, 75, 1.4);
    pLight.position.set(px * 0.9, 20.5, pz * 0.9);
    root.add(pLight);
    floodLights.push(pLight);
  });

  // 7. Gradient sky dome
  const skyUniforms = {
    topColor: { value: new THREE.Color(WEATHER_CONFIGS[initialWeather].skyTop) },
    bottomColor: { value: new THREE.Color(WEATHER_CONFIGS[initialWeather].skyHorizon) },
  };
  const skyMat = track(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = clamp(normalize(vWorldPosition).y, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.65)), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  const skyDome = new THREE.Mesh(track(new THREE.SphereGeometry(120, 28, 18)), skyMat);
  root.add(skyDome);

  // 8. Rain particle streaks (LineSegments, zero GC update)
  const rainCount = 720;
  const rainPositions = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const x = (Math.random() - 0.5) * 44;
    const y = Math.random() * 20;
    const z = (Math.random() - 0.5) * 44;
    const idx = i * 6;
    rainPositions[idx] = x;
    rainPositions[idx + 1] = y;
    rainPositions[idx + 2] = z;
    rainPositions[idx + 3] = x - 0.14;
    rainPositions[idx + 4] = y - 0.95;
    rainPositions[idx + 5] = z;
  }
  const rainGeo = track(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = track(
    new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: WEATHER_CONFIGS[initialWeather].rainOpacity,
      depthWrite: false,
    }),
  );
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = initialWeather === 'rainy';
  root.add(rainLines);

  // 9. Batsman & Bowler
  const batsman = createCricketerGroup({
    jerseyColor: 0x1d4ed8,
    padColor: 0xf1f5f9,
    helmetColor: 0x0f2557,
    isBatsman: true,
  });
  batsman.group.position.set(-0.55, 0.04, 7.6);
  batsman.group.rotation.y = Math.PI - 0.35;
  root.add(batsman.group);

  const bowler = createCricketerGroup({
    jerseyColor: 0x0f766e,
    padColor: 0xf1f5f9,
    isBatsman: false,
  });
  bowler.group.position.set(0.55, 0.04, -10.8);
  bowler.group.rotation.y = 0;
  root.add(bowler.group);

  // 10. Cricket Ball with stitched white seam ring
  const ballGroup = new THREE.Group();
  const ballMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.11, 20, 16)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0x991b1b,
        roughness: 0.24,
        metalness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
      }),
    ),
  );
  ballMesh.castShadow = true;
  ballGroup.add(ballMesh);

  const seamRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.112, 0.012, 8, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.8 })),
  );
  seamRing.rotation.y = Math.PI / 2;
  ballGroup.add(seamRing);
  ballGroup.position.set(0.55, 1.8, -8.8);
  root.add(ballGroup);

  // Pitch bounce ring marker
  const bounceMarkerMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const bounceMarker = new THREE.Mesh(track(new THREE.RingGeometry(0.24, 0.36, 28)), bounceMarkerMat);
  bounceMarker.rotation.x = -Math.PI / 2;
  bounceMarker.position.set(0, 0.055, 4.6);
  root.add(bounceMarker);

  // Swing trajectory trail line (60 points)
  const trailCount = 48;
  const trailPositions = new Float32Array(trailCount * 3);
  const trailGeo = track(new THREE.BufferGeometry());
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  const trailMat = track(
    new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.55,
    }),
  );
  const trailLine = new THREE.Line(trailGeo, trailMat);
  trailLine.visible = false;
  root.add(trailLine);

  // Animation state
  let currentWeather: WeatherId = initialWeather;
  let currentPitch: PitchId = initialPitch;
  let phase: 'idle' | 'runup' | 'delivery' | 'hit' | 'wicket-fall' = 'idle';
  let phaseTime = 0;
  let activePlan: DeliveryPlan | null = null;
  let hitOrigin = new THREE.Vector3(0, 0.7, 7.3);
  let hitVelocity = new THREE.Vector3();
  let batSwingTarget = 0;
  let batSwingCurrent = 0;
  let batLiftTarget = 0;
  let batLiftCurrent = 0;
  let swingFadeTimer = 0;

  const resetReady = () => {
    phase = 'idle';
    phaseTime = 0;
    activePlan = null;
    bowler.group.position.set(0.55, 0.04, -10.8);
    bowler.rightArmPivot.rotation.x = 0;
    ballGroup.position.set(0.55, 1.85, -8.8);
    ballGroup.visible = true;
    bounceMarkerMat.opacity = 0;
    trailLine.visible = false;
    batSwingTarget = 0;
    batLiftTarget = 0;

    strikerBails.forEach((b) => {
      b.flying = false;
      b.mesh.position.copy(b.originPos);
      b.mesh.rotation.copy(b.originRot);
      b.vel.set(0, 0, 0);
      b.angVel.set(0, 0, 0);
    });
  };

  const applyConditions = (weatherId: WeatherId, pitchId: PitchId) => {
    currentWeather = weatherId;
    currentPitch = pitchId;
    const weather = WEATHER_CONFIGS[weatherId];
    const pitch = PITCH_CONFIGS[pitchId];

    skyUniforms.topColor.value.setHex(weather.skyTop);
    skyUniforms.bottomColor.value.setHex(weather.skyHorizon);

    outfieldMat.color.setHex(weather.turfColor).multiplyScalar(1.38);
    outfieldMat.roughness = weather.turfRoughness;
    outfieldMat.clearcoat = weather.turfClearcoat;
    outfieldMat.needsUpdate = true;

    pitchMat.color.setHex(pitch.pitchTint).lerp(new THREE.Color(weather.pitchColor), 0.35);
    pitchMat.roughness = Math.min(pitch.pitchRoughness, weather.pitchRoughness);
    pitchMat.clearcoat = weatherId === 'rainy' ? 0.38 : 0.0;
    pitchMat.needsUpdate = true;

    lampHeadMat.emissiveIntensity = weather.floodlightIntensity;
    floodLights.forEach((l) => {
      l.intensity = weather.floodlightIntensity * 26;
    });

    rainMat.opacity = weather.rainOpacity;
    rainLines.visible = weatherId === 'rainy';
  };

  const buildTrailPreview = (plan: DeliveryPlan) => {
    const startX = 0.55;
    const startZ = -8.6;
    const endZ = 7.45;
    const bounceT = (plan.bounceZ - startZ) / (endZ - startZ);
    const posAttr = trailGeo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < trailCount; i++) {
      const t = i / (trailCount - 1);
      const z = THREE.MathUtils.lerp(startZ, endZ, t);
      let x = startX * (1 - t);
      // Air swing parabola peaking near the batsman
      x += plan.swingMeters * Math.pow(t, 1.85);
      if (t > bounceT) {
        const postT = (t - bounceT) / Math.max(0.05, 1 - bounceT);
        x += plan.seamShift * postT;
      }
      let y = 0.14;
      if (t <= bounceT) {
        const u = t / Math.max(0.05, bounceT);
        y = THREE.MathUtils.lerp(2.05, 0.14, u * u);
      } else {
        const u = (t - bounceT) / Math.max(0.05, 1 - bounceT);
        y = 0.14 + Math.sin(u * Math.PI * 0.68) * plan.bounceHeight;
      }
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
    trailLine.visible = true;
    trailMat.opacity = Math.abs(plan.swingDeg) >= 1.8 ? 0.62 : 0.34;
    trailMat.color.setHex(Math.abs(plan.swingDeg) >= 2.0 ? 0x38bdf8 : 0xfbbf24);

    // Move bounce ring to exact pitch location
    const bounceX = startX * (1 - bounceT) + plan.swingMeters * Math.pow(bounceT, 1.85);
    bounceMarker.position.set(bounceX, 0.055, plan.bounceZ);
    bounceMarkerMat.opacity = 0.72;
  };

  const startDelivery = (plan: DeliveryPlan) => {
    resetReady();
    activePlan = plan;
    phase = 'delivery';
    phaseTime = 0;
    buildTrailPreview(plan);
  };

  const triggerShotOutcome = (
    shot: ShotType,
    outcome: BallOutcomeKind,
    timingQuality: TimingQuality,
    plan: DeliveryPlan,
  ) => {
    phaseTime = 0;
    bounceMarkerMat.opacity = 0;
    trailLine.visible = false;
    swingFadeTimer = 0.85;

    // Batsman swing animation
    batLiftTarget = shot === 'loft' ? -2.25 : shot === 'drive' ? -1.45 : -0.6;
    batSwingTarget = shot === 'defend' ? 0.25 : 0.95;

    hitOrigin.copy(ballGroup.position);

    if (outcome === 'wicket') {
      phase = 'wicket-fall';
      if (timingQuality === 'miss' || plan.kind === 'yorker' || plan.kind === 'inswinger') {
        // Send ball crashing through the stumps + knock bails flying!
        hitVelocity.set((Math.random() - 0.5) * 2.5, 1.8, 9.5);
        strikerBails.forEach((b, idx) => {
          b.flying = true;
          b.vel.set((idx === 0 ? -1.8 : 2.1) + (Math.random() - 0.5) * 1.4, 4.6 + Math.random() * 1.8, 3.8 + Math.random() * 2.6);
          b.angVel.set(8 + Math.random() * 6, 4 + Math.random() * 5, 9 + Math.random() * 6);
        });
      } else {
        // Skied catch / edge
        hitVelocity.set(
          (Math.random() > 0.5 ? 1 : -1) * (4.5 + Math.random() * 4),
          11.5,
          shot === 'loft' ? -12 : 4.5,
        );
      }
      return;
    }

    phase = 'hit';
    const outfieldFactor = WEATHER_CONFIGS[currentWeather].outfieldSpeed;

    if (outcome === 'six') {
      const side = (Math.random() - 0.5) * 14;
      hitVelocity.set(side, 16.5, -28.5);
    } else if (outcome === 'four') {
      const side = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 14);
      hitVelocity.set(side, 3.8, -28 * Math.max(0.88, outfieldFactor));
    } else if (outcome === 'three' || outcome === 'two') {
      hitVelocity.set((Math.random() > 0.5 ? 1 : -1) * 13, 3.2, -16 * outfieldFactor);
    } else if (outcome === 'single') {
      hitVelocity.set((Math.random() - 0.5) * 10, 2.2, -9.5);
    } else {
      // dot ball
      hitVelocity.set((Math.random() - 0.5) * 2.2, 0.8, timingQuality === 'miss' ? 8.5 : -2.6);
    }
  };

  // Apply initial weather & pitch
  applyConditions(initialWeather, initialPitch);

  const update = (dt: number, elapsed: number) => {
    // 1. Update rain streaks if rainy
    if (rainLines.visible) {
      const attr = rainGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        const idx = i * 6;
        let x = arr[idx] - dt * 2.6;
        let y = arr[idx + 1] - dt * 24;
        const z = arr[idx + 2];
        if (y < 0.05) {
          y = 18 + Math.random() * 4;
          x = (Math.random() - 0.5) * 44;
        }
        arr[idx] = x;
        arr[idx + 1] = y;
        arr[idx + 2] = z;
        arr[idx + 3] = x - 0.14;
        arr[idx + 4] = y - 0.95;
        arr[idx + 5] = z;
      }
      attr.needsUpdate = true;
    }

    // 2. Gentle batsman ready breathing
    batsman.torsoPivot.rotation.y = Math.sin(elapsed * 1.8) * 0.04;
    if (swingFadeTimer > 0) {
      swingFadeTimer -= dt;
      if (swingFadeTimer <= 0) {
        batLiftTarget = 0;
        batSwingTarget = 0;
      }
    }
    batLiftCurrent = THREE.MathUtils.damp(batLiftCurrent, batLiftTarget, 14, dt);
    batSwingCurrent = THREE.MathUtils.damp(batSwingCurrent, batSwingTarget, 14, dt);
    batsman.rightArmPivot.rotation.x = batLiftCurrent;
    batsman.batPivot.rotation.x = batSwingCurrent;

    // 3. Ball & bowler phase choreography
    if (phase === 'delivery' && activePlan) {
      phaseTime += dt * 1000;
      const total = Math.max(400, activePlan.flightDurationMs);
      const t = Math.min(1, phaseTime / total);

      // Bowler delivers smoothly
      bowler.group.position.z = THREE.MathUtils.lerp(-10.8, -8.3, Math.min(1, t * 2.6));
      bowler.rightArmPivot.rotation.x = -Math.min(1, t * 2.4) * Math.PI * 1.65;

      const startX = 0.55;
      const startZ = -8.6;
      const endZ = 7.45;
      const bounceT = (activePlan.bounceZ - startZ) / (endZ - startZ);

      let x = startX * (1 - t) + activePlan.swingMeters * Math.pow(t, 1.85);
      if (t > bounceT) {
        const postT = (t - bounceT) / Math.max(0.05, 1 - bounceT);
        x += activePlan.seamShift * postT;
      }

      const z = THREE.MathUtils.lerp(startZ, endZ, t);
      let y = 0.14;
      if (t <= bounceT) {
        const u = t / Math.max(0.05, bounceT);
        y = THREE.MathUtils.lerp(2.05, 0.14, u * u);
      } else {
        const u = (t - bounceT) / Math.max(0.05, 1 - bounceT);
        y = 0.14 + Math.sin(u * Math.PI * 0.68) * activePlan.bounceHeight;
      }

      ballGroup.position.set(x, y, z);
      ballGroup.rotation.x += dt * 28;
      ballGroup.rotation.z += dt * (activePlan.swingDeg * 2.2);

      // Gentle pulse of bounce marker ring size via scale (not UI dot!)
      const scale = 0.95 + Math.sin(elapsed * 8) * 0.12;
      bounceMarker.scale.setScalar(scale);

      // Hold near crease until shot trigger resolves if player waits
      if (t >= 1) {
        ballGroup.position.set(x, Math.max(0.55, y), 7.45);
      }
    } else if (phase === 'hit' || phase === 'wicket-fall') {
      phaseTime += dt;
      ballGroup.position.addScaledVector(hitVelocity, dt);
      hitVelocity.y -= 15.5 * dt; // gravity
      if (ballGroup.position.y < 0.12) {
        ballGroup.position.y = 0.12;
        hitVelocity.y = Math.abs(hitVelocity.y) * 0.42;
        hitVelocity.x *= 0.84;
        hitVelocity.z *= 0.84;
      }
      ballGroup.rotation.x += dt * 22;

      // Update flying bails if bowled
      strikerBails.forEach((b) => {
        if (!b.flying) return;
        b.mesh.position.addScaledVector(b.vel, dt);
        b.vel.y -= 18 * dt;
        b.mesh.rotation.x += b.angVel.x * dt;
        b.mesh.rotation.y += b.angVel.y * dt;
        b.mesh.rotation.z += b.angVel.z * dt;
        if (b.mesh.position.y < 0.04) {
          b.mesh.position.y = 0.04;
          b.vel.multiplyScalar(0.3);
          b.angVel.multiplyScalar(0.3);
        }
      });
    }
  };

  return {
    root,
    applyConditions,
    startDelivery,
    triggerShotOutcome,
    resetReady,
    update,
    getBackgroundColor: () => WEATHER_CONFIGS[currentWeather].skyHorizon,
    getFogParams: () => ({
      color: WEATHER_CONFIGS[currentWeather].fogColor,
      density: WEATHER_CONFIGS[currentWeather].fogDensity,
    }),
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
