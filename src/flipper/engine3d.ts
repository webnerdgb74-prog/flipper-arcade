import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { MobileKidAudio } from './audio';
import {
  BackboxRig,
  BonusWheelRig,
  BumperRig,
  FlipperRig,
  JackpotRig,
  LeoRig,
  ObstacleRig,
  PanicMonsterRig,
  SpinnerRig,
  SpringRig,
  TABLE_L,
  UPPER_DECK_Y,
  UpperDeckRig,
  WORLD_SCALE,
  WireformTunnelRig,
  buildBonusWheel,
  buildButtonPinballMesh,
  buildCabinetAndBackbox,
  buildCoiledSpring,
  buildFlipperPaddle,
  buildJackpotHole,
  buildLeoMascot,
  buildObstaclePost,
  buildPanicMonster,
  buildPopBumper,
  buildSpinningGate,
  buildUpperPlayfieldDeck,
  buildWireformGallery,
  lxToX,
  lyToZ,
} from './models';
import {
  createBallFaceTexture,
  createComicBubbleTexture,
  createContactShadowTexture,
  createStudioFloorGridTexture,
} from './textures';
import { CameraMode, FlipperHudState, FlipperSfxType, HomeButtonUi } from './types';

const STORAGE_DONE = 'mobile_kid_flipper_done';
const STORAGE_WIN = 'mobile_kid_flipper_win';
const STORAGE_HIGH = 'mobile_kid_flipper_highscore';

const TARGET_SCORE = 500;
const INITIAL_PROFILE_POINTS = 850;
const WIN_BONUS_POINTS = 50;

const HOME_BUTTONS: HomeButtonUi[] = [
  { label: 'Canali', short: 'TV', bg: '#FF2A85', fg: '#FFFFFF' },
  { label: 'Giochi', short: 'PLAY', bg: '#00F0FF', fg: '#05020A' },
  { label: 'Disegno', short: 'ART', bg: '#9D4EDD', fg: '#FFFFFF' },
  { label: 'Musica', short: 'MP3', bg: '#FF2A85', fg: '#FFFFFF' },
  { label: 'Libri', short: 'LIB', bg: '#00F0FF', fg: '#05020A' },
  { label: 'Scopri', short: 'GO', bg: '#0D061A', fg: '#00F0FF' },
];

const COMIC_WORDS = ['BANG!', 'PING!', 'ZAP!', 'POW!', 'BOING!'];

const CAMERA_PRESETS: Record<
  CameraMode,
  { pos: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  arcade: { pos: [0, 19.2, 22.4], target: [0, 1.3, -1.2], fov: 42 },
  action: { pos: [0, 13.0, 18.8], target: [0, 1.1, -1.5], fov: 44 },
  top: { pos: [0, 29.5, 3.8], target: [0, 0, -0.5], fov: 40 },
};

const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 1.3, -1.2);

function getAspectZoomScale(aspect: number): number {
  if (aspect >= 0.92) return 1.0;
  return Math.min(2.15, Math.max(1.0, 0.96 / Math.max(aspect, 0.42)));
}

interface BumperData {
  x: number;
  y: number;
  r: number;
  color: string;
  text: string;
  pts: number;
  pulse: number;
}

interface ObstacleData {
  x: number;
  y: number;
  r: number;
  color: string;
  pts: number;
  pulse: number;
}

interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  vAngle: number;
  inChute: boolean;
  active: boolean;
  ui: HomeButtonUi;
}

