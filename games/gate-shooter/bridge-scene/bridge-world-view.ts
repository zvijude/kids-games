/**
 * Everything the renderer knows about the game. Whoever runs the game (today demo-driver.ts, later the simulation)
 * keeps one object of this type up to date, and the renderer only reads it. Positions are in the units of
 * bridge-layout.ts. The large groups are flat arrays that are written in place, so that a frame allocates nothing.
 */
export type BridgeWorldView = {
  squad: SquadView;
  zombies: ZombieCrowdView;
  fallenZombies: FallenZombiesView;
  bosses: BossView[];
  containers: ContainerView[];
  panels: PanelQueueView;
  tracers: TracersView;
  explosions: ExplosionsView;
};

export type SquadView = {
  count: number;
  x: Float32Array;
  z: Float32Array;
  secondsSinceShot: Float32Array;
  /** Sideways speed in units per second: the soldiers run while the squad is dragged and stand and shoot otherwise. */
  speedX: number;
  /** Large when the squad has not grown lately. */
  secondsSinceGrowth: number;
};

export type ZombieCrowdView = {
  count: number;
  x: Float32Array;
  z: Float32Array;
  /** Position in the walk cycle, from 0 to 1. */
  stride: Float32Array;
  /** A fixed random number from 0 to 1 of each zombie: its shade, heading and size. */
  variety: Float32Array;
};

/** Slots are reused; a slot whose age is past FALLEN_ZOMBIE_SECONDS is empty. */
export type FallenZombiesView = {
  capacity: number;
  x: Float32Array;
  z: Float32Array;
  ageSeconds: Float32Array;
  variety: Float32Array;
};
export const FALLEN_ZOMBIE_SECONDS = 0.9;

export type BossView = {
  x: number;
  z: number;
  health: number;
  maxHealth: number;
  walkSeconds: number;
  secondsSinceHit: number;
  /** Null while it lives; the seconds since it began to fall once its health is gone. */
  fallSeconds: number | null;
};

export type ContainerCargo = 'minigun' | 'helicopter';
export type ContainerView = {
  x: number;
  /** The face that looks at the player and carries the number. */
  frontZ: number;
  remainingHits: number;
  cargo: ContainerCargo;
  secondsSinceHit: number;
};

/** Slots are reused; a slot that is not visible was consumed by the squad. */
export type PanelQueueView = { capacity: number; z: Float32Array; visible: Uint8Array };

export type TracersView = { capacity: number; active: Uint8Array; x: Float32Array; z: Float32Array };

/** Slots are reused; a slot whose age is past EXPLOSION_SECONDS is empty. */
export type ExplosionsView = {
  capacity: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** Radius of the fireball at its largest. */
  radius: Float32Array;
  ageSeconds: Float32Array;
  variety: Float32Array;
};
export const EXPLOSION_SECONDS = 0.75;
