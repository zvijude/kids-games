import { BridgeSimulation } from './bridge-game/bridge-simulation';
import {
  continuationAfterStage,
  doesStageStartByItself,
  pickLayoutSeed,
  type StageOpeningReason,
  type StageResult,
} from './stage-flow';

/** The stage that is being played now, and what opens after it. It counts game time, so it stands while the page does. */
export class StageSession {
  private readonly random: () => number;
  private currentStageNumber: number;
  private currentSimulation: BridgeSimulation;
  private currentSecondsSinceEnd: number | null = null;

  constructor(stageNumber: number, random: () => number) {
    this.random = random;
    this.currentStageNumber = stageNumber;
    this.currentSimulation = new BridgeSimulation(stageNumber, pickLayoutSeed(random));
  }

  get stageNumber(): number {
    return this.currentStageNumber;
  }

  /** Another object after every opening of a stage. */
  get simulation(): BridgeSimulation {
    return this.currentSimulation;
  }

  /** Null until the stage was won or lost. */
  get secondsSinceEnd(): number | null {
    return this.currentSecondsSinceEnd;
  }

  touch(): void {
    if (this.currentSimulation.phase === 'waiting') this.currentSimulation.start();
  }

  dragSoldier(roadUnits: number): void {
    this.currentSimulation.moveSoldier(this.currentSimulation.soldierTargetX + roadUnits);
  }

  restart(): void {
    this.open(this.currentStageNumber, 'restartButton');
  }

  /** For the button of the win card: does now what would have happened by itself a moment later. */
  openNextStage(): void {
    const { stageNumber, openingReason } = continuationAfterStage(this.currentStageNumber, 'won');
    this.open(stageNumber, openingReason);
  }

  /** Returns how the stage ended if it ended during this call, and null otherwise. */
  advance(seconds: number): StageResult | null {
    this.currentSimulation.step(seconds);
    const { phase } = this.currentSimulation;
    if (phase !== 'won' && phase !== 'lost') return null;
    if (this.currentSecondsSinceEnd === null) {
      this.currentSecondsSinceEnd = 0;
      return phase;
    }
    this.currentSecondsSinceEnd += seconds;
    const { stageNumber, openingReason, afterSeconds } = continuationAfterStage(this.currentStageNumber, phase);
    if (this.currentSecondsSinceEnd >= afterSeconds) this.open(stageNumber, openingReason);
    return null;
  }

  private open(stageNumber: number, openingReason: StageOpeningReason): void {
    this.currentStageNumber = stageNumber;
    this.currentSimulation = new BridgeSimulation(stageNumber, pickLayoutSeed(this.random));
    this.currentSecondsSinceEnd = null;
    if (doesStageStartByItself(openingReason)) this.currentSimulation.start();
  }
}