interface ShockwaveFx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface SparkFx {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ComicSpriteFx {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
}

interface BusPulseFx {
  mesh: THREE.Mesh;
  startX: number;
  startZ: number;
  progress: number;
}

function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { x: number; y: number; t: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 0.0001) return { x: ax, y: ay, t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return { x: ax + abx * t, y: ay + aby * t, t };
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class MobileKidFlipper3DEngine {
  private container: HTMLElement;
  private audio = new MobileKidAudio();
  private onHudChange: (state: FlipperHudState) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private resizeObserver: ResizeObserver;

  private tableTiltGroup: THREE.Group;
  private backboxRig: BackboxRig;
  private bonusWheelRig: BonusWheelRig;
  private spinnerRigs: SpinnerRig[] = [];
  private rampRigs: WireformTunnelRig[] = [];
  private bumperRigs: BumperRig[] = [];
  private obstacleRigs: ObstacleRig[] = [];
  private leftFlipperRig: FlipperRig;
  private rightFlipperRig: FlipperRig;
  private jackpotRig: JackpotRig;
  private leoRig: LeoRig;
  private springRig: SpringRig;
  private panicMonsterRig: PanicMonsterRig;
  private upperDeckRig: UpperDeckRig;
  private ballRig: {
    group: THREE.Group;
    faceMat: THREE.MeshPhysicalMaterial;
    rimMat: THREE.MeshStandardMaterial;
  };
  private ballTextures = new Map<string, THREE.CanvasTexture>();
  private comicTextureCache = new Map<string, THREE.CanvasTexture>();
  private ballTrailMeshes: THREE.Mesh[] = [];
  private trailHistory: { x: number; y: number; z: number }[] = [];

  private shockwaves: ShockwaveFx[] = [];
  private sparks: SparkFx[] = [];
  private comicSprites: ComicSpriteFx[] = [];
  private busPulses: BusPulseFx[] = [];
  private fxGroup = new THREE.Group();
  private ambientParticles: THREE.Points;

  private sharedShockGeo = new THREE.TorusGeometry(0.45, 0.08, 8, 28);
  private sharedSparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.24);
  private sharedPulseGeo = new THREE.SphereGeometry(0.18, 12, 12);

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private procTimer: number | null = null;
  private tiltTimer: number | null = null;
  private lastHudJson = '';

  // Camera & feel state
  private cameraMode: CameraMode = 'arcade';
  private shakeIntensity = 0;
  private scoreFlashIntensity = 0;

  // Game state
  private score = 0;
  private highScore = 0;
  private balls = 3;
  private profilePoints = INITIAL_PROFILE_POINTS;
  private status = 'Tocca MOLLA!';
  private won = false;
  private gameOver = false;
  private isTilted = false;
  private procScoring = false;
  private procStatusText = 'ATTIVA';
  private procChipSub = 'BUMPER BUS';

  private avatarLeaving = false;
  private avatarJumpProgress = 0;
  private btnIdx = 0;
  private springCompression = 0;
  private springCharging = false;
  private leftUp = false;
  private rightUp = false;
  private leftAngle = 0.34;
  private rightAngle = -0.34;
  private leftAngularVel = 0;
  private rightAngularVel = 0;
  private stuckTimer = 0;
  private paddleCooldown = 0;
  private wallSfxCooldown = 0;
  private jackpotCooldown = 0;
  private rampCooldown = 0;
  private activeRamp: { rig: WireformTunnelRig; progress: number } | null = null;
  private ballY = 0.42;
  private combo = 0;
  private comboTimer = 0;
  private bonusActive = false;
  private panicElapsed = 0;
  private panicDuration = 4.6;
  private level: 'lower' | 'upper' = 'lower';
  private upperLeftUp = false;
  private upperRightUp = false;
  private upperLeftAngle = 0.34;
  private upperRightAngle = -0.34;
  private upperLeftAngularVel = 0;
  private upperRightAngularVel = 0;
  private upperHoleCooldown = 0;
  private upperTargetHits: [boolean, boolean] = [false, false];
  private upperTargetCooldowns: [number, number] = [0, 0];
  private goalieX = 145;
  private goalieDir = 1;
  private goalieSaveFlash = 0;
  private goalNetShake = 0;
  private goalFlashTimer = 0;
  private upperBumpers: BumperData[] = [
    { x: 102, y: 82, r: 14, color: '#EF4444', text: '#FFFFFF', pts: 80, pulse: 0 },
    { x: 188, y: 82, r: 14, color: '#2563EB', text: '#FFFFFF', pts: 80, pulse: 0 },
  ];
  private lastAccel = { x: 0, y: 0, z: 0, init: false };

  private jackpotHole = { x: 42, y: 46, r: 25, pulse: 0, rot: 0 };

  private bumpers: BumperData[] = [
    { x: 96, y: 112, r: 23, color: '#E11D48', text: '#FFFBEB', pts: 50, pulse: 0 },
    { x: 204, y: 112, r: 23, color: '#F59E0B', text: '#1C050B', pts: 50, pulse: 0 },
    { x: 150, y: 184, r: 25, color: '#2563EB', text: '#FFFBEB', pts: 100, pulse: 0 },
  ];

  private obstacles: ObstacleData[] = [
    { x: 58, y: 236, r: 13, color: '#DC2626', pts: 30, pulse: 0 },
    { x: 242, y: 236, r: 13, color: '#FBBF24', pts: 30, pulse: 0 },
    { x: 150, y: 74, r: 11, color: '#8B5CF6', pts: 40, pulse: 0 },
  ];

  private ball: BallState = {
    x: 304,
    y: 290,
    vx: 0,
    vy: 0,
    r: 8.0,
    angle: 0,
    vAngle: 0,
    inChute: true,
    active: true,
    ui: HOME_BUTTONS[0],
  };

  constructor(container: HTMLElement, onHudChange: (state: FlipperHudState) => void) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.isSoftwareGl = detectSoftwareGl();

    try {
      const savedHigh = Number(localStorage.getItem(STORAGE_HIGH) || '0');
      if (Number.isFinite(savedHigh) && savedHigh > 0) this.highScore = savedHigh;
      if (localStorage.getItem(STORAGE_WIN) === '1') {
        this.profilePoints = INITIAL_PROFILE_POINTS + WIN_BONUS_POINTS;
      }
    } catch {
      // Ignore storage errors
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.82;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Scene & Fog (obsidian burgundy arcade room matching mockup)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0408);
    this.scene.fog = new THREE.FogExp2(0x0b0408, 0.022);

    // Studio Environment Map (RoomEnvironment on every device, dimmed for moody depth)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.38;
    pmrem.dispose();

    // Camera (immediately fit to container aspect ratio so frame 1 fits cleanly)
    const preset = CAMERA_PRESETS[this.cameraMode];
    const initialAspect = width / height;
    const initScale = getAspectZoomScale(initialAspect);
    this.camera = new THREE.PerspectiveCamera(preset.fov, initialAspect, 0.1, 160);
    this.camera.position.set(
      preset.pos[0],
      preset.target[1] + (preset.pos[1] - preset.target[1]) * initScale,
      preset.target[2] + (preset.pos[2] - preset.target[2]) * initScale
    );
    this.camera.lookAt(...preset.target);
    _currentLook.set(...preset.target);

    // Rich physical arcade studio lighting rig (warm incandescent key + crimson/violet/cobalt rims)
    const hemi = new THREE.HemisphereLight(0xfde6d8, 0x1e0914, 0.38);
    hemi.position.set(0, 28, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe4c4, 1.25);
    keyLight.position.set(9, 22, 12);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -13;
      keyLight.shadow.camera.right = 13;
      keyLight.shadow.camera.top = 13;
      keyLight.shadow.camera.bottom = -13;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLightPink = new THREE.DirectionalLight(0xe11d48, 0.62);
    rimLightPink.position.set(-14, 12, -12);
    this.scene.add(rimLightPink);

    const rimLightCyan = new THREE.DirectionalLight(0x3b82f6, 0.5);
    rimLightCyan.position.set(14, 10, -8);
    this.scene.add(rimLightCyan);

    // Grounded synthwave studio floor + contact shadow beneath cabinet
    const floorTex = createStudioFloorGridTexture(maxAniso);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({
        color: 0x0b051c,
        map: floorTex,
        emissive: 0xffffff,
        emissiveMap: floorTex,
        emissiveIntensity: 0.09,
        roughness: 0.68,
        metalness: 0.28,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -11.15;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 28),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.75,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, -11.1, 0.2);
    this.scene.add(contactShadow);

    // Distant floating neon starfield / dust motes
    this.ambientParticles = this.buildAmbientParticles();
    this.scene.add(this.ambientParticles);

    // Tilted arcade cabinet root group (authentic slight pinball slope toward player)
    this.tableTiltGroup = new THREE.Group();
    this.tableTiltGroup.rotation.x = 0.09;
    this.scene.add(this.tableTiltGroup);

    // Build Cabinet & Backbox
    const cab = buildCabinetAndBackbox(maxAniso, this.isSoftwareGl);
    this.backboxRig = cab.backbox;
    this.tableTiltGroup.add(cab.group);

    // Build Bumpers
    this.bumpers.forEach((b) => {
      const rig = buildPopBumper(b.x, b.y, b.r, b.color, b.text, b.pts, maxAniso);
      this.bumperRigs.push(rig);
      this.tableTiltGroup.add(rig.group);
    });

    // Build Obstacles
    this.obstacles.forEach((o) => {
      const rig = buildObstaclePost(o.x, o.y, o.r, o.color);
      this.obstacleRigs.push(rig);
      this.tableTiltGroup.add(rig.group);
    });

    // Build Jackpot Hole
    this.jackpotRig = buildJackpotHole(
      this.jackpotHole.x,
      this.jackpotHole.y,
      this.jackpotHole.r,
      maxAniso
    );
    this.tableTiltGroup.add(this.jackpotRig.group);

    // Build Upper Bonus Wheel (lifted slightly above the elevated Level 2 deck)
    this.bonusWheelRig = buildBonusWheel();
    this.bonusWheelRig.group.position.set(lxToX(145), 4.95, lyToZ(10));
    this.tableTiltGroup.add(this.bonusWheelRig.group);

    // Build Elevated Two-Level Upper Playfield Deck (Level 2)
    this.upperDeckRig = buildUpperPlayfieldDeck(maxAniso);
    this.tableTiltGroup.add(this.upperDeckRig.group);

    // Build Mechanical Orbit Lane Spinners
    const leftSpinner = buildSpinningGate(34, 160);
    const rightSpinner = buildSpinningGate(252, 160);
    this.spinnerRigs.push(leftSpinner, rightSpinner);
    this.tableTiltGroup.add(leftSpinner.group);
    this.tableTiltGroup.add(rightSpinner.group);

    // Build Elevated Twin-Rail Bone-Ribbed Return Ramps
    const leftRamp = buildWireformGallery(
      [
        [36, 0.44, 118],
        [26, 1.85, 68],
        [30, 2.55, 22],
        [16, 2.45, 92],
        [18, 1.95, 198],
        [26, 1.15, 268],
        [48, 0.44, 294],
      ],
      '#E11D48',
      36,
      118,
      48,
      294,
      2.2,
      2.8
    );
    const rightRamp = buildWireformGallery(
      [
        [254, 0.44, 126],
        [262, 1.9, 64],
        [242, 2.6, 20],
        [268, 2.45, 96],
        [266, 1.9, 198],
        [258, 1.15, 268],
        [238, 0.44, 294],
      ],
      '#F59E0B',
      254,
      126,
      238,
      294,
      -2.2,
      2.8
    );
    this.rampRigs.push(leftRamp, rightRamp);
    this.tableTiltGroup.add(leftRamp.group);
    this.tableTiltGroup.add(rightRamp.group);

    // Build Flipper Paddles (classic crimson rubber + bone-ivory inlay matching mockup)
    this.leftFlipperRig = buildFlipperPaddle(46, 344, 82, '#DC2626', true);
    this.rightFlipperRig = buildFlipperPaddle(254, 344, 82, '#DC2626', false);
    this.tableTiltGroup.add(this.leftFlipperRig.pivot);
    this.tableTiltGroup.add(this.rightFlipperRig.pivot);

    // Build Spring Plunger
    this.springRig = buildCoiledSpring();
    this.tableTiltGroup.add(this.springRig.coil);
    this.tableTiltGroup.add(this.springRig.cap);

    // Build Leo Mascot Phone Controller
    this.leoRig = buildLeoMascot();
    this.tableTiltGroup.add(this.leoRig.group);

    // Build Panic Tilt Monster hidden behind backbox in world space (rocks tableTiltGroup!)
    this.panicMonsterRig = buildPanicMonster();
    this.scene.add(this.panicMonsterRig.group);

    // Pre-generate UI button ball textures
    HOME_BUTTONS.forEach((ui) => {
      this.ballTextures.set(ui.short, createBallFaceTexture(ui, maxAniso));
    });

    // Build Button-Pinball
    this.ballRig = buildButtonPinballMesh(this.ball.r);
    this.applyBallTexture(this.ball.ui);
    this.ballRig.group.position.set(lxToX(this.ball.x), 0.42, lyToZ(this.ball.y));
    this.tableTiltGroup.add(this.ballRig.group);

    // Motion trail spheres behind ball
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.28 - i * 0.036, 10, 10),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x00f0ff : 0xff2a85,
          transparent: true,
          opacity: 0.22 * (1 - i / 6),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.visible = false;
      this.ballTrailMeshes.push(m);
      this.tableTiltGroup.add(m);
    }

    // Dynamic FX group
    this.tableTiltGroup.add(this.fxGroup);

    // Post-processing UnrealBloomPass on GPU only (subtle high-threshold bloom, zero glare)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.14,
        0.25,
        1.25
      );
      this.composer.addPass(this.bloomPass);
      this.renderer.compile(this.scene, this.camera);
    }

    // ResizeObserver for crisp layout across desktop & mobile
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.emitHud(true);
  }

  private buildAmbientParticles(): THREE.Points {
    const count = 180;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c1 = new THREE.Color(0x00f0ff);
    const c2 = new THREE.Color(0xff2a85);
    const c3 = new THREE.Color(0x9d4edd);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 58;
      positions[i * 3 + 1] = Math.random() * 24 - 8;
      positions[i * 3 + 2] = -Math.random() * 44 - 4;

      const pick = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
      colors[i * 3] = pick.r;
      colors[i * 3 + 1] = pick.g;
      colors[i * 3 + 2] = pick.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.2,
      vertexColors: true,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  private applyBallTexture(ui: HomeButtonUi): void {
    const tex = this.ballTextures.get(ui.short) || null;
    this.ballRig.faceMat.map = tex;
    this.ballRig.faceMat.emissiveMap = tex;
    this.ballRig.faceMat.needsUpdate = true;
    const rimCol = ui.bg === '#0D061A' ? 0x00f0ff : new THREE.Color(ui.bg).getHex();
    this.ballRig.rimMat.emissive.setHex(rimCol);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 240);
    const height = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public start(): void {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const dtSec = Math.min(0.05, Math.max(0.001, this.clock.getDelta()));
      this.elapsed += dtSec;
      const dtNorm = dtSec * 60;

      this.updatePhysics(dtNorm);
      this.updateVisuals(dtSec, dtNorm);

      if (this.composer && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public destroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.procTimer !== null) window.clearTimeout(this.procTimer);
    if (this.tiltTimer !== null) window.clearTimeout(this.tiltTimer);
    this.resizeObserver.disconnect();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose());
      }
    });
    this.sharedShockGeo.dispose();
    this.sharedSparkGeo.dispose();
    this.sharedPulseGeo.dispose();
    this.ballTextures.forEach((t) => t.dispose());
    this.comicTextureCache.forEach((t) => t.dispose());
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitHud(true);
  }

  public setLeft(up: boolean): void {
    if (this.isTilted) {
      this.leftUp = false;
      this.emitHud();
      return;
    }
    if (up && !this.leftUp) {
      this.audio.unlock();
      this.audio.play('flipper', 1.0);
    }
    this.leftUp = up;
    this.emitHud();
  }

  public setRight(up: boolean): void {
    if (this.isTilted) {
      this.rightUp = false;
      this.emitHud();
      return;
    }
    if (up && !this.rightUp) {
      this.audio.unlock();
      this.audio.play('flipper', 1.1);
    }
    this.rightUp = up;
    this.emitHud();
  }

  public setUpperLeft(up: boolean): void {
    if (this.isTilted) {
      this.upperLeftUp = false;
      this.emitHud();
      return;
    }
    if (up && !this.upperLeftUp) {
      this.audio.unlock();
      this.audio.play('flipper', 1.38);
    }
    this.upperLeftUp = up;
    this.emitHud();
  }

  public setUpperRight(up: boolean): void {
    if (this.isTilted) {
      this.upperRightUp = false;
      this.emitHud();
      return;
    }
    if (up && !this.upperRightUp) {
      this.audio.unlock();
      this.audio.play('flipper', 1.48);
    }
    this.upperRightUp = up;
    this.emitHud();
  }

  public toggleLevel(): void {
    if (this.isTilted || this.bonusActive) return;
    this.audio.unlock();
    if (!this.ball.active) {
      this.loadNextButtonBall();
    }
    this.activeRamp = null;
    this.ball.inChute = false;
    if (this.level === 'lower') {
      this.level = 'upper';
      this.ball.x = 145;
      this.ball.y = 58;
      this.ball.vx = (Math.random() > 0.5 ? 1 : -1) * 1.9;
      this.ball.vy = 1.6;
      this.ballY = UPPER_DECK_Y + 0.42;
      this.audio.play('ramp', 1.25);
      this.spawnSparks(145, 58, '#F59E0B');
      this.status = '⚽ RIGORI! Centra la porta e batti il portiere!';
    } else {
      this.level = 'lower';
      this.ball.x = 145;
      this.ball.y = 205;
      this.ball.vx = (Math.random() > 0.5 ? 1 : -1) * 1.6;
      this.ball.vy = 2.4;
      this.ballY = 0.42;
      this.audio.play('wall');
      this.spawnSparks(145, 205, '#10B981');
      this.status = 'PIANO INFERIORE! Usa GIÙ SX / GIÙ DX!';
    }
    this.trailHistory = [];
    this.emitHud(true);
  }

  public startSpringCharge(): void {
    if (this.isTilted) return;
    this.audio.unlock();
    if (!this.ball.active) {
      this.loadNextButtonBall();
    }
    this.springCharging = true;
  }

  public releaseSpring(): void {
    if (!this.springCharging || this.isTilted) return;
    const power = Math.max(0.45, this.springCompression);
    this.springCharging = false;
    this.fireSpring(power);
  }

  public tapLaunch(): void {
    if (this.isTilted) return;
    this.audio.unlock();
    if (!this.ball.active) {
      this.loadNextButtonBall();
    }
    if (this.ball.inChute && Math.abs(this.ball.vy) < 0.25) {
      this.fireSpring(0.84);
    }
  }

  public toggleMute(): void {
    this.audio.muted = !this.audio.muted;
    this.emitHud(true);
  }

  public claimReward(): void {
    try {
      localStorage.setItem(STORAGE_WIN, '1');
      localStorage.setItem(STORAGE_DONE, '1');
    } catch {
      // Ignore storage errors
    }
    this.status = 'Badge riscattato! Buon gioco!';
    this.audio.unlock();
    this.audio.play('jackpot');
    this.spawnExplosion(150, 184, '#00F0FF');
    this.spawnSparks(150, 184, '#FF2A85');
    this.shakeIntensity = 0.28;
    this.emitHud(true);
  }

  public resetGame(): void {
    this.audio.unlock();
    this.score = 0;
    this.balls = 3;
    this.won = false;
    this.gameOver = false;
    this.isTilted = false;
    this.avatarLeaving = false;
    this.avatarJumpProgress = 0;
    this.leftUp = false;
    this.rightUp = false;
    this.leftAngle = 0.34;
    this.rightAngle = -0.34;
    this.springCharging = false;
    this.springCompression = 0;
    this.jackpotCooldown = 0;
    this.rampCooldown = 0;
    this.activeRamp = null;
    this.ballY = 0.42;
    this.combo = 0;
    this.comboTimer = 0;
    this.bonusActive = false;
    this.level = 'lower';
    this.upperLeftUp = false;
    this.upperRightUp = false;
    this.upperLeftAngle = 0.34;
    this.upperRightAngle = -0.34;
    this.upperHoleCooldown = 0;
    this.upperTargetHits = [false, false];
    this.upperTargetCooldowns = [0, 0];
    this.goalieX = 145;
    this.goalieDir = 1;
    this.goalieSaveFlash = 0;
    this.goalNetShake = 0;
    this.goalFlashTimer = 0;
    this.panicElapsed = 0;
    this.panicMonsterRig.group.visible = false;
    this.panicMonsterRig.group.position.set(0, -6.0, -TABLE_L / 2 - 2.9);
    this.tableTiltGroup.position.set(0, 0, 0);
    this.tableTiltGroup.rotation.set(0.09, 0, 0);
    this.spinnerRigs.forEach((s) => {
      s.angle = 0;
      s.angVel = 0;
      s.lastHalfTurn = 0;
      s.plate.rotation.x = 0;
    });
    this.stuckTimer = 0;
    this.btnIdx = 0;
    this.trailHistory = [];
    this.status = 'Tocca MOLLA!';
    this.procScoring = false;
    this.procStatusText = 'ATTIVA';
    this.procChipSub = 'BUMPER BUS';
    this.ball = {
      x: 304,
      y: 290,
      vx: 0,
      vy: 0,
      r: 8.0,
      angle: 0,
      vAngle: 0,
      inChute: true,
      active: true,
      ui: HOME_BUTTONS[0],
    };
    this.applyBallTexture(this.ball.ui);
    this.ballRig.group.visible = true;
    this.emitHud(true);
  }

  public triggerTilt(): void {
    if (this.isTilted || this.bonusActive) return;
    this.audio.unlock();
    this.isTilted = true;
    this.panicElapsed = 0.001;
    this.leftUp = false;
    this.rightUp = false;
    this.springCharging = false;
    this.score = Math.max(0, this.score - 50);
    this.status = 'TILT PANICO! Il mostro scuote il flipper!';
    this.audio.play('monster', 1.0);
    this.audio.play('tilt');
    this.shakeIntensity = 0.65;
    this.spawnExplosion(150, 96, '#EF4444');
    this.spawnComicBubble(150, 88, 'PANICO!', '#DC2626');
    this.panicMonsterRig.group.visible = true;
    this.emitHud(true);
    if (this.tiltTimer !== null) window.clearTimeout(this.tiltTimer);
    this.tiltTimer = window.setTimeout(() => {
      this.isTilted = false;
      this.panicElapsed = 0;
      this.panicMonsterRig.group.visible = false;
      this.panicMonsterRig.group.position.set(0, -6.0, -TABLE_L / 2 - 2.9);
      this.tableTiltGroup.position.set(0, 0, 0);
      this.tableTiltGroup.rotation.set(0.09, 0, 0);
      this.status = 'Il mostro è andato via! Palette libere!';
      this.emitHud(true);
    }, Math.round(this.panicDuration * 1000));
  }

  public handleDeviceMotion(e: DeviceMotionEvent): void {
    const acc = e.accelerationIncludingGravity || e.acceleration;
    if (!acc || acc.x == null) return;
    const ax = acc.x;
    const ay = acc.y || 0;
    const az = acc.z || 0;
    if (!this.lastAccel.init) {
      this.lastAccel = { x: ax, y: ay, z: az, init: true };
      return;
    }
    const delta =
      Math.abs(ax - this.lastAccel.x) +
      Math.abs(ay - this.lastAccel.y) +
      Math.abs(az - this.lastAccel.z);
    this.lastAccel = { x: ax, y: ay, z: az, init: true };
    if (delta > 24) {
      this.triggerTilt();
    }
  }

  public playSfx(type: FlipperSfxType, pitch = 1): void {
    this.audio.unlock();
    this.audio.play(type, pitch);
  }

  public triggerSpecialBonus(): void {
    if (this.bonusActive || this.gameOver) return;
    this.bonusActive = true;
    this.leftUp = false;
    this.rightUp = false;
    this.upperLeftUp = false;
    this.upperRightUp = false;
    this.springCharging = false;
    this.status = 'SPECIAL BONUS! Distruggi le navicelle!';
    this.audio.unlock();
    this.audio.play('jackpot');
    this.emitHud(true);
  }

  public finishSpecialBonus(earnedPoints: number, shipsDestroyed: number): void {
    if (!this.bonusActive) return;
    this.bonusActive = false;
    this.jackpotCooldown = 75;
    this.rampCooldown = 75;
    this.upperHoleCooldown = 75;
    if (earnedPoints > 0) {
      this.spawnExplosion(150, 184, '#F59E0B');
      this.spawnComicBubble(150, 168, `+${earnedPoints}!`, '#FACC15');
      this.triggerProcessorRegister(earnedPoints, { x: 150, y: 184, color: '#F59E0B' });
      this.status = `Special Bonus: ${shipsDestroyed} navi (+${earnedPoints} pt)!`;
      this.addScore(earnedPoints);
    } else {
      this.status = 'Special Bonus terminato!';
    }
    this.shakeIntensity = 0.28;
    this.emitHud(true);
  }

  public setCustomStatus(msg: string): void {
    this.status = msg;
    this.emitHud(true);
  }

  private emitHud(force = false): void {
    const state: FlipperHudState = {
      score: this.score,
      highScore: this.highScore,
      balls: Math.max(0, this.balls),
      profilePoints: this.profilePoints,
      status: this.status,
      nextBallLabel: HOME_BUTTONS[this.btnIdx].label,
      won: this.won,
      tilted: this.isTilted,
      muted: this.audio.muted,
      procScoring: this.procScoring,
      procStatusText: this.procStatusText,
      procChipSub: this.procChipSub,
      leftPressed: this.leftUp,
      rightPressed: this.rightUp,
      upperLeftPressed: this.upperLeftUp,
      upperRightPressed: this.upperRightUp,
      level: this.level,
      gameOver: this.gameOver,
      cameraMode: this.cameraMode,
      combo: this.combo,
      bonusActive: this.bonusActive,
    };
    const serialized = JSON.stringify(state);
    if (force || serialized !== this.lastHudJson) {
      this.lastHudJson = serialized;
      this.onHudChange(state);
    }
  }

  private spawnSparks(lx: number, ly: number, colorHex: string): void {
    const wx = lxToX(lx);
    const wz = lyToZ(ly);
    const col = new THREE.Color(colorHex);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.45;
      const spd = 2.8 + Math.random() * 3.5;
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedSparkGeo, mat);
      mesh.position.set(wx, 0.72, wz);
      mesh.rotation.y = a;
      this.fxGroup.add(mesh);
      this.sparks.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 2.2 + Math.random() * 3.2,
        vz: Math.sin(a) * spd,
        life: 0.42,
        maxLife: 0.42,
      });
    }
  }

  private spawnExplosion(lx: number, ly: number, colorHex: string): void {
    const primary = colorHex === '#FFFFFF' || colorHex === '#E0FFFF' ? '#FF2A85' : colorHex;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(primary),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.sharedShockGeo, mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(lxToX(lx), 0.28, lyToZ(ly));
    this.fxGroup.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0.36, maxLife: 0.36 });
    this.spawnSparks(lx, ly, primary);
    this.spawnSparks(lx, ly, '#00F0FF');
  }

  private spawnComicBubble(lx: number, ly: number, word?: string, bg?: string): void {
    const text = word || COMIC_WORDS[Math.floor(Math.random() * COMIC_WORDS.length)];
    const color = bg || '#FF2A85';
    const key = `${text}|${color}`;
    let tex = this.comicTextureCache.get(key);
    if (!tex) {
      tex = createComicBubbleTexture(text, color);
      this.comicTextureCache.set(key, tex);
    }
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(
      lxToX(Math.max(48, Math.min(254, lx))),
      2.15,
      lyToZ(Math.max(44, Math.min(340, ly - 10)))
    );
    sprite.scale.set(2.4, 1.5, 1);
    sprite.renderOrder = 20;
    this.fxGroup.add(sprite);
    this.comicSprites.push({ sprite, life: 0.62, maxLife: 0.62 });
  }

  private triggerProcessorRegister(
    pts: number,
    source: { x: number; y: number; color: string }
  ): void {
    const color = new THREE.Color(source.color === '#FFFFFF' ? '#00F0FF' : source.color);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(this.sharedPulseGeo, mat);
    const startX = lxToX(source.x);
    const startZ = lyToZ(source.y);
    mesh.position.set(startX, 0.28, startZ);
    this.fxGroup.add(mesh);
    this.busPulses.push({ mesh, startX, startZ, progress: 0 });
    this.backboxRig.statusLight.color.copy(color);
    this.scoreFlashIntensity = 1.0;

    this.procScoring = true;
    this.procStatusText = '+' + pts + ' REG!';
    this.procChipSub = 'REG +' + pts;
    this.emitHud(true);

    if (this.procTimer !== null) window.clearTimeout(this.procTimer);
    this.procTimer = window.setTimeout(() => {
      this.procScoring = false;
      this.procStatusText = 'ONLINE';
      this.procChipSub = 'SYNTH BUS';
      this.emitHud(true);
    }, 440);
  }

  private launchWinJumpSequence(): void {
    if (this.avatarLeaving) return;
    this.avatarLeaving = true;
    this.avatarJumpProgress = 0;
    this.status = 'Leo esulta per la vittoria!';
    this.audio.play('win');
    this.shakeIntensity = 0.42;
    this.spawnExplosion(150, 355, '#FF2A85');
    try {
      localStorage.setItem(STORAGE_WIN, '1');
    } catch {
      // Ignore storage errors
    }
  }

  private registerCombo(basePts: number, lx: number, ly: number, color: string): number {
    this.combo += 1;
    this.comboTimer = 9.0;
    const mult = 1 + Math.min(this.combo - 1, 5) * 0.25;
    const totalPts = Math.round(basePts * mult);
    this.bonusWheelRig.speed = Math.min(6.5, this.bonusWheelRig.speed + 0.85);
    if (this.combo >= 2) {
      this.audio.play('combo', 1 + Math.min(this.combo - 2, 6) * 0.08);
      if (this.combo >= 3) {
        this.spawnComicBubble(lx, ly - 18, `COMBO x${this.combo}!`, color === '#E0FFFF' ? '#FFE600' : color);
      }
    }
    return totalPts;
  }

  private addScore(pts: number): void {
    this.score += pts;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        localStorage.setItem(STORAGE_HIGH, String(this.highScore));
      } catch {
        // Ignore storage errors
      }
    }
    if (this.score >= TARGET_SCORE && !this.won) {
      this.won = true;
      this.status = 'Obiettivo raggiunto!';
      this.profilePoints = INITIAL_PROFILE_POINTS + WIN_BONUS_POINTS;
      try {
        localStorage.setItem(STORAGE_DONE, '1');
        localStorage.setItem(STORAGE_WIN, '1');
      } catch {
        // Ignore storage errors
      }
      this.launchWinJumpSequence();
    }
    this.emitHud();
  }

  private loadNextButtonBall(): void {
    if (this.balls <= 0) {
      this.balls = 3;
      this.score = 0;
      this.gameOver = false;
      this.won = false;
      this.avatarLeaving = false;
      this.avatarJumpProgress = 0;
    }
    this.btnIdx = (this.btnIdx + 1) % HOME_BUTTONS.length;
    const ui = HOME_BUTTONS[this.btnIdx];
    this.ball = {
      x: 304,
      y: 290,
      vx: 0,
      vy: 0,
      r: 8.0,
      angle: 0,
      vAngle: 0,
      inChute: true,
      active: true,
      ui,
    };
    this.trailHistory = [];
    this.activeRamp = null;
    this.level = 'lower';
    this.ballY = 0.42;
    this.applyBallTexture(ui);
    this.ballRig.group.visible = true;
    this.stuckTimer = 0;
    this.status = 'Pronto: ' + ui.label + '!';
    this.emitHud(true);
  }

  private fireSpring(power: number): void {
    if (!this.ball.active) this.loadNextButtonBall();
    if (this.ball.inChute) {
      this.ball.vy = -(9.8 + power * 4.8);
      this.ball.vx = -0.8;
      this.ball.vAngle = -0.18;
      this.status = 'Lanciato: ' + this.ball.ui.label + '!';
      this.audio.play('spring', 0.85 + power * 0.4);
      this.spawnSparks(304, 310, '#FF2A85');
      this.emitHud(true);
    }
  }

  private playWallSfx(): void {
    if (this.wallSfxCooldown <= 0) {
      this.wallSfxCooldown = 5;
      this.audio.play('wall');
    }
  }

  private resolveCircleHit(b: { x: number; y: number; r: number; color: string; pts: number; pulse: number }, isBumper: boolean): void {
    const dx = this.ball.x - b.x;
    const dy = this.ball.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist < this.ball.r + b.r) {
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      this.ball.x = b.x + nx * (this.ball.r + b.r + 1);
      this.ball.y = b.y + ny * (this.ball.r + b.r + 1);
      const kick = isBumper ? 5.65 : 4.95;
      this.ball.vx = nx * kick;
      this.ball.vy = ny * kick;
      this.ball.vAngle = (Math.random() - 0.5) * 0.35;
      b.pulse = 10;
      this.shakeIntensity = Math.max(this.shakeIntensity, isBumper ? 0.16 : 0.08);
      this.audio.play(isBumper ? 'bumper' : 'obstacle', b.pts >= 100 ? 1.3 : 1.0);
      this.audio.play('explosion');
      this.spawnExplosion(this.ball.x, this.ball.y, b.color);
      this.spawnComicBubble(
        this.ball.x,
        this.ball.y,
        b.pts >= 100 ? 'BANG!' : b.pts >= 50 ? 'PING!' : 'ZAP!',
        b.color === '#E0FFFF' ? '#00F0FF' : b.color
      );
      if (isBumper) this.triggerProcessorRegister(b.pts, b);
      const totalPts = this.registerCombo(b.pts, this.ball.x, this.ball.y, b.color);
      this.addScore(totalPts);
    }
  }

  private updatePaddleCollision(
    ax: number,
    ay: number,
    angle: number,
    length: number,
    angVel: number,
    isLeft: boolean
  ): void {
    const bx = ax + Math.cos(angle) * length;
    const by = ay + Math.sin(angle) * length;
    const closest = closestPointOnSegment(this.ball.x, this.ball.y, ax, ay, bx, by);
    const minDist = this.ball.r + 8;
    const dx = this.ball.x - closest.x;
    const dy = this.ball.y - closest.y;
    const dist = Math.hypot(dx, dy);

    if (dist < minDist) {
      const nx = dist > 0.001 ? dx / dist : 0;
      const ny = dist > 0.001 ? dy / dist : -1;
      this.ball.x = closest.x + nx * (minDist + 0.5);
      this.ball.y = closest.y + ny * (minDist + 0.5);

      const isSwingingUp = isLeft ? angVel < -0.02 : angVel > 0.02;
      const activeUp = isLeft
        ? this.level === 'upper'
          ? this.upperLeftUp
          : this.leftUp
        : this.level === 'upper'
        ? this.upperRightUp
        : this.rightUp;
      const speedBoost = isSwingingUp ? 6.8 + closest.t * 3.8 : activeUp ? 4.4 : 2.1;

      const dot = this.ball.vx * nx + this.ball.vy * ny;
      if (dot < 0) {
        this.ball.vx -= 1.65 * dot * nx;
        this.ball.vy -= 1.65 * dot * ny;
      }

      this.ball.vx += nx * speedBoost;
      this.ball.vy += ny * speedBoost;

      if (isSwingingUp) {
        this.ball.vy = Math.min(this.ball.vy, -8.8 - closest.t * 2.4);
        this.ball.vx += (isLeft ? 1 : -1) * (0.9 + (0.6 - closest.t) * 2.1);
        this.ball.vAngle = isLeft ? 0.28 : -0.28;
      } else {
        this.ball.vy = Math.min(this.ball.vy, -3.8);
      }

      const speed = Math.hypot(this.ball.vx, this.ball.vy);
      if (speed > 13.5) {
        const s = 13.5 / speed;
        this.ball.vx *= s;
        this.ball.vy *= s;
      }

      if (this.paddleCooldown <= 0) {
        this.paddleCooldown = 9;
        this.audio.play('flipper', activeUp ? 1.25 : 0.85);
        this.spawnSparks(closest.x, closest.y, isLeft ? '#FF2A85' : '#00F0FF');
        if (activeUp || isSwingingUp) {
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.09);
          this.spawnComicBubble(
            this.ball.x,
            this.ball.y - 12,
            isLeft ? 'POW!' : 'BOING!',
            isLeft ? '#FF2A85' : '#00F0FF'
          );
        }
        this.addScore(20);
      }
    }
  }

  private updatePhysics(dtNorm: number): void {
    if (this.bonusActive) return;
    if (this.springCharging) {
      this.springCompression = Math.min(1, this.springCompression + 0.04 * dtNorm);
    } else {
      this.springCompression = Math.max(0, this.springCompression - 0.12 * dtNorm);
    }
    const springTop = 312 + this.springCompression * 34;

    if (this.jackpotHole.pulse > 0) this.jackpotHole.pulse = Math.max(0, this.jackpotHole.pulse - dtNorm);
    if (this.jackpotCooldown > 0) this.jackpotCooldown = Math.max(0, this.jackpotCooldown - dtNorm);
    if (this.upperHoleCooldown > 0) this.upperHoleCooldown = Math.max(0, this.upperHoleCooldown - dtNorm);
    if (this.rampCooldown > 0) this.rampCooldown = Math.max(0, this.rampCooldown - dtNorm);
    if (this.paddleCooldown > 0) this.paddleCooldown = Math.max(0, this.paddleCooldown - dtNorm);
    if (this.wallSfxCooldown > 0) this.wallSfxCooldown = Math.max(0, this.wallSfxCooldown - dtNorm);
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dtNorm / 60);
      if (this.comboTimer === 0 && this.combo > 0) {
        // Gradual decay: step down 1 level instead of wiping the entire combo streak
        this.combo = Math.max(0, this.combo - 1);
        if (this.combo > 0) {
          this.comboTimer = 4.5;
        }
        this.emitHud();
      }
    }
    this.jackpotHole.rot += 0.04 * dtNorm;

    this.bumpers.forEach((b) => {
      if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dtNorm);
    });
    this.obstacles.forEach((o) => {
      if (o.pulse > 0) o.pulse = Math.max(0, o.pulse - dtNorm);
    });
    this.upperBumpers.forEach((b) => {
      if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dtNorm);
    });

    if (this.avatarLeaving) {
      this.avatarJumpProgress = Math.min(1, this.avatarJumpProgress + 0.02 * dtNorm);
    }

    if (this.isTilted && this.ball.active && !this.ball.inChute && !this.activeRamp) {
      // Monster shaking throws the ball violently out of player control!
      this.ball.vx += Math.sin(this.elapsed * 29) * 0.65 * dtNorm;
      this.ball.vy += (Math.cos(this.elapsed * 23) * 0.35 - 0.08) * dtNorm;
      this.ball.vAngle += Math.sin(this.elapsed * 19) * 0.06 * dtNorm;
    }

    const substeps = 4;
    const sdt = dtNorm / substeps;
    const targetLeft = this.isTilted
      ? 0.34 + Math.sin(this.elapsed * 31) * 0.14
      : this.leftUp
      ? -0.48
      : 0.34;
    const targetRight = this.isTilted
      ? -0.34 + Math.cos(this.elapsed * 27) * 0.14
      : this.rightUp
      ? 0.48
      : -0.34;
    const targetUpLeft = this.isTilted
      ? 0.34 + Math.cos(this.elapsed * 29) * 0.14
      : this.upperLeftUp
      ? -0.48
      : 0.34;
    const targetUpRight = this.isTilted
      ? -0.34 + Math.sin(this.elapsed * 25) * 0.14
      : this.upperRightUp
      ? 0.48
      : -0.34;

    for (let s = 0; s < substeps; s++) {
      const prevLeft = this.leftAngle;
      const prevRight = this.rightAngle;
      const prevUpLeft = this.upperLeftAngle;
      const prevUpRight = this.upperRightAngle;
      const paddleRate = Math.min(1, 0.38 * sdt);
      this.leftAngle += (targetLeft - this.leftAngle) * paddleRate;
      this.rightAngle += (targetRight - this.rightAngle) * paddleRate;
      this.upperLeftAngle += (targetUpLeft - this.upperLeftAngle) * paddleRate;
      this.upperRightAngle += (targetUpRight - this.upperRightAngle) * paddleRate;
      this.leftAngularVel = (this.leftAngle - prevLeft) / Math.max(0.05, sdt);
      this.rightAngularVel = (this.rightAngle - prevRight) / Math.max(0.05, sdt);
      this.upperLeftAngularVel = (this.upperLeftAngle - prevUpLeft) / Math.max(0.05, sdt);
      this.upperRightAngularVel = (this.upperRightAngle - prevUpRight) / Math.max(0.05, sdt);

      if (!this.ball.active) continue;

      if (this.ball.inChute) {
        this.ball.vy += 0.16 * sdt;
        this.ball.x += this.ball.vx * sdt;
        this.ball.y += this.ball.vy * sdt;

        if (this.ball.y > 95) {
          if (this.ball.x - this.ball.r < 284) {
            this.ball.x = 284 + this.ball.r;
            this.ball.vx = Math.abs(this.ball.vx) * 0.2;
          }
          if (this.ball.x + this.ball.r > 324) {
            this.ball.x = 324 - this.ball.r;
            this.ball.vx = -Math.abs(this.ball.vx) * 0.2;
          }
          if (this.ball.y + this.ball.r > springTop - 8) {
            this.ball.y = springTop - 8 - this.ball.r;
            this.ball.vy = 0;
            this.ball.vx *= 0.85;
          }
        } else {
          if (this.ball.y - this.ball.r < 14) {
            this.ball.y = 14 + this.ball.r;
            this.ball.vy = 1.6;
            this.ball.vx = -4.9;
            this.ball.inChute = false;
            this.playWallSfx();
          } else if (this.ball.x < 282 - this.ball.r * 0.2) {
            this.ball.inChute = false;
          }
        }
      } else if (this.activeRamp) {
        this.activeRamp.progress += sdt / 54;
        if (this.activeRamp.progress >= 1) {
          const rig = this.activeRamp.rig;
          this.activeRamp = null;
          this.rampCooldown = 48;
          // Right bone-spine ramp launches straight onto the Upper Playfield Deck (Level 2)!
          if (rig === this.rampRigs[1]) {
            this.level = 'upper';
            this.ball.x = 184;
            this.ball.y = 58;
            this.ball.vx = -2.4;
            this.ball.vy = 1.6;
            this.ballY = UPPER_DECK_Y + 0.42;
            this.spawnSparks(184, 58, '#F59E0B');
            this.spawnComicBubble(145, 58, 'PIANO SU!', '#F59E0B');
            this.status = '⚽ RIGORI! Centra la porta e batti il portiere!';
          } else {
            this.level = 'lower';
            this.ball.x = rig.exitLx;
            this.ball.y = rig.exitLy;
            this.ball.vx = rig.exitVx;
            this.ball.vy = rig.exitVy;
            this.ballY = 0.42;
            this.spawnSparks(rig.exitLx, rig.exitLy, rig.accentHex);
            this.spawnComicBubble(rig.exitLx, rig.exitLy - 14, 'RAMP!', rig.accentHex);
            this.status = 'Rampa completata!';
          }
          this.ball.vAngle = rig.exitVx >= 0 ? 0.25 : -0.25;
          this.triggerProcessorRegister(120, {
            x: this.ball.x,
            y: this.ball.y,
            color: rig.accentHex,
          });
          const pts = this.registerCombo(120, this.ball.x, this.ball.y, rig.accentHex);
          this.addScore(pts);
        } else {
          const wp = this.activeRamp.rig.curve.getPoint(this.activeRamp.progress);
          this.ball.x = wp.x / WORLD_SCALE + 165;
          this.ball.y = wp.z / WORLD_SCALE + 200;
          this.ballY = wp.y + 0.16;
          this.ball.angle += 0.24 * sdt;
        }
      } else if (this.level === 'upper') {
        // Elevated Upper Playfield Deck (Level 2) Physics!
        this.ballY = THREE.MathUtils.lerp(this.ballY, UPPER_DECK_Y + 0.42, 0.35);
        this.ball.vy += 0.125 * sdt;
        this.ball.x += this.ball.vx * sdt;
        this.ball.y += this.ball.vy * sdt;
        this.ball.angle += this.ball.vAngle * sdt;
        this.ball.vx *= Math.pow(0.9985, sdt);
        this.ball.vy *= Math.pow(0.9985, sdt);

        // Upper deck walls: x in [58, 232], y >= 28
        if (this.ball.x - this.ball.r < 58) {
          this.ball.x = 58 + this.ball.r;
          this.ball.vx = Math.abs(this.ball.vx) * 0.9;
          this.playWallSfx();
        }
        if (this.ball.x + this.ball.r > 232) {
          this.ball.x = 232 - this.ball.r;
          this.ball.vx = -Math.abs(this.ball.vx) * 0.9;
          this.playWallSfx();
        }
        if (this.ball.y - this.ball.r < 28) {
          this.ball.y = 28 + this.ball.r;
          this.ball.vy = Math.abs(this.ball.vy) * 0.9;
          this.playWallSfx();
        }

        // Upper lower apron bumpers left/right of center drop chute (gap x = 118..172)
        if (this.ball.y + this.ball.r > 158 && (this.ball.x < 118 || this.ball.x > 172)) {
          this.ball.y = 158 - this.ball.r;
          this.ball.vy = -Math.abs(this.ball.vy) * 0.72;
          this.ball.vx += this.ball.x < 145 ? 1.8 : -1.8;
          this.playWallSfx();
        }

        // Move goalkeeper back and forth across the goal line (lx: 108..182)
        const goalieSpeed = 0.72 + Math.min(this.combo, 6) * 0.06;
        this.goalieX += this.goalieDir * goalieSpeed * sdt;
        if (this.goalieX > 182) {
          this.goalieX = 182;
          this.goalieDir = -1;
        } else if (this.goalieX < 108) {
          this.goalieX = 108;
          this.goalieDir = 1;
        }

        // Goalpost collisions at (94, 44) & (196, 44) -> metallic "PALO!" bounce
        [94, 196].forEach((postX) => {
          const dx = this.ball.x - postX;
          const dy = this.ball.y - 44;
          const d = Math.hypot(dx, dy);
          const minD = this.ball.r + 4.2;
          if (d < minD && d > 0.001) {
            const nx = dx / d;
            const ny = dy / d;
            this.ball.x = postX + nx * minD;
            this.ball.y = 44 + ny * minD;
            const dot = this.ball.vx * nx + this.ball.vy * ny;
            if (dot < 0) {
              this.ball.vx -= 1.85 * dot * nx;
              this.ball.vy -= 1.85 * dot * ny;
              this.playWallSfx();
              this.spawnSparks(postX, 44, '#FFFFFF');
              this.spawnComicBubble(postX, 44, 'PALO!', '#FACC15');
            }
          }
        });

        // Goalkeeper Save! (ly = 52, goalie glove reach ±14)
        if (
          this.upperHoleCooldown === 0 &&
          Math.abs(this.ball.x - this.goalieX) < 14 + this.ball.r &&
          Math.abs(this.ball.y - 52) < 6 + this.ball.r &&
          this.ball.vy < 0
        ) {
          this.upperHoleCooldown = 14;
          this.ball.vy = Math.abs(this.ball.vy) * 0.85 + 2.6;
          this.ball.vx += (this.ball.x - this.goalieX) * 0.14;
          this.goalieSaveFlash = 1.0;
          this.playWallSfx();
          this.spawnSparks(this.goalieX, 52, '#FACC15');
          this.spawnComicBubble(this.goalieX, 52, 'PARATA!', '#38BDF8');
          this.addScore(40);
          this.status = 'PARATA del portiere! Riprova il rigore!';
          this.emitHud(true);
        }

        // GOAL! Ball crosses the goal line (lx: 96..194, ly < 44)
        if (
          this.upperHoleCooldown === 0 &&
          this.ball.x > 96 &&
          this.ball.x < 194 &&
          this.ball.y < 44
        ) {
          this.upperHoleCooldown = 60;
          const isCorner = this.ball.x < 118 || this.ball.x > 172;
          const baseGoalPts = isCorner ? 450 : 300;
          const label = isCorner ? 'INCROCIO!' : 'GOL!!';
          this.ball.y = 68;
          this.ball.vx = (Math.random() > 0.5 ? 1 : -1) * 2.2;
          this.ball.vy = 3.2;
          this.goalNetShake = 1.0;
          this.goalFlashTimer = 1.4;
          this.audio.play('win');
          this.audio.play('jackpot');
          this.spawnExplosion(this.ball.x, 38, '#22C55E');
          this.spawnSparks(this.ball.x, 38, '#FACC15');
          this.spawnComicBubble(this.ball.x, 38, label, '#22C55E');
          const pts = this.registerCombo(baseGoalPts, this.ball.x, 40, '#22C55E');
          this.addScore(pts);
          this.status = isCorner ? 'EUROGOL ALL\'INCROCIO! Bonus!' : 'GOOOL! Parte lo sparatutto!';
          this.triggerSpecialBonus();
          break;
        }

        // Two side BONUS targets at (74, 92) & (216, 92); hitting both launches Special Bonus!
        const sideTargets: Array<{ x: number; y: number; color: string }> = [
          { x: 74, y: 92, color: '#38BDF8' },
          { x: 216, y: 92, color: '#FACC15' },
        ];
        for (let ti = 0; ti < sideTargets.length; ti++) {
          if (this.upperTargetCooldowns[ti] > 0) {
            this.upperTargetCooldowns[ti] = Math.max(0, this.upperTargetCooldowns[ti] - sdt);
          }
          const tg = sideTargets[ti];
          if (
            this.upperTargetCooldowns[ti] === 0 &&
            Math.hypot(this.ball.x - tg.x, this.ball.y - tg.y) < 23
          ) {
            this.upperTargetCooldowns[ti] = 28;
            this.upperTargetHits[ti] = true;
            this.ball.vx = ti === 0 ? Math.abs(this.ball.vx) * 0.9 + 2.4 : -Math.abs(this.ball.vx) * 0.9 - 2.4;
            this.ball.vy -= 1.2;
            const bonusPts = this.registerCombo(150, tg.x, tg.y, tg.color);
            this.addScore(bonusPts);
            this.spawnSparks(tg.x, tg.y, tg.color);
            this.spawnComicBubble(tg.x, tg.y, 'BONUS!', tg.color);
            this.audio.play('combo', 1.15 + ti * 0.15);
            if (this.upperTargetHits[0] && this.upperTargetHits[1]) {
              this.upperTargetHits = [false, false];
              const doublePts = this.registerCombo(300, 145, 78, '#FACC15');
              this.addScore(doublePts);
              this.spawnExplosion(145, 78, '#FACC15');
              this.spawnComicBubble(145, 78, '+300!', '#FACC15');
              this.status = 'Doppio bersaglio! +300 pt — ora segna in porta!';
              this.emitHud(true);
            } else {
              this.status = 'Bersaglio 1/2! Colpisci anche l\'altro!';
              this.emitHud(true);
            }
          }
        }

        // Upper defender mini pop-bumpers
        for (let i = 0; i < this.upperBumpers.length; i++) {
          this.resolveCircleHit(this.upperBumpers[i], true);
        }

        // Dedicated Upper Flippers!
        this.updatePaddleCollision(84, 134, this.upperLeftAngle, 46, this.upperLeftAngularVel, true);
        this.updatePaddleCollision(
          206,
          134,
          this.upperRightAngle + Math.PI,
          46,
          this.upperRightAngularVel,
          false
        );

        // Drain through center gap -> drops safely down to Lower Main Playfield!
        if (this.ball.y > 168) {
          this.level = 'lower';
          this.ball.y = 174;
          this.ball.vy = Math.max(2.6, Math.abs(this.ball.vy) * 0.8);
          this.audio.play('wall');
          this.spawnSparks(this.ball.x, 174, '#10B981');
          this.status = 'Discesa al PIANO INFERIORE!';
          this.emitHud(true);
        }
      } else {
        this.ballY = THREE.MathUtils.lerp(this.ballY, 0.42, 0.35);
        this.ball.vy += 0.135 * sdt;
        this.ball.x += this.ball.vx * sdt;
        this.ball.y += this.ball.vy * sdt;
        this.ball.angle += this.ball.vAngle * sdt;

        this.ball.vx *= Math.pow(0.9985, sdt);
        this.ball.vy *= Math.pow(0.9985, sdt);

        if (this.ball.x - this.ball.r < 8) {
          this.ball.x = 8 + this.ball.r;
          this.ball.vx = Math.abs(this.ball.vx) * 0.9;
          this.ball.vAngle *= -0.8;
          this.playWallSfx();
        }
        if (this.ball.x + this.ball.r > 280) {
          this.ball.x = 280 - this.ball.r;
          this.ball.vx = -Math.abs(this.ball.vx) * 0.9;
          this.ball.vAngle *= -0.8;
          this.playWallSfx();
        }
        if (this.ball.y - this.ball.r < 8) {
          this.ball.y = 8 + this.ball.r;
          this.ball.vy = Math.abs(this.ball.vy) * 0.9;
          this.playWallSfx();
        }

        // Elevated Wireform Ramp entry gates
        if (this.rampCooldown === 0 && this.ball.vy < -2.2) {
          for (let i = 0; i < this.rampRigs.length; i++) {
            const ramp = this.rampRigs[i];
            if (Math.hypot(this.ball.x - ramp.entryLx, this.ball.y - ramp.entryLy) < 20) {
              this.activeRamp = { rig: ramp, progress: 0 };
              this.audio.play('ramp', 1 + Math.min(this.combo, 5) * 0.06);
              this.spawnSparks(ramp.entryLx, ramp.entryLy, ramp.accentHex);
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
              this.status = 'Galleria Wireform!';
              this.emitHud();
              break;
            }
          }
          if (this.activeRamp) continue;
        }

        // Mechanical Spinner Gates
        for (let i = 0; i < this.spinnerRigs.length; i++) {
          const sp = this.spinnerRigs[i];
          if (
            Math.abs(this.ball.x - sp.lx) < 22 &&
            Math.abs(this.ball.y - sp.ly) < 12 &&
            Math.abs(this.ball.vy) > 1.2
          ) {
            const push = Math.sign(this.ball.vy) * Math.max(0.45, Math.min(1.3, Math.abs(this.ball.vy) * 0.12));
            if (Math.abs(sp.angVel) < 0.85) {
              sp.angVel = push;
            } else {
              sp.angVel = Math.max(-1.8, Math.min(1.8, sp.angVel + push * 0.35));
            }
          }
        }

        // Top-Left Jackpot Hole
        if (
          this.jackpotCooldown === 0 &&
          Math.hypot(this.ball.x - this.jackpotHole.x, this.ball.y - this.jackpotHole.y) <
            this.jackpotHole.r + 4
        ) {
          this.jackpotCooldown = 45;
          this.jackpotHole.pulse = 30;
          this.ball.x = this.jackpotHole.x;
          this.ball.y = this.jackpotHole.y;
          this.ball.vx = 4.4;
          this.ball.vy = 4.8;
          this.ball.vAngle = 0.35;
          this.shakeIntensity = 0.38;
          this.audio.play('jackpot');
          this.audio.play('explosion');
          this.spawnExplosion(this.jackpotHole.x, this.jackpotHole.y, '#FF2A85');
          this.spawnComicBubble(
            this.jackpotHole.x + 28,
            this.jackpotHole.y + 16,
            'JACKPOT!',
            '#FF2A85'
          );
          this.status = 'JACKPOT! +500 PUNTI!';
          this.triggerProcessorRegister(500, {
            x: this.jackpotHole.x,
            y: this.jackpotHole.y,
            color: '#FF2A85',
          });
          const totalPts = this.registerCombo(500, this.jackpotHole.x, this.jackpotHole.y, '#F59E0B');
          this.addScore(totalPts);
          break;
        }

        for (let i = 0; i < this.bumpers.length; i++) {
          this.resolveCircleHit(this.bumpers[i], true);
        }
        for (let i = 0; i < this.obstacles.length; i++) {
          this.resolveCircleHit(this.obstacles[i], false);
        }

        this.updatePaddleCollision(46, 344, this.leftAngle, 82, this.leftAngularVel, true);
        this.updatePaddleCollision(
          254,
          344,
          this.rightAngle + Math.PI,
          82,
          this.rightAngularVel,
          false
        );

        if (this.ball.y > 422) {
          this.balls -= 1;
          this.ball.active = false;
          this.ballRig.group.visible = false;
          this.activeRamp = null;
          this.ballY = 0.42;
          // Preserve half the combo streak and keep lit upper bonus targets across drains
          this.combo = Math.floor(this.combo / 2);
          this.comboTimer = this.combo > 0 ? 6.5 : 0;
          this.trailHistory = [];
          this.audio.play('drain');
          if (this.balls <= 0) {
            this.gameOver = true;
            this.status = 'Partita finita! Tocca MOLLA!';
          } else {
            this.status = 'Premi MOLLA per il prossimo tasto!';
          }
          this.emitHud(true);
          break;
        }
      }
    }

    // Step spinning gates continuously (even when ball is in chute)
    for (let i = 0; i < this.spinnerRigs.length; i++) {
      const sp = this.spinnerRigs[i];
      if (Math.abs(sp.angVel) > 0.015) {
        sp.angle += sp.angVel * dtNorm;
        sp.angVel *= Math.pow(0.955, dtNorm);
        const halfTurns = Math.floor(Math.abs(sp.angle) / Math.PI);
        if (halfTurns > sp.lastHalfTurn) {
          sp.lastHalfTurn = halfTurns;
          this.audio.play('spinner', 1 + Math.min(halfTurns % 10, 8) * 0.05);
          this.comboTimer = Math.max(this.comboTimer, 6.5);
          this.bonusWheelRig.speed = Math.min(6.5, this.bonusWheelRig.speed + 0.28);
          this.addScore(15);
        }
      } else {
        sp.angVel = 0;
        sp.angle *= Math.pow(0.88, dtNorm);
        sp.lastHalfTurn = Math.floor(Math.abs(sp.angle) / Math.PI);
      }
    }

    if (this.ball.active && !this.ball.inChute && !this.activeRamp) {
      const spd = Math.hypot(this.ball.vx, this.ball.vy);
      if (spd < 0.35) {
        this.stuckTimer += dtNorm;
        if (this.stuckTimer > 70) {
          this.ball.vx = (Math.random() > 0.5 ? 1 : -1) * 3.2;
          this.ball.vy = -4.2;
          this.stuckTimer = 0;
        }
      } else {
        this.stuckTimer = 0;
      }
    }
  }

  private updateVisuals(dtSec: number, dtNorm: number): void {
    // Sync lower flippers (positive canvas rotation around Y maps to negative Y rot in right-handed Three.js!)
    this.leftFlipperRig.pivot.rotation.y = -this.leftAngle;
    this.rightFlipperRig.pivot.rotation.y = -this.rightAngle;
    this.leftFlipperRig.rubberMat.emissiveIntensity = this.leftUp ? 0.72 : 0.26;
    this.rightFlipperRig.rubberMat.emissiveIntensity = this.rightUp ? 0.72 : 0.26;

    // Sync upper deck flippers, mini-bumpers & neon rails
    this.upperDeckRig.leftFlipper.pivot.rotation.y = -this.upperLeftAngle;
    this.upperDeckRig.rightFlipper.pivot.rotation.y = -this.upperRightAngle;
    this.upperDeckRig.leftFlipper.rubberMat.emissiveIntensity = this.upperLeftUp ? 0.88 : 0.34;
    this.upperDeckRig.rightFlipper.rubberMat.emissiveIntensity = this.upperRightUp ? 0.88 : 0.34;
    this.upperBumpers.forEach((b, i) => {
      const rig = this.upperDeckRig.bumperRigs[i];
      const p = b.pulse / 10;
      rig.group.scale.set(0.88 + p * 0.14, 0.72 + p * 0.1, 0.88 + p * 0.14);
      rig.skirtMat.emissiveIntensity = 0.58 + p * 1.1;
      rig.light.intensity = 0.55 + p * 1.6;
    });
    const upperGlow = this.level === 'upper' ? 0.92 : 0.4;
    this.upperDeckRig.edgeMats.forEach((m) => {
      m.emissiveIntensity = upperGlow;
    });
    // Gently patrol goalkeeper visually even while ball is on the lower deck
    if (this.level !== 'upper' && !this.bonusActive) {
      this.goalieX = 145 + Math.sin(this.elapsed * 2.1) * 32;
    }
    this.upperDeckRig.goalieGroup.position.x = lxToX(this.goalieX);
    this.upperDeckRig.goalieGroup.rotation.z =
      this.goalieSaveFlash > 0
        ? Math.sin(this.elapsed * 42) * 0.18 * this.goalieSaveFlash
        : Math.sin(this.elapsed * 6) * 0.05;
    if (this.goalieSaveFlash > 0) this.goalieSaveFlash = Math.max(0, this.goalieSaveFlash - dtSec * 2.4);

    if (this.goalNetShake > 0) {
      this.goalNetShake = Math.max(0, this.goalNetShake - dtSec * 1.4);
      this.upperDeckRig.goalNetGroup.position.z = -Math.abs(Math.sin(this.elapsed * 36)) * 0.34 * this.goalNetShake;
      this.upperDeckRig.goalNetGroup.position.x = Math.sin(this.elapsed * 44) * 0.12 * this.goalNetShake;
    } else {
      this.upperDeckRig.goalNetGroup.position.set(0, 0, 0);
    }

    if (this.goalFlashTimer > 0) {
      this.goalFlashTimer = Math.max(0, this.goalFlashTimer - dtSec);
      const pulse = Math.abs(Math.sin(this.elapsed * 18));
      this.upperDeckRig.holeLight.color.setHex(pulse > 0.5 ? 0x22c55e : 0xfacc15);
      this.upperDeckRig.holeLight.intensity = 2.6 + pulse * 2.2;
      this.upperDeckRig.goalFlashMats.forEach((fm) => {
        fm.emissiveIntensity = 0.6 + pulse * 1.25;
      });
    } else {
      this.upperDeckRig.holeLight.color.setHex(0xffffff);
      this.upperDeckRig.holeLight.intensity = 1.65 + Math.sin(this.elapsed * 4.5) * 0.25;
      this.upperDeckRig.goalFlashMats.forEach((fm, idx) => {
        fm.emissiveIntensity = idx === 0 ? 0.24 : idx === 3 ? 0.35 + this.goalieSaveFlash * 1.4 : 0.95;
      });
    }

    this.upperDeckRig.chevronMats.forEach((cm, idx) => {
      const wave = Math.sin(this.elapsed * 8.5 - idx * 1.15);
      cm.emissiveIntensity = 0.4 + Math.max(0, wave) * 1.25;
    });
    this.upperDeckRig.targetMats.forEach((tm, idx) => {
      tm.emissiveIntensity = this.upperTargetHits[idx]
        ? 1.7 + Math.sin(this.elapsed * 10) * 0.45
        : 0.68 + Math.sin(this.elapsed * 4 + idx) * 0.16;
    });

    // Sync ball
    if (this.ball.active) {
      const bx = lxToX(this.ball.x);
      const bz = lyToZ(this.ball.y);
      this.ballRig.group.visible = true;
      this.ballRig.group.position.set(bx, this.ballY, bz);
      this.ballRig.group.rotation.y = -this.ball.angle;

      if (!this.ball.inChute) {
        this.trailHistory.unshift({ x: bx, y: Math.max(0.36, this.ballY - 0.04), z: bz });
        if (this.trailHistory.length > this.ballTrailMeshes.length) {
          this.trailHistory.pop();
        }
      } else {
        this.trailHistory = [];
      }
    }
    this.ballTrailMeshes.forEach((m, i) => {
      const pt = this.trailHistory[i];
      if (pt && this.ball.active) {
        m.visible = true;
        m.position.set(pt.x, pt.y, pt.z);
      } else {
        m.visible = false;
      }
    });

    // Sync spring plunger
    const springTopLy = 312 + this.springCompression * 34;
    this.springRig.cap.position.set(lxToX(304), 0.42, lyToZ(springTopLy));
    this.springRig.coil.scale.set(1, 1, Math.max(0.45, 1 - this.springCompression * 0.48));

    // Sync bumpers
    this.bumpers.forEach((b, i) => {
      const rig = this.bumperRigs[i];
      const p = b.pulse / 10;
      const s = 1 + p * 0.16;
      rig.group.scale.set(s, 1 + p * 0.1, s);
      rig.skirtMat.emissiveIntensity = 0.65 + p * 1.1;
      rig.light.intensity = 0.55 + p * 1.9;
    });

    // Sync obstacles
    this.obstacles.forEach((o, i) => {
      const rig = this.obstacleRigs[i];
      const p = o.pulse / 10;
      const s = 1 + p * 0.18;
      rig.group.scale.set(s, 1, s);
      rig.ringMat.emissiveIntensity = 0.65 + p * 1.1;
    });

    // Sync Jackpot hole
    const dashContainer = this.jackpotRig.dashedRing.userData.container as THREE.Group | undefined;
    if (dashContainer) {
      dashContainer.rotation.y = this.jackpotHole.rot * 1.4;
    }
    const jp = this.jackpotHole.pulse / 30;
    this.jackpotRig.arrowGroup.position.y = 1.55 + Math.sin(this.elapsed * 5.2) * 0.25;
    this.jackpotRig.arrowGroup.rotation.y = this.elapsed * 1.6;
    this.jackpotRig.light.intensity = 0.8 + Math.sin(this.elapsed * 4.5) * 0.25 + jp * 2.1;
    this.jackpotRig.innerRingMat.emissiveIntensity = 0.45 + jp * 1.1;

    // Sync Spinner Gates
    this.spinnerRigs.forEach((sp) => {
      sp.plate.rotation.x = sp.angle;
      const spinGlow = Math.min(1, Math.abs(sp.angVel) * 1.4);
      sp.plateMat.emissiveIntensity = 0.45 + spinGlow * 0.65;
    });

    // Sync Elevated Wireform Galleries
    this.rampRigs.forEach((ramp, rIdx) => {
      const isActive = this.activeRamp?.rig === ramp;
      const pulseBase = isActive ? 0.62 : 0.38;
      ramp.ribMats.forEach((mat, idx) => {
        const wave = Math.sin(this.elapsed * (isActive ? 14 : 3.2) - idx * 0.75 + rIdx);
        mat.emissiveIntensity = pulseBase + Math.max(0, wave) * (isActive ? 0.55 : 0.24);
      });
      ramp.entryLight.intensity = isActive
        ? 1.15
        : 0.48 + Math.sin(this.elapsed * 4 + rIdx * Math.PI) * 0.14;
    });

    // Sync Upper 3D Bonus Wheel
    this.bonusWheelRig.speed = THREE.MathUtils.damp(this.bonusWheelRig.speed, 0.85, 1.4, dtSec);
    this.bonusWheelRig.rotor.rotation.z -= dtSec * this.bonusWheelRig.speed;
    this.bonusWheelRig.bulbMats.forEach((m, idx) => {
      const chase = Math.sin(this.elapsed * (3.8 + this.bonusWheelRig.speed * 1.2) - idx * 0.85);
      m.emissiveIntensity =
        0.38 + Math.max(0, chase) * 0.36 + this.scoreFlashIntensity * 0.4;
    });

    // Sync Leo mascot controller
    if (this.avatarLeaving) {
      const p = this.avatarJumpProgress;
      this.leoRig.group.position.set(
        lxToX(150) + Math.sin(p * Math.PI * 2) * 0.9,
        Math.sin(p * Math.PI) * 5.4,
        lyToZ(368) - p * 3.2
      );
      this.leoRig.group.rotation.y = p * Math.PI * 2;
      const sc = 1 + Math.sin(p * Math.PI) * 0.45;
      this.leoRig.group.scale.setScalar(sc);
    } else {
      this.leoRig.group.position.set(lxToX(150), Math.sin(this.elapsed * 3.2) * 0.05, lyToZ(368));
      this.leoRig.group.rotation.y = 0;
      this.leoRig.group.rotation.z = this.leftUp ? 0.14 : this.rightUp ? -0.14 : 0;
      this.leoRig.group.scale.setScalar(1);
    }
    this.leoRig.leftArm.rotation.z = this.avatarLeaving
      ? Math.PI / 5
      : this.leftUp
      ? Math.PI / 3.4
      : Math.PI / 2.05;
    this.leoRig.rightArm.rotation.z = this.avatarLeaving
      ? -Math.PI / 5
      : this.rightUp
      ? -Math.PI / 3.4
      : -Math.PI / 2.05;

    // Sync backbox MK-84 Synth Unit
    this.scoreFlashIntensity = Math.max(0, this.scoreFlashIntensity - dtSec * 2.4);
    this.backboxRig.gear.rotation.z += dtSec * (0.9 + this.scoreFlashIntensity * 9.0);
    this.backboxRig.chipLight.emissiveIntensity = 0.42 + this.scoreFlashIntensity * 0.65;
    this.backboxRig.statusLight.intensity = 0.75 + this.scoreFlashIntensity * 2.2;
    this.backboxRig.bulbMats.forEach((m, idx) => {
      m.emissiveIntensity =
        0.72 + Math.sin(this.elapsed * 4.5 + idx * Math.PI) * 0.2 + this.scoreFlashIntensity * 1.0;
    });

    // Panic Tilt Monster emerging behind backbox & violently shaking the cabinet!
    if (this.panicElapsed > 0) {
      this.panicElapsed += dtSec;
      const t = this.panicElapsed;
      const dur = this.panicDuration;
      const m = this.panicMonsterRig;
      m.group.visible = true;

      let rise = 1;
      let shakeAmp = 0;
      if (t < 0.42) {
        // Snappy spring overshoot burst upward behind the backbox
        const p = t / 0.42;
        const c1 = 1.70158;
        const c3 = c1 + 1;
        rise = 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
        shakeAmp = Math.min(1, p * 1.15) * 0.55;
      } else if (t < dur - 0.55) {
        rise = 1;
        shakeAmp = 1.0;
      } else if (t < dur) {
        const p = 1 - (t - (dur - 0.55)) / 0.55;
        rise = Math.max(0, p * p);
        shakeAmp = rise * 0.55;
      } else {
        rise = 0;
        shakeAmp = 0;
        m.group.visible = false;
      }

      const targetY = THREE.MathUtils.lerp(-6.0, 7.6, rise);
      m.group.position.set(
        Math.sin(t * 22) * 0.55 * shakeAmp,
        targetY + Math.abs(Math.sin(t * 17)) * 0.48 * shakeAmp,
        -TABLE_L / 2 - 2.9
      );
      m.group.rotation.z = Math.sin(t * 19) * 0.085 * shakeAmp;
      m.group.rotation.x = 0.08 * rise;
      m.headGroup.rotation.y = Math.sin(t * 12) * 0.3 * shakeAmp;
      m.headGroup.rotation.x = 0.22 + Math.sin(t * 18) * 0.14 * shakeAmp;
      m.jaw.position.y = -1.45 - Math.abs(Math.sin(t * 14)) * 0.62 * shakeAmp;

      // Giant clawed arms grip and violently slam the left & right side rails
      m.leftArm.rotation.x = Math.sin(t * 24) * 0.14 * shakeAmp;
      m.rightArm.rotation.x = -Math.sin(t * 24) * 0.14 * shakeAmp;
      m.leftArm.position.y = 2.1 + Math.sin(t * 24) * 0.55 * shakeAmp;
      m.rightArm.position.y = 2.1 - Math.sin(t * 24) * 0.55 * shakeAmp;

      // Eyes flare fiercely & backbox pulses angry crimson
      const eyeFlare = 1.45 + Math.abs(Math.sin(t * 22)) * 1.4;
      m.eyeMats.forEach((em) => {
        em.emissiveIntensity = eyeFlare;
      });
      m.light.intensity = 4.6 * Math.min(1.15, rise);
      this.backboxRig.statusLight.color.setHex(0xff2200);
      this.backboxRig.statusLight.intensity = 2.6 + Math.abs(Math.sin(t * 20)) * 2.4;

      // Violently rock the ENTIRE 3D pinball cabinet!
      this.tableTiltGroup.position.x = Math.sin(t * 32) * 0.68 * shakeAmp;
      this.tableTiltGroup.position.y = Math.abs(Math.sin(t * 26)) * 0.32 * shakeAmp;
      this.tableTiltGroup.rotation.z = Math.sin(t * 28) * 0.095 * shakeAmp;
      this.tableTiltGroup.rotation.x = 0.09 + Math.cos(t * 24) * 0.038 * shakeAmp;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.42 * shakeAmp);
    } else {
      this.tableTiltGroup.position.x = THREE.MathUtils.damp(this.tableTiltGroup.position.x, 0, 12, dtSec);
      this.tableTiltGroup.position.y = THREE.MathUtils.damp(this.tableTiltGroup.position.y, 0, 12, dtSec);
      this.tableTiltGroup.rotation.z = THREE.MathUtils.damp(this.tableTiltGroup.rotation.z, 0, 12, dtSec);
      this.tableTiltGroup.rotation.x = THREE.MathUtils.damp(this.tableTiltGroup.rotation.x, 0.09, 12, dtSec);
      this.panicMonsterRig.light.intensity = 0;
    }

    // Ambient particles slow drift
    this.ambientParticles.rotation.y = Math.sin(this.elapsed * 0.08) * 0.14;

    // Update bus pulses racing to backbox
    for (let i = this.busPulses.length - 1; i >= 0; i--) {
      const p = this.busPulses[i];
      p.progress += dtSec * 2.8;
      if (p.progress >= 1) {
        this.fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.busPulses.splice(i, 1);
      } else {
        const targetZ = -TABLE_L / 2 - 0.1;
        p.mesh.position.set(
          p.startX,
          0.32 + Math.sin(p.progress * Math.PI) * 0.45,
          THREE.MathUtils.lerp(p.startZ, targetZ, p.progress)
        );
      }
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dtSec;
      if (sw.life <= 0) {
        this.fxGroup.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const prog = 1 - sw.life / sw.maxLife;
        const sc = 0.8 + prog * 3.8;
        sw.mesh.scale.set(sc, sc, 1);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.92;
      }
    }

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dtSec;
      if (sp.life <= 0) {
        this.fxGroup.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
      } else {
        sp.vy -= 9.5 * dtSec;
        sp.mesh.position.x += sp.vx * dtSec;
        sp.mesh.position.y += sp.vy * dtSec;
        sp.mesh.position.z += sp.vz * dtSec;
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = sp.life / sp.maxLife;
      }
    }

    // Update comic starburst sprites
    for (let i = this.comicSprites.length - 1; i >= 0; i--) {
      const cs = this.comicSprites[i];
      cs.life -= dtSec;
      if (cs.life <= 0) {
        this.fxGroup.remove(cs.sprite);
        (cs.sprite.material as THREE.SpriteMaterial).dispose();
        this.comicSprites.splice(i, 1);
      } else {
        const t = cs.life / cs.maxLife;
        const sc = t > 0.72 ? 1.2 : 0.85 + t * 0.35;
        cs.sprite.position.y += dtSec * 1.4;
        cs.sprite.scale.set(2.4 * sc, 1.5 * sc, 1);
        (cs.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, t * 2.1);
      }
    }

    // Smooth camera preset damping + responsive portrait framing + subtle ball parallax + hit shake
    const preset = CAMERA_PRESETS[this.cameraMode];
    const zoomScale = getAspectZoomScale(this.camera.aspect);
    const ballOffsetX =
      this.ball.active && !this.ball.inChute ? lxToX(this.ball.x) * 0.12 : 0;

    const isPanicCam = this.panicElapsed > 0;
    if (isPanicCam) {
      _camPosTarget.set(
        Math.sin(this.elapsed * 10) * 0.9,
        15.2 * zoomScale,
        34.5 * zoomScale
      );
      _camLookTarget.set(0, 5.2, -5.0);
    } else {
      _camPosTarget.set(
        preset.pos[0] + ballOffsetX,
        preset.target[1] + (preset.pos[1] - preset.target[1]) * zoomScale,
        preset.target[2] + (preset.pos[2] - preset.target[2]) * zoomScale
      );
      _camLookTarget.set(
        preset.target[0] + ballOffsetX * 0.35,
        preset.target[1],
        preset.target[2]
      );
    }

    const posDamp = isPanicCam ? 9.5 : 4.5;
    const lookDamp = isPanicCam ? 10.0 : 5.5;
    const targetFov = isPanicCam ? 48 : preset.fov;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camPosTarget.x, posDamp, dtSec);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camPosTarget.y, posDamp, dtSec);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camPosTarget.z, posDamp, dtSec);

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, isPanicCam ? 9.0 : 4.5, dtSec);
      this.camera.updateProjectionMatrix();
    }

    _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _camLookTarget.x, lookDamp, dtSec);
    _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _camLookTarget.y, lookDamp, dtSec);
    _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _camLookTarget.z, lookDamp, dtSec);

    // Hit / Tilt micro-shake
    let sx = 0;
    let sy = 0;
    if (this.shakeIntensity > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dtSec * 1.9);
    }

    this.camera.lookAt(_currentLook.x + sx, _currentLook.y + sy, _currentLook.z);
    void dtNorm;
    void WORLD_SCALE;
  }
}
