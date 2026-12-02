import * as THREE from 'three';
import transitionFrag from '../shaders/transition.frag?raw';

const TRANSITION_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * WebGLRenderer, Adaptive DPR Controller, and Liquid Screen-Wipe Post Pass.
 */
export class Renderer {
  public instance: THREE.WebGLRenderer;
  public scene = new THREE.Scene();
  public camera: THREE.PerspectiveCamera;
  public viewport = { w: 1920, h: 1080, dpr: 1 };

  private transitionScene = new THREE.Scene();
  private transitionCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private transitionMat: THREE.ShaderMaterial;
  private transitionProgress = 0;

  // Rolling frame-time monitor for Adaptive Resolution Scaling (<55fps step-down)
  private frameSamples: number[] = [];
  private adaptiveScale = 1.0;

  constructor(canvas: HTMLCanvasElement) {
    this.instance = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.instance.outputColorSpace = THREE.SRGBColorSpace;
    this.instance.toneMapping = THREE.ACESFilmicToneMapping;
    this.instance.toneMappingExposure = 1.08;
    this.instance.autoClear = false;

    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 50);
    this.camera.position.set(0, 0, 5.6);

    this.transitionMat = new THREE.ShaderMaterial({
      vertexShader: TRANSITION_VERT,
      fragmentShader: transitionFrag,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1920, 1080) },
        uWipeColor: { value: new THREE.Color('#040B16') },
      },
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.transitionMat);
    this.transitionScene.add(quad);

    this.resize();
  }

  public resize(): void {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const baseDpr = Math.min(window.devicePixelRatio || 1, 2.0);
    const effectiveDpr = Math.max(1.0, baseDpr * this.adaptiveScale);

    this.viewport.w = w;
    this.viewport.h = h;
    this.viewport.dpr = effectiveDpr;

    this.camera.aspect = w / h;
    // Step camera back slightly on portrait mobile viewports so hero sculpture stays framed
    this.camera.position.z = this.camera.aspect < 0.85 ? 7.1 : 5.6;
    this.camera.updateProjectionMatrix();

    this.instance.setPixelRatio(effectiveDpr);
    this.instance.setSize(w, h, false);
    this.transitionMat.uniforms.uResolution.value.set(w * effectiveDpr, h * effectiveDpr);
  }

  public setTransitionProgress(p: number): void {
    this.transitionProgress = p;
    this.transitionMat.uniforms.uProgress.value = p;
  }

  public monitorPerformance(dt: number): void {
    if (dt <= 0 || dt > 0.25) return;
    this.frameSamples.push(dt);
    if (this.frameSamples.length >= 60) {
      const avgDt = this.frameSamples.reduce((a, b) => a + b, 0) / this.frameSamples.length;
      const fps = 1 / avgDt;
      this.frameSamples.length = 0;

      // Step down DPR cleanly if rolling FPS dips below 55 on HiDPI displays
      if (fps < 55 && this.adaptiveScale > 0.72 && (window.devicePixelRatio || 1) > 1.25) {
        this.adaptiveScale = Math.max(0.7, this.adaptiveScale - 0.15);
        this.resize();
      }
    }
  }

  public render(time: number): void {
    this.instance.clear();
    this.instance.render(this.scene, this.camera);

    if (this.transitionProgress > 0.001) {
      this.transitionMat.uniforms.uTime.value = time;
      this.instance.clearDepth();
      this.instance.render(this.transitionScene, this.transitionCamera);
    }
  }

  public dispose(): void {
    this.transitionMat.dispose();
    this.instance.dispose();
  }
}
