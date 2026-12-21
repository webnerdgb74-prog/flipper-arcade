import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type {
  BallOutcomeKind,
  CameraPresetId,
  DeliveryPlan,
  ExtractedTable,
  FinishId,
  InspectedPart,
  LightingId,
  PitchId,
  SceneId,
  ShotType,
  TimingQuality,
  WeatherId,
} from '../types.ts';
import { WEATHER_CONFIGS } from '../cricket/config.ts';
import { buildCricketStadium, type CricketSceneController } from './cricketScene.ts';
import { createStudioMaterials, type StudioMaterialLibrary } from './materials.ts';
import {
  buildChronographModel,
  buildDataSculptureModel,
  buildMicroscopeModel,
  buildPavilionModel,
  buildTurbineModel,
  type BuiltStudioModel,
} from './models.ts';
import { createStudioTextures, type StudioTextureSet } from './textures.ts';

const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _targetExplodeVec = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface StudioLightingConfig {
  bg: number;
  fogColor: number;
  fogDensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  floorColor: number;
}

const STUDIO_LIGHTING: Record<LightingId, StudioLightingConfig> = {
  'warm-studio': {
    bg: 0x12151b,
    fogColor: 0x12151b,
    fogDensity: 0.024,
    keyColor: 0xffeed6,
    keyIntensity: 2.8,
    keyPos: [8, 12, 9],
    hemiSky: 0xaec5e8,
    hemiGround: 0x2f2b24,
    hemiIntensity: 0.9,
    rimColor: 0xdbeafe,
    rimIntensity: 1.15,
    floorColor: 0x171b22,
  },
  'cool-gallery': {
    bg: 0x0f1620,
    fogColor: 0x0f1620,
    fogDensity: 0.022,
    keyColor: 0xe8f2ff,
    keyIntensity: 2.75,
    keyPos: [-7, 13, 8],
    hemiSky: 0x93b8e6,
    hemiGround: 0x1f2836,
    hemiIntensity: 1.0,
    rimColor: 0x7dd3fc,
    rimIntensity: 1.25,
    floorColor: 0x131b26,
  },
  'dramatic-rim': {
    bg: 0x0b0c10,
    fogColor: 0x0b0c10,
    fogDensity: 0.028,
    keyColor: 0xffdfa8,
    keyIntensity: 3.1,
    keyPos: [10, 7, -8],
    hemiSky: 0x4b5c78,
    hemiGround: 0x141210,
    hemiIntensity: 0.55,
    rimColor: 0xf59e0b,
    rimIntensity: 1.65,
    floorColor: 0x0f1116,
  },
  cyclorama: {
    bg: 0xe7ebf0,
    fogColor: 0xe7ebf0,
    fogDensity: 0.018,
    keyColor: 0xfff8eb,
    keyIntensity: 2.6,
    keyPos: [9, 14, 10],
    hemiSky: 0xffffff,
    hemiGround: 0xc2cad4,
    hemiIntensity: 1.25,
    rimColor: 0xcbd5e1,
    rimIntensity: 0.85,
    floorColor: 0xdce2e9,
  },
};

export interface StudioEngineCallbacks {
  onInspect: (part: InspectedPart | null) => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}

