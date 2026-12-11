import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AgentEntity, ElectromagneticBridge, ProbabilityBranch } from './emergence.ts';
import { RAVE_WHEEL_GATES } from './humanDesign.ts';

export interface BiomeConfig {
  id: string;
  name: string;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  groundColor: number;
  stoneColor: number;
  accentWood: number;
  foliageA: number;
  foliageB: number;
  waterColor: number;
  sunColor: number;
}

export const BIOMES: BiomeConfig[] = [
  {
    id: 'meadow-conservatory',
    name: 'Sunlit Travertine Courtyard',
    skyColor: 0xd4e2ec,
    fogColor: 0xd4e2ec,
    fogDensity: 0.0115,
    groundColor: 0x6f8364,
    stoneColor: 0xdfd7c6,
    accentWood: 0x8e6443,
    foliageA: 0x4b6e4c,
    foliageB: 0x688b58,
    waterColor: 0x4f7f8c,
    sunColor: 0xfff0d4,
  },
  {
    id: 'coastal-terraces',
    name: 'Aegean Glass Terraces',
    skyColor: 0xc8dfee,
    fogColor: 0xc8dfee,
    fogDensity: 0.0105,
    groundColor: 0x7d8a6f,
    stoneColor: 0xebe6dc,
    accentWood: 0x9b7653,
    foliageA: 0x45695a,
    foliageB: 0x5c856d,
    waterColor: 0x3b7b94,
    sunColor: 0xfff5e0,
  },
  {
    id: 'cedar-sanctuary',
    name: 'Cedar Botanical Sanctuary',
    skyColor: 0xd3ddd8,
    fogColor: 0xd3ddd8,
    fogDensity: 0.013,
    groundColor: 0x596d54,
    stoneColor: 0xc9c3b6,
    accentWood: 0x6f4b33,
    foliageA: 0x365944,
    foliageB: 0x4d7354,
    waterColor: 0x456d72,
    sunColor: 0xffeacc,
  },
  {
    id: 'amber-pavilion',
    name: 'Amber Sandstone Pavilion',
    skyColor: 0xe6d6c3,
    fogColor: 0xe6d6c3,
    fogDensity: 0.011,
    groundColor: 0xa68968,
    stoneColor: 0xdcc7ab,
    accentWood: 0x7d4c31,
    foliageA: 0x5c704c,
    foliageB: 0x798756,
    waterColor: 0x4c7c80,
    sunColor: 0xffe4be,
  },
];

export type CameraPreset = 'overview' | 'follow' | 'courtyard' | 'amphitheater';

export interface ProjectedAgentOverlay {
  id: string;
  name: string;
  isUserTwin: boolean;
  auraType: string;
  state: string;
  thought: string;
  x: number;
  y: number;
  visible: boolean;
}

interface AgentVisual {
  id: string;
  root: THREE.Group;
  hitProxy: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  crystal: THREE.Mesh;
  auraRing: THREE.Mesh;
  position: THREE.Vector3;
  target: THREE.Vector3;
  heading: number;
  walkCycle: number;
  waitTimer: number;
  speed: number;
  state: string;
  thought: string;
}

interface ZoneAnchor {
  id: 'courtyard' | 'pavilion' | 'garden' | 'amphitheater';
  x: number;
  z: number;
  radius: number;
}

