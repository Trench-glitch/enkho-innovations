import * as THREE from 'three';
import fluidFrag from '../shaders/fluid.frag?raw';

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Interactive Ping-Pong FBO Fluid Ripple Solver.
 * Imparts pointer momentum to sculptural Fresnel lighting and DOM-synced media planes.
 */
export class FluidSim {
  private readTarget: THREE.WebGLRenderTarget;
  private writeTarget: THREE.WebGLRenderTarget;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private material: THREE.ShaderMaterial;
  private size = 192;

  constructor() {
    const rtOptions: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    };

    this.readTarget = new THREE.WebGLRenderTarget(this.size, this.size, rtOptions);
    this.writeTarget = new THREE.WebGLRenderTarget(this.size, this.size, rtOptions);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.material = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: fluidFrag,
      uniforms: {
        uPrevBuffer: { value: this.readTarget.texture },
        uPointerUv: { value: new THREE.Vector2(0.5, 0.5) },
        uVelocity: { value: new THREE.Vector2(0, 0) },
        uTexelSize: { value: new THREE.Vector2(1 / this.size, 1 / this.size) },
        uDissipation: { value: 0.955 },
      },
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.scene.add(quad);
  }

  public update(
    renderer: THREE.WebGLRenderer,
    pointerNDC: { x: number; y: number },
    velocity: { x: number; y: number },
    reducedMotion: boolean
  ): THREE.Texture {
    if (reducedMotion) {
      return this.readTarget.texture;
    }

    this.material.uniforms.uPrevBuffer.value = this.readTarget.texture;
    this.material.uniforms.uPointerUv.value.set(pointerNDC.x * 0.5 + 0.5, pointerNDC.y * 0.5 + 0.5);
    this.material.uniforms.uVelocity.value.set(velocity.x, velocity.y);

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.writeTarget);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(prevTarget);

    // Swap ping-pong buffers
    const temp = this.readTarget;
    this.readTarget = this.writeTarget;
    this.writeTarget = temp;

    return this.readTarget.texture;
  }

  public dispose(): void {
    this.readTarget.dispose();
    this.writeTarget.dispose();
    this.material.dispose();
  }
}