export class StudioEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private textures: StudioTextureSet;
  private materials: StudioMaterialLibrary;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private softboxLeft: THREE.RectAreaLight | null = null;
  private softboxRight: THREE.RectAreaLight | null = null;
  private studioStageGroup: THREE.Group;
  private studioFloorMat: THREE.MeshStandardMaterial;
  private cricketController: CricketSceneController;
  private activeStudioModel: BuiltStudioModel | null = null;
  private raycaster = new THREE.Raycaster();
  private lastRaycastAt = 0;

  private activeSceneId: SceneId = 'cricket';
  private activeWeather: WeatherId = 'sunny';
  private activePitch: PitchId = 'balanced';
  private activeLighting: LightingId = 'warm-studio';
  private explodeTarget = 0;
  private explodeCurrent = 0;
  private autoMotion = true;
  private dataTable: ExtractedTable | null = null;

  private cameraTransitionActive = false;
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = performance.now();
  private elapsed = 0;
  private callbacks: StudioEngineCallbacks;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: StudioEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const initWeather = WEATHER_CONFIGS[this.activeWeather];
    this.scene.background = new THREE.Color(initWeather.skyHorizon);
    this.scene.fog = new THREE.FogExp2(initWeather.fogColor, initWeather.fogDensity);

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 220);
    this.camera.position.set(0.3, 4.1, 14.2);

    // Mandatory studio environment map via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 48;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.target.set(0, 1.3, 0.5);
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });

    // Procedural textures & PBR materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createStudioTextures(maxAniso);
    this.materials = createStudioMaterials(this.textures, this.isSoftwareGl);

    // Three-point studio lighting rig
    this.hemiLight = new THREE.HemisphereLight(
      initWeather.hemiSky,
      initWeather.hemiGround,
      initWeather.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initWeather.sunColor, initWeather.sunIntensity);
    this.keyLight.position.set(18, 28, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const sd = 24;
    this.keyLight.shadow.camera.left = -sd;
    this.keyLight.shadow.camera.right = sd;
    this.keyLight.shadow.camera.top = sd;
    this.keyLight.shadow.camera.bottom = -sd;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xdbeafe, 0.85);
    this.rimLight.position.set(-14, 10, -16);
    this.scene.add(this.rimLight);

    // RectAreaLight studio softboxes (skipped on software WebGL)
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      this.softboxLeft = new THREE.RectAreaLight(0xfff4e0, 2.2, 6, 4);
      this.softboxLeft.position.set(-6, 5, 6);
      this.softboxLeft.lookAt(0, 2, 0);
      this.softboxLeft.visible = false;
      this.scene.add(this.softboxLeft);

      this.softboxRight = new THREE.RectAreaLight(0xddeaff, 2.0, 6, 4);
      this.softboxRight.position.set(6, 5, -5);
      this.softboxRight.lookAt(0, 2, 0);
      this.softboxRight.visible = false;
      this.scene.add(this.softboxRight);
    }

    // Studio stage group (shown for Chronograph/Turbine/Pavilion/Microscope/Data)
    this.studioStageGroup = new THREE.Group();
    this.studioFloorMat = new THREE.MeshStandardMaterial({
      color: 0x171b22,
      roughness: 0.72,
      metalness: 0.14,
    });
    const studioFloor = new THREE.Mesh(
      new THREE.CircleGeometry(32, 64),
      this.studioFloorMat,
    );
    studioFloor.rotation.x = -Math.PI / 2;
    studioFloor.receiveShadow = true;
    this.studioStageGroup.add(studioFloor);

    const gridPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({
        map: this.textures.plinthGrid,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    gridPlane.rotation.x = -Math.PI / 2;
    gridPlane.position.y = 0.015;
    this.studioStageGroup.add(gridPlane);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(9.5, 9.5),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.025;
    this.studioStageGroup.add(contactShadow);
    this.studioStageGroup.visible = false;
    this.scene.add(this.studioStageGroup);

    // Primary interactive Cricket Match-Day Stadium
    this.cricketController = buildCricketStadium(maxAniso, this.activeWeather, this.activePitch);
    this.scene.add(this.cricketController.root);

    // Raycaster configured for layer 1 (interactive studio model parts & data bars)
    this.raycaster.layers.set(1);

    // Bind events
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.setCameraPreset('hero', true);
    this.startLoop();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost();
  };

  private handleContextRestored = () => {
    this.callbacks.onContextRestored();
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.activeSceneId === 'cricket' || !this.activeStudioModel) return;
    const now = performance.now();
    if (now - this.lastRaycastAt < 55) return;
    this.lastRaycastAt = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.activeStudioModel.group, true);
    if (hits.length > 0) {
      const info = hits[0].object.userData.inspect as InspectedPart | undefined;
      if (info) {
        this.renderer.domElement.style.cursor = 'pointer';
        this.callbacks.onInspect(info);
        return;
      }
    }
    this.renderer.domElement.style.cursor = 'grab';
    this.callbacks.onInspect(null);
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.elapsed += dt;

      // Smoothly damp camera preset transitions
      if (this.cameraTransitionActive) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 5.2, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 5.2, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 5.2, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camLookTarget.x, 5.2, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camLookTarget.y, 5.2, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camLookTarget.z, 5.2, dt);
        if (
          this.camera.position.distanceToSquared(_camTargetPos) < 0.004 &&
          this.controls.target.distanceToSquared(_camLookTarget) < 0.004
        ) {
          this.cameraTransitionActive = false;
        }
      }

      if (this.activeSceneId === 'cricket') {
        this.cricketController.update(dt, this.elapsed);
      } else if (this.activeStudioModel) {
        // Smooth exploded-view separation
        this.explodeCurrent = THREE.MathUtils.damp(this.explodeCurrent, this.explodeTarget, 6.5, dt);
        for (const item of this.activeStudioModel.explodables) {
          _targetExplodeVec.copy(item.basePos).addScaledVector(item.offset, this.explodeCurrent);
          item.object.position.copy(_targetExplodeVec);
        }
        if (this.autoMotion) {
          for (const anim of this.activeStudioModel.animated) {
            anim.object.rotation[anim.axis] += anim.speed * dt;
          }
          this.activeStudioModel.group.rotation.y += dt * 0.14;
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };
    tick();
  }

  public setScene(sceneId: SceneId, tableOverride?: ExtractedTable | null) {
    if (tableOverride !== undefined) {
      this.dataTable = tableOverride;
    }

    const switchingToSameData =
      sceneId === 'data-sculpture' && this.activeSceneId === 'data-sculpture' && tableOverride === undefined;
    if (sceneId === this.activeSceneId && !switchingToSameData && tableOverride === undefined) {
      return;
    }

    this.activeSceneId = sceneId;
    this.callbacks.onInspect(null);

    if (this.activeStudioModel) {
      this.studioStageGroup.remove(this.activeStudioModel.group);
      this.activeStudioModel.dispose();
      this.activeStudioModel = null;
    }

    const isCricket = sceneId === 'cricket';
    this.cricketController.root.visible = isCricket;
    this.studioStageGroup.visible = !isCricket;
    if (this.softboxLeft) this.softboxLeft.visible = !isCricket;
    if (this.softboxRight) this.softboxRight.visible = !isCricket;

    if (isCricket) {
      this.applyCricketConditions(this.activeWeather, this.activePitch);
      this.setCameraPreset('hero', false);
    } else {
      this.applyStudioLighting(this.activeLighting);
      switch (sceneId) {
        case 'chronograph':
          this.activeStudioModel = buildChronographModel(this.materials, this.textures);
          break;
        case 'turbine':
          this.activeStudioModel = buildTurbineModel(this.materials);
          break;
        case 'pavilion':
          this.activeStudioModel = buildPavilionModel(this.materials);
          break;
        case 'microscope':
          this.activeStudioModel = buildMicroscopeModel(this.materials, this.textures);
          break;
        case 'data-sculpture':
          this.activeStudioModel = buildDataSculptureModel(this.dataTable, this.materials);
          break;
      }
      if (this.activeStudioModel) {
        this.studioStageGroup.add(this.activeStudioModel.group);
      }
      this.setCameraPreset('hero', false);
    }
  }

  public applyCricketConditions(weatherId: WeatherId, pitchId: PitchId) {
    this.activeWeather = weatherId;
    this.activePitch = pitchId;
    this.cricketController.applyConditions(weatherId, pitchId);

    if (this.activeSceneId === 'cricket') {
      const w = WEATHER_CONFIGS[weatherId];
      this.scene.background = new THREE.Color(w.skyHorizon);
      this.scene.fog = new THREE.FogExp2(w.fogColor, w.fogDensity);
      this.keyLight.color.setHex(w.sunColor);
      this.keyLight.intensity = w.sunIntensity;
      this.keyLight.position.set(18, 28, 16);
      this.hemiLight.color.setHex(w.hemiSky);
      this.hemiLight.groundColor.setHex(w.hemiGround);
      this.hemiLight.intensity = w.hemiIntensity;
      this.rimLight.intensity = 0.7;
    }
  }

  public applyStudioLighting(lightingId: LightingId) {
    this.activeLighting = lightingId;
    if (this.activeSceneId === 'cricket') return;

    const cfg = STUDIO_LIGHTING[lightingId];
    this.scene.background = new THREE.Color(cfg.bg);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
    this.keyLight.color.setHex(cfg.keyColor);
    this.keyLight.intensity = cfg.keyIntensity;
    this.keyLight.position.set(...cfg.keyPos);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.rimLight.color.setHex(cfg.rimColor);
    this.rimLight.intensity = cfg.rimIntensity;
    this.studioFloorMat.color.setHex(cfg.floorColor);
  }

  public setFinish(finishId: FinishId) {
    this.materials.applyFinish(finishId);
  }

  public setExplode(amount: number) {
    this.explodeTarget = Math.max(0, Math.min(1, amount));
  }

  public setMotion(enabled: boolean) {
    this.autoMotion = enabled;
  }

  public setWireframe(enabled: boolean) {
    this.materials.setWireframe(enabled);
  }

  public setCameraPreset(preset: CameraPresetId, instant = false) {
    if (this.activeSceneId === 'cricket') {
      if (preset === 'hero') {
        _camTargetPos.set(0.3, 4.1, 14.2);
        _camLookTarget.set(0, 1.0, -2.5);
      } else if (preset === 'top') {
        _camTargetPos.set(0, 22, 6);
        _camLookTarget.set(0, 0, -1);
      } else if (preset === 'detail') {
        _camTargetPos.set(3.2, 2.2, 10.6);
        _camLookTarget.set(0, 0.9, 5.2);
      } else {
        _camTargetPos.set(16.5, 5.2, 2.5);
        _camLookTarget.set(0, 1.0, 0);
      }
    } else {
      if (preset === 'hero') {
        _camTargetPos.set(6.2, 4.2, 7.6);
        _camLookTarget.set(0, 1.8, 0);
      } else if (preset === 'top') {
        _camTargetPos.set(0, 10.5, 2.8);
        _camLookTarget.set(0, 1.2, 0);
      } else if (preset === 'detail') {
        _camTargetPos.set(3.0, 2.9, 4.1);
        _camLookTarget.set(0, 2.2, 0);
      } else {
        _camTargetPos.set(8.6, 2.4, 0.2);
        _camLookTarget.set(0, 1.8, 0);
      }
    }

    if (instant) {
      this.camera.position.copy(_camTargetPos);
      this.controls.target.copy(_camLookTarget);
      this.controls.update();
      this.cameraTransitionActive = false;
    } else {
      this.cameraTransitionActive = true;
    }
  }

  public startCricketDelivery(plan: DeliveryPlan) {
    this.cricketController.startDelivery(plan);
  }

  public triggerCricketShot(
    shot: ShotType,
    outcome: BallOutcomeKind,
    timingQuality: TimingQuality,
    plan: DeliveryPlan,
  ) {
    this.cricketController.triggerShotOutcome(shot, outcome, timingQuality, plan);
  }

  public resetCricket() {
    this.cricketController.resetReady();
  }

  public captureSnapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    if (this.activeStudioModel) {
      this.activeStudioModel.dispose();
    }
    this.cricketController.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
