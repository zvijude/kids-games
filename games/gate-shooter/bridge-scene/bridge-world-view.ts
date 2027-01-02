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
  fallenArmour: FallenArmourView;
  /** Always BOSS_CAPACITY long. */
  bosses: BossView[];
  attackMarks: AttackMarksView;
  /** Always CONTAINER_CAPACITY long. */
  containers: ContainerView[];
  panels: PanelQueueView;
  tracers: TracersView;
  explosions: ExplosionsView;
  helicopter: HelicopterView;
  freeze: FreezeView;
  bombWave: BombWaveView;
  barrier: BarrierView;
};

/** The power of the soldier goes from 1 to this; at 0 he is down. */
export const HIGHEST_SOLDIER_POWER = 10;
export const ZOMBIE_CAPACITY = 600;
/**
 * More than the largest horde that was ever on the road at once, and whoever else fell in the last moment: one bomb
 * drops them all in less time than one of them takes to fall, and a smaller ring would make the first ones vanish.
 */
export const FALLEN_ZOMBIE_CAPACITY = 384;
export const FALLEN_ARMOUR_CAPACITY = 64;
export const BOSS_CAPACITY = 3;
/** Only one boss has marks on the road at a time, so this is the most that one attack can have. */
export const ATTACK_MARK_CAPACITY = 4;
/** One for each cargo. Each cargo is one object in the scene, so no two containers on the road may carry the same one. */
export const CONTAINER_CAPACITY = 5;
export const PANEL_CAPACITY = 32;
export const TRACER_CAPACITY = 64;
export const EXPLOSION_CAPACITY = 64;

export type SoldierView = {
  x: number;
  z: number;
  /** From 1 to HIGHEST_SOLDIER_POWER while he stands, and 0 once he is down. */
  power: number;
  secondsSinceShot: number;
  /** Sideways speed in units per second: he runs while he is dragged and stands and shoots otherwise. */
  speedX: number;
  /** Large when he has not gained power lately. */
  secondsSincePowerUp: number;
  /** Large when he has not lost power lately. */
  secondsSincePowerLoss: number;
};

/** What `kind` holds for a zombie. The armoured one is an ordinary one once its armour fell. */
export const ORDINARY_ZOMBIE = 0 as const;
export const ARMOURED_ZOMBIE = 1 as const;
export const RUNNER_ZOMBIE = 2 as const;
export type ZombieKind = typeof ORDINARY_ZOMBIE | typeof ARMOURED_ZOMBIE | typeof RUNNER_ZOMBIE;

export type ZombieCrowdView = {
  /** How many of the slots are in use now: the first `count` ones. */
  count: number;
  x: Float32Array;
  z: Float32Array;
  /** Position in the walk cycle, from 0 to 1. */
  stride: Float32Array;
  /** A fixed random number from 0 to 1 of each zombie: its shade, heading and size. */
  variety: Float32Array;
  /** A ZombieKind. */
  kind: Uint8Array;
  /** The bullets that its armour still takes: 0 in one that has none, or none any more. */
  armourLeft: Uint8Array;
  /**
   * Of a runner: NOT_REARED while it walks in its column, then the seconds since it began to rear. It rears until
   * RUNNER_REAR_SECONDS and runs from then on.
   */
  secondsSinceReared: Float32Array;
};
export const NOT_REARED = -1;
/** The warning before a runner runs. */
export const RUNNER_REAR_SECONDS = 0.5;
/** In units per second: where it raised dust a moment ago follows from it. */
export const RUNNER_SPEED = 13;

/** Slots are reused; a slot whose age is past FALLEN_ZOMBIE_SECONDS is empty. */
export type FallenZombiesView = {
  capacity: number;
  x: Float32Array;
  z: Float32Array;
  ageSeconds: Float32Array;
  variety: Float32Array;
  /** A ZombieKind. */
  kind: Uint8Array;
};
export const FALLEN_ZOMBIE_SECONDS = 0.9;

/**
 * Armour that fell off, apart from the zombie that wore it: that one walks on without it, or fell in the same moment.
 * Slots are reused; a slot whose age is past FALLEN_ARMOUR_SECONDS is empty.
 */
export type FallenArmourView = {
  capacity: number;
  /** Where the zombie stood when it fell. */
  x: Float32Array;
  z: Float32Array;
  ageSeconds: Float32Array;
  /** The same number as its zombie. */
  variety: Float32Array;
};
export const FALLEN_ARMOUR_SECONDS = 0.7;

/** The brute only walks; the charger runs down the road along a marked stripe; the thrower throws rocks at marked circles. */
export type BossKind = 'brute' | 'charger' | 'thrower';
/**
 * What a boss does now. A brute only ever walks. A charger stands (until another boss has finished its attack), goes
 * aside, aims along its stripe, charges, is stunned and backs off. A thrower stands and throws; `throwing` lasts as long
 * as its rocks are in the air, also when it walks meanwhile.
 */
export type BossAct =
  | 'walking'
  | 'standing'
  | 'sidestepping'
  | 'aiming'
  | 'charging'
  | 'stunned'
  | 'backingOff'
  | 'throwing';

/** Flat on purpose: drawn-world-view.ts copies it shallowly, and would write into an object that is nested here. */
export type BossView = {
  isPresent: boolean;
  kind: BossKind;
  act: BossAct;
  /** Since `act` began. */
  actSeconds: number;
  x: number;
  z: number;
  health: number;
  maxHealth: number;
  /** How long it has walked, for the cycle of its steps: in a charger and a thrower it stops while they stand. */
  walkSeconds: number;
  secondsSinceHit: number;
  /** Null while it lives; the seconds since it began to fall once its health is gone. */
  fallSeconds: number | null;
};

