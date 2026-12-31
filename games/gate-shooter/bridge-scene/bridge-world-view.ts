/**
 * Everything the renderer knows about the game. The simulation (bridge-game/) keeps one object of this type up to date,
 * and the renderer only reads it. Positions are in the units of bridge-layout.ts. The large groups are flat arrays that
 * are written in place, so that a frame allocates nothing. The renderer allocates by the capacities below, never by
 * what the view holds at one moment.
 */
export type BridgeWorldView = {
  soldier: SoldierView;
  zombies: ZombieCrowdView;
  fallenZombies: FallenZombiesView;
  /** Always BOSS_CAPACITY long. */
  bosses: BossView[];
  /** Always CONTAINER_CAPACITY long. */
  containers: ContainerView[];
  panels: PanelQueueView;
  tracers: TracersView;
  explosions: ExplosionsView;
  helicopter: HelicopterView;
};

/** The power of the soldier goes from 1 to this; at 0 he is down. */
export const HIGHEST_SOLDIER_POWER = 10;
export const ZOMBIE_CAPACITY = 600;
export const FALLEN_ZOMBIE_CAPACITY = 96;
export const BOSS_CAPACITY = 3;
export const CONTAINER_CAPACITY = 2;
export const PANEL_CAPACITY = 32;
export const TRACER_CAPACITY = 64;
export const EXPLOSION_CAPACITY = 64;

export type SoldierView = {
  x: number;
  z: number;
  /** From 1 to HIGHEST_SOLDIER_POWER while he stands, and 0 once he is down: then he is not drawn. */
  power: number;
  secondsSinceShot: number;
  /** Sideways speed in units per second: he runs while he is dragged and stands and shoots otherwise. */
  speedX: number;
  /** Large when he has not gained power lately. */
  secondsSincePowerUp: number;
  /** Large when he has not lost power lately. */
  secondsSincePowerLoss: number;
};

export type ZombieCrowdView = {
  /** How many of the slots are in use now: the first `count` ones. */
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
  isPresent: boolean;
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
  isPresent: boolean;
  x: number;
  /** The face that looks at the player and carries the number. */
  frontZ: number;
  /** The damage it still takes until it breaks, never below 0: the number on its face. */
  remainingHits: number;
  cargo: ContainerCargo;
  secondsSinceHit: number;
  /** Null until its number reaches zero; then the seconds since it broke open. */
  brokenSeconds: number | null;
  /** Null until it starts to sink off the bridge unbroken; then the seconds since. */
  sinkSeconds: number | null;
};

/** Slots are reused; a slot that is not visible was taken by the soldier or holds no panel now. */
export type PanelQueueView = { capacity: number; z: Float32Array; visible: Uint8Array };

export type TracersView = {
  capacity: number;
  active: Uint8Array;
  x: Float32Array;
  z: Float32Array;
  /** The power of the soldier at the moment of the shot, from 1 to HIGHEST_SOLDIER_POWER. */
  power: Uint8Array;
};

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

/** The helicopter that was in a container. It flies above the bridge and fires at one point of the road at a time. */
export type HelicopterView = {
  isActive: boolean;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  secondsSinceShot: number;
};
