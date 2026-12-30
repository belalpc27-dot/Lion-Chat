import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type DieStyleVariant = 'ivory' | 'golden' | 'dimmed';

const PIP_COORDS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-0.28, -0.28],
    [0.28, 0.28],
  ],
  3: [
    [-0.29, -0.29],
    [0, 0],
    [0.29, 0.29],
  ],
  4: [
    [-0.27, -0.27],
    [0.27, -0.27],
    [-0.27, 0.27],
    [0.27, 0.27],
  ],
  5: [
    [-0.28, -0.28],
    [0.28, -0.28],
    [0, 0],
    [-0.28, 0.28],
    [0.28, 0.28],
  ],
  6: [
    [-0.26, -0.3],
    [0.26, -0.3],
    [-0.26, 0],
    [0.26, 0],
    [-0.26, 0.3],
    [0.26, 0.3],
  ],
};

// Pre-allocated math helpers (zero GC inside animation loops)
const _yAxis = new THREE.Vector3(0, 1, 0);
const _deltaQuat = new THREE.Quaternion();
const _yawQuat = new THREE.Quaternion();
const _faceQuat = new THREE.Quaternion();
const _eulerTemp = new THREE.Euler();

// Face mapping on unit cube:
// +Y = 1, -Y = 6, +Z = 2, -Z = 5, +X = 3, -X = 4 (opposite faces sum to 7)
const FACE_QUATS: Record<number, THREE.Quaternion> = {
  1: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0)),
  6: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)),
  2: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)),
  5: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
  3: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)),
  4: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)),
};

export function computeTargetDieQuaternion(
  value: number,
  yawRad: number,
  out: THREE.Quaternion
): THREE.Quaternion {
  const safeVal = value >= 1 && value <= 6 ? value : 5;
  _faceQuat.copy(FACE_QUATS[safeVal]);
  _yawQuat.setFromAxisAngle(_yAxis, yawRad);
  return out.copy(_yawQuat).multiply(_faceQuat).normalize();
}

export const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

interface DieEngine {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  dieGroup: THREE.Group;
  bodyMesh: THREE.Mesh;
  shadowPlane: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  castShadowCatcher: THREE.Mesh;
  bodyMaterials: Record<DieStyleVariant, THREE.MeshPhysicalMaterial>;
  faceMaterials: Record<DieStyleVariant, THREE.MeshPhysicalMaterial[]>;
  faceMeshes: Array<{ val: number; mesh: THREE.Mesh }>;
  currentVariant: DieStyleVariant;
  dpr: number;
  logicalSize: number;
}

let sharedEngine: DieEngine | null = null;
let webglUnavailable = false;
const snapshotCache = new Map<string, string>();

