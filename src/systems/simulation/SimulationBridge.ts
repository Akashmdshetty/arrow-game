import Phaser from 'phaser';
import { computeResponsiveViewport } from '../../config/gameBalance';
import {
  GameSettings,
  MatchConfig,
  SimulationSnapshot,
} from '../../config/types';
import { PhaserBattleScene } from '../../game/animations/PhaserBattleScene';
import { SoundEngine } from '../../game/audio/SoundEngine';
import { SimulationEngine } from '../../game/engine/SimulationEngine';

export class SimulationBridge {
  private game: Phaser.Game | null = null;
  private scene: PhaserBattleScene | null = null;
  private sim: SimulationEngine | null = null;
  private readonly sound = new SoundEngine();
  private snapshotTimer: number | null = null;
  private onSnapshot?: (snap: SimulationSnapshot) => void;
  private victoryPlayed = false;
  private containerEl: HTMLElement | null = null;

  public mount(
    container: HTMLElement,
    config: MatchConfig,
    settings: GameSettings,
    onSnapshot: (snap: SimulationSnapshot) => void,
    initiallyPaused = false
  ): void {
    this.unmount();
    this.containerEl = container;
    this.onSnapshot = onSnapshot;
    this.victoryPlayed = false;
    this.sound.applySettings(settings);
    this.sound.unlock();

    const responsiveViewport = computeResponsiveViewport(
      container.clientWidth,
      container.clientHeight
    );
    const enrichedConfig: MatchConfig = {
      ...config,
      viewport: config.viewport ?? responsiveViewport,
    };

    this.scene = new PhaserBattleScene();
    this.sim = new SimulationEngine(enrichedConfig);
    this.sim.paused = initiallyPaused;

    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: container,
      width: container.clientWidth || 720,
      height: container.clientHeight || 900,
      backgroundColor: '#05060c',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      render: {
        antialias: true,
        powerPreference: 'high-performance',
      },
      scene: [this.scene],
    });

    this.game.events.once(Phaser.Core.Events.READY, () => {
      if (!this.scene || !this.sim) return;
      this.scene.applySettings(settings);
      this.scene.attachSimulation(this.sim, this.sound);
      this.emitSnapshot();
    });

    this.snapshotTimer = window.setInterval(() => {
      this.emitSnapshot();
    }, 80);
  }

  public unlockAudio(): void {
    this.sound.unlock();
  }

  public applySettings(settings: GameSettings): void {
    this.sound.applySettings(settings);
    this.scene?.applySettings(settings);
  }

  public setPaused(paused: boolean): void {
    if (!this.sim) return;
    this.sim.paused = paused;
    this.emitSnapshot();
  }

  public togglePause(): void {
    if (!this.sim) return;
    this.sim.paused = !this.sim.paused;
    this.emitSnapshot();
  }

  public setSpeed(speed: number): void {
    if (!this.sim) return;
    this.sim.speed = speed;
    this.emitSnapshot();
  }

  public restart(
    config: MatchConfig,
    settings: GameSettings,
    initiallyPaused = false
  ): void {
    if (!this.scene) return;
    this.victoryPlayed = false;
    const responsiveViewport = this.containerEl
      ? computeResponsiveViewport(
          this.containerEl.clientWidth,
          this.containerEl.clientHeight
        )
      : undefined;
    this.sim = new SimulationEngine({
      ...config,
      viewport: config.viewport ?? responsiveViewport,
    });
    this.sim.paused = initiallyPaused;
    this.scene.applySettings(settings);
    this.scene.attachSimulation(this.sim, this.sound);
    this.emitSnapshot();
  }

  private emitSnapshot(): void {
    if (!this.sim || !this.onSnapshot) return;
    const snap = this.sim.getSnapshot();
    if (snap.finished && !this.victoryPlayed) {
      this.victoryPlayed = true;
      this.sound.playVictory();
    }
    this.onSnapshot(snap);
  }

  public unmount(): void {
    if (this.snapshotTimer !== null) {
      clearInterval(this.snapshotTimer);
      this.snapshotTimer = null;
    }
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
    }
    this.scene = null;
    this.sim = null;
    this.containerEl = null;
  }

  public dispose(): void {
    this.unmount();
    this.sound.dispose();
  }
}
