import * as THREE from 'three';
import sculpturalVert from '../../shaders/sculptural.vert?raw';
import sculpturalFrag from '../../shaders/sculptural.frag?raw';
import { SoftBodyPhysics } from '../SoftBodyPhysics';

/**
 * Flagship interactive ENKHO Hex-Neural Sculptural Centerpiece.
 * Mounts an instant low-poly silhouette, then hot-swaps high-poly worker-decoded geometry.
 */
export class HeroScene {
  public group = new THREE.Group();
  public sculptureMesh: THREE.Mesh;
  public material: THREE.ShaderMaterial;
  private hexFrame: THREE.LineLoop;
  private outerRing: THREE.Points;
  private nodeInstanced: THREE.InstancedMesh;
  private filamentLines: THREE.LineSegments;
  private softBody: SoftBodyPhysics;
  private worker: Worker | null = null;
  private dummy = new THREE.Object3D();

  constructor() {
    this.softBody = new SoftBodyPhysics(26, 2.45);

    this.material = new THREE.ShaderMaterial({
      vertexShader: sculpturalVert,
      fragmentShader: sculpturalFrag,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uScrollVelocity: { value: 0 },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uPointerVelocity: { value: new THREE.Vector2(0, 0) },
        uDeformStrength: { value: 1.0 },
        uMorphCaseStudy: { value: 0.0 },
        uColorDeep: { value: new THREE.Color('#0A1E44') },
        uColorMid: { value: new THREE.Color('#2358A8') },
        uColorCyan: { value: new THREE.Color('#C6FF2E') },
        uCaseStudyAccent: { value: 0.0 },
        uFluidMap: { value: null },
        uResolution: { value: new THREE.Vector2(1920, 1080) },
      },
    });

    // Progressive Asset Streaming: low-poly silhouette renders in <16ms on first frame
    const initialGeo = new THREE.TorusKnotGeometry(1.18, 0.34, 84, 18, 3, 4);
    this.sculptureMesh = new THREE.Mesh(initialGeo, this.material);
    this.group.add(this.sculptureMesh);

