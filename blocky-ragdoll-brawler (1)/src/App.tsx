import React, { useState, useEffect } from "react";
import { GameState } from "./types";
import GameCanvas from "./components/GameCanvas";
import { sfx } from "./utils/audio";
import { 
  Trophy, 
  Gamepad2, 
  Play, 
  RefreshCw, 
  Volume2, 
  VolumeX, 
  Compass, 
  Info,
  ShieldAlert,
  Sparkles,
  Award
} from "lucide-react";

export default function App() {
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [highScore, setHighScore] = useState<number>(0);
  const [recentScore, setRecentScore] = useState<number>(0);
  const [roomId, setRoomId] = useState<string>(() => localStorage.getItem("mp_roomId") || "");

  // Load and preserve personal records using persistent localStorage
  useEffect(() => {
    const saved = localStorage.getItem("ragdoll_rumble_hi");
    if (saved) {
      setHighScore(parseInt(saved, 10));
    }
  }, []);

  const handleUpdateHighScore = (newScore: number) => {
    setHighScore(newScore);
    localStorage.setItem("ragdoll_rumble_hi", newScore.toString());
  };

  const startNewGame = () => {
    sfx.toggleSound(soundEnabled);
    sfx.playPowerUp();
    localStorage.setItem("mp_roomId", roomId);
    setGameState(GameState.PLAYING);
  };

  const handleGameOver = () => {
    sfx.playRagdollCrash();
    setGameState(GameState.GAMEOVER);
  };

  return (
    <div className="w-screen h-screen bg-[#0a0b12] text-gray-100 flex flex-col relative overflow-hidden" id="main-app-root">
      
      {/* BACKGROUND GRAPHIC COSMIC HIGHLIGHT */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-gradient-to-tr from-purple-800/15 via-pink-600/5 to-transparent rounded-full filter blur-[120px] pointer-events-none" id="ambient-radial-glow"></div>

      {/* RENDER VIEW BASED ON GAME STATUS */}
      {gameState === GameState.START && (
        <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center p-4 z-10" id="start-screen-container">
          <div className="max-w-2xl w-full text-center flex flex-col items-center py-8" id="menu-pane">
            
            {/* CRAZYGAMES FLOATING BADGE LOGO */}
            <div className="mb-2 bg-gradient-to-r from-purple-600 to-pink-600 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg border border-purple-400/30 animate-pulse flex items-center gap-1.5" id="web-badge">
              <Sparkles className="w-3.5 h-3.5" /> 3D PHYSICS WEB APPLET
            </div>

            {/* MAIN GLOWING LEAGUE HEADER */}
            <h1 className="text-4xl sm:text-6xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-pink-400 drop-shadow-2xl mb-1 mt-1 font-sans selection:bg-purple-900" id="menu-title">
              RAGDOLL RUMBLE <span className="text-pink-500">3D</span>
            </h1>
            <p className="text-gray-400 text-xs sm:text-sm max-w-lg mb-8 font-medium leading-relaxed" id="menu-tagline">
              Punch, slide, and kick robotic target dummies into physical flopping ragdolls! Gather and throw environment blocks in an immersive custom-physics sandbox arena.
            </p>

            {/* RECENT STATS CARDS */}
            <div className="grid grid-cols-2 gap-4 w-full max-w-md mb-8" id="stats-dashboard">
              <div className="bg-[#131520]/80 backdrop-blur-md rounded-2xl p-4 border border-purple-500/10 hover:border-purple-500/30 transition-all text-center flex flex-col justify-center shadow-md">
                <Trophy className="w-6 h-6 text-yellow-400 mx-auto mb-1 animate-bounce" />
                <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">ALL-TIME HIGH</span>
                <span className="text-2xl font-black text-yellow-400 font-mono leading-none mt-1">{highScore}</span>
              </div>

              <div className="bg-[#131520]/80 backdrop-blur-md rounded-2xl p-4 border border-purple-500/10 hover:border-purple-500/30 transition-all text-center flex flex-col justify-center shadow-md">
                <Gamepad2 className="w-6 h-6 text-cyan-400 mx-auto mb-1" />
                <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">CURRENT RECORD</span>
                <span className="text-2xl font-black text-cyan-400 font-mono leading-none mt-1">{highScore > 0 ? "WAVE ARENA" : "READY"}</span>
              </div>
            </div>

            {/* MULTIPLAYER SESSION CONFIG */}
            <div className="w-full max-w-sm mb-5 bg-[#131520]/60 border border-purple-500/15 hover:border-purple-500/35 transition-all rounded-2xl p-4 flex flex-col gap-2.5 shadow-md relative" id="mp-session-config">
              <label className="text-[10px] text-purple-300 font-extrabold uppercase tracking-widest text-left font-mono block">
                🌐 MULTIPLAYER ROOM ID (OPTIONAL)
              </label>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20))}
                placeholder="Enter custom Room ID (e.g. room123)..."
                className="w-full bg-black/40 border border-gray-800 focus:border-purple-500 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none transition-all font-mono text-center tracking-wide"
                id="start-screen-room-input"
              />
              <p className="text-[9px] text-gray-400 font-sans leading-relaxed text-center">
                Share this Room ID with friends to spawn in the same custom physics arena together! Leave blank to join the public <span className="font-mono text-purple-400">"default"</span> arena.
              </p>
            </div>

            {/* ACTION TRIGGERS BUTTONS */}
            <div className="flex flex-col gap-3 w-full max-w-sm mb-10" id="action-wrapper">
              <button
                onClick={startNewGame}
                className="group relative w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 px-8 py-4 rounded-2xl text-md font-black text-white hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_35px_rgba(168,85,247,0.45)] border-t border-purple-300/30 overflow-hidden flex items-center justify-center gap-3 cursor-pointer"
                id="main-play-game-btn"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>LAUNCH ARENA BATTLE</span>
              </button>

              <button
                onClick={() => {
                  setSoundEnabled(!soundEnabled);
                  sfx.toggleSound(!soundEnabled);
                }}
                className="w-full bg-[#131520] hover:bg-[#1f2132] border border-gray-800 hover:border-gray-700 px-6 py-3 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2"
                id="menu-sound-toggle"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4 text-cyan-400" />
                    <span>MUTED Retro Synthesizer [ON]</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4 text-red-400" />
                    <span>MUTED Retro Synthesizer [OFF]</span>
                  </>
                )}
              </button>
            </div>

            {/* FEATURES GRID GRID */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full text-left" id="game-features-cards">
              <div className="bg-[#131520]/60 p-4 rounded-xl border border-gray-900 flex gap-3 items-start" id="feat-1">
                <span className="p-1 px-2 rounded-lg bg-purple-500/10 text-purple-400 text-xs font-bold font-mono">1</span>
                <div>
                  <h4 className="text-xs font-bold text-gray-200">BONE RIG RAGDOLL</h4>
                  <p className="text-[10px] text-gray-400 leading-relaxed mt-0.5">Real, skeletal simulation. Hard falls or heavy kicks initiate dazed rollouts!</p>
                </div>
              </div>

              <div className="bg-[#131520]/60 p-4 rounded-xl border border-gray-900 flex gap-3 items-start" id="feat-2">
                <span className="p-1 px-2 rounded-lg bg-pink-500/10 text-pink-400 text-xs font-bold font-mono">2</span>
                <div>
                  <h4 className="text-xs font-bold text-gray-200">THROWABLE PROPS</h4>
                  <p className="text-[10px] text-gray-400 leading-relaxed mt-0.5">Press <kbd className="bg-gray-800 text-purple-300 font-mono text-[9px] px-1 rounded">E</kbd> to lift massive crates and hurl them to wipe multiple enemies.</p>
                </div>
              </div>

              <div className="bg-[#131520]/60 p-4 rounded-xl border border-gray-900 flex gap-3 items-start" id="feat-3">
                <span className="p-1 px-2 rounded-lg bg-cyan-500/10 text-cyan-400 text-xs font-bold font-mono">3</span>
                <div>
                  <h4 className="text-xs font-bold text-gray-200">LIVE SANDBOX</h4>
                  <p className="text-[10px] text-gray-400 leading-relaxed mt-0.5">Tweak Gravity forces, run multiplier speeds, toggle immortality on the fly.</p>
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {gameState === GameState.PLAYING && (
        <div className="flex-1 h-full w-full" id="active-game-canvas-wrapper">
          <GameCanvas
            gameState={gameState}
            onSetGameState={(state) => setGameState(state)}
            soundEnabled={soundEnabled}
            onToggleSound={() => {
              setSoundEnabled(!soundEnabled);
              sfx.toggleSound(!soundEnabled);
            }}
            highScore={highScore}
            onUpdateHighScore={handleUpdateHighScore}
            roomId={roomId}
          />
        </div>
      )}

      {gameState === GameState.GAMEOVER && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 z-10" id="gameover-pane-overlay">
          <div className="max-w-md w-full bg-[#131520] border-2 border-red-500/40 rounded-3xl p-8 text-center shadow-[0_0_50px_rgba(239,68,68,0.25)] relative" id="gameover-container">
            
            <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-red-600 text-white font-black px-4 py-1.5 rounded-full text-xs uppercase tracking-widest shadow-lg border-2 border-[#131520]" id="dead-badge">
              💣 OUT OF ACTION
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-red-400 to-pink-500 tracking-tight mb-2 mt-4" id="game-over-headline">
              ELIMINATED
            </h2>
            <p className="text-gray-400 text-xs mb-8" id="game-over-desc">
              Your skeletal structures suffered complete dynamic collapse.
            </p>

            <div className="bg-black/40 p-4 rounded-2xl mb-8 flex flex-col gap-2 border border-gray-800" id="gameover-score-card">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-400">Personal Best:</span>
                <span className="text-yellow-400 font-bold font-mono">{highScore} points</span>
              </div>
              <div className="border-t border-gray-800 my-1"></div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300 font-bold">Status:</span>
                <span className="text-red-400 font-mono font-bold uppercase tracking-wider">KNOCKED OUT</span>
              </div>
            </div>

            <div className="flex flex-col gap-2" id="gameover-retry-group">
              <button
                onClick={startNewGame}
                className="w-full py-3.5 bg-gradient-to-r from-red-600 to-pink-600 hover:opacity-90 font-bold rounded-xl text-white transition-all shadow-lg text-sm flex items-center justify-center gap-2 cursor-pointer"
                id="replay-btn"
              >
                <RefreshCw className="w-4 h-4" /> RETRY LEVEL WAVE
              </button>

              <button
                onClick={() => setGameState(GameState.START)}
                className="w-full py-3 bg-[#0e0f18] hover:bg-gray-900 font-bold rounded-xl text-gray-300 border border-gray-800 transition-all text-sm cursor-pointer"
                id="dashboard-btn"
              >
                RETURN TO DASHBOARD
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