function createProceduralSurfaceTextures(maxAniso: number) {
  // Subtle micro-grain roughness map (linear space)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 256;
  rCanvas.height = 256;
  const rCtx = rCanvas.getContext('2d');
  if (rCtx) {
    const img = rCtx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 232 + Math.floor(Math.random() * 22);
      img.data[i] = n;
      img.data[i + 1] = n;
      img.data[i + 2] = n;
      img.data[i + 3] = 255;
    }
    rCtx.putImageData(img, 0, 0);
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  // Compact radial contact shadow texture
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 128;
  sCanvas.height = 128;
  const sCtx = sCanvas.getContext('2d');
  if (sCtx) {
    const grad = sCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
    grad.addColorStop(0, 'rgba(5, 10, 20, 0.72)');
    grad.addColorStop(0.5, 'rgba(5, 10, 20, 0.34)');
    grad.addColorStop(0.82, 'rgba(5, 10, 20, 0.08)');
    grad.addColorStop(1, 'rgba(5, 10, 20, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 128, 128);
  }
  const shadowMap = new THREE.CanvasTexture(sCanvas);
  shadowMap.colorSpace = THREE.SRGBColorSpace;

  return { roughnessMap, shadowMap };
}

function createPipFaceTextures(
  val: number,
  variant: DieStyleVariant,
  maxAniso: number
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#E6E6E6';
  bCtx.fillRect(0, 0, size, size);

  const coords = PIP_COORDS[val] ?? PIP_COORDS[5];
  const isAce = val === 1;
  const radius = isAce ? size * 0.145 : size * 0.104;

  for (const [nx, ny] of coords) {
    const cx = size * 0.5 + nx * size * 0.68;
    const cy = size * 0.5 + ny * size * 0.68;

    // Bump map recessed bowl
    const bGrad = bCtx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius * 1.15);
    bGrad.addColorStop(0, '#101010');
    bGrad.addColorStop(0.75, '#404040');
    bGrad.addColorStop(1, '#E6E6E6');
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
    bCtx.fill();

    // Subtle carved rim highlight below the pip pocket
    const rimGrad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius * 1.12);
    if (variant === 'golden') {
      rimGrad.addColorStop(0, 'rgba(120, 53, 15, 0.35)');
      rimGrad.addColorStop(1, 'rgba(254, 243, 199, 0.55)');
    } else if (variant === 'dimmed') {
      rimGrad.addColorStop(0, 'rgba(30, 41, 59, 0.25)');
      rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.22)');
    } else {
      rimGrad.addColorStop(0, 'rgba(100, 116, 139, 0.28)');
      rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.78)');
    }
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + radius * 0.05, radius * 1.07, 0, Math.PI * 2);
    ctx.fill();

    // Concave glossy enamel pip bowl
    const pGrad = ctx.createRadialGradient(
      cx - radius * 0.22,
      cy - radius * 0.24,
      radius * 0.08,
      cx,
      cy,
      radius
    );
    if (variant === 'dimmed') {
      pGrad.addColorStop(0, '#475569');
      pGrad.addColorStop(0.75, '#334155');
      pGrad.addColorStop(1, '#1E293B');
    } else if (variant === 'golden') {
      if (isAce) {
        pGrad.addColorStop(0, '#B91C1C');
        pGrad.addColorStop(0.75, '#7F1D1D');
        pGrad.addColorStop(1, '#450A0A');
      } else {
        pGrad.addColorStop(0, '#78350F');
        pGrad.addColorStop(0.75, '#451A03');
        pGrad.addColorStop(1, '#270E02');
      }
    } else if (isAce) {
      pGrad.addColorStop(0, '#F43F5E');
      pGrad.addColorStop(0.45, '#DC2626');
      pGrad.addColorStop(1, '#7F1D1D');
    } else {
      pGrad.addColorStop(0, '#334155');
      pGrad.addColorStop(0.48, '#0F172A');
      pGrad.addColorStop(1, '#020617');
    }

    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // Inner recessed shadow lip at top of pip cavity
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = Math.max(2, radius * 0.14);
    ctx.beginPath();
    ctx.arc(cx, cy + radius * 0.08, radius * 0.91, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Crisp enamel specular glint
    ctx.fillStyle = variant === 'dimmed' ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.ellipse(
      cx + radius * 0.25,
      cy + radius * 0.26,
      radius * 0.18,
      radius * 0.1,
      -0.65,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function getSharedEngine(): DieEngine | null {
  if (webglUnavailable || typeof document === 'undefined') return null;
  if (sharedEngine) return sharedEngine;

  try {
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const FIXED_ENGINE_SIZE = 160;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(dpr);
    renderer.setSize(FIXED_ENGINE_SIZE, FIXED_ENGINE_SIZE, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();

    // Subtle studio reflection environment for glossy beveled highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // High-contrast 3-point studio lighting so top, front & right faces read distinctly in 3D
    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.75);
    keyLight.position.set(-2.6, 5.8, 1.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 512;
    keyLight.shadow.mapSize.height = 512;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 1.6;
    keyLight.shadow.camera.bottom = -1.6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.58);
    hemiLight.position.set(0, 5, 0);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.85);
    rimLight.position.set(3.2, 2.4, -2.8);
    scene.add(rimLight);

    // Front-elevated board-game perspective so the result face sits squarely toward the viewer
    // while retaining a crisp 3D front bevel and grounded depth
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
    camera.position.set(0, 5.2, 1.95);
    camera.lookAt(0, 0.53, 0);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const { roughnessMap, shadowMap } = createProceduralSurfaceTextures(maxAniso);

    const bodyMaterials: DieEngine['bodyMaterials'] = {
      ivory: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#FAF6EC'),
        roughness: 0.18,
        roughnessMap,
        metalness: 0.02,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        ior: 1.52,
        envMapIntensity: 0.55,
      }),
      golden: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#FBBF24'),
        roughness: 0.22,
        roughnessMap,
        metalness: 0.72,
        anisotropy: 0.5,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
        envMapIntensity: 0.85,
      }),
      dimmed: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#B8C2D6'),
        roughness: 0.34,
        roughnessMap,
        metalness: 0.04,
        clearcoat: 0.42,
        clearcoatRoughness: 0.24,
        envMapIntensity: 0.42,
      }),
    };

    const faceMaterials: DieEngine['faceMaterials'] = {
      ivory: [],
      golden: [],
      dimmed: [],
    };

    const variantsList: DieStyleVariant[] = ['ivory', 'golden', 'dimmed'];
    for (const v of variantsList) {
      for (let val = 1; val <= 6; val++) {
        const { map, bumpMap } = createPipFaceTextures(val, v, maxAniso);
        faceMaterials[v].push(
          new THREE.MeshPhysicalMaterial({
            map,
            bumpMap,
            bumpScale: 0.026,
            transparent: true,
            alphaTest: 0.02,
            roughness: v === 'dimmed' ? 0.35 : 0.14,
            metalness: 0.05,
            clearcoat: v === 'dimmed' ? 0.35 : 0.95,
            clearcoatRoughness: 0.08,
            envMapIntensity: 0.5,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        );
      }
    }

    // Sculpted Rounded Acrylic/Ivory Die Body + 6 High-DPI Carved Pip Plates
    const dieGroup = new THREE.Group();
    const bodyGeo = new RoundedBoxGeometry(1, 1, 1, 8, 0.165);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterials.ivory);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    dieGroup.add(bodyMesh);

    const pipPlaneGeo = new THREE.PlaneGeometry(0.7, 0.7);
    const faceConfigs: Array<{
      val: number;
      normal: [number, number, number];
      rot: [number, number, number];
    }> = [
      { val: 1, normal: [0, 1, 0], rot: [0, 0, 0] },
      { val: 6, normal: [0, -1, 0], rot: [Math.PI, 0, 0] },
      { val: 2, normal: [0, 0, 1], rot: [Math.PI / 2, 0, 0] },
      { val: 5, normal: [0, 0, -1], rot: [-Math.PI / 2, 0, 0] },
      { val: 3, normal: [1, 0, 0], rot: [0, 0, -Math.PI / 2] },
      { val: 4, normal: [-1, 0, 0], rot: [0, 0, Math.PI / 2] },
    ];

    const faceMeshes: Array<{ val: number; mesh: THREE.Mesh }> = [];
    for (const fc of faceConfigs) {
      const holder = new THREE.Group();
      holder.position.set(fc.normal[0] * 0.501, fc.normal[1] * 0.501, fc.normal[2] * 0.501);
      holder.rotation.set(fc.rot[0], fc.rot[1], fc.rot[2]);

      const faceMesh = new THREE.Mesh(pipPlaneGeo, faceMaterials.ivory[fc.val - 1]);
      faceMesh.rotation.x = -Math.PI / 2;
      faceMeshes.push({ val: fc.val, mesh: faceMesh });
      holder.add(faceMesh);
      dieGroup.add(holder);
    }

    dieGroup.position.set(0, 0.5, 0);
    scene.add(dieGroup);

    // Compact Grounded Contact Shadow Plane
    const shadowGeo = new THREE.PlaneGeometry(1.42, 1.42);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.002, 0);
    scene.add(shadowPlane);

    // Directional Cast Shadow Catcher Plane (GPU only)
    const catcherGeo = new THREE.PlaneGeometry(2.2, 2.2);
    const catcherMat = new THREE.ShadowMaterial({ opacity: 0.25 });
    const castShadowCatcher = new THREE.Mesh(catcherGeo, catcherMat);
    castShadowCatcher.rotation.x = -Math.PI / 2;
    castShadowCatcher.position.set(0, 0.004, 0);
    castShadowCatcher.receiveShadow = true;
    castShadowCatcher.visible = !isSoftwareGl;
    scene.add(castShadowCatcher);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sharedEngine = {
      renderer,
      scene,
      camera,
      dieGroup,
      bodyMesh,
      shadowPlane,
      shadowMat,
      castShadowCatcher,
      bodyMaterials,
      faceMaterials,
      faceMeshes,
      currentVariant: 'ivory',
      dpr,
      logicalSize: FIXED_ENGINE_SIZE,
    };

    return sharedEngine;
  } catch {
    webglUnavailable = true;
    return null;
  }
}

