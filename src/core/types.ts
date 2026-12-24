import type { G, Target, TexVal, Uniforms } from './gl';
import type { Rng } from './rng';

/** Everything about "now" that visuals react to. */
export interface Frame {
  dt: number;            // seconds since last frame
  steps: number;         // whole 1/60 s ticks elapsed (sims advance by this)
  tick: number;          // running count of ticks
  t: number;             // shot-local seconds
  flow: number;          // shot-local time that surges with the kick
  beat: number;          // absolute beat
  prog: number;          // 0..1 through the shot
  kick: number; snare: number; hat: number;
  bass: number; mid: number; high: number; energy: number;
  spec: TexVal;
}

export interface Ctx { g: G; quality: Quality }
export interface Quality { particles: number; heavy: boolean }

/** A live simulation publishing (value, aux, d/dx, d/dy) on a tiling texture. */
export interface FieldInst {
  readonly id: string;
  ready(): boolean;
  step(f: Frame, base: Uniforms): void;
  readonly tex: TexVal;
  dispose(): void;
}

export interface SceneInst {
  ready(): boolean;
  /** Called once per frame before render. */
  update?(f: Frame, base: Uniforms): void;
  render(dst: Target, f: Frame, base: Uniforms): void;
  dispose?(): void;
}

export interface SceneDef {
  id: string;
  /** 1 cheap .. 3 heavy; two layers must fit a budget */
  cost: number;
  /** can sit behind a keyed layer / can float in front of one */
  back?: boolean; front?: boolean;
  /** how strongly the scene leans on its field, 0..1 range */
  field?: [number, number];
  /** resolution multiplier relative to the canvas */
  scale: number;
  /** thematic tags used by movements */
  tags: string[];
  /** restrict fields that suit this scene */
  fields?: string[];
  /** stereo: a surface rather than a space, so it is drawn once, with a height in sS, and shifted for each eye */
  relief?: boolean;
  /** warps that would wreck it */
  noWarp?: boolean;
  make(ctx: Ctx, r: Rng, uniforms: Uniforms): SceneInst;
}
