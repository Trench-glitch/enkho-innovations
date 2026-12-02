import * as THREE from 'three';
import type { HeroScene } from './HeroScene';

export interface CaseStudyPalette {
  deep: string;
  mid: string;
  cyan: string;
  morph: number;
}

// Midnight navy bodies with a lime rim; each study shifts navy depth, never the lime
const PALETTES: Record<string, CaseStudyPalette> = {
  default: { deep: '#0A1E44', mid: '#2358A8', cyan: '#C6FF2E', morph: 0.0 },
  'neural-telemetry': { deep: '#04122B', mid: '#1B4585', cyan: '#C6FF2E', morph: 0.65 },
  'synaptic-core': { deep: '#070C2A', mid: '#22398F', cyan: '#D6FF5C', morph: 1.0 },
  'genesis-protocol': { deep: '#051A2E', mid: '#1B5278', cyan: '#B8F000', morph: 0.45 },
};

/**
 * Coordinates 3D sculpture harmonic morphing & color grading when entering a Case Study view.
 */
export class CaseStudyScene {
  private activeSlug = 'default';
  private targetDeep = new THREE.Color(PALETTES.default.deep);
  private targetMid = new THREE.Color(PALETTES.default.mid);
  private targetCyan = new THREE.Color(PALETTES.default.cyan);
  private targetMorph = 0;
  private targetAccent = 0;

  public setCaseStudy(slug: string | null): void {
    const key = slug && PALETTES[slug] ? slug : 'default';
    this.activeSlug = key;
    const p = PALETTES[key];
    this.targetDeep.set(p.deep);
    this.targetMid.set(p.mid);
    this.targetCyan.set(p.cyan);
    this.targetMorph = p.morph;
    this.targetAccent = key === 'default' ? 0 : 1;
  }

  public update(dt: number, hero: HeroScene): void {
    const alpha = Math.min(1, dt * 4.5);
    const u = hero.material.uniforms;

    (u.uColorDeep.value as THREE.Color).lerp(this.targetDeep, alpha);
    (u.uColorMid.value as THREE.Color).lerp(this.targetMid, alpha);
    (u.uColorCyan.value as THREE.Color).lerp(this.targetCyan, alpha);
    u.uMorphCaseStudy.value += (this.targetMorph - u.uMorphCaseStudy.value) * alpha;
    u.uCaseStudyAccent.value += (this.targetAccent - u.uCaseStudyAccent.value) * alpha;
  }

  public getActiveSlug(): string {
    return this.activeSlug;
  }
}

