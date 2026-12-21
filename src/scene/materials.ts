import * as THREE from 'three';
import type { FinishId, FinishMeta } from '../types.ts';
import type { StudioTextureSet } from './textures.ts';

export const FINISH_PRESETS: FinishMeta[] = [
  {
    id: 'titanium',
    label: 'Brushed Titanium',
    swatch: '#9aa4b2',
    metalColor: 0xadb7c4,
    accentColor: 0xd98f2b,
    roughness: 0.28,
    metalness: 0.92,
  },
  {
    id: 'champagne',
    label: 'Champagne Gold',
    swatch: '#c8a976',
    metalColor: 0xd4b580,
    accentColor: 0x456990,
    roughness: 0.24,
    metalness: 0.95,
  },
  {
    id: 'obsidian',
    label: 'Obsidian Matte',
    swatch: '#2d323b',
    metalColor: 0x2c313a,
    accentColor: 0xe09f3e,
    roughness: 0.44,
    metalness: 0.72,
  },
  {
    id: 'cobalt',
    label: 'Anodized Slate',
    swatch: '#4a6484',
    metalColor: 0x4c688c,
    accentColor: 0xcfd6de,
    roughness: 0.3,
    metalness: 0.88,
  },
];

export interface StudioMaterialLibrary {
  primaryMetal: THREE.MeshPhysicalMaterial;
  secondaryMetal: THREE.MeshPhysicalMaterial;
  accentBrass: THREE.MeshPhysicalMaterial;
  bluedSteel: THREE.MeshPhysicalMaterial;
  genevaPlate: THREE.MeshPhysicalMaterial;
  darkAnodized: THREE.MeshStandardMaterial;
  knurledMetal: THREE.MeshStandardMaterial;
  rubberMatte: THREE.MeshStandardMaterial;
  sapphireGlass: THREE.MeshPhysicalMaterial;
  tintedGlass: THREE.MeshPhysicalMaterial;
  rubyJewel: THREE.MeshPhysicalMaterial;
  concrete: THREE.MeshStandardMaterial;
  travertine: THREE.MeshStandardMaterial;
  warmEmissive: THREE.MeshStandardMaterial;
  heatGlow: THREE.MeshStandardMaterial;
  applyFinish: (finishId: FinishId) => void;
  setWireframe: (enabled: boolean) => void;
  dispose: () => void;
}

export function createStudioMaterials(
  textures: StudioTextureSet,
  isSoftwareGl: boolean,
): StudioMaterialLibrary {
  const initialFinish = FINISH_PRESETS[0];

  const primaryMetal = new THREE.MeshPhysicalMaterial({
    color: initialFinish.metalColor,
    metalness: initialFinish.metalness,
    roughness: initialFinish.roughness,
    roughnessMap: textures.brushedRoughness,
    bumpMap: textures.brushedBump,
    bumpScale: 0.008,
    anisotropy: 0.75,
    anisotropyRotation: 0.25,
    clearcoat: 0.15,
    clearcoatRoughness: 0.3,
  });

  const secondaryMetal = new THREE.MeshPhysicalMaterial({
    color: 0x626b78,
    metalness: 0.86,
    roughness: 0.42,
    bumpMap: textures.brushedBump,
    bumpScale: 0.006,
  });

  const accentBrass = new THREE.MeshPhysicalMaterial({
    color: initialFinish.accentColor,
    metalness: 0.94,
    roughness: 0.22,
    clearcoat: 0.2,
    clearcoatRoughness: 0.18,
  });

  const bluedSteel = new THREE.MeshPhysicalMaterial({
    color: 0x204d8c,
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
  });

  const genevaPlate = new THREE.MeshPhysicalMaterial({
    color: 0xd8dde6,
    map: textures.genevaAlbedo,
    bumpMap: textures.genevaBump,
    bumpScale: 0.012,
    metalness: 0.9,
    roughness: 0.32,
  });

  const darkAnodized = new THREE.MeshStandardMaterial({
    color: 0x1e222a,
    metalness: 0.55,
    roughness: 0.62,
  });

  const knurledMetal = new THREE.MeshStandardMaterial({
    color: 0x3b424d,
    metalness: 0.78,
    roughness: 0.48,
    bumpMap: textures.knurlBump,
    bumpScale: 0.025,
  });

  const rubberMatte = new THREE.MeshStandardMaterial({
    color: 0x181b20,
    metalness: 0.04,
    roughness: 0.88,
  });

  const sapphireGlass = new THREE.MeshPhysicalMaterial({
    color: 0xeef6ff,
    metalness: 0,
    roughness: 0.06,
    transmission: isSoftwareGl ? 0 : 0.92,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 1,
    ior: 1.77,
    thickness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
  });

  const tintedGlass = new THREE.MeshPhysicalMaterial({
    color: 0x8fb0c7,
    metalness: 0.05,
    roughness: 0.12,
    transmission: isSoftwareGl ? 0 : 0.82,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.95,
    ior: 1.52,
    thickness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    depthWrite: false,
  });

  const rubyJewel = new THREE.MeshPhysicalMaterial({
    color: 0xc2184c,
    metalness: 0.05,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.7,
    transparent: true,
    opacity: isSoftwareGl ? 0.85 : 1,
    ior: 1.76,
    emissive: 0x3d0618,
    emissiveIntensity: 0.55,
    clearcoat: 1.0,
  });

  const concrete = new THREE.MeshStandardMaterial({
    color: 0xd0cdc6,
    map: textures.concreteAlbedo,
    roughnessMap: textures.concreteRoughness,
    metalness: 0.02,
    roughness: 0.86,
  });

  const travertine = new THREE.MeshStandardMaterial({
    color: 0xded4c3,
    map: textures.travertineAlbedo,
    metalness: 0.03,
    roughness: 0.68,
  });

  const warmEmissive = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffb347,
    emissiveIntensity: 1.6,
    roughness: 0.35,
    metalness: 0.0,
  });

  const heatGlow = new THREE.MeshStandardMaterial({
    color: 0x45281e,
    emissive: 0xd96b27,
    emissiveIntensity: 1.35,
    roughness: 0.48,
    metalness: 0.65,
  });

  const allMaterials: THREE.Material[] = [
    primaryMetal,
    secondaryMetal,
    accentBrass,
    bluedSteel,
    genevaPlate,
    darkAnodized,
    knurledMetal,
    rubberMatte,
    sapphireGlass,
    tintedGlass,
    rubyJewel,
    concrete,
    travertine,
    warmEmissive,
    heatGlow,
  ];

  return {
    primaryMetal,
    secondaryMetal,
    accentBrass,
    bluedSteel,
    genevaPlate,
    darkAnodized,
    knurledMetal,
    rubberMatte,
    sapphireGlass,
    tintedGlass,
    rubyJewel,
    concrete,
    travertine,
    warmEmissive,
    heatGlow,
    applyFinish: (finishId: FinishId) => {
      const preset = FINISH_PRESETS.find((f) => f.id === finishId) ?? FINISH_PRESETS[0];
      primaryMetal.color.setHex(preset.metalColor);
      primaryMetal.roughness = preset.roughness;
      primaryMetal.metalness = preset.metalness;
      accentBrass.color.setHex(preset.accentColor);
      primaryMetal.needsUpdate = true;
      accentBrass.needsUpdate = true;
    },
    setWireframe: (enabled: boolean) => {
      allMaterials.forEach((m) => {
        if ('wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = enabled;
        }
      });
    },
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
