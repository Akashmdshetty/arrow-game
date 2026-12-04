import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BattleHUD } from './components/hud/BattleHUD';
import { PreMatchIntro } from './components/hud/PreMatchIntro';
import { ArrowCollectionModal } from './components/menu/ArrowCollectionModal';
import { BattleStatsModal } from './components/menu/BattleStatsModal';
import { CustomSimModal } from './components/menu/CustomSimModal';
import { MainMenu } from './components/menu/MainMenu';
import { TeamSelectModal } from './components/menu/TeamSelectModal';
import { ResultsScreen } from './components/results/ResultsScreen';
import { SettingsModal } from './components/settings/SettingsModal';
import { ALL_ARROW_TYPES } from './config/arrows';
import { buildMatchConfig, DEFAULT_CUSTOM_CONFIG } from './config/modes';
import {
  AIPersonality,
  ArrowType,
  CustomSimulationConfig,
  GameModeId,
  GameSettings,
  MatchConfig,
  SimulationSnapshot,
} from './config/types';
import {
  CareerStats,
  loadCareerStats,
  recordCompletedMatch,
} from './systems/scoring/CareerStats';
import { SimulationBridge } from './systems/simulation/SimulationBridge';

type ScreenState = 'menu' | 'battle';
type ModalState =
  | null
  | 'custom'
  | 'arrows'
  | 'teams'
  | 'stats'
  | 'settings';

