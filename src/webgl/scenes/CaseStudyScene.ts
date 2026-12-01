import * as THREE from 'three';
import type { HeroScene } from './HeroScene';

export interface CaseStudyPalette {
  deep: string;
  mid: string;
  cyan: string;
  morph: number;
}

const PALETTES: Record<string, CaseStudyPalette> = {
  default: { deep: '#041124', mid: '#0C4A7E', cyan: '#00F0FF', morph: 0.0 },
  'neural-telemetry': { deep: '#031528', mid: '#0284C7', cyan: '#38BDF8', morph: 0.65 },
  'synaptic-core': { deep: '#090D2A', mid: '#2563EB', cyan: '#00F5FF', morph: 1.0 },
  'genesis-protocol': { deep: '#041A24', mid: '#0891B2', cyan: '#67E8F9', morph: 0.45 },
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