    // Architectural ENKHO Hexagonal Circuit Frame around sculpture
    const hexPts: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
      hexPts.push(new THREE.Vector3(Math.cos(angle) * 2.55, Math.sin(angle) * 2.55, -0.25));
    }
    const hexGeo = new THREE.BufferGeometry().setFromPoints(hexPts);
    const hexMat = new THREE.LineBasicMaterial({
      color: 0x6f8fc4,
      transparent: true,
      opacity: 0.24,
    });
    this.hexFrame = new THREE.LineLoop(hexGeo, hexMat);
    this.group.add(this.hexFrame);

    // Subtle volumetric dust halo
    const particleCount = 220;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 2.6 + Math.random() * 3.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pPositions[i * 3 + 2] = r * Math.cos(phi) - 1.0;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xc6ff2e,
      size: 0.032,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.outerRing = new THREE.Points(pGeo, pMat);
    this.group.add(this.outerRing);

    // Soft-body synaptic nodes (InstancedMesh for single draw call)
    const nodeGeo = new THREE.IcosahedronGeometry(0.042, 1);
    const nodeMat = new THREE.MeshBasicMaterial({
      color: 0xdfe9f7,
      transparent: true,
      opacity: 0.85,
    });
    this.nodeInstanced = new THREE.InstancedMesh(nodeGeo, nodeMat, this.softBody.nodes.length);
    this.group.add(this.nodeInstanced);

    // Connecting neural filaments between adjacent soft-body nodes
    const linePositions = new Float32Array(this.softBody.nodes.length * 6);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x4f6fa8,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
    });
    this.filamentLines = new THREE.LineSegments(lineGeo, lineMat);
    this.group.add(this.filamentLines);

    this.spawnDecoderWorker();
  }

  private spawnDecoderWorker(): void {
    if (typeof Worker === 'undefined') return;
    try {
      this.worker = new Worker(new URL('../../workers/decoder.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (e) => {
        if (e.data?.type === 'HIGH_POLY_READY') {
          const { positions, normals, uvs, indices } = e.data;
          const hiGeo = new THREE.BufferGeometry();
          hiGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
          hiGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
          hiGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
          hiGeo.setIndex(new THREE.BufferAttribute(indices, 1));

          const oldGeo = this.sculptureMesh.geometry;
          this.sculptureMesh.geometry = hiGeo;
          oldGeo.dispose();
          this.worker?.terminate();
          this.worker = null;
        }
      };
      this.worker.postMessage({
        type: 'GENERATE_HIGH_POLY_SCULPTURE',
        radialSegments: 48,
        tubularSegments: 260,
      });
    } catch {
      // Fallback gracefully to initial silhouette geometry if worker is blocked
    }
  }

  public update(
    dt: number,
    time: number,
    pointerNDC: { x: number; y: number },
    pointerVelocity: { x: number; y: number },
    scrollProgress: number,
    scrollVelocity: number,
    fluidTex: THREE.Texture | null,
    resolution: { w: number; h: number },
    reducedMotion: boolean
  ): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScrollVelocity.value = reducedMotion ? 0 : scrollVelocity;
    this.material.uniforms.uPointer.value.set(pointerNDC.x, pointerNDC.y);
    this.material.uniforms.uPointerVelocity.value.set(pointerVelocity.x, pointerVelocity.y);
    this.material.uniforms.uDeformStrength.value = reducedMotion ? 0.15 : 1.0;
    this.material.uniforms.uFluidMap.value = fluidTex;
    this.material.uniforms.uResolution.value.set(resolution.w, resolution.h);

    if (!reducedMotion) {
      this.sculptureMesh.rotation.y = time * 0.18 + scrollProgress * Math.PI * 1.35 + pointerNDC.x * 0.28;
      this.sculptureMesh.rotation.x = Math.sin(time * 0.25) * 0.18 - pointerNDC.y * 0.22;
      this.hexFrame.rotation.z = -time * 0.05 + scrollProgress * 0.8;
      this.outerRing.rotation.y = -time * 0.04;
    }

    // Responsive scale + scroll choreography across mobile, tablet, and desktop
    const vw = window.innerWidth;
    const targetScale = vw < 640 ? 0.72 : vw < 1024 ? 0.86 : 1.0;
    const currentScale = this.group.scale.x;
    this.group.scale.setScalar(currentScale + (targetScale - currentScale) * Math.min(1, dt * 6));

    const targetX = vw >= 1024 ? 1.15 - scrollProgress * 1.65 : 0;
    const targetY = 0.15 + Math.sin(scrollProgress * Math.PI) * -0.45;
    const targetZ = -scrollProgress * 1.4;

    this.group.position.x += (targetX - this.group.position.x) * Math.min(1, dt * 6);
    this.group.position.y += (targetY - this.group.position.y) * Math.min(1, dt * 6);
    this.group.position.z += (targetZ - this.group.position.z) * Math.min(1, dt * 6);

    // Update soft-body nodes & connecting synaptic filaments
    this.softBody.update(dt, time, pointerNDC, scrollVelocity, reducedMotion);
    const lineAttr = this.filamentLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const nodes = this.softBody.nodes;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const next = nodes[(i + 1) % nodes.length];
      this.dummy.position.copy(n.currentPos);
      this.dummy.scale.setScalar(1 + Math.sin(time * 2.2 + n.phase) * 0.22);
      this.dummy.updateMatrix();
      this.nodeInstanced.setMatrixAt(i, this.dummy.matrix);

      lineAttr.setXYZ(i * 2, n.currentPos.x, n.currentPos.y, n.currentPos.z);
      lineAttr.setXYZ(i * 2 + 1, next.currentPos.x, next.currentPos.y, next.currentPos.z);
    }
    this.nodeInstanced.instanceMatrix.needsUpdate = true;
    lineAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.worker?.terminate();
    this.sculptureMesh.geometry.dispose();
    this.material.dispose();
  }
}

