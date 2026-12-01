import * as THREE from 'three';

/**
 * Verlet / spring-mass soft-body solver for orbital synaptic nodes and sculptural recoil.
 */
export interface SpringNode {
  restPos: THREE.Vector3;
  currentPos: THREE.Vector3;
  velocity: THREE.Vector3;
  phase: number;
}

export class SoftBodyPhysics {
  public nodes: SpringNode[] = [];
  private tempForce = new THREE.Vector3();
  private pointerWorld = new THREE.Vector3();

  constructor(count = 28, radius = 2.35) {
    // Distribute nodes on a golden-angle Fibonacci sphere around the hero sculpture
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / Math.max(1, count - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;

      const rest = new THREE.Vector3(
        Math.cos(theta) * r * radius,
        y * radius * 0.86,
        Math.sin(theta) * r * radius
      );

      this.nodes.push({
        restPos: rest,
        currentPos: rest.clone(),
        velocity: new THREE.Vector3(),
        phase: i * 0.42,
      });
    }
  }

  public update(
    dt: number,
    time: number,
    pointerNDC: { x: number; y: number },
    scrollVelocity: number,
    reducedMotion: boolean
  ): void {
    const safeDt = Math.min(dt, 0.04);
    if (reducedMotion) {
      for (const n of this.nodes) {
        n.currentPos.copy(n.restPos);
      }
      return;
    }

    this.pointerWorld.set(pointerNDC.x * 2.8, pointerNDC.y * 2.2, 0.9);
    const stiffness = 42.0;
    const damping = 6.8;

    for (const node of this.nodes) {
      // Rest target breathes subtly
      const breath = 1 + Math.sin(time * 1.4 + node.phase) * 0.045;
      this.tempForce
        .copy(node.restPos)
        .multiplyScalar(breath)
        .sub(node.currentPos)
        .multiplyScalar(stiffness);

      // Tactile repulsion / magnetic wake near pointer
      const dx = node.currentPos.x - this.pointerWorld.x;
      const dy = node.currentPos.y - this.pointerWorld.y;
      const dz = node.currentPos.z - this.pointerWorld.z;
      const distSq = dx * dx + dy * dy + dz * dz + 0.08;

      if (distSq < 2.6) {
        const push = (2.6 - distSq) * 9.5;
        const invLen = 1 / Math.sqrt(distSq);
        this.tempForce.x += dx * invLen * push;
        this.tempForce.y += dy * invLen * push;
        this.tempForce.z += dz * invLen * push;
      }

      // Scroll-velocity vertical inertia
      this.tempForce.y -= scrollVelocity * 5.2;

      // Damping
      this.tempForce.addScaledVector(node.velocity, -damping);

      node.velocity.addScaledVector(this.tempForce, safeDt);
      node.currentPos.addScaledVector(node.velocity, safeDt);
    }
  }
}