// Pre-allocated scratch math helpers (zero per-frame GC)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vProj = new THREE.Vector3();
const _vForward = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vMove = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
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

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 16, 20, 0.52)');
  grad.addColorStop(0.55, 'rgba(12, 16, 20, 0.22)');
  grad.addColorStop(1, 'rgba(12, 16, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMandalaFloorTexture(maxAniso: number, stoneHex: number): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const baseCol = new THREE.Color(stoneHex);
  ctx.fillStyle = `#${baseCol.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Subtle travertine mineral grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 197.3) % size;
    const y = (i * 353.7) % size;
    const r = 1 + (i % 5);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,50,40,0.05)';
    ctx.fillRect(x, y, r * 4, r);
  }

  // Concentric brass inlay rings
  const rings = [470, 415, 345, 210, 115];
  rings.forEach((radius, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(166, 126, 62, 0.72)' : 'rgba(92, 82, 70, 0.42)';
    ctx.lineWidth = idx === 0 ? 7 : 3;
    ctx.stroke();
  });

  // 64 Rave Wheel divisions & gate numerals
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * 345;
    const y1 = cy + Math.sin(a) * 345;
    const x2 = cx + Math.cos(a) * 470;
    const y2 = cy + Math.sin(a) * 470;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = i % 8 === 0 ? 'rgba(166, 126, 62, 0.65)' : 'rgba(110, 96, 78, 0.28)';
    ctx.lineWidth = i % 8 === 0 ? 3 : 1.5;
    ctx.stroke();

    const midA = a + Math.PI / 64;
    const tx = cx + Math.cos(midA) * 442;
    const ty = cy + Math.sin(midA) * 442;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(midA + Math.PI / 2);
    ctx.fillStyle = 'rgba(72, 60, 48, 0.75)';
    ctx.fillText(String(RAVE_WHEEL_GATES[i]), 0, 0);
    ctx.restore();
  }

  // Central geometric BodyGraph diamond lattice
  ctx.strokeStyle = 'rgba(182, 134, 64, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 170);
  ctx.lineTo(cx + 125, cy);
  ctx.lineTo(cx, cy + 170);
  ctx.lineTo(cx - 125, cy);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createGroundNoiseTexture(maxAniso: number, baseHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(baseHex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 73.13) % 512;
    const y = (i * 151.7) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,250,235,0.055)' : 'rgba(25,35,25,0.065)';
    ctx.fillRect(x, y, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export class HarmonicWorldScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private worldGroup = new THREE.Group();
  private agentsGroup = new THREE.Group();
  private bridgesGroup = new THREE.Group();
  private contactShadowTex: THREE.CanvasTexture;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private agentVisuals = new Map<string, AgentVisual>();
  private agentData = new Map<string, AgentEntity>();
  private activeBridges: ElectromagneticBridge[] = [];
  private hitProxies: THREE.Object3D[] = [];
  private zones: ZoneAnchor[] = [];
  private biome: BiomeConfig = BIOMES[0];
  private seed = 1042;
  private timeScale = 1;
  private paused = false;
  private selectedAgentId: string | null = 'twin-user';
  private cameraPreset: CameraPreset = 'overview';
  private cameraGoalPos = new THREE.Vector3(20, 17, 22);
  private cameraGoalTarget = new THREE.Vector3(0, 1.2, 0);
  private cameraTransitioning = false;
  private heldKeys = new Set<string>();
  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;
  private bridgeLineMeshes: Array<{ mesh: THREE.Mesh; agentAId: string; agentBId: string }> = [];
  private activeScenario: {
    branch: ProbabilityBranch;
    stepIndex: number;
    stepElapsed: number;
  } | null = null;

  private onSelectAgent: (id: string) => void;
  private onOverlaysUpdate: (items: ProjectedAgentOverlay[]) => void;
  private onBridgePulse?: () => void;
  private onScenarioStepChange?: (stepIndex: number) => void;
  private lastOverlayEmit = 0;

  constructor(
    container: HTMLElement,
    callbacks: {
      onSelectAgent: (id: string) => void;
      onOverlaysUpdate: (items: ProjectedAgentOverlay[]) => void;
      onBridgePulse?: () => void;
      onScenarioStepChange?: (stepIndex: number) => void;
    }
  ) {
    this.container = container;
    this.onSelectAgent = callbacks.onSelectAgent;
    this.onOverlaysUpdate = callbacks.onOverlaysUpdate;
    this.onBridgePulse = callbacks.onBridgePulse;
    this.onScenarioStepChange = callbacks.onScenarioStepChange;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Mandatory studio environment map on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.25, 220);
    this.camera.position.set(20, 17, 22);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.455;
    this.controls.minPolarAngle = 0.28;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 54;
    this.controls.target.set(0, 1.2, 0);
    this.controls.addEventListener('start', () => {
      this.cameraTransitioning = false;
      if (this.cameraPreset === 'follow') {
        this.cameraPreset = 'overview';
      }
    });

    this.raycaster.layers.set(1);

    this.contactShadowTex = createContactShadowTexture();
    this.scene.add(this.worldGroup);
    this.scene.add(this.agentsGroup);
    this.scene.add(this.bridgesGroup);

    this.setupLighting();
    this.buildProceduralWorld(this.seed);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xc9e0f5, 0x5f5546, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.15);
    this.sunLight.position.set(22, 30, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -28;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 90;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    // Subtle cool rim directional light (non-shadow-casting)
    const rim = new THREE.DirectionalLight(0xa4c6e8, 0.55);
    rim.position.set(-20, 14, -18);
    this.scene.add(rim);
  }

  public groundHeightAt(x: number, z: number): number {
    const dist = Math.hypot(x, z);
    if (dist < 14.5) return 0; // Flat architectural sanctuary terrace
    const t = Math.min(1, (dist - 14.5) / 26);
    const wave =
      Math.sin(x * 0.11 + this.seed * 0.13) * Math.cos(z * 0.11 + this.seed * 0.07) * 2.2 +
      Math.sin(dist * 0.18) * 0.7;
    return Math.max(-0.3, (wave + 1.4) * t * t);
  }

  public buildProceduralWorld(seed: number): BiomeConfig {
    this.seed = seed;
    const rng = mulberry32(seed);
    this.biome = BIOMES[Math.abs(seed) % BIOMES.length];

    // Clear previous world geometry safely
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children.pop()!;
      this.disposeObject(child);
    }

    this.scene.background = new THREE.Color(this.biome.skyColor);
    this.scene.fog = new THREE.FogExp2(this.biome.fogColor, this.biome.fogDensity);
    this.sunLight.color.setHex(this.biome.sunColor);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Extended natural undulating terrain (no floating rectangular wall box!)
    const terrainGeo = new THREE.PlaneGeometry(160, 160, 72, 72);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      posAttr.setY(i, this.groundHeightAt(x, z));
    }
    terrainGeo.computeVertexNormals();

    const groundTex = createGroundNoiseTexture(maxAniso, this.biome.groundColor);
    const terrainMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.worldGroup.add(terrainMesh);

    // 2. Central Rave Mandala Stone Courtyard Plinth (elevated +0.06 to avoid Z-fighting)
    const stoneMat = new THREE.MeshStandardMaterial({
      color: this.biome.stoneColor,
      roughness: 0.78,
      metalness: 0.04,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.biome.stoneColor).multiplyScalar(0.8),
      roughness: 0.85,
      metalness: 0.05,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a359,
      roughness: 0.24,
      metalness: 0.88,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: this.biome.accentWood,
      roughness: 0.68,
      metalness: 0.06,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbe9ef,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.36 : 0.44,
      clearcoat: 1.0,
      depthWrite: false,
    });

    const courtyardBase = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.3, 0.22, 48), darkStoneMat);
    courtyardBase.position.y = 0.11;
    courtyardBase.receiveShadow = true;
    this.worldGroup.add(courtyardBase);

    const mandalaTex = createMandalaFloorTexture(maxAniso, this.biome.stoneColor);
    const mandalaMat = new THREE.MeshStandardMaterial({
      map: mandalaTex,
      roughness: 0.72,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mandalaDisc = new THREE.Mesh(new THREE.CylinderGeometry(7.45, 7.45, 0.04, 48), mandalaMat);
    mandalaDisc.position.y = 0.24;
    mandalaDisc.receiveShadow = true;
    this.worldGroup.add(mandalaDisc);

    // Central Sculptural Brass Astrolabe Focal Monument (composite 6-part Group)
    const astrolabe = new THREE.Group();
    const plinthA = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.36, 12), stoneMat);
    plinthA.position.y = 0.18;
    plinthA.castShadow = true;
    plinthA.receiveShadow = true;
    astrolabe.add(plinthA);

    const plinthB = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.52, 12), darkStoneMat);
    plinthB.position.y = 0.6;
    plinthB.castShadow = true;
    astrolabe.add(plinthB);

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 12, 40), brassMat);
    ringOuter.position.y = 1.95;
    ringOuter.rotation.y = Math.PI / 4;
    ringOuter.castShadow = true;
    astrolabe.add(ringOuter);

    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.035, 12, 32), brassMat);
    ringInner.position.y = 1.95;
    ringInner.rotation.x = Math.PI / 3;
    ringInner.castShadow = true;
    astrolabe.add(ringInner);

    const coreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0xe6bc73,
        emissive: 0x8a5b1f,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.72,
      })
    );
    coreCrystal.position.y = 1.95;
    astrolabe.add(coreCrystal);

    astrolabe.position.set(0, 0.24, 0);
    astrolabe.userData.isAstrolabe = true;
    this.worldGroup.add(astrolabe);

    // 3. Procedural Architectural Zone Placement (rotated gently per seed!)
    const angleOffset = rng() * Math.PI * 2;
    const pavAngle = angleOffset;
    const gardenAngle = angleOffset + (Math.PI * 2) / 3;
    const amphiAngle = angleOffset + (Math.PI * 4) / 3;

    const pavPos = { x: Math.cos(pavAngle) * 11.2, z: Math.sin(pavAngle) * 11.2 };
    const gardenPos = { x: Math.cos(gardenAngle) * 11.0, z: Math.sin(gardenAngle) * 11.0 };
    const amphiPos = { x: Math.cos(amphiAngle) * 11.4, z: Math.sin(amphiAngle) * 11.4 };

    this.zones = [
      { id: 'courtyard', x: 0, z: 0, radius: 5.5 },
      { id: 'pavilion', x: pavPos.x, z: pavPos.z, radius: 3.4 },
      { id: 'garden', x: gardenPos.x, z: gardenPos.z, radius: 3.4 },
      { id: 'amphitheater', x: amphiPos.x, z: amphiPos.z, radius: 3.6 },
    ];

    // Stone paths radiating from courtyard to each zone
    [pavPos, gardenPos, amphiPos].forEach((p) => {
      const dist = Math.hypot(p.x, p.z);
      const pathMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, dist - 2.5), stoneMat);
      pathMesh.position.set(p.x * 0.5, 0.05, p.z * 0.5);
      pathMesh.lookAt(p.x, 0.05, p.z);
      pathMesh.receiveShadow = true;
      this.worldGroup.add(pathMesh);
    });

    // Build Composite Living Pavilion (10-part Architectural Group)
    this.worldGroup.add(
      this.buildLivingPavilion(pavPos.x, pavPos.z, pavAngle + Math.PI, stoneMat, woodMat, brassMat, glassMat)
    );

    // Build Composite Botanical Reflection Garden (9-part Group)
    this.worldGroup.add(
      this.buildReflectionGarden(gardenPos.x, gardenPos.z, gardenAngle + Math.PI, stoneMat, woodMat, brassMat)
    );

    // Build Composite Possibilities Amphitheater (8-part Group)
    this.worldGroup.add(
      this.buildAmphitheater(amphiPos.x, amphiPos.z, amphiAngle + Math.PI, stoneMat, darkStoneMat, brassMat)
    );

    // 4. Perimeter Botanical Grove & Natural Stone Ridges (InstancedMesh for high perf!)
    this.buildInstancedFoliageAndRocks(rng);

    return this.biome;
  }

  private buildLivingPavilion(
    x: number,
    z: number,
    rotY: number,
    stoneMat: THREE.Material,
    woodMat: THREE.Material,
    brassMat: THREE.Material,
    glassMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const y = this.groundHeightAt(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    // Stepped stone foundation
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 5.4), stoneMat);
    base.position.y = 0.14;
    base.receiveShadow = true;
    base.castShadow = true;
    g.add(base);

    // 4 corner timber-and-brass columns
    const colGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.1, 10);
    const capGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.14, 10);
    [
      [-2.9, -2.2],
      [2.9, -2.2],
      [-2.9, 2.2],
      [2.9, 2.2],
    ].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(colGeo, woodMat);
      col.position.set(cx, 1.83, cz);
      col.castShadow = true;
      g.add(col);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(cx, 3.35, cz);
      g.add(cap);
    });

    // Cantilevered beveled roof slab
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.24, 6.2), stoneMat);
    roof.position.y = 3.52;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    // Timber ceiling louvers
    for (let i = -2; i <= 2; i++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.1, 0.16), woodMat);
      beam.position.set(0, 3.36, i * 0.95);
      g.add(beam);
    }

    // Back translucent glass conservatory wall
    const glassWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.9, 0.08), glassMat);
    glassWall.position.set(0, 1.75, -2.2);
    glassWall.renderOrder = 2;
    g.add(glassWall);

    // Communal craft table + warm hearth lamp inside
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.3), woodMat);
    tableTop.position.set(0, 1.05, -0.3);
    tableTop.castShadow = true;
    g.add(tableTop);

    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 0.7), stoneMat);
    tableBase.position.set(0, 0.64, -0.3);
    g.add(tableBase);

    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.42, 12),
      new THREE.MeshStandardMaterial({
        color: 0xffe4b5,
        emissive: 0xd49642,
        emissiveIntensity: 0.7,
        roughness: 0.3,
      })
    );
    lantern.position.set(0, 1.32, -0.3);
    g.add(lantern);

    return g;
  }

  private buildReflectionGarden(
    x: number,
    z: number,
    rotY: number,
    stoneMat: THREE.Material,
    woodMat: THREE.Material,
    brassMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const y = this.groundHeightAt(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    // Circular stone rim + serene water mirror
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.28, 12, 36), stoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.22;
    rim.receiveShadow = true;
    rim.castShadow = true;
    g.add(rim);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(2.68, 2.68, 0.14, 36),
      new THREE.MeshStandardMaterial({
        color: this.biome.waterColor,
        roughness: 0.12,
        metalness: 0.25,
      })
    );
    water.position.y = 0.16;
    g.add(water);

    // Central brass lotus fountain finial
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4, 8), brassMat);
    spire.position.y = 0.85;
    spire.castShadow = true;
    g.add(spire);

    // Two curved contemplation benches flanking the basin
    [-3.45, 3.45].forEach((bx) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 2.2), woodMat);
      seat.position.set(bx, 0.54, 0);
      seat.castShadow = true;
      g.add(seat);
      const legA = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.22), stoneMat);
      legA.position.set(bx, 0.24, -0.75);
      g.add(legA);
      const legB = legA.clone();
      legB.position.z = 0.75;
      g.add(legB);
    });

    return g;
  }

  private buildAmphitheater(
    x: number,
    z: number,
    rotY: number,
    stoneMat: THREE.Material,
    darkStoneMat: THREE.Material,
    brassMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const y = this.groundHeightAt(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    // Circular Possibilities Stage platform
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.3, 32), stoneMat);
    stage.position.y = 0.15;
    stage.receiveShadow = true;
    stage.castShadow = true;
    g.add(stage);

    // Brass stage inlay ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.05, 8, 40), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.31;
    g.add(ring);

    // 3 tiered semicircular travertine seating arcs behind the stage
    [3.8, 4.7, 5.6].forEach((rad, idx) => {
      const arc = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad + 0.2, 0.42 + idx * 0.36, 24, 1, false, Math.PI * 0.65, Math.PI * 0.7),
        idx % 2 === 0 ? darkStoneMat : stoneMat
      );
      arc.position.y = (0.42 + idx * 0.36) / 2;
      arc.castShadow = true;
      arc.receiveShadow = true;
      g.add(arc);
    });

    // Twin vertical brass resonance obelisks framing the stage
    [-2.7, 2.7].forEach((ox) => {
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.8, 6), brassMat);
      obelisk.position.set(ox, 1.55, -1.6);
      obelisk.castShadow = true;
      g.add(obelisk);
    });

    return g;
  }

  private buildInstancedFoliageAndRocks(rng: () => number) {
    // 52 composite botanical cypress/canopy trees around the natural outer perimeter
    const treeCount = 52;
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 2.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: this.biome.accentWood, roughness: 0.9 });
    const canopyGeo = new THREE.ConeGeometry(1.15, 3.2, 8);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    trunks.castShadow = !this.isSoftwareGl;
    canopies.castShadow = !this.isSoftwareGl;
    trunks.receiveShadow = true;

    const colA = new THREE.Color(this.biome.foliageA);
    const colB = new THREE.Color(this.biome.foliageB);

    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const radius = 17.5 + rng() * 19;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = this.groundHeightAt(x, z);
      const s = 0.85 + rng() * 0.55;

      _quat.setFromAxisAngle(_up, rng() * Math.PI * 2);
      _scale.set(s, s, s);
      _vA.set(x, y + 1.1 * s, z);
      _mat4.compose(_vA, _quat, _scale);
      trunks.setMatrixAt(i, _mat4);

      _vA.set(x, y + 3.0 * s, z);
      _scale.set(s * (0.9 + rng() * 0.25), s * (0.95 + rng() * 0.35), s * (0.9 + rng() * 0.25));
      _mat4.compose(_vA, _quat, _scale);
      canopies.setMatrixAt(i, _mat4);

      _color.copy(colA).lerp(colB, rng());
      canopies.setColorAt(i, _color);
    }

    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    this.worldGroup.add(trunks, canopies);

    // 36 natural weathered boulders framing perimeter slopes
    const rockCount = 36;
    const rockGeo = new THREE.DodecahedronGeometry(0.9, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.biome.stoneColor).multiplyScalar(0.75),
      roughness: 0.9,
      metalness: 0.05,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.receiveShadow = true;

    for (let i = 0; i < rockCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = 15.5 + rng() * 18;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = this.groundHeightAt(x, z);
      _quat.setFromEuler(new THREE.Euler(rng(), rng(), rng()));
      _scale.set(0.7 + rng() * 1.4, 0.45 + rng() * 0.75, 0.7 + rng() * 1.3);
      _vA.set(x, y + 0.25, z);
      _mat4.compose(_vA, _quat, _scale);
      rocks.setMatrixAt(i, _mat4);
    }
    rocks.instanceMatrix.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.worldGroup.add(rocks);
  }

  private buildAgentModel(agent: AgentEntity): AgentVisual {
    const root = new THREE.Group();
    const tunicMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(agent.tunicColor),
      roughness: 0.72,
      metalness: 0.08,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(agent.accentColor),
      roughness: 0.28,
      metalness: 0.65,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: agent.isUserTwin ? 0xd9b391 : 0xcfa482,
      roughness: 0.64,
      metalness: 0.04,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x262321,
      roughness: 0.85,
      metalness: 0.1,
    });

    // Contact shadow plane directly grounded at y = 0.03
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.4),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.03;
    root.add(shadowPlane);

    // Legs (pivoted at hip y = 0.68)
    const makeLeg = (offsetX: number) => {
      const hip = new THREE.Group();
      hip.position.set(offsetX, 0.68, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.62, 8), bootMat);
      leg.position.y = -0.32;
      leg.castShadow = true;
      hip.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), bootMat);
      foot.position.set(0, -0.63, 0.05);
      hip.add(foot);
      return hip;
    };
    const leftLeg = makeLeg(-0.14);
    const rightLeg = makeLeg(0.14);
    root.add(leftLeg, rightLeg);

    // Sculpted Tunic Torso + Sash Belt + Collar
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.78, 12), tunicMat);
    torso.position.y = 1.06;
    torso.castShadow = true;
    root.add(torso);

    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.12, 12), accentMat);
    sash.position.y = 0.92;
    root.add(sash);

    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.28), tunicMat);
    shoulders.position.y = 1.42;
    shoulders.castShadow = true;
    root.add(shoulders);

    // Articulated Arms (pivoted at shoulder y = 1.40)
    const makeArm = (offsetX: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(offsetX, 1.4, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.52, 8), tunicMat);
      sleeve.position.y = -0.26;
      sleeve.castShadow = true;
      shoulder.add(sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), skinMat);
      hand.position.y = -0.54;
      shoulder.add(hand);
      return shoulder;
    };
    const leftArm = makeArm(-0.36);
    const rightArm = makeArm(0.36);
    root.add(leftArm, rightArm);

    // Head + Sculpted Crown Hair
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
    head.position.y = 1.72;
    head.castShadow = true;
    root.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.235, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({
        color: agent.isUserTwin ? 0x2c2520 : 0x3b312a,
        roughness: 0.85,
      })
    );
    hair.position.y = 1.75;
    root.add(hair);

    // Iconic Hovering Human Design Plumbob Crystal & Equatorial Aura Ring
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(agent.isUserTwin ? 0.2 : 0.15, 0),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(agent.accentColor),
        emissive: new THREE.Color(agent.accentColor),
        emissiveIntensity: agent.isUserTwin ? 0.55 : 0.35,
        roughness: 0.16,
        metalness: 0.7,
      })
    );
    crystal.position.y = 2.38;
    root.add(crystal);

    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(agent.isUserTwin ? 0.56 : 0.44, 0.024, 8, 32),
      accentMat
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.09;
    root.add(auraRing);

    // Invisible Raycast Proxy on layer 1 for effortless clicking
    const hitProxy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 2.6, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.position.y = 1.3;
    hitProxy.layers.set(1);
    hitProxy.userData.agentId = agent.id;
    root.add(hitProxy);

    const startY = this.groundHeightAt(agent.position.x, agent.position.z);
    root.position.set(agent.position.x, startY, agent.position.z);

    return {
      id: agent.id,
      root,
      hitProxy,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      crystal,
      auraRing,
      position: new THREE.Vector3(agent.position.x, startY, agent.position.z),
      target: new THREE.Vector3(agent.position.x, startY, agent.position.z),
      heading: 0,
      walkCycle: Math.random() * Math.PI * 2,
      waitTimer: 0.6 + Math.random() * 2.5,
      speed: agent.hd.charts.tropical.auraType === 'Manifesting Generator' ? 2.5 : agent.hd.charts.tropical.auraType === 'Projector' ? 1.65 : 2.05,
      state: agent.state,
      thought: agent.currentThought,
    };
  }

  public syncAgents(agents: AgentEntity[], bridges: ElectromagneticBridge[]) {
    this.activeBridges = bridges;
    const incomingIds = new Set(agents.map((a) => a.id));

    // Remove deleted agents
    for (const [id, vis] of this.agentVisuals.entries()) {
      if (!incomingIds.has(id)) {
        this.agentsGroup.remove(vis.root);
        this.disposeObject(vis.root);
        this.agentVisuals.delete(id);
      }
    }

    this.agentData.clear();
    agents.forEach((a) => {
      this.agentData.set(a.id, a);
      const existing = this.agentVisuals.get(a.id);
      if (!existing) {
        const vis = this.buildAgentModel(a);
        this.agentVisuals.set(a.id, vis);
        this.agentsGroup.add(vis.root);
      } else {
        existing.thought = a.currentThought;
        existing.state = a.state;
      }
    });

    this.hitProxies = Array.from(this.agentVisuals.values()).map((v) => v.hitProxy);
    this.rebuildBridgeArcs();
  }

  private rebuildBridgeArcs() {
    while (this.bridgesGroup.children.length > 0) {
      const ch = this.bridgesGroup.children.pop()!;
      this.disposeObject(ch);
    }
    this.bridgeLineMeshes = [];

    const electro = this.activeBridges.filter((b) => b.connectionType === 'Electromagnetic').slice(0, 8);
    for (const br of electro) {
      const geo = new THREE.TubeGeometry(
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0, 1.5, 0),
          new THREE.Vector3(0, 3.2, 0),
          new THREE.Vector3(1, 1.5, 0)
        ),
        18,
        0.045,
        6,
        false
      );
      const mat = new THREE.MeshStandardMaterial({
        color: 0xe6b86a,
        emissive: 0xc47b35,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.8,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.bridgesGroup.add(mesh);
      this.bridgeLineMeshes.push({ mesh, agentAId: br.agentAId, agentBId: br.agentBId });
    }
  }

  public setSelectedAgent(id: string | null) {
    this.selectedAgentId = id;
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
  }

  public setTimeScale(scale: number) {
    this.timeScale = scale;
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
    this.cameraTransitioning = true;
    if (preset === 'overview') {
      this.cameraGoalPos.set(20, 17, 22);
      this.cameraGoalTarget.set(0, 1.2, 0);
    } else if (preset === 'courtyard') {
      this.cameraGoalPos.set(9.5, 7.2, 10.5);
      this.cameraGoalTarget.set(0, 1.4, 0);
    } else if (preset === 'amphitheater') {
      const amphi = this.zones.find((z) => z.id === 'amphitheater') ?? { x: 0, z: -11 };
      this.cameraGoalPos.set(amphi.x * 1.65, 8.5, amphi.z * 1.65);
      this.cameraGoalTarget.set(amphi.x, 1.4, amphi.z);
    } else if (preset === 'follow' && this.selectedAgentId) {
      const vis = this.agentVisuals.get(this.selectedAgentId);
      if (vis) {
        this.cameraGoalTarget.set(vis.position.x, vis.position.y + 1.4, vis.position.z);
        this.cameraGoalPos.set(vis.position.x + 6.5, vis.position.y + 5.5, vis.position.z + 7.5);
      }
    }
  }

  public startPossibilityActOut(branch: ProbabilityBranch) {
    this.activeScenario = { branch, stepIndex: 0, stepElapsed: 0 };
    this.applyScenarioStep(0);
    this.onScenarioStepChange?.(0);
  }

  public stopPossibilityActOut() {
    this.activeScenario = null;
  }

  public jumpScenarioStep(stepIndex: number) {
    if (!this.activeScenario) return;
    const clamped = Math.max(0, Math.min(this.activeScenario.branch.agentChoreography.length - 1, stepIndex));
    this.activeScenario.stepIndex = clamped;
    this.activeScenario.stepElapsed = 0;
    this.applyScenarioStep(clamped);
    this.onScenarioStepChange?.(clamped);
  }

  private applyScenarioStep(idx: number) {
    if (!this.activeScenario) return;
    const step = this.activeScenario.branch.agentChoreography[idx];
    if (!step) return;

    const zone = this.zones.find((z) => z.id === step.zone) ?? this.zones[0];
    const actor = Array.from(this.agentVisuals.values()).find(
      (v) => this.agentData.get(v.id)?.name.toLowerCase() === step.actorName.toLowerCase()
    );
    const partner = step.partnerName
      ? Array.from(this.agentVisuals.values()).find(
          (v) => this.agentData.get(v.id)?.name.toLowerCase() === step.partnerName!.toLowerCase()
        )
      : undefined;

    if (actor) {
      actor.target.set(zone.x - 1.35, this.groundHeightAt(zone.x - 1.35, zone.z), zone.z + 0.4);
      actor.thought = step.dialogue;
      actor.state = step.activateBridge ? 'Co-Creating' : 'Enacting';
      actor.waitTimer = 6;
    }
    if (partner) {
      partner.target.set(zone.x + 1.35, this.groundHeightAt(zone.x + 1.35, zone.z), zone.z - 0.3);
      partner.state = step.activateBridge ? 'Co-Creating' : 'Responding';
      partner.waitTimer = 6;
    }

    if (step.activateBridge) {
      this.onBridgePulse?.();
    }

    // Smoothly frame the active choreography stage
    this.cameraPreset = 'overview';
    this.cameraTransitioning = true;
    this.cameraGoalTarget.set(zone.x, 1.4, zone.z);
    this.cameraGoalPos.set(zone.x + 10.5, 8.8, zone.z + 11.2);
  }

  private pickAutonomousTarget(vis: AgentVisual) {
    const data = this.agentData.get(vis.id);
    const aura = data?.hd.charts.tropical.auraType ?? 'Generator';

    // Human Design Aura Type drives zone affinity!
    let zone: ZoneAnchor = this.zones[0];
    const r = Math.random();
    if (aura === 'Projector') {
      zone = r < 0.55 ? this.zones[2] : this.zones[0]; // Reflection Garden & Courtyard observation
    } else if (aura === 'Manifestor') {
      zone = r < 0.55 ? this.zones[3] : this.zones[0]; // Amphitheater initiation
    } else if (aura === 'Reflector') {
      zone = this.zones[Math.floor(r * this.zones.length)]; // Samples every zone
    } else {
      zone = r < 0.5 ? this.zones[1] : this.zones[0]; // Pavilion craft & Courtyard response
    }

    const angle = Math.random() * Math.PI * 2;
    const dist = 1.4 + Math.random() * (zone.radius * 0.72);
    const tx = zone.x + Math.cos(angle) * dist;
    const tz = zone.z + Math.sin(angle) * dist;
    vis.target.set(tx, this.groundHeightAt(tx, tz), tz);
    vis.waitTimer = 2.5 + Math.random() * 4.5;
  }

  private updateSimulation(dt: number, elapsed: number) {
    // Rotate central astrolabe gently
    const astrolabe = this.worldGroup.children.find((c) => c.userData.isAstrolabe);
    if (astrolabe) {
      astrolabe.children[2].rotation.y = elapsed * 0.35;
      astrolabe.children[3].rotation.z = elapsed * 0.48;
      astrolabe.children[4].rotation.y = -elapsed * 0.8;
      astrolabe.children[4].position.y = 1.95 + Math.sin(elapsed * 1.8) * 0.08;
    }

    // Advance Possibilities Engine act-out timer
    if (this.activeScenario && !this.paused) {
      this.activeScenario.stepElapsed += dt;
      if (this.activeScenario.stepElapsed >= 5.2) {
        const nextIdx = (this.activeScenario.stepIndex + 1) % this.activeScenario.branch.agentChoreography.length;
        this.activeScenario.stepIndex = nextIdx;
        this.activeScenario.stepElapsed = 0;
        this.applyScenarioStep(nextIdx);
        this.onScenarioStepChange?.(nextIdx);
      }
    }

    const simDt = this.paused ? 0 : dt * this.timeScale;

    // Move and animate composite agents
    for (const vis of this.agentVisuals.values()) {
      const dx = vis.target.x - vis.position.x;
      const dz = vis.target.z - vis.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.16 && simDt > 0) {
        const step = Math.min(dist, vis.speed * simDt);
        vis.position.x += (dx / dist) * step;
        vis.position.z += (dz / dist) * step;
        vis.position.y = this.groundHeightAt(vis.position.x, vis.position.z);

        const desiredHeading = Math.atan2(dx, dz);
        let diff = desiredHeading - vis.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        vis.heading += diff * Math.min(1, simDt * 8);

        vis.walkCycle += simDt * vis.speed * 4.2;
        const swing = Math.sin(vis.walkCycle) * 0.52;
        vis.leftLeg.rotation.x = swing;
        vis.rightLeg.rotation.x = -swing;
        vis.leftArm.rotation.x = -swing * 0.7;
        vis.rightArm.rotation.x = swing * 0.7;
      } else {
        // Settle limbs smoothly + expressive conversational gesture
        const damp = 1 - Math.exp(-8 * dt);
        vis.leftLeg.rotation.x *= 1 - damp;
        vis.rightLeg.rotation.x *= 1 - damp;
        const talkWave = Math.sin(elapsed * 3.1 + vis.walkCycle) * 0.22;
        vis.leftArm.rotation.x = THREE.MathUtils.lerp(vis.leftArm.rotation.x, -0.18 + talkWave, damp);
        vis.rightArm.rotation.x = THREE.MathUtils.lerp(vis.rightArm.rotation.x, -0.18 - talkWave, damp);

        if (simDt > 0 && !this.activeScenario) {
          vis.waitTimer -= simDt;
          if (vis.waitTimer <= 0) {
            this.pickAutonomousTarget(vis);
          }
        }
      }

      vis.root.position.copy(vis.position);
      vis.root.rotation.y = vis.heading;

      // Hovering Human Design Plumbob Crystal
      const isSelected = vis.id === this.selectedAgentId;
      vis.crystal.rotation.y = elapsed * (isSelected ? 2.2 : 1.1);
      vis.crystal.position.y = 2.38 + Math.sin(elapsed * 2.4 + vis.walkCycle) * 0.09;
      vis.auraRing.scale.setScalar(isSelected ? 1.28 + Math.sin(elapsed * 3.5) * 0.06 : 1.0);
    }

    // Update live 3D Electromagnetic Channel Bridges when paired agents come within range
    for (const item of this.bridgeLineMeshes) {
      const a = this.agentVisuals.get(item.agentAId);
      const b = this.agentVisuals.get(item.agentBId);
      if (!a || !b) {
        item.mesh.visible = false;
        continue;
      }
      const dist = a.position.distanceTo(b.position);
      const forceActive = Boolean(this.activeScenario?.branch.agentChoreography[this.activeScenario.stepIndex]?.activateBridge);
      if (dist < 8.5 || (forceActive && dist < 13.5)) {
        item.mesh.visible = true;
        _vA.set(a.position.x, a.position.y + 1.55, a.position.z);
        _vB.set(b.position.x, b.position.y + 1.55, b.position.z);
        _vMid.addVectors(_vA, _vB).multiplyScalar(0.5);
        _vMid.y += 1.4 + Math.sin(elapsed * 2.5) * 0.18;

        const curve = new THREE.QuadraticBezierCurve3(_vA.clone(), _vMid.clone(), _vB.clone());
        item.mesh.geometry.dispose();
        item.mesh.geometry = new THREE.TubeGeometry(curve, 16, 0.042, 6, false);
      } else {
        item.mesh.visible = false;
      }
    }

    // WASD / Arrow smooth camera panning
    if (this.heldKeys.size > 0) {
      this.cameraTransitioning = false;
      this.camera.getWorldDirection(_vForward);
      _vForward.y = 0;
      if (_vForward.lengthSq() > 0.001) _vForward.normalize();
      _vRight.crossVectors(_vForward, _up).normalize();
      _vMove.set(0, 0, 0);
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) _vMove.add(_vForward);
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) _vMove.sub(_vForward);
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) _vMove.add(_vRight);
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) _vMove.sub(_vRight);
      if (_vMove.lengthSq() > 0) {
        _vMove.normalize().multiplyScalar(14 * dt);
        this.camera.position.add(_vMove);
        this.controls.target.add(_vMove);
      }
    }

    // Smooth camera follow or preset damping
    if (this.cameraPreset === 'follow' && this.selectedAgentId) {
      const vis = this.agentVisuals.get(this.selectedAgentId);
      if (vis) {
        const k = 1 - Math.exp(-4.5 * dt);
        _vA.set(vis.position.x, vis.position.y + 1.35, vis.position.z);
        this.controls.target.lerp(_vA, k);
        _vB.set(vis.position.x + 7.2, vis.position.y + 5.8, vis.position.z + 7.8);
        this.camera.position.lerp(_vB, k * 0.65);
      }
    } else if (this.cameraTransitioning) {
      const k = 1 - Math.exp(-5.0 * dt);
      this.camera.position.lerp(this.cameraGoalPos, k);
      this.controls.target.lerp(this.cameraGoalTarget, k);
      if (
        this.camera.position.distanceToSquared(this.cameraGoalPos) < 0.04 &&
        this.controls.target.distanceToSquared(this.cameraGoalTarget) < 0.04
      ) {
        this.cameraTransitioning = false;
      }
    }

    this.controls.update();
  }

  private emitProjectedOverlays(now: number) {
    if (now - this.lastOverlayEmit < 60) return; // ~16Hz smooth DOM overlay projection
    this.lastOverlayEmit = now;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const items: ProjectedAgentOverlay[] = [];

    for (const vis of this.agentVisuals.values()) {
      const data = this.agentData.get(vis.id);
      if (!data) continue;
      _vProj.set(vis.position.x, vis.position.y + 2.72, vis.position.z).project(this.camera);
      const visible = _vProj.z >= -1 && _vProj.z <= 1;
      items.push({
        id: data.id,
        name: data.name,
        isUserTwin: data.isUserTwin,
        auraType: data.hd.charts.tropical.auraType,
        state: vis.state,
        thought: vis.thought,
        x: ((_vProj.x + 1) * 0.5) * w,
        y: (-(_vProj.y - 1) * 0.5) * h,
        visible,
      });
    }
    this.onOverlaysUpdate(items);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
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

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateSimulation(dt, now / 1000);
    this.renderer.render(this.scene, this.camera);
    this.emitProjectedOverlays(now);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private pointerDownPos = { x: 0, y: 0 };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 10) return; // Ignore orbit/pan drags on touch or mouse
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitProxies, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.agentId as string | undefined;
      if (id) {
        this.selectedAgentId = id;
        this.onSelectAgent(id);
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onWindowBlur = () => {
    this.heldKeys.clear();
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents() {
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
  }

  private disposeObject(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m.dispose());
      }
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    this.controls.dispose();
    this.contactShadowTex.dispose();
    this.disposeObject(this.scene);
    this.renderer.dispose();
  }
}