function applyVariant(engine: DieEngine, variant: DieStyleVariant) {
  if (engine.currentVariant === variant) return;
  engine.bodyMesh.material = engine.bodyMaterials[variant];
  const mats = engine.faceMaterials[variant];
  for (const fm of engine.faceMeshes) {
    fm.mesh.material = mats[fm.val - 1];
  }
  engine.currentVariant = variant;
}

export function renderDieFrameToCanvas(
  targetCanvas: HTMLCanvasElement,
  logicalSize: number,
  variant: DieStyleVariant,
  position: THREE.Vector3,
  quaternion: THREE.Quaternion
): boolean {
  const engine = getSharedEngine();
  if (!engine) return false;

  applyVariant(engine, variant);
  engine.dieGroup.position.copy(position);
  engine.dieGroup.quaternion.copy(quaternion);

  const heightAboveTable = Math.max(0, position.y - 0.5);
  const shadowScale = 1 + heightAboveTable * 0.28;
  engine.shadowPlane.position.set(
    position.x + heightAboveTable * 0.1,
    0.002,
    position.z - heightAboveTable * 0.06
  );
  engine.shadowPlane.scale.set(shadowScale, shadowScale, 1);
  engine.shadowMat.opacity = 0.4 / (1 + heightAboveTable * 1.9);

  engine.renderer.render(engine.scene, engine.camera);

  const pxW = Math.round(logicalSize * engine.dpr);
  const pxH = Math.round(logicalSize * engine.dpr);
  if (targetCanvas.width !== pxW || targetCanvas.height !== pxH) {
    targetCanvas.width = pxW;
    targetCanvas.height = pxH;
  }
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return false;
  ctx.clearRect(0, 0, pxW, pxH);
  ctx.drawImage(engine.renderer.domElement, 0, 0, pxW, pxH);
  return true;
}

