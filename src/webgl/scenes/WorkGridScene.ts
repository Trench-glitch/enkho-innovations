import * as THREE from 'three';

const PLANE_VERT = /* glsl */ `
  uniform float uScrollVelocity;
  uniform float uHover;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Velocity-warped editorial card curve (Lusion DOMMeshSync signature)
    float wave = sin(uv.x * 3.14159265) * uScrollVelocity * 0.14;
    float ripple = sin((uv.x * 5.0 + uv.y * 3.5) - uTime * 3.2) * uHover * 0.018;
    pos.z += wave + ripple + uHover * 0.04;
    pos.y += sin(uv.x * 3.14159265) * uScrollVelocity * 0.045;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const PLANE_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uTexture;
  uniform float uHover;
  uniform float uScrollVelocity;
  uniform float uHasTexture;
  varying vec2 vUv;

  void main() {
    vec2 centered = vUv - 0.5;
    // Subtle zoom-in on hover + chromatic velocity aberration
    vec2 zoomedUv = centered * (1.0 - uHover * 0.045) + 0.5;
    float shift = (abs(uScrollVelocity) * 0.008 + uHover * 0.004);

    if (uHasTexture < 0.5) {
      gl_FragColor = vec4(0.03, 0.09, 0.18, 0.0);
      return;
    }

    float r = texture2D(uTexture, zoomedUv + vec2(shift, 0.0)).r;
    float g = texture2D(uTexture, zoomedUv).g;
    float b = texture2D(uTexture, zoomedUv - vec2(shift, 0.0)).b;

    vec3 col = vec3(r, g, b);
    // Subtle cyan rim glow on hover
    float edge = smoothstep(0.42, 0.5, max(abs(centered.x), abs(centered.y)));
    col += vec3(0.0, 0.9, 1.0) * edge * uHover * 0.35;

    gl_FragColor = vec4(col, 0.96);
  }
`;

interface SyncedPlane {
  el: HTMLElement;
  videoEl: HTMLVideoElement | null;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  texture: THREE.VideoTexture | null;
  hoverTarget: number;
  hoverCurrent: number;
}

/**
 * DOM-to-WebGL Synchronization (`WorkGridScene`).
 * Binds HTML `.js-webgl-plane` media containers to velocity-warped 3D planes.
 */
export class WorkGridScene {
  public group = new THREE.Group();
  private planes: SyncedPlane[] = [];
  private sharedGeo = new THREE.PlaneGeometry(1, 1, 24, 16);

  public bindDOMPlanes(): void {
    this.clearPlanes();
    const elements = document.querySelectorAll<HTMLElement>('.js-webgl-plane');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // On coarse touch devices or reduced motion, let crisp native HTML5 <video> render directly
    if (!finePointer || reducedMotion) {
      document.documentElement.dataset.webglPlanes = 'native';
      return;
    }

    document.documentElement.dataset.webglPlanes = 'synced';

    elements.forEach((el) => {
      const videoEl = el.querySelector<HTMLVideoElement>('video');
      let videoTex: THREE.VideoTexture | null = null;

      if (videoEl) {
        videoTex = new THREE.VideoTexture(videoEl);
        videoTex.minFilter = THREE.LinearFilter;
        videoTex.magFilter = THREE.LinearFilter;
        videoTex.colorSpace = THREE.SRGBColorSpace;
      }

      const material = new THREE.ShaderMaterial({
        vertexShader: PLANE_VERT,
        fragmentShader: PLANE_FRAG,
        transparent: true,
        uniforms: {
          uTexture: { value: videoTex },
          uHover: { value: 0 },
          uScrollVelocity: { value: 0 },
          uTime: { value: 0 },
          uHasTexture: { value: videoTex ? 1.0 : 0.0 },
        },
      });

      const mesh = new THREE.Mesh(this.sharedGeo, material);
      this.group.add(mesh);

      const synced: SyncedPlane = {
        el,
        videoEl,
        mesh,
        material,
        texture: videoTex,
        hoverTarget: 0,
        hoverCurrent: 0,
      };

      const card = el.closest<HTMLElement>('.js-project-card') || el;
      card.addEventListener('pointerenter', () => {
        synced.hoverTarget = 1;
      });
      card.addEventListener('pointerleave', () => {
        synced.hoverTarget = 0;
      });

      this.planes.push(synced);
    });
  }

  public update(
    dt: number,
    time: number,
    scrollVelocity: number,
    camera: THREE.PerspectiveCamera,
    viewport: { w: number; h: number },
    reducedMotion: boolean
  ): void {
    if (this.planes.length === 0 || reducedMotion) return;

    // Calculate visible world dimensions at z = 0
    const fovRad = (camera.fov * Math.PI) / 180;
    const camZ = camera.position.z;
    const worldHeight = 2 * Math.tan(fovRad / 2) * camZ;
    const worldWidth = worldHeight * (viewport.w / Math.max(1, viewport.h));

    for (const item of this.planes) {
      const rect = item.el.getBoundingClientRect();
      const isOffscreen = rect.bottom < -120 || rect.top > viewport.h + 120 || rect.width < 4;
      item.mesh.visible = !isOffscreen;
      if (isOffscreen) continue;

      item.hoverCurrent += (item.hoverTarget - item.hoverCurrent) * Math.min(1, dt * 10);

      const scaleX = (rect.width / viewport.w) * worldWidth;
      const scaleY = (rect.height / viewport.h) * worldHeight;

      const centerX = rect.left + rect.width * 0.5;
      const centerY = rect.top + rect.height * 0.5;

      const worldX = (centerX / viewport.w - 0.5) * worldWidth;
      const worldY = -(centerY / viewport.h - 0.5) * worldHeight;

      item.mesh.scale.set(scaleX, scaleY, 1);
      item.mesh.position.set(worldX, worldY, 0);

      item.material.uniforms.uTime.value = time;
      item.material.uniforms.uHover.value = item.hoverCurrent;
      item.material.uniforms.uScrollVelocity.value = scrollVelocity;
    }
  }

  public clearPlanes(): void {
    for (const p of this.planes) {
      this.group.remove(p.mesh);
      p.material.dispose();
      p.texture?.dispose();
    }
    this.planes = [];
  }

  public dispose(): void {
    this.clearPlanes();
    this.sharedGeo.dispose();
  }
}