/** What `shape` holds in a slot of the attack marks. */
export const NO_MARK = 0;
export const STRIPE_MARK = 1;
export const CIRCLE_MARK = 2;

/**
 * The places on the road where an attack of a boss is going to hit. A mark never moves or grows from the moment it is
 * shown. A stripe is hit by the charger that runs along it, which starts STRIPE_MARK_SECONDS after the mark; a circle by
 * a rock that lands CIRCLE_MARK_SECONDS after the mark and is in the air all that time, so where the rock is now follows
 * from the mark alone.
 */
export type AttackMarksView = {
  capacity: number;
  /** NO_MARK in an empty slot. */
  shape: Uint8Array;
  /** The slot in `bosses` of the boss that attacks. */
  bossIndex: Uint8Array;
  /** The middle of the mark. */
  x: Float64Array;
  z: Float64Array;
  /** Half the size of the mark across the bridge and along it; in a circle both are its radius. */
  halfWidth: Float64Array;
  halfLength: Float64Array;
  secondsSinceMarked: Float64Array;
  /** Where on the road the thrower stood when the rock left it. Of no meaning in a stripe. */
  rockFromX: Float64Array;
  rockFromZ: Float64Array;
};
export const STRIPE_MARK_SECONDS = 1.4;
export const CIRCLE_MARK_SECONDS = 1.5;
/** In units per second, all along the charge: where it raised dust a moment ago follows from it. */
export const CHARGE_SPEED = 24;

/** What the soldier gets at the moment the container breaks. */
export type ContainerCargo = 'minigun' | 'helicopter' | 'freeze' | 'bomb' | 'barrier';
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

/** What `kind` holds for a panel: "+1", the red "-1", and the one that is shot to raise its number. */
export const PLUS_PANEL = 0 as const;
export const RED_PANEL = 1 as const;
export const SHOOTABLE_PANEL = 2 as const;
export type PanelKind = typeof PLUS_PANEL | typeof RED_PANEL | typeof SHOOTABLE_PANEL;
/** What `side` holds for a panel: the part of the gate lane that it takes. */
export const WHOLE_PANEL = 0 as const;
export const LEFT_PANEL = 1 as const;
export const RIGHT_PANEL = 2 as const;
export type PanelSide = typeof WHOLE_PANEL | typeof LEFT_PANEL | typeof RIGHT_PANEL;

/**
 * Slots are reused; a slot that is not visible was taken by the soldier, holds no panel now, or is hidden as long as he
 * has the highest power and no panel can give him more. Two halves that stand in one row are two slots with the same z,
 * and go together.
 */
export type PanelQueueView = {
  capacity: number;
  z: Float32Array;
  visible: Uint8Array;
  /** A PanelKind. */
  kind: Uint8Array;
  /** A PanelSide. */
  side: Uint8Array;
  /** The levels of power it gives now: 1 to 4, and -1 in a red one. */
  number: Int8Array;
  /** How far a shootable one is on the way to its next number, from 0 to 1, and 1 for good at its highest number. */
  fillShare: Float32Array;
  /** Since the number of a shootable one last went up; large when it did not. */
  secondsSinceNumberRose: Float32Array;
  /** Since a hidden one was shown again in the middle of the road; large when it was never hidden. */
  secondsSinceShownAgain: Float32Array;
};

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
  /** A BurstLook. */
  look: Uint8Array;
};
/**
 * What `look` holds for an explosion: fire; dust and broken stone, where a rock lands or a charger stops; or the sparks
 * of a bullet on armour and of a hit on the barrier.
 */
export const FIRE_BURST = 0 as const;
export const DUST_BURST = 1 as const;
export const SPARK_BURST = 2 as const;
export type BurstLook = typeof FIRE_BURST | typeof DUST_BURST | typeof SPARK_BURST;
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

/** While time is left, zombies, bosses, their marks, the rocks in the air and the containers stand. */
export type FreezeView = {
  /** 0 when nothing is frozen. */
  secondsLeft: number;
};
/**
 * How long zombies, bosses, their marks, the rocks in the air and the containers stand once a freeze is won. The gates,
 * the bullets and the helicopter go on, so it is a time to grow.
 */
export const FREEZE_SECONDS = 4;

/** The wave of a bomb: a line over the whole width of the bridge that runs from the soldier to the far end. */
export type BombWaveView = {
  /** False once it has reached the far end, or the stage has ended. */
  isActive: boolean;
  /** Where the soldier stood when it began. */
  x: number;
  /** Where it is now: every zombie nearer than this has fallen. */
  frontZ: number;
  /** Goes on after the wave has ended; large when there was no bomb. */
  secondsSinceBlast: number;
};

/** It stands at BARRIER_Z before the soldier and goes aside with him. */
export type BarrierView = {
  /** The levels of power it still takes instead of him; 0 when there is none. */
  strength: number;
  /** Goes on after the hit that broke it; large when nothing hit it lately. */
  secondsSinceHit: number;
  /** How many levels of strength that hit took. */
  levelsInLastHit: number;
};
/** In levels of power: a zombie or a rock takes one of it, and a charge three. */
export const BARRIER_STRENGTH = 5;