const _snapPos = new THREE.Vector3(0, 0.5, 0);
const _snapQuat = new THREE.Quaternion();

export function getStatic3DDieSnapshot(
  value: number,
  variant: DieStyleVariant,
  sizePx = 96
): string | null {
  const safeVal = value >= 1 && value <= 6 ? value : 5;
  const key = `v3-${safeVal}-${variant}-${sizePx}`;
  const cached = snapshotCache.get(key);
  if (cached) return cached;

  const engine = getSharedEngine();
  if (!engine) return null;

  applyVariant(engine, variant);
  computeTargetDieQuaternion(safeVal, 0, _snapQuat);
  engine.dieGroup.position.copy(_snapPos);
  engine.dieGroup.quaternion.copy(_snapQuat);
  engine.shadowPlane.position.set(0, 0.002, 0);
  engine.shadowPlane.scale.set(1, 1, 1);
  engine.shadowMat.opacity = 0.36;

  engine.camera.zoom = 1.4;
  engine.camera.lookAt(0, 0.53, 0);
  engine.camera.updateProjectionMatrix();

  engine.renderer.render(engine.scene, engine.camera);

  engine.camera.zoom = 1;
  engine.camera.lookAt(0, 0.53, 0);
  engine.camera.updateProjectionMatrix();

  try {
    const dataUrl = engine.renderer.domElement.toDataURL('image/png');
    snapshotCache.set(key, dataUrl);
    return dataUrl;
  } catch {
    return null;
  }
}

export function scheduleSoftwareSafeFrame(cb: () => void): number {
  const engine = getSharedEngine();
  if (!isSoftwareGl || !engine) {
    return requestAnimationFrame(cb);
  }
  try {
    const gl = engine.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          window.setTimeout(cb, 80);
        }
      };
      return window.setTimeout(poll, 5);
    }
  } catch {
    // Fallback below
  }
  return window.setTimeout(cb, 80);
}

export function getDieEngineDpr(): number {
  return isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
}

export function stepDieQuaternion(
  quat: THREE.Quaternion,
  wx: number,
  wy: number,
  wz: number,
  dt: number
) {
  _eulerTemp.set(wx * dt, wy * dt, wz * dt, 'XYZ');
  _deltaQuat.setFromEuler(_eulerTemp);
  quat.premultiply(_deltaQuat).normalize();
}