const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  sfxVolume: 0.65,
  musicVolume: 0.35,
  sfxEnabled: true,
  musicEnabled: true,
  cinematicCamera: true,
  showDamageNumbers: true,
  showTerritoryBorders: true,
};

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [activeModal, setActiveModal] = useState<ModalState>(null);
  const [selectedMode, setSelectedMode] = useState<GameModeId>('1v1');
  const [customConfig, setCustomConfig] = useState<CustomSimulationConfig>(
    DEFAULT_CUSTOM_CONFIG
  );
  const [matchDurationSeconds, setMatchDurationSeconds] = useState<number>(60);
  const [duelPair, setDuelPair] = useState<{
    p1: AIPersonality;
    p2: AIPersonality;
    arrow1: ArrowType;
    arrow2: ArrowType;
  }>({
    p1: 'aggressive',
    p2: 'tactical',
    arrow1: 'blaze',
    arrow2: 'thunder',
  });
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [careerStats, setCareerStats] = useState<CareerStats>(() =>
    loadCareerStats()
  );

  const [matchConfig, setMatchConfig] = useState<MatchConfig | null>(null);
  const [snapshot, setSnapshot] = useState<SimulationSnapshot | null>(null);
  const [showIntro, setShowIntro] = useState(false);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef<SimulationBridge | null>(null);
  const recordedMatchRef = useRef(false);

  // Lazily instantiate SimulationBridge once
  if (!bridgeRef.current) {
    bridgeRef.current = new SimulationBridge();
  }

  useEffect(() => {
    const bridge = bridgeRef.current!;
    return () => {
      bridge.dispose();
    };
  }, []);

  // Mount Phaser when entering battle screen
  useEffect(() => {
    const bridge = bridgeRef.current!;
    if (screen !== 'battle' || !matchConfig || !canvasHostRef.current) {
      bridge.unmount();
      return;
    }

    recordedMatchRef.current = false;
    bridge.mount(
      canvasHostRef.current,
      matchConfig,
      settings,
      (snap) => {
        setSnapshot(snap);
        if (snap.finished && !recordedMatchRef.current) {
          recordedMatchRef.current = true;
          setCareerStats(recordCompletedMatch(matchConfig.mode, snap));
        }
      },
      true
    );

    return () => {
      bridge.unmount();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, matchConfig]);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
    bridgeRef.current?.setPaused(false);
  }, []);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    bridgeRef.current?.applySettings(next);
  };

  const startBattle = (mode: GameModeId) => {
    bridgeRef.current?.unlockAudio();
    const cfg = buildMatchConfig(mode, customConfig, {
      ...duelPair,
      durationSeconds: mode === 'custom' ? customConfig.matchDurationSeconds : matchDurationSeconds,
    });
    cfg.seed = Math.floor(Math.random() * 10000000);
    setSelectedMode(mode);
    setMatchConfig(cfg);
    setSnapshot(null);
    setActiveModal(null);
    setShowIntro(true);
    setScreen('battle');
  };

  const handleRestart = () => {
    if (!matchConfig) return;
    recordedMatchRef.current = false;
    const freshCfg: MatchConfig = {
      ...matchConfig,
      seed: Math.floor(Math.random() * 10000000),
    };
    setMatchConfig(freshCfg);
    setShowIntro(true);
    bridgeRef.current?.restart(freshCfg, settings, true);
  };

  const handleExitToMenu = () => {
    setScreen('menu');
    setSnapshot(null);
    setShowIntro(false);
    setActiveModal(null);
  };

  return (
    <div className="app-shell">
      <div
        className={`portrait-stage ${screen === 'battle' ? 'battle-stage' : ''}`}
      >
        {screen === 'menu' && (
          <MainMenu
            selectedMode={selectedMode}
            arrow1={duelPair.arrow1}
            arrow2={duelPair.arrow2}
            matchDurationSeconds={matchDurationSeconds}
            onSelectDuration={setMatchDurationSeconds}
            onSelectArrow1={(arrow1) => setDuelPair((prev) => ({ ...prev, arrow1 }))}
            onSelectArrow2={(arrow2) => setDuelPair((prev) => ({ ...prev, arrow2 }))}
            onRandomizeArrows={() => {
              const a1 =
                ALL_ARROW_TYPES[Math.floor(Math.random() * ALL_ARROW_TYPES.length)];
              let a2 =
                ALL_ARROW_TYPES[Math.floor(Math.random() * ALL_ARROW_TYPES.length)];
              if (a2 === a1) {
                a2 = ALL_ARROW_TYPES[(ALL_ARROW_TYPES.indexOf(a1) + 2) % ALL_ARROW_TYPES.length];
              }
              setDuelPair((prev) => ({ ...prev, arrow1: a1, arrow2: a2 }));
            }}
            onSelectMode={setSelectedMode}
            onStartBattle={startBattle}
            onOpenCustom={() => setActiveModal('custom')}
            onOpenArrows={() => setActiveModal('arrows')}
            onOpenTeamSelect={() => setActiveModal('teams')}
            onOpenSettings={() => setActiveModal('settings')}
            onOpenStats={() => setActiveModal('stats')}
          />
        )}

        {screen === 'battle' && (
          <>
            <div
              ref={canvasHostRef}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            />
            <BattleHUD
              snapshot={snapshot}
              settings={settings}
              onTogglePause={() => bridgeRef.current?.togglePause()}
              onChangeSpeed={(spd) => bridgeRef.current?.setSpeed(spd)}
              onToggleCinematic={() =>
                handleUpdateSettings({
                  ...settings,
                  cinematicCamera: !settings.cinematicCamera,
                })
              }
              onOpenSettings={() => setActiveModal('settings')}
              onRestart={handleRestart}
              onExitToMenu={handleExitToMenu}
            />
            {showIntro && matchConfig && (
              <PreMatchIntro
                key={matchConfig.seed ?? 'intro'}
                matchConfig={matchConfig}
                onComplete={handleIntroComplete}
              />
            )}
            {snapshot?.finished && (
              <ResultsScreen
                snapshot={snapshot}
                onRematch={handleRestart}
                onChangeMode={() => {
                  setScreen('menu');
                  setActiveModal('custom');
                }}
                onMainMenu={handleExitToMenu}
              />
            )}
          </>
        )}

        {activeModal === 'custom' && (
          <CustomSimModal
            config={customConfig}
            onChange={setCustomConfig}
            onStart={() => startBattle('custom')}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'arrows' && (
          <ArrowCollectionModal onClose={() => setActiveModal(null)} />
        )}

        {activeModal === 'teams' && (
          <TeamSelectModal
            selectedMode={selectedMode}
            arrow1={duelPair.arrow1}
            arrow2={duelPair.arrow2}
            p1Personality={duelPair.p1}
            p2Personality={duelPair.p2}
            onChangePersonalities={(p1, p2) =>
              setDuelPair((prev) => ({ ...prev, p1, p2 }))
            }
            onStart={() => startBattle('1v1')}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'stats' && (
          <BattleStatsModal
            stats={careerStats}
            onReset={setCareerStats}
            onClose={() => setActiveModal(null)}
          />
        )}

        {activeModal === 'settings' && (
          <SettingsModal
            settings={settings}
            onChange={handleUpdateSettings}
            onClose={() => setActiveModal(null)}
          />
        )}
      </div>
    </div>
  );
};

export default App;
