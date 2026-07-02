import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GameState, Character, PropObject, EnemyAI, RagdollJoint, Vector3D, CarObject } from "../types";
import { motion, AnimatePresence } from "motion/react";
import { sfx } from "../utils/audio";
import { 
  Heart, 
  Zap, 
  RefreshCw, 
  Volume2, 
  VolumeX, 
  ShieldAlert, 
  Activity, 
  Sparkles, 
  HelpCircle,
  Eye,
  Trophy,
  Compass,
  ZapOff,
  Maximize,
  Minimize,
  Crosshair,
  Flame,
  Users
} from "lucide-react";

// Helper to convert THREE.Vector3 to Vector3D
const toVec3D = (v: THREE.Vector3): Vector3D => ({ x: v.x, y: v.y, z: v.z });

interface GameCanvasProps {
  gameState: GameState;
  onSetGameState: (state: GameState) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  highScore: number;
  onUpdateHighScore: (score: number) => void;
  roomId?: string;
}

const getComboGrade = (count: number) => {
  if (count <= 1) return null;
  if (count <= 3) {
    return {
      grade: "D",
      title: "DECENT",
      color: "from-blue-500 to-cyan-400 text-cyan-200 border-cyan-500/50 shadow-cyan-500/20",
      glowColor: "rgba(6, 182, 212, 0.4)",
      badgeColor: "bg-cyan-950/90"
    };
  }
  if (count <= 6) {
    return {
      grade: "C",
      title: "CLEVER STRIKER",
      color: "from-teal-400 to-emerald-500 text-teal-200 border-teal-500/50 shadow-teal-500/20",
      glowColor: "rgba(20, 184, 166, 0.5)",
      badgeColor: "bg-teal-950/90"
    };
  }
  if (count <= 9) {
    return {
      grade: "B",
      title: "BRUTAL SAVAGE",
      color: "from-yellow-400 to-amber-500 text-yellow-200 border-yellow-500/50 shadow-yellow-500/20",
      glowColor: "rgba(234, 179, 8, 0.6)",
      badgeColor: "bg-amber-950/90"
    };
  }
  if (count <= 13) {
    return {
      grade: "A",
      title: "ANNIHILATOR",
      color: "from-orange-500 to-red-500 text-orange-200 border-orange-500/50 shadow-orange-500/20",
      glowColor: "rgba(249, 115, 22, 0.7)",
      badgeColor: "bg-orange-950/90"
    };
  }
  if (count <= 17) {
    return {
      grade: "S",
      title: "SPECTACULAR",
      color: "from-pink-500 to-purple-500 text-pink-200 border-pink-500/60 shadow-pink-500/30",
      glowColor: "rgba(236, 72, 153, 0.8)",
      badgeColor: "bg-pink-950/90"
    };
  }
  if (count <= 21) {
    return {
      grade: "SS",
      title: "SUPER SEXY!!",
      color: "from-purple-500 to-fuchsia-600 text-fuchsia-100 border-fuchsia-500/70 shadow-fuchsia-500/40",
      glowColor: "rgba(168, 85, 247, 0.9)",
      badgeColor: "bg-fuchsia-950/90"
    };
  }
  return {
    grade: "SSS",
    title: "SKELETON SLAYER SUPREME!!!",
    color: "from-red-500 via-yellow-400 via-green-400 via-blue-500 via-purple-500 to-pink-500 text-white border-white shadow-red-500/50",
    glowColor: "rgba(239, 68, 68, 1.0)",
    badgeColor: "bg-black/95"
  };
};

export default function GameCanvas({
  gameState,
  onSetGameState,
  soundEnabled,
  onToggleSound,
  highScore,
  onUpdateHighScore,
  roomId,
}: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  
  // React-controlled configurations for the Sandbox Modifiers
  const [sandboxImmortality, setSandboxImmortality] = useState<boolean>(false);
  const [sandboxGravity, setSandboxGravity] = useState<number>(24.0); // units/s^2
  const [sandboxSpeedMultiplier, setSandboxSpeedMultiplier] = useState<number>(1.0);
  const [sandboxEnemyAggression, setSandboxEnemyAggression] = useState<number>(1.0);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Synchronized refs to prevent the core game loop from resetting when these variables change
  const soundEnabledRef = useRef(soundEnabled);
  const sandboxImmortalityRef = useRef(sandboxImmortality);
  const sandboxGravityRef = useRef(sandboxGravity);
  const sandboxSpeedMultiplierRef = useRef(sandboxSpeedMultiplier);
  const sandboxEnemyAggressionRef = useRef(sandboxEnemyAggression);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    sandboxImmortalityRef.current = sandboxImmortality;
  }, [sandboxImmortality]);

  useEffect(() => {
    sandboxGravityRef.current = sandboxGravity;
  }, [sandboxGravity]);

  useEffect(() => {
    sandboxSpeedMultiplierRef.current = sandboxSpeedMultiplier;
  }, [sandboxSpeedMultiplier]);

  useEffect(() => {
    sandboxEnemyAggressionRef.current = sandboxEnemyAggression;
  }, [sandboxEnemyAggression]);

  // Hook up browser fullscreen change tracking:
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = () => {
    sfx.toggleSound(soundEnabled);
    const container = document.getElementById("main-game-viewport");
    if (!container) return;

    if (!document.fullscreenElement) {
      if (container.requestFullscreen) {
        container.requestFullscreen().catch((err: any) => {
          console.warn(`Fullscreen error: ${err.message}`);
        });
      } else if ((container as any).webkitRequestFullscreen) { /* Safari */
        (container as any).webkitRequestFullscreen();
      } else if ((container as any).msRequestFullscreen) { /* IE11 */
        (container as any).msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      } else if ((document as any).msExitFullscreen) {
        (document as any).msExitFullscreen();
      }
    }
  };

  // Core Game HUD states
  const [playerHP, setPlayerHP] = useState<number>(100);
  const [playerStamina, setPlayerStamina] = useState<number>(100);
  const [isStaminaLocked, setIsStaminaLocked] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [levelWave, setLevelWave] = useState<number>(1);
  const [comboCount, setComboCount] = useState<number>(0);
  const [comboTimer, setComboTimer] = useState<number>(0);
  const [playerStateText, setPlayerStateText] = useState<string>("NORMAL");
  const [enemyCount, setEnemyCount] = useState<number>(0);
  const [heldPropName, setHeldPropName] = useState<string | null>(null);
  const [nearestPickName, setNearestPickName] = useState<string | null>(null);
  const [hotbar, setHotbar] = useState<(PropObject | null)[]>([null, null, null, null]);
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [activeGun, setActiveGun] = useState<PropObject | null>(null);
  const [isPlayerDriving, setIsPlayerDriving] = useState<boolean>(false);

  // --- MULTIPLAYER REAL-TIME SYSTEMS STATE & REFS ---
  const [multiplayerConnected, setMultiplayerConnected] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<{ id: string; sender: string; text: string; color: string }[]>([]);
  const [playerName, setPlayerName] = useState<string>(() => localStorage.getItem("mp_playerName") || "Player_" + Math.floor(1000 + Math.random() * 9000));
  const [playerColor, setPlayerColor] = useState<string>(() => localStorage.getItem("mp_playerColor") || "#a2d2ff");
  const [activeRoomId, setActiveRoomId] = useState<string>(() => (roomId || localStorage.getItem("mp_roomId") || "default").toLowerCase().trim());
  const [onlinePlayersList, setOnlinePlayersList] = useState<any[]>([]);
  const [showMpSettings, setShowMpSettings] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const myPlayerIdRef = useRef<string>("");
  const remotePlayersRef = useRef<Record<string, any>>({});
  const remotePlayerMeshesRef = useRef<Record<string, Record<string, THREE.Object3D>>>({});


  // References for mutable game loop variables to decouple React and 60fps Loop
  const gameLoopRef = useRef<any>({
    player: null as Character | null,
    enemies: [] as EnemyAI[],
    props: [] as PropObject[],
    cars: [] as CarObject[],
    keys: {} as Record<string, boolean>,
    mouse: { x: 0, y: 0, down: false, lastX: 0, lastY: 0 },
    cameraYaw: Math.PI * 0.75, // Orbit angle
    cameraPitch: 0.3, // Pitch angle
    score: 0,
    wave: 1,
    victoryBannerTimer: 0,
    vfxList: [] as any[],
    projectiles: [] as any[],
    cameraShake: 0.0,
    hotbar: [null, null, null, null],
    activeSlotIndex: 0,
  });

  const addCameraShake = (amount: number) => {
    if (gameLoopRef.current) {
      gameLoopRef.current.cameraShake = Math.min(2.5, (gameLoopRef.current.cameraShake || 0) + amount);
    }
  };

  // Three.js instances
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const mainGroupRef = useRef<THREE.Group | null>(null);

  // Mesh mapping references
  const meshesRef = useRef<{
    player: Record<string, THREE.Object3D>;
    enemies: Record<string, Record<string, THREE.Object3D>>;
    props: Record<string, THREE.Mesh>;
    projectiles: Record<string, THREE.Mesh>;
  }>({
    player: {},
    enemies: {},
    props: {},
    projectiles: {},
  });

  const aimHelperRef = useRef<{
    group: THREE.Group;
    dots: THREE.Mesh[];
    targetRing: THREE.Mesh;
  } | null>(null);

  // Particle feedback system
  const particlesRef = useRef<{
    mesh: THREE.Points;
    geometry: THREE.BufferGeometry;
    positions: Float32Array;
    velocities: THREE.Vector3[];
    activeCount: number;
  } | null>(null);

  // Advanced Hazard system tracker
  const hazardsRef = useRef<Array<{
    id: string;
    type: "laser_grid" | "sweeper" | "plasma_core" | "rising_spikes" | "stomper" | "cannon" | "mine";
    center: { x: number; y: number; z: number };
    meshGroup: THREE.Group;
    radius?: number;
    width?: number;
    depth?: number;
    angle?: number;
    speed?: number;
    bladeLength?: number;
    cycleTimer?: number;
    warningGridMesh?: THREE.Mesh;
    laserBeams?: THREE.Mesh[];
    oscillateRange?: { min: number; max: number };
    oscillateAxis?: "x" | "z";
    oscillateSpeed?: number;
    cooldownTimer?: number;
    spikeMeshes?: THREE.Mesh[];
    stomperMesh?: THREE.Mesh;
    domeBarrelGroup?: THREE.Group;
    mineState?: "idle" | "triggered" | "exploded";
    mineMaterial?: THREE.MeshStandardMaterial;
  }>>([]);

  const interactablesRef = useRef<Array<{
    id: string;
    type: "door" | "closet";
    name: string;
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    d: number;
    angle: number;       // Current opening angle
    targetAngle: number; // Target opening angle (0 for closed, ~1.57 for open)
    isOpen: boolean;
    isBroken: boolean;
    rotationY: number; // Base placement rotation
    group: THREE.Group;
    doorLeft?: THREE.Mesh;
    doorRight?: THREE.Mesh;
    doorPanel?: THREE.Mesh; // For single doors
    containsType?: "plasma" | "rocket" | "grenade" | "barrel" | "enemy";
    revealed?: boolean;
    // broken physics props
    bx?: number; by?: number; bz?: number;
    bvx?: number; bvy?: number; bvz?: number;
    brx?: number; bry?: number; brz?: number;
  }>>([]);

  const lightningFlashIntensityRef = useRef<number>(0);
  const tempLightsRef = useRef<Array<{ light: THREE.PointLight; timer: number; maxTimer: number }>>([]);

  const spawnTempLight = (x: number, y: number, z: number, color: number, intensity: number, distance: number, duration: number) => {
    const scene = sceneRef.current;
    if (!scene) return;

    const light = new THREE.PointLight(color, intensity, distance);
    light.position.set(x, y, z);
    scene.add(light);

    tempLightsRef.current.push({
      light,
      timer: duration,
      maxTimer: duration,
    });
  };

  const staticObstaclesRef = useRef<Array<{
    w: number;
    h: number;
    d: number;
    x: number;
    y: number;
    z: number;
    color?: number;
    type?: string; // "standard" | "bounce" | "boost" | "spike" | "building" | "highway" | "container" | "hologram" | "bridge" | "streetlamp"
    power?: number; // for bounce
    boostDir?: { x: number; y: number; z: number }; // for boost
    mesh?: THREE.Object3D;
    noCollision?: boolean;
    neonColor?: number;
    containerColor?: number;
    label?: string;
    angle?: number;
  }>>([]);

  const triggerSkyLightningFlash = () => {
    lightningFlashIntensityRef.current = 2.8; // Initial bright flash intensity offset!
  };

  const spawnFloatingDamageText = (pos: Vector3D, damage: number | string) => {
    const scene = sceneRef.current;
    if (!scene || !gameLoopRef.current) return;

    const isStr = typeof damage === "string";
    if (!isStr && (damage as number) <= 0) return;

    // Create canvas
    const canvas = document.createElement("canvas");
    canvas.width = isStr ? 256 : 128;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Severity color calculation
    let color = "#00f3ff"; // Small Cyan
    let font = "bold 38px 'JetBrains Mono', 'Fira Code', monospace";
    let strokeColor = "#000000";
    let strokeWidth = 8;
    let displayText = "";

    if (isStr) {
      color = "#ffdd00"; // Golden amber text for interactive prompts
      font = "bold 24px 'Space Grotesk', 'Fira Code', monospace";
      displayText = damage as string;
    } else {
      const roundedDmg = Math.round(damage as number);
      if (roundedDmg >= 50) {
        color = "#ff1e27"; // Extreme Crimson Red
        font = "black 50px 'JetBrains Mono', 'Fira Code', monospace";
        strokeColor = "#ffffff"; // Critical white border outline
        strokeWidth = 10;
      } else if (roundedDmg >= 30) {
        color = "#ff9500"; // Fire Orange
        font = "bold 44px 'JetBrains Mono', 'Fira Code', monospace";
        strokeWidth = 9;
      } else if (roundedDmg >= 15) {
        color = "#cc00ff"; // Bold Purple / Magenta
        font = "bold 38px 'JetBrains Mono', 'Fira Code', monospace";
        strokeWidth = 8;
      }
      displayText = roundedDmg.toString();
    }

    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Stroke text
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
    ctx.strokeText(displayText, isStr ? 128 : 64, 32);

    // Fill text
    ctx.fillStyle = color;
    ctx.fillText(displayText, isStr ? 128 : 64, 32);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0.95,
      depthTest: false, // Drew on top always
    });

    const sprite = new THREE.Sprite(material);
    // Scatter on spawning coordinates to prevent perfect overlaps
    const dx = (Math.random() - 0.5) * 1.4;
    const dy = (Math.random() - 0.5) * 0.5;
    const dz = (Math.random() - 0.5) * 1.4;
    sprite.position.set(pos.x + dx, pos.y + 2.4 + dy, pos.z + dz);

    const baseScale = isStr ? 3.5 : (typeof damage === "number" && damage >= 50 ? 2.5 : (typeof damage === "number" && damage >= 30 ? 2.0 : 1.5));
    sprite.scale.set(baseScale, baseScale / 2, 1);

    scene.add(sprite);

    gameLoopRef.current.vfxList.push({
      mesh: sprite,
      type: "damage_number",
      maxAge: 1.25,
      age: 0,
      startScale: baseScale,
      endScale: baseScale * 1.3,
      startOpacity: 0.95,
      velocityY: 2.3 + Math.random() * 0.9, // Float speeds upwards nicely
      scatterX: (Math.random() - 0.5) * 1.1,
    });
  };

  const spawnLightningBolt = (start: Vector3D, end: Vector3D, colorHex: number = 0x00f3ff) => {
    const scene = sceneRef.current;
    if (!scene || !gameLoopRef.current) return;

    // Spawn a bright electric-blue dynamic point light at the lightning hit position!
    spawnTempLight(end.x, end.y + 1.0, end.z, colorHex, 4.0, 24, 0.3);

    // Create a series of jagged points between start and end
    const points: THREE.Vector3[] = [];
    const segments = 8;
    const startVec = new THREE.Vector3(start.x, start.y, start.z);
    const endVec = new THREE.Vector3(end.x, end.y, end.z);

    points.push(startVec);

    const dir = new THREE.Vector3().subVectors(endVec, startVec);
    const length = dir.length();
    dir.normalize();

    // Create a coordinate frame perpendicular to the line for the jagged forks
    const up = new THREE.Vector3(0, 1, 0);
    const axisX = new THREE.Vector3().crossVectors(dir, up).normalize();
    if (axisX.length() < 0.1) {
      axisX.set(1, 0, 0); // fallback if vertical
    }
    const axisY = new THREE.Vector3().crossVectors(dir, axisX).normalize();

    for (let i = 1; i < segments; i++) {
      const frac = i / segments;
      const basePoint = new THREE.Vector3().addVectors(startVec, dir.clone().multiplyScalar(length * frac));
      
      // Add random jagged displacement perpendicular to direction
      const displaceAmount = 0.55 * (Math.random() - 0.5) * (1.0 - Math.abs(frac - 0.5) * 0.5);
      const displaceX = axisX.clone().multiplyScalar((Math.random() - 0.5) * 2.0 * displaceAmount);
      const displaceY = axisY.clone().multiplyScalar((Math.random() - 0.5) * 2.0 * displaceAmount);
      basePoint.add(displaceX).add(displaceY);
      points.push(basePoint);
    }

    points.push(endVec);

    // Construct the glowing line mesh representation using a CatmullRomCurve3 and TubeGeometry
    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.12, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(tubeMesh);

    // Add secondary pure-white inner core tube for that realistic high-energy lightning look
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });
    const coreMesh = new THREE.Mesh(tubeGeo, coreMat);
    coreMesh.scale.set(0.4, 0.4, 0.4);
    tubeMesh.add(coreMesh);

    // Push into our vfxList so it fades out rapidly (lightning flash)
    gameLoopRef.current.vfxList.push({
      mesh: tubeMesh,
      type: "lightning",
      maxAge: 0.28, // quick lightning flash
      age: 0,
      startScale: 1.0,
      endScale: 1.0,
      startOpacity: 0.95,
    });

    // Also trigger a temporary bright white atmospheric flash of the scene's ambient/directional light!
    triggerSkyLightningFlash();
  };

  // --- MULTIPLAYER CORE LIFECYCLE MANAGEMENT ---
  const disconnectMultiplayer = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setMultiplayerConnected(false);
    
    // Cleanup remote player meshes from scene
    const scene = sceneRef.current;
    if (scene) {
      Object.keys(remotePlayerMeshesRef.current).forEach((rpId) => {
        const meshesObj = remotePlayerMeshesRef.current[rpId];
        if (meshesObj && meshesObj.container) {
          scene.remove(meshesObj.container);
        }
      });
    }
    remotePlayerMeshesRef.current = {};
    remotePlayersRef.current = {};
    setOnlinePlayersList([]);
  };

  const spawnRemoteProjectile = (data: any) => {
    const scene = sceneRef.current;
    if (!scene) return;

    const loop = gameLoopRef.current;
    if (!loop) return;

    const bColor = data.gunType === "rocket" ? 0xff3300 : (data.gunType === "plasma" ? 0x00ffcc : 0x00f3ff);
    const isRocket = data.gunType === "rocket";
    const isPlasma = data.gunType === "plasma";
    const isPlayerGrenade = data.gunType === "grenade";

    const proj = {
      id: data.projId,
      position: { x: data.startX, y: data.startY, z: data.startZ },
      velocity: { x: data.velX, y: data.velY, z: data.velZ },
      color: bColor,
      damage: data.damage,
      isRocket,
      isPlasma,
      isPlayerGrenade,
      byPlayer: false, // NOT by the local player
      age: 0,
      maxAge: isPlayerGrenade ? 2.5 : (isRocket ? 3.5 : (isPlasma ? 4.5 : 2.5)),
      bounces: 0,
    };

    loop.projectiles.push(proj);

    // Spawn 3D tracer mesh for the bullet
    let projGeo;
    let projMat;
    if (isPlasma) {
      projGeo = new THREE.SphereGeometry(0.35, 8, 8);
      projMat = new THREE.MeshBasicMaterial({
        color: bColor,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
    } else if (isRocket) {
      projGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.7, 8);
      projMat = new THREE.MeshBasicMaterial({
        color: bColor,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
    } else if (isPlayerGrenade) {
      // Grenade physics bullet
      projGeo = new THREE.DodecahedronGeometry(0.24);
      projMat = new THREE.MeshStandardMaterial({
        color: 0x2e5c1e, // military olive drab
        roughness: 0.7,
        metalness: 0.85
      });
    } else {
      projGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6);
      projMat = new THREE.MeshBasicMaterial({
        color: bColor,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      });
    }

    const projMesh = new THREE.Mesh(projGeo, projMat);
    projMesh.position.set(data.startX, data.startY, data.startZ);
    projMesh.castShadow = !isPlasma;

    if (isPlayerGrenade) {
      projMesh.rotation.set(Math.random(), Math.random(), Math.random());
    } else {
      const dir = new THREE.Vector3(data.velX, data.velY, data.velZ).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
      projMesh.setRotationFromQuaternion(q);
    }

    scene.add(projMesh);
    meshesRef.current.projectiles[data.projId] = projMesh;
  };

  const connectMultiplayer = () => {
    disconnectMultiplayer();

    try {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}`;
      
      console.log("[Multiplayer] Opening WebSocket connection to:", wsUrl);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("[Multiplayer] WebSocket connected successfully!");
        setMultiplayerConnected(true);
        
        // Persist local preferences
        localStorage.setItem("mp_playerName", playerName);
        localStorage.setItem("mp_playerColor", playerColor);
        localStorage.setItem("mp_roomId", activeRoomId);

        // Send initial join packet
        const localPlayer = gameLoopRef.current?.player;
        ws.send(JSON.stringify({
          type: "join",
          name: playerName,
          color: playerColor,
          roomId: activeRoomId,
          position: localPlayer?.position || { x: 0, y: 1.5, z: 20 },
          rotationY: localPlayer?.rotationY || Math.PI,
          health: localPlayer?.health || 100
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const scene = sceneRef.current;
          if (!scene) return;

          switch (data.type) {
            case "init": {
              myPlayerIdRef.current = data.playerId;
              
              // Spatially populate all existing active room lobbies
              data.players.forEach((p: any) => {
                if (p.id !== myPlayerIdRef.current) {
                  remotePlayersRef.current[p.id] = p;
                  if (!remotePlayerMeshesRef.current[p.id]) {
                    const colorVal = parseInt(p.color.replace("#", "0x")) || 0xa2d2ff;
                    const charMesh = createCharacterMeshInstance(p.id, colorVal, false);
                    remotePlayerMeshesRef.current[p.id] = charMesh;
                  }
                }
              });
              
              setOnlinePlayersList(Array.from(Object.values(remotePlayersRef.current)));
              break;
            }

            case "player_joined": {
              const p = data.player;
              if (p.id !== myPlayerIdRef.current) {
                remotePlayersRef.current[p.id] = p;
                if (!remotePlayerMeshesRef.current[p.id]) {
                  const colorVal = parseInt(p.color.replace("#", "0x")) || 0xa2d2ff;
                  const charMesh = createCharacterMeshInstance(p.id, colorVal, false);
                  remotePlayerMeshesRef.current[p.id] = charMesh;
                }
                setOnlinePlayersList(Array.from(Object.values(remotePlayersRef.current)));
                
                // Print stylish chat system connection log
                setChatMessages((prev) => [
                  ...prev,
                  {
                    id: Math.random().toString(),
                    sender: "SYSTEM",
                    text: `${p.name} joined the sandbox arena!`,
                    color: "#00ffcc"
                  }
                ].slice(-50));
              }
              break;
            }

            case "player_left": {
              const rpId = data.playerId;
              const meshesObj = remotePlayerMeshesRef.current[rpId];
              if (meshesObj && meshesObj.container) {
                scene.remove(meshesObj.container);
              }
              
              const leavingPlayer = remotePlayersRef.current[rpId];
              const pName = leavingPlayer ? leavingPlayer.name : "A player";

              delete remotePlayerMeshesRef.current[rpId];
              delete remotePlayersRef.current[rpId];
              setOnlinePlayersList(Array.from(Object.values(remotePlayersRef.current)));

              setChatMessages((prev) => [
                ...prev,
                {
                  id: Math.random().toString(),
                  sender: "SYSTEM",
                  text: `${pName} left the sandbox.`,
                  color: "#ffaa00"
                }
              ].slice(-50));
              break;
            }

            case "player_updated": {
              const p = data.player;
              if (p.id !== myPlayerIdRef.current) {
                const existing = remotePlayersRef.current[p.id];
                
                if (existing) {
                  // check if transition into ragdoll
                  if (p.isRagdoll && !existing.isRagdoll) {
                    p.ragdollParticles = []; // clear to let it initialize
                    initializeRagdollNodes(p);
                  } else if (!p.isRagdoll && existing.isRagdoll) {
                    p.ragdollParticles = [];
                  }
                  
                  // Preserve ragdollParticles if they exist
                  if (p.isRagdoll && existing.ragdollParticles && existing.ragdollParticles.length > 0) {
                    p.ragdollParticles = existing.ragdollParticles;
                  }
                  
                  remotePlayersRef.current[p.id] = { ...existing, ...p };
                } else {
                  remotePlayersRef.current[p.id] = p;
                }
              }
              break;
            }

            case "player_shot": {
              if (data.playerId !== myPlayerIdRef.current) {
                spawnRemoteProjectile(data);
              }
              break;
            }

            case "player_damaged": {
              const targetId = data.playerId;
              const localPlayer = gameLoopRef.current?.player;
              
              if (targetId === myPlayerIdRef.current && localPlayer) {
                // Apply visual red flash and subtract local health
                if (!sandboxImmortalityRef.current) {
                  localPlayer.health = Math.max(0, localPlayer.health - data.damage);
                }
                
                spawnFloatingDamageText(localPlayer.position, data.damage);
                addCameraShake(0.85);
                
                // Trigger damage flash
                localPlayer.damageFlashTimer = 0.35;
                
                // Ragdoll collapse!
                if (localPlayer.health <= 0 || data.damage >= 40) {
                  localPlayer.isRagdoll = true;
                  initializeRagdollNodes(localPlayer);
                  localPlayer.ragdollRecoverTimer = data.isExplosion ? 3.3 : 2.0;
                  sfx.playRagdollCrash();
                } else {
                  sfx.playPunch();
                }

                // If hit by explosion, apply kinetic blast vector
                if (data.isExplosion && data.position && localPlayer.ragdollParticles) {
                  const dX = localPlayer.position.x - data.position.x;
                  const dZ = localPlayer.position.z - data.position.z;
                  const dist = Math.hypot(dX, dZ) || 0.1;
                  const normX = dX / dist;
                  const normZ = dZ / dist;
                  const pushForce = 45.0;
                  localPlayer.ragdollParticles.forEach((prp) => {
                    prp.velocity.x += normX * pushForce + (Math.random() - 0.5) * 5;
                    prp.velocity.y += 18.0 + Math.random() * 5;
                    prp.velocity.z += normZ * pushForce + (Math.random() - 0.5) * 5;
                  });
                }
              } else {
                // Someone else got hit, update client-side tracking state
                const rp = remotePlayersRef.current[targetId];
                if (rp) {
                  rp.health = Math.max(0, rp.health - data.damage);
                  rp.damageFlashTimer = 0.35;
                  spawnFloatingDamageText(rp.position, data.damage);
                  
                  if (rp.health <= 0 || data.damage >= 40) {
                    rp.isRagdoll = true;
                    if (!rp.ragdollParticles || rp.ragdollParticles.length === 0) {
                      initializeRagdollNodes(rp);
                    }
                  }
                }
              }
              break;
            }

            case "chat_message": {
              setChatMessages((prev) => [
                ...prev,
                {
                  id: Math.random().toString(),
                  sender: data.name,
                  text: data.text,
                  color: data.color
                }
              ].slice(-50));
              break;
            }

            default:
              break;
          }
        } catch (err) {
          console.error("[Multiplayer] Message parsing error:", err);
        }
      };

      ws.onclose = () => {
        console.log("[Multiplayer] WebSocket closed.");
        setMultiplayerConnected(false);
      };

      ws.onerror = (err) => {
        console.error("[Multiplayer] WebSocket error observed:", err);
        setMultiplayerConnected(false);
      };

    } catch (err) {
      console.error("[Multiplayer] Server link setup failed:", err);
    }
  };

  const sendChatMessage = (text: string) => {
    if (!text.trim()) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: "chat",
        name: playerName,
        text: text,
        color: playerColor
      }));
    } else {
      // Local chat fallback when offline
      setChatMessages((prev) => [
        ...prev,
        {
          id: Math.random().toString(),
          sender: playerName,
          text: text,
          color: playerColor
        }
      ].slice(-50));
    }
  };

  // Spawn visual elements and levels
  const setupThreeScene = () => {
    if (!mountRef.current) return;

    // Create scene
    const scene = new THREE.Scene();
    // Sky blue to purple gradient-mimic background matching CrazyGames
    scene.background = new THREE.Color(0x131520);
    scene.fog = new THREE.FogExp2(0x131520, 0.015);
    sceneRef.current = scene;

    // Create camera
    const camera = new THREE.PerspectiveCamera(
      60,
      mountRef.current.clientWidth / mountRef.current.clientHeight,
      0.1,
      1000
    );
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Clear out old children
    mountRef.current.innerHTML = "";
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    ambientLight.name = "AmbientLight";
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffeeba, 1.2);
    dirLight.name = "DirLight";
    dirLight.position.set(25, 40, 20);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 150;
    const d = 40;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // Warm accent light
    const pointLight = new THREE.PointLight(0xff00ff, 1.5, 50);
    pointLight.position.set(0, 5, 0);
    scene.add(pointLight);

    // Build Environment Map Grid (Floor & Platforms)
    createArenaEnvironment(scene);

    // Spawn cyber doors and lockers/closets
    spawnInteractables(scene);

    // Create Particles source
    setupParticles(scene);

    // BUILD ADVANCED AIM HELPER INDICATORS
    const aimGroup = new THREE.Group();
    aimGroup.name = "TrajectoryHelperGroup";
    scene.add(aimGroup);

    const dots: THREE.Mesh[] = [];
    const dotGeo = new THREE.SphereGeometry(0.12, 8, 8);

    for (let i = 0; i < 28; i++) {
      const dotMat = new THREE.MeshStandardMaterial({
        color: 0x00ffcc,
        emissive: 0x00ffcc,
        emissiveIntensity: 2.2,
        roughness: 0.1,
        transparent: true,
        opacity: 0.85,
      });
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.visible = false;
      aimGroup.add(dot);
      dots.push(dot);
    }

    // Advanced 3D targeting reticle flat on the floor level
    const ringGeo = new THREE.TorusGeometry(1.05, 0.08, 8, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x00ffcc,
      emissive: 0x00ffcc,
      emissiveIntensity: 2.5,
      roughness: 0.1,
      transparent: true,
      opacity: 0.9,
    });
    const targetRing = new THREE.Mesh(ringGeo, ringMat);
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.visible = false;
    aimGroup.add(targetRing);

    aimHelperRef.current = {
      group: aimGroup,
      dots,
      targetRing,
    };
  };

  const setupParticles = (scene: THREE.Scene) => {
    const maxParticles = 800;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(maxParticles * 3);
    const colors = new Float32Array(maxParticles * 3);
    const velocities: THREE.Vector3[] = [];

    for (let i = 0; i < maxParticles; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = -100;
      positions[i * 3 + 2] = 0;

      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = 0.6;
      colors[i * 3 + 2] = 0.2;

      velocities.push(new THREE.Vector3(0, 0, 0));
    }

    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    
    // Create ultra energetic additive particle points visualizer
    const pMat = new THREE.PointsMaterial({
      vertexColors: true,
      size: 0.48,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.Points(geometry, pMat);
    scene.add(mesh);

    particlesRef.current = {
      mesh,
      geometry,
      positions,
      velocities,
      colors,
      activeCount: 0,
    };
  };

  const spawnParticlesAt = (pos: Vector3D, colorHex: number = 0xffaa44, count: number = 10, speedMul: number = 1) => {
    const pSystem = particlesRef.current;
    if (!pSystem) return;

    const maxParticles = 800;
    const posArray = pSystem.geometry.attributes.position.array as Float32Array;
    const colArray = pSystem.geometry.attributes.color.array as Float32Array;
    
    const r = ((colorHex >> 16) & 255) / 255;
    const g = ((colorHex >> 8) & 255) / 255;
    const b = (colorHex & 255) / 255;

    let index = pSystem.activeCount;

    for (let i = 0; i < count; i++) {
      const pIdx = (index + i) % maxParticles;
      const idx = pIdx * 3;
      
      posArray[idx] = pos.x + (Math.random() - 0.5) * 0.5;
      posArray[idx + 1] = pos.y + (Math.random() - 0.5) * 0.5;
      posArray[idx + 2] = pos.z + (Math.random() - 0.5) * 0.5;

      colArray[idx] = r;
      colArray[idx + 1] = g;
      colArray[idx + 2] = b;

      pSystem.velocities[pIdx].set(
        (Math.random() - 0.5) * 6 * speedMul,
        (Math.random() * 0.8 + 0.4) * 8 * speedMul,
        (Math.random() - 0.5) * 6 * speedMul
      );
    }
    pSystem.activeCount = (pSystem.activeCount + count) % maxParticles;
    pSystem.geometry.attributes.position.needsUpdate = true;
    pSystem.geometry.attributes.color.needsUpdate = true;
  };

  const updateParticles = (dt: number) => {
    const pSystem = particlesRef.current;
    if (!pSystem) return;

    const maxParticles = 800;
    const posArray = pSystem.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < maxParticles; i++) {
      const idx = i * 3;
      if (posArray[idx + 1] < -50) continue; // inactive

      // Dynamic path translation
      posArray[idx] += pSystem.velocities[i].x * dt;
      posArray[idx + 1] += pSystem.velocities[i].y * dt;
      posArray[idx + 2] += pSystem.velocities[i].z * dt;

      // Friction & Gravity drops
      pSystem.velocities[i].x *= 0.98;
      pSystem.velocities[i].y -= 12.5 * dt;
      pSystem.velocities[i].z *= 0.98;

      // Reset bottom clipping bounds
      if (posArray[idx + 1] < 0.05) {
        posArray[idx + 1] = -100;
      }
    }
    pSystem.geometry.attributes.position.needsUpdate = true;
  };

  const createArenaEnvironment = (scene: THREE.Scene) => {
    // Canvas procedural high-tech textures
    const createFloorTexture = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Dark futuristic gradient
      const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 360);
      grad.addColorStop(0, "#190d30");
      grad.addColorStop(1, "#06030c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Gridlines
      ctx.strokeStyle = "#5a189a";
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.45;
      const step = 32;
      for (let x = 0; x <= 512; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, x);
        ctx.lineTo(512, x);
        ctx.stroke();
      }

      // Cyber circuits
      ctx.strokeStyle = "#9d4edd";
      ctx.lineWidth = 1.0;
      ctx.globalAlpha = 0.25;
      for (let i = 0; i < 4; i++) {
        const cx = Math.random() * 512;
        const cy = Math.random() * 512;
        ctx.beginPath();
        for (let s = 0; s <= 6; s++) {
          const angle = (s * Math.PI) / 3;
          const hx = cx + Math.cos(angle) * 80;
          const hy = cy + Math.sin(angle) * 80;
          if (s === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
      }

      ctx.fillStyle = "#ff007f";
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 20; i++) {
        ctx.beginPath();
        ctx.arc(Math.random() * 512, Math.random() * 512, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(16, 16);
      return tex;
    };

    const createBoxTexture = (hexColorStr: string, accentHex: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.fillStyle = hexColorStr;
      ctx.fillRect(0, 0, 256, 256);

      // Diagonal safety hazard stripes
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.35;
      const stripeWidth = 16;
      for (let i = -256; i < 512; i += stripeWidth * 2) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + stripeWidth, 0);
        ctx.lineTo(i + stripeWidth - 256, 256);
        ctx.lineTo(i - 256, 256);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.7;
      const rivetPoints = [
        [10, 10], [246, 10], [10, 246], [246, 246],
        [128, 10], [10, 128], [246, 128], [128, 246]
      ];
      rivetPoints.forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.85;
      ctx.strokeRect(0, 0, 256, 256);

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };

    const createBuildingTexture = (baseHexColor: string, windowHexColor: string, neonHexColor: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Dark metallic structural base
      ctx.fillStyle = baseHexColor;
      ctx.fillRect(0, 0, 512, 512);

      // Cyber panelling
      ctx.strokeStyle = "#12101e";
      ctx.lineWidth = 4;
      for (let y = 0; y < 512; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      for (let x = 0; x < 512; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }

      // Vertical neon channels
      ctx.strokeStyle = neonHexColor;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55;
      for (let x = 32; x < 512; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }

      // High-contrast glowing windows
      ctx.fillStyle = windowHexColor;
      for (let y = 12; y < 512; y += 32) {
        for (let x = 12; x < 512; x += 24) {
          // Avoid drawing on neon channels
          if (Math.abs(x - 32) < 16 || Math.abs(x - 160) < 16 || Math.abs(x - 288) < 16 || Math.abs(x - 416) < 16) continue;

          // Randomized on/off state for window lights
          if (Math.random() > 0.22) {
            ctx.globalAlpha = 0.3 + Math.random() * 0.7;
            ctx.fillRect(x, y, 10, 14);
          }
        }
      }

      // Ambient scanline overlay
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.05;
      for (let y = 0; y < 512; y += 4) {
        ctx.fillRect(0, y, 512, 1);
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };

    const createHighwayTexture = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Dark asphalt
      ctx.fillStyle = "#16161c";
      ctx.fillRect(0, 0, 128, 512);

      // Road shoulder lines
      ctx.fillStyle = "#00f0ff";
      ctx.globalAlpha = 0.85;
      ctx.fillRect(4, 0, 3, 512); // Left cyan lane line
      ctx.fillRect(121, 0, 3, 512); // Right cyan lane line

      // Center double dotted yellow lane dividers
      ctx.fillStyle = "#ffaa00";
      ctx.globalAlpha = 0.95;
      for (let y = 16; y < 512; y += 64) {
        ctx.fillRect(61, y, 2, 24);
        ctx.fillRect(65, y, 2, 24);
      }

      // Asphalt texture grain noise
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.04;
      for (let i = 0; i < 400; i++) {
        ctx.fillRect(Math.random() * 128, Math.random() * 512, 1.5, 1.5);
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };

    const createContainerTexture = (baseHexColor: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Base coat
      ctx.fillStyle = baseHexColor;
      ctx.fillRect(0, 0, 256, 256);

      // Corrugated vertical siding lines (creates real metal container depth!)
      ctx.fillStyle = "#000000";
      for (let x = 8; x < 256; x += 16) {
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x, 0, 4, 256);
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 0.15;
        ctx.fillRect(x + 4, 0, 4, 256);
        ctx.fillStyle = "#000000";
      }

      // Add caution stripe borders
      ctx.fillStyle = "#ffaa00";
      ctx.globalAlpha = 0.75;
      ctx.fillRect(0, 0, 256, 12);
      ctx.fillRect(0, 244, 256, 12);

      ctx.fillStyle = "#111111";
      ctx.globalAlpha = 0.85;
      const stripeW = 8;
      for (let x = -20; x < 256; x += stripeW * 2) {
        // Top caution stripes
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + stripeW, 0);
        ctx.lineTo(x + stripeW - 12, 12);
        ctx.lineTo(x - 12, 12);
        ctx.closePath();
        ctx.fill();

        // Bottom caution stripes
        ctx.beginPath();
        ctx.moveTo(x, 244);
        ctx.lineTo(x + stripeW, 244);
        ctx.lineTo(x + stripeW - 12, 256);
        ctx.lineTo(x - 12, 256);
        ctx.closePath();
        ctx.fill();
      }

      // Industrial stencil label text / warning sign
      ctx.fillStyle = "#ffffff";
      ctx.globalAlpha = 0.8;
      ctx.font = "bold 14px monospace";
      ctx.fillText("HAZARD - DANGER", 20, 60);
      ctx.fillText("CARGO BOX #9042", 20, 80);

      // Warning hazard triangle icon
      ctx.fillStyle = "#ffaa00";
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(180, 160);
      ctx.lineTo(210, 210);
      ctx.lineTo(150, 210);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#111111";
      ctx.beginPath();
      ctx.arc(180, 195, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(179, 180, 2, 11);

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };

    const createHologramTexture = (neonHexColor: string, labelText: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Dark semi-transparent background
      ctx.fillStyle = "#050110";
      ctx.fillRect(0, 0, 512, 256);

      // Fine cyber grid
      ctx.strokeStyle = neonHexColor;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.25;
      for (let y = 0; y < 256; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      for (let x = 0; x < 512; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }

      // Glowing framing border
      ctx.strokeStyle = neonHexColor;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.85;
      ctx.strokeRect(10, 10, 492, 236);

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.95;
      ctx.strokeRect(15, 15, 482, 226);

      // Draw futuristic text label
      ctx.fillStyle = neonHexColor;
      ctx.font = "black 38px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.globalAlpha = 0.95;
      ctx.fillText(labelText, 256, 128);

      // Double-layered highlight text
      ctx.fillStyle = "#ffffff";
      ctx.fillText(labelText, 254, 126);

      // Cyber circuit dots in corners
      ctx.fillStyle = neonHexColor;
      ctx.globalAlpha = 0.9;
      const cornerDots = [[25, 25], [487, 25], [25, 231], [487, 231]];
      cornerDots.forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.fill();
      });

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    };

    // 1. Grid Ground (expanded from 160 to 240)
    const gridHelper = new THREE.GridHelper(240, 240, 0x5a189a, 0x240046);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    // Floor Mesh with nice specular lights and cybernetic textures
    const floorGeo = new THREE.BoxGeometry(240, 2, 240);
    const floorTexture = createFloorTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      map: floorTexture || null,
      roughness: 0.15,
      metalness: 0.85, // Highly reflective glossy steel
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -1.0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // 2. Energetic Forcefield Enclosures
    const forcefieldMaterial = new THREE.MeshBasicMaterial({
      color: 0x9d4edd,
      wireframe: true,
      transparent: true,
      opacity: 0.08,
    });
    const fieldGeo = new THREE.BoxGeometry(240, 15, 240);
    const fieldMesh = new THREE.Mesh(fieldGeo, forcefieldMaterial);
    fieldMesh.position.y = 7.5;
    scene.add(fieldMesh);

    // 3. Spawning Elevated Obstacles, Ramps, Parkour Spiral Stairs, Bounce Pads, Boost Pads & Spikes!
    const obstacles = [
      // === AVENUES & CENTRAL ROADS ===
      { w: 14, h: 0.05, d: 240, x: 0, y: 0.025, z: 0, color: 0x111116, type: "highway", neonColor: 0x00ffff, noCollision: true }, // Main North-South Cyber Avenue
      { w: 240, h: 0.05, d: 14, x: 0, y: 0.025, z: 0, color: 0x111116, type: "highway", neonColor: 0xffaa00, noCollision: true }, // Main East-West Cyber Avenue

      // === QUADRANT SW (x < 0, z < 0) - Industrial Container Ward ===
      { w: 14, h: 26, d: 14, x: -38, y: 13, z: -38, color: 0x07050d, type: "building", neonColor: 0xff007f },
      // Stacks of physical shipping containers
      { w: 4, h: 3, d: 8, x: -16, y: 1.5, z: -18, containerColor: 0xcc0033, type: "container" }, // red container
      { w: 4, h: 3, d: 8, x: -16, y: 1.5, z: -26, containerColor: 0x0066cc, type: "container" }, // blue container
      { w: 4, h: 3, d: 8, x: -16, y: 4.5, z: -22, containerColor: 0x00aa55, type: "container" }, // green container (stacked)
      { w: 4, h: 3, d: 8, x: -24, y: 1.5, z: -22, containerColor: 0xaa7700, type: "container" }, // orange container

      // === QUADRANT SE (x > 0, z < 0) - High-Tech Executive Block ===
      { w: 12, h: 32, d: 12, x: 42, y: 16, z: -42, color: 0x05040a, type: "building", neonColor: 0x00f5d4 },
      // Holographic advertising billboard mounted high
      { w: 12, h: 6, d: 0.5, x: 42, y: 35, z: -42, color: 0x00f5d4, type: "hologram", label: "AI REALITY" },

      // === QUADRANT NW (x < 0, z > 0) - Helipad & Residential Tower ===
      { w: 16, h: 18, d: 16, x: -40, y: 9, z: 40, color: 0x06050b, type: "building", neonColor: 0x9b5de5 },
      // Walkways connecting rooftops or levels
      { w: 5, h: 0.8, d: 24, x: -38, y: 18.4, z: 12, color: 0x1c1a24, type: "bridge" }, // residential connector bridge
      { w: 12, h: 5, d: 0.5, x: -40, y: 22, z: 40, color: 0x9b5de5, type: "hologram", label: "NEO-CITY SYSTEMS" },

      // === QUADRANT NE (x > 0, z > 0) - Power Plant & Vent Roofs ===
      { w: 12, h: 22, d: 12, x: 38, y: 11, z: 38, color: 0x07040c, type: "building", neonColor: 0xffaa00 },
      // Elevated ventilation fan launch pads
      { w: 4.0, h: 0.4, d: 4.0, x: 38, y: 22.2, z: 38, color: 0x39ff14, type: "bounce", power: 23.5 },

      // === CENTRAL PLAZA & MONUMENT (The arena focal point) ===
      { w: 10, h: 3, d: 10, x: 0, y: 1.5, z: 0, color: 0x12101f, type: "standard" }, // central concrete base
      { w: 6, h: 10, d: 6, x: 0, y: 8.0, z: 0, color: 0x110826, type: "building", neonColor: 0x9d4edd }, // core plasma reactor
      { w: 4, h: 0.6, d: 4, x: 0, y: 13.3, z: 0, color: 0x00f5d4, type: "standard" }, // pinnacle cap

      // === STREET LAMPOSTS (Visual details) ===
      { w: 0.4, h: 6.0, d: 0.4, x: -8, y: 3.0, z: -8, color: 0x333344, type: "streetlamp", neonColor: 0x00ffff, noCollision: true },
      { w: 0.4, h: 6.0, d: 0.4, x: 8, y: 3.0, z: 8, color: 0x333344, type: "streetlamp", neonColor: 0xffaa00, noCollision: true },
      { w: 0.4, h: 6.0, d: 0.4, x: -8, y: 3.0, z: 8, color: 0x333344, type: "streetlamp", neonColor: 0x00ffaa, noCollision: true },
      { w: 0.4, h: 6.0, d: 0.4, x: 8, y: 3.0, z: -8, color: 0x333344, type: "streetlamp", neonColor: 0xff00aa, noCollision: true },

      // === PARKOUR CLIMBS & STEPS (Leading to rooftops!) ===
      // Spiral staircase around central reactor
      { w: 1.8, h: 1.0, d: 1.8, x: 4.5, y: 5.5, z: 2.0, color: 0xe0aaff, type: "standard" },
      { w: 1.8, h: 1.0, d: 1.8, x: 4.5, y: 6.5, z: -2.0, color: 0xe0aaff, type: "standard" },
      { w: 1.8, h: 1.0, d: 1.8, x: 2.0, y: 7.5, z: -4.5, color: 0xe0aaff, type: "standard" },
      { w: 1.8, h: 1.0, d: 1.8, x: -2.0, y: 8.5, z: -4.5, color: 0xe0aaff, type: "standard" },

      // Steps winding up to the NE skyscraper
      { w: 3.0, h: 0.8, d: 2.0, x: 28, y: 0.4, z: 32, color: 0x5a189a, type: "standard" },
      { w: 3.0, h: 1.6, d: 2.0, x: 28, y: 0.8, z: 35, color: 0x5a189a, type: "standard" },
      { w: 3.0, h: 2.4, d: 2.0, x: 28, y: 1.2, z: 38, color: 0x5a189a, type: "standard" },

      // === INTERACTIVE HAZARDS & PADS ===
      // Launch pads at central intersection corners
      { w: 4.0, h: 0.4, d: 4.0, x: -12, y: 0.2, z: 12, color: 0x39ff14, type: "bounce", power: 19.5 },
      { w: 4.0, h: 0.4, d: 4.0, x: 12, y: 0.2, z: -12, color: 0x39ff14, type: "bounce", power: 19.5 },

      // Speed boost lanes on perimeter highway segments
      { w: 3.5, h: 0.2, d: 5.5, x: -15, y: 0.1, z: -45, color: 0xffaa00, type: "boost", boostDir: { x: 0, y: 0, z: -1 } },
      { w: 3.5, h: 0.2, d: 5.5, x: 15, y: 0.1, z: 45, color: 0xffaa00, type: "boost", boostDir: { x: 0, y: 0, z: 1 } },

      // NEW HIGH-POWER OUTER ZONE TRIGGER PADS (EXPANDED MAP AREA)
      { w: 5.0, h: 0.4, d: 5.0, x: -80, y: 0.2, z: 80, color: 0x00ffcc, type: "bounce", power: 25.0 }, // NW outer high launch pad
      { w: 5.0, h: 0.4, d: 5.0, x: 80, y: 0.2, z: -80, color: 0x00ffcc, type: "bounce", power: 25.0 }, // SE outer high launch pad
      { w: 4.5, h: 0.2, d: 7.0, x: -85, y: 0.1, z: -85, color: 0xff00ff, type: "boost", boostDir: { x: 1, y: 0.3, z: 1 } }, // SW outer launch boost pad
      { w: 4.5, h: 0.2, d: 7.0, x: 85, y: 0.1, z: 85, color: 0xff00ff, type: "boost", boostDir: { x: -1, y: 0.3, z: -1 } }, // NE outer launch boost pad

      // Danger Sewer Spike fields (Red hazard zones)
      { w: 12, h: 0.6, d: 12, x: -28, y: 0.3, z: 0, color: 0xff0044, type: "spike" },
      { w: 12, h: 0.6, d: 12, x: 28, y: 0.3, z: 0, color: 0xff0044, type: "spike" },

      // Concrete street barricades (Tactical cover in alleys)
      { w: 8, h: 2.5, d: 2, x: -12, y: 1.25, z: 25, color: 0x5a189a, type: "standard" },
      { w: 2, h: 2.5, d: 8, x: 12, y: 1.25, z: -25, color: 0x5a189a, type: "standard" },
    ];

    staticObstaclesRef.current = obstacles;

    // Ensure we clean up any previous hazard meshes before creating new ones (prevents level wave leaks)
    if (hazardsRef.current) {
      hazardsRef.current.forEach((haz) => {
        scene.remove(haz.meshGroup);
        // Explicitly dispose of children geometries and materials
        haz.meshGroup.traverse((child: any) => {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach((mat: any) => mat.dispose());
            } else {
              child.material.dispose();
            }
          }
        });
      });
      hazardsRef.current = [];
    }

    obstacles.forEach((obs) => {
      let mainMesh: THREE.Object3D;

      if (obs.type === "bounce") {
        // Trampoline / Bounce pad 3D model representation
        const group = new THREE.Group();
        
        // Dark metallic outer frame
        const frameGeo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        const frameMat = new THREE.MeshStandardMaterial({
          color: 0x1a1a24,
          roughness: 0.5,
          metalness: 0.95
        });
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.castShadow = true;
        frame.receiveShadow = true;
        group.add(frame);

        // Glowing center pad
        const innerGeo = new THREE.BoxGeometry(obs.w - 0.6, 0.1, obs.d - 0.6);
        const innerMat = new THREE.MeshStandardMaterial({
          color: 0x39ff14,
          emissive: 0x00ff00,
          emissiveIntensity: 2.2,
          roughness: 0.1,
          metalness: 0.3
        });
        const innerPad = new THREE.Mesh(innerGeo, innerMat);
        innerPad.position.y = obs.h / 2 + 0.05;
        innerPad.castShadow = true;
        group.add(innerPad);

        // Sub-grid lines for decoration
        const trimGeo = new THREE.BoxGeometry(obs.w - 0.2, 0.05, 0.15);
        const trimMat = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
        const trimX1 = new THREE.Mesh(trimGeo, trimMat);
        trimX1.position.set(0, obs.h / 2 + 0.03, (obs.d - 0.4) / 2);
        const trimX2 = trimX1.clone();
        trimX2.position.z = -(obs.d - 0.4) / 2;
        group.add(trimX1);
        group.add(trimX2);

        group.position.set(obs.x, obs.y, obs.z);
        scene.add(group);
        mainMesh = group;

      } else if (obs.type === "boost") {
        // Speed Boost Pad 3D Model with neon yellow arrows
        const group = new THREE.Group();

        const baseGeo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        const baseMat = new THREE.MeshStandardMaterial({
          color: 0x222222,
          roughness: 0.6,
          metalness: 0.8
        });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);

        // Bright yellow chevron panel
        const arrowGeo = new THREE.BoxGeometry(obs.w - 0.6, 0.06, obs.d - 0.6);
        const arrowMat = new THREE.MeshStandardMaterial({
          color: 0xffdd00,
          emissive: 0xff7700,
          emissiveIntensity: 3.5,
          roughness: 0.1,
          metalness: 0.5
        });
        const arrowPanel = new THREE.Mesh(arrowGeo, arrowMat);
        arrowPanel.position.y = obs.h / 2 + 0.04;
        group.add(arrowPanel);

        // Arrows chevron pattern elements
        const wing1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, obs.d * 0.4), new THREE.MeshBasicMaterial({ color: 0xffdd00 }));
        wing1.rotation.y = Math.PI / 4;
        wing1.position.set(-obs.w * 0.15, obs.h / 2 + 0.06, 0);
        group.add(wing1);

        const wing2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, obs.d * 0.4), new THREE.MeshBasicMaterial({ color: 0xffdd00 }));
        wing2.rotation.y = -Math.PI / 4;
        wing2.position.set(obs.w * 0.15, obs.h / 2 + 0.06, 0);
        group.add(wing2);

        // Re-align group towards boost direction!
        if (obs.boostDir) {
          const dirAngle = Math.atan2(obs.boostDir.x, obs.boostDir.z);
          group.rotation.y = dirAngle;
        }

        group.position.set(obs.x, obs.y, obs.z);
        scene.add(group);
        mainMesh = group;

      } else if (obs.type === "spike") {
        // Danger Spike Bed with dozens of conical stainless steel red needles
        const group = new THREE.Group();

        // Rusty/Grated metal box base
        const baseGeo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        const baseMat = new THREE.MeshStandardMaterial({
          color: 0x1a1a20,
          roughness: 0.85,
          metalness: 0.9,
        });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.castShadow = true;
        base.receiveShadow = true;
        group.add(base);

        // Spike cones grid arrangement (fluidly styled!)
        const countX = Math.max(3, Math.round(obs.w / 2.0));
        const countZ = Math.max(3, Math.round(obs.d / 2.0));
        
        for (let sx = 0; sx < countX; sx++) {
          for (let sz = 0; sz < countZ; sz++) {
            // Distribute across bed with buffer margins
            const px = -obs.w/2 + 0.8 + sx * ((obs.w - 1.6) / Math.max(1, countX - 1));
            const pz = -obs.d/2 + 0.8 + sz * ((obs.d - 1.6) / Math.max(1, countZ - 1));

            // Sharp metallic cone
            const spikeGeo = new THREE.ConeGeometry(0.18, 0.75, 5);
            const spikeMat = new THREE.MeshStandardMaterial({
              color: 0xff0033,
              emissive: 0x7a0010,
              emissiveIntensity: 1.6,
              roughness: 0.15,
              metalness: 0.95
            });
            const spike = new THREE.Mesh(spikeGeo, spikeMat);
            spike.position.set(px, obs.h / 2 + 0.375, pz);
            spike.castShadow = true;
            spike.receiveShadow = true;
            group.add(spike);
          }
        }

        group.position.set(obs.x, obs.y, obs.z);
        scene.add(group);
        mainMesh = group;

      } else if (obs.type === "building") {
        // High tech skyscraper with glowing window lights and decorative neon roof trims!
        const group = new THREE.Group();

        const geo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        const colStr = "#" + (obs.color || 0x07050d).toString(16).padStart(6, '0');
        const neonColStr = "#" + (obs.neonColor || 0xff00ff).toString(16).padStart(6, '0');
        const bTex = createBuildingTexture(colStr, "#ffea00", neonColStr);
        if (bTex) {
          bTex.repeat.set(Math.max(1, Math.round(obs.w / 6)), Math.max(1, Math.round(obs.h / 6)));
        }

        const mat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: bTex,
          roughness: 0.15,
          metalness: 0.9,
        });
        const buildingMesh = new THREE.Mesh(geo, mat);
        buildingMesh.castShadow = true;
        buildingMesh.receiveShadow = true;
        group.add(buildingMesh);

        // Add a glowing roof frame
        const trimW = obs.w + 0.1;
        const trimD = obs.d + 0.1;
        const trimGeo = new THREE.BoxGeometry(trimW, 0.4, trimD);
        const trimMat = new THREE.MeshStandardMaterial({
          color: obs.neonColor || 0xff00ff,
          emissive: obs.neonColor || 0xff00ff,
          emissiveIntensity: 2.8,
          roughness: 0.2,
          metalness: 0.5,
        });
        const roofTrim = new THREE.Mesh(trimGeo, trimMat);
        roofTrim.position.y = obs.h / 2;
        group.add(roofTrim);

        // Add a warning strobe light on top
        const strobeGeo = new THREE.SphereGeometry(0.2, 8, 8);
        const strobeMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        const strobe = new THREE.Mesh(strobeGeo, strobeMat);
        strobe.position.set(0, obs.h / 2 + 0.5, 0);
        group.add(strobe);

        group.position.set(obs.x, obs.y, obs.z);
        scene.add(group);
        mainMesh = group;

      } else if (obs.type === "highway") {
        // High-tech black asphalt road marking on floor level
        const geo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        const hTex = createHighwayTexture();
        if (hTex) {
          hTex.repeat.set(Math.max(1, Math.round(obs.w / 12)), Math.max(1, Math.round(obs.d / 12)));
        }
        const mat = new THREE.MeshStandardMaterial({
          color: 0x999999,
          map: hTex,
          roughness: 0.55,
          metalness: 0.2,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(obs.x, obs.y, obs.z);
        mesh.receiveShadow = true;
        scene.add(mesh);
        mainMesh = mesh;

      } else if (obs.type === "container") {
        // Textured cargo container with caution borders and industrial stripes
        const geo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        const cColor = obs.containerColor || 0x0066cc;
        const cColorStr = "#" + cColor.toString(16).padStart(6, '0');
        const cTex = createContainerTexture(cColorStr);
        if (cTex) {
          cTex.repeat.set(Math.max(1, Math.round(obs.w / 4)), Math.max(1, Math.round(obs.d / 4)));
        }
        const mat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: cTex,
          roughness: 0.65,
          metalness: 0.85,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(obs.x, obs.y, obs.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        mainMesh = mesh;

      } else if (obs.type === "hologram") {
        // Glowing semi-transparent advertising billboard
        const group = new THREE.Group();

        const geo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        const holoColor = obs.color || 0x00ffcc;
        const holoColorStr = "#" + holoColor.toString(16).padStart(6, '0');
        const hTex = createHologramTexture(holoColorStr, obs.label || "ADVERTISING");
        const mat = new THREE.MeshBasicMaterial({
          map: hTex || undefined,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        });
        const board = new THREE.Mesh(geo, mat);
        group.add(board);

        // Thin neon support pillars leading down to floor or building top
        const pillarGeo = new THREE.CylinderGeometry(0.12, 0.12, 10);
        const pillarMat = new THREE.MeshStandardMaterial({
          color: 0x222233,
          roughness: 0.4,
          metalness: 0.9,
        });
        const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
        leftPillar.position.set(-obs.w / 2 + 1, -obs.h / 2 - 5, 0);
        const rightPillar = leftPillar.clone();
        rightPillar.position.x = obs.w / 2 - 1;
        group.add(leftPillar);
        group.add(rightPillar);

        group.position.set(obs.x, obs.y, obs.z);
        scene.add(group);
        mainMesh = group;

      } else if (obs.type === "bridge") {
        // High industrial rusty metal/concrete bridge linking Skyscrapers
        const group = new THREE.Group();

        // Main bridge deck
        const deckGeo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        const colStr = "#" + (obs.color || 0x1c1a24).toString(16).padStart(6, '0');
        const deckTexture = createBoxTexture(colStr, "#333333");
        if (deckTexture) {
          deckTexture.repeat.set(Math.max(1, Math.round(obs.w / 4)), Math.max(1, Math.round(obs.d / 4)));
        }
        const deckMat = new THREE.MeshStandardMaterial({
          color: 0xcccccc,
          map: deckTexture,
          roughness: 0.4,
          metalness: 0.75,
        });
        const deck = new THREE.Mesh(deckGeo, deckMat);
        deck.castShadow = true;
        deck.receiveShadow = true;
        group.add(deck);

        // Neon lines on bridge shoulders for futuristic high contrast look!
        const neonLineGeo = new THREE.BoxGeometry(0.15, 0.2, obs.d);
        const neonLineMat = new THREE.MeshStandardMaterial({
          color: 0x00ffff,
          emissive: 0x00ffff,
          emissiveIntensity: 1.8,
        });
        const leftNeon = new THREE.Mesh(neonLineGeo, neonLineMat);
        leftNeon.position.set(-obs.w / 2 + 0.1, obs.h / 2, 0);
        const rightNeon = leftNeon.clone();
        rightNeon.position.x = obs.w / 2 - 0.1;
        group.add(leftNeon);
        group.add(rightNeon);

        group.position.set(obs.x, obs.y, obs.z);
        scene.add(group);
        mainMesh = group;

      } else if (obs.type === "streetlamp") {
        // High industrial dark lamppost with actual glowing pointlight!
        const group = new THREE.Group();

        // Pole cylinder
        const poleGeo = new THREE.CylinderGeometry(0.12, 0.18, obs.h, 8);
        const poleMat = new THREE.MeshStandardMaterial({
          color: 0x22222a,
          roughness: 0.5,
          metalness: 0.8,
        });
        const pole = new THREE.Mesh(poleGeo, poleMat);
        group.add(pole);

        // Arm reaching horizontal
        const armGeo = new THREE.BoxGeometry(1.6, 0.16, 0.16);
        const arm = new THREE.Mesh(armGeo, poleMat);
        arm.position.set(0.6, obs.h / 2 - 0.2, 0);
        group.add(arm);

        // Glowing light bulb capsule
        const bulbGeo = new THREE.SphereGeometry(0.25, 12, 12);
        const bulbMat = new THREE.MeshStandardMaterial({
          color: obs.neonColor || 0x00ffff,
          emissive: obs.neonColor || 0x00ffff,
          emissiveIntensity: 3.5,
        });
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(1.3, obs.h / 2 - 0.4, 0);
        group.add(bulb);

        // Small point light at the bulb to shine down!
        const lampLight = new THREE.PointLight(obs.neonColor || 0x00ffff, 1.2, 12);
        lampLight.position.set(1.3, obs.h / 2 - 0.5, 0);
        group.add(lampLight);

        group.position.set(obs.x, obs.y, obs.z);
        scene.add(group);
        mainMesh = group;

      } else {
        // Standard geometric platforms or stairs
        const geo = new THREE.BoxGeometry(obs.w, obs.h, obs.d);
        
        const colStr = "#" + (obs.color || 0x7b2cbf).toString(16).padStart(6, '0');
        const obsTexture = createBoxTexture(colStr, "#ffffff");
        if (obsTexture) {
          obsTexture.repeat.set(Math.max(1, Math.round(obs.w / 4)), Math.max(1, Math.round(obs.h / 4)));
        }

        const mat = new THREE.MeshStandardMaterial({
          color: 0xeeeeee,
          map: obsTexture,
          roughness: 0.25,
          metalness: 0.75, // Sleek reflective obstacles
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(obs.x, obs.y, obs.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        mainMesh = mesh;
      }

      // Store a reference to the mesh on the obstacle object for dynamic updates
      (obs as any).mesh = mainMesh;
    });

    // =========================================================================
    // SPAWN NEW ADVANCED HAZARDS (DYNAMIC INTERACTIVE LETHAL LEVEL MECHANICS)
    // =========================================================================

    // 1. Core Laser Grid Zones (Burning Red Laser Sectors in corners of bigger map!)
    const gridLocations = [
      { x: -48, z: -48 },
      { x: 48, z: 48 },
      { x: -48, z: 48 },
      { x: 48, z: -48 },
      { x: -60, z: 0 },
      { x: 60, z: 0 },
      { x: 0, z: -60 },
      { x: 0, z: 60 }
    ];

    gridLocations.forEach((loc, idx) => {
      const group = new THREE.Group();
      group.name = `laser_grid_group_${idx}`;
      group.position.set(loc.x, 0.02, loc.z);

      // Base carbon plate
      const baseGeo = new THREE.BoxGeometry(10, 0.15, 10);
      const baseMat = new THREE.MeshStandardMaterial({
        color: 0x111115,
        roughness: 0.85,
        metalness: 0.4,
      });
      const basePlate = new THREE.Mesh(baseGeo, baseMat);
      basePlate.receiveShadow = true;
      group.add(basePlate);

      // Yellow/Orange glowing warning strip borders
      const borderMat = new THREE.MeshStandardMaterial({
        color: 0xffaa00,
        emissive: 0xff4f00,
        emissiveIntensity: 1.8,
        roughness: 0.1,
      });

      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 10), borderMat);
      leftBar.position.set(-4.82, 0.1, 0);
      group.add(leftBar);

      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 10), borderMat);
      rightBar.position.set(4.82, 0.1, 0);
      group.add(rightBar);

      const frontBar = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 0.35), borderMat);
      frontBar.position.set(0, 0.1, -4.82);
      group.add(frontBar);

      const backBar = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 0.35), borderMat);
      backBar.position.set(0, 0.1, 4.82);
      group.add(backBar);

      // Warning pulsing central grid light
      const warnGeo = new THREE.BoxGeometry(9.4, 0.05, 9.4);
      const warnMat = new THREE.MeshBasicMaterial({
        color: 0xff0044,
        transparent: true,
        opacity: 0.0,
      });
      const warningGridMesh = new THREE.Mesh(warnGeo, warnMat);
      warningGridMesh.position.set(0, 0.08, 0);
      group.add(warningGridMesh);

      // Create laser beam tubes
      const laserBeams: THREE.Mesh[] = [];
      const offsets = [-3.0, 0.0, 3.0];

      offsets.forEach((bx) => {
        offsets.forEach((bz) => {
          const cylinderGeo = new THREE.CylinderGeometry(0.08, 0.08, 12.0, 8);
          const laserMat = new THREE.MeshStandardMaterial({
            color: 0xff0055,
            emissive: 0xff0055,
            emissiveIntensity: 6.5,
            transparent: true,
            opacity: 0.0,
          });
          const beam = new THREE.Mesh(cylinderGeo, laserMat);
          beam.position.set(bx, 6.0, bz);
          beam.visible = false;
          group.add(beam);
          laserBeams.push(beam);
        });
      });

      scene.add(group);

      hazardsRef.current.push({
        id: `laser_grid_${idx}`,
        type: "laser_grid",
        center: { x: loc.x, y: 0.02, z: loc.z },
        meshGroup: group,
        width: 10,
        depth: 10,
        cycleTimer: idx * 4.4, // staggered cycles
        warningGridMesh,
        laserBeams,
      });
    });

    // 2. Kinetic Sweepers (Spinning Neon Slasher Blades)
    const sweeperLocations = [
      { x: -36, z: 18, speed: 2.3, dir: 1 },
      { x: 36, z: -18, speed: 1.9, dir: -1 },
      { x: -18, z: -36, speed: 2.1, dir: -1 },
      { x: 18, z: 36, speed: 2.5, dir: 1 },
      { x: -28, z: -28, speed: 2.0, dir: 1 },
      { x: 28, z: 28, speed: 2.2, dir: -1 },
      { x: -28, z: 28, speed: 2.4, dir: -1 },
      { x: 28, z: -28, speed: 1.8, dir: 1 }
    ];

    sweeperLocations.forEach((loc, idx) => {
      const group = new THREE.Group();
      group.name = `sweeper_group_${idx}`;
      group.position.set(loc.x, 0.0, loc.z);

      // Heavy metal cylinder base
      const baseGeo = new THREE.CylinderGeometry(1.6, 1.9, 0.8, 16);
      const baseMat = new THREE.MeshStandardMaterial({
        color: 0x310066,
        roughness: 0.45,
        metalness: 0.8,
      });
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.position.y = 0.4;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      group.add(baseMesh);

      // Central glowing axle column
      const axleGeo = new THREE.CylinderGeometry(0.55, 0.55, 2.0, 12);
      const axleMat = new THREE.MeshStandardMaterial({
        color: 0x5a189a,
        emissive: 0x7b2cbf,
        emissiveIntensity: 2.2,
      });
      const axleMesh = new THREE.Mesh(axleGeo, axleMat);
      axleMesh.position.y = 1.4;
      group.add(axleMesh);

      // Rotating joints + Horizontal laser sifter blade
      const bladeRotator = new THREE.Group();
      bladeRotator.name = "blade_rotator";
      bladeRotator.position.set(0, 2.3, 0);

      // Solid Joint Hub center
      const jointGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.4, 16);
      const jointMat = new THREE.MeshStandardMaterial({
        color: 0xff3c00,
        emissive: 0xff3c00,
        emissiveIntensity: 1.5,
      });
      const jointMesh = new THREE.Mesh(jointGeo, jointMat);
      bladeRotator.add(jointMesh);

      // Left bar & Right bar as single long dual bar
      const barGeo = new THREE.BoxGeometry(8.5, 0.35, 0.35);
      const barMat = new THREE.MeshStandardMaterial({
        color: 0x00f5d4,
        emissive: 0x00f5d4,
        emissiveIntensity: 4.8,
        roughness: 0.1,
      });
      const barMesh = new THREE.Mesh(barGeo, barMat);
      barMesh.position.set(0, 0, 0); // centered on joint
      bladeRotator.add(barMesh);

      // Neon glowing tip spikes on each end
      const tipGeo = new THREE.SphereGeometry(0.3, 8, 8);
      const tipMat = new THREE.MeshBasicMaterial({ color: 0xff00ff });

      const leftTip = new THREE.Mesh(tipGeo, tipMat);
      leftTip.position.set(-4.25, 0, 0);
      bladeRotator.add(leftTip);

      const rightTip = new THREE.Mesh(tipGeo, tipMat);
      rightTip.position.set(4.25, 0, 0);
      bladeRotator.add(rightTip);

      group.add(bladeRotator);

      scene.add(group);

      hazardsRef.current.push({
        id: `sweeper_${idx}`,
        type: "sweeper",
        center: { x: loc.x, y: 0.0, z: loc.z },
        meshGroup: group,
        angle: Math.random() * Math.PI * 2,
        speed: loc.speed * loc.dir,
        bladeLength: 8.5,
      });
    });

    // 3. Hovering Plasma Cores (Levitating magenta fireball orbs that explode on impact)
    const orbLocations = [
      { x: -28, y: 2.2, z: 32, range: 25, speed: 1.7 },
      { x: 28, y: 3.8, z: -32, range: 25, speed: 1.4 },
      { x: -32, y: 2.5, z: -14, range: 20, speed: 1.5 }
    ];

    orbLocations.forEach((loc, idx) => {
      const group = new THREE.Group();
      group.name = `plasma_core_group_${idx}`;
      group.position.set(loc.x, loc.y, loc.z);

      // Core magical levitating fire-orb sphere
      const sphereGeo = new THREE.SphereGeometry(0.85, 24, 24);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: 0xf72585,
        emissive: 0xff0099,
        emissiveIntensity: 5.5,
        transparent: true,
        opacity: 0.92,
        roughness: 0.1,
      });
      const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      group.add(sphereMesh);

      // Surrounding containment orbital light ring
      const torusGeo = new THREE.TorusGeometry(1.25, 0.07, 8, 32);
      const torusMat = new THREE.MeshStandardMaterial({
        color: 0x2ec4b6,
        emissive: 0x00f3ff,
        emissiveIntensity: 3.0,
      });
      const torusMesh = new THREE.Mesh(torusGeo, torusMat);
      torusMesh.rotation.x = Math.PI / 4;
      group.add(torusMesh);

      scene.add(group);

      hazardsRef.current.push({
        id: `plasma_core_${idx}`,
        type: "plasma_core",
        center: { x: loc.x, y: loc.y, z: loc.z },
        meshGroup: group,
        radius: 0.85,
        oscillateRange: { min: loc.x - loc.range, max: loc.x + loc.range },
        oscillateAxis: "x",
        oscillateSpeed: loc.speed,
        cooldownTimer: 0.0,
      });
    });

    // 4. Rising Spikes Zones (Periodic lethal mechanical floor spikes)
    const spikeLocations = [
      { x: -25, z: -32 },
      { x: 25, z: 32 },
      { x: -12, z: 12 },
      { x: 12, z: -12 },
      { x: 0, z: 0 },
      { x: -40, z: -10 },
      { x: 40, z: 10 },
      { x: -10, z: -40 },
      { x: 10, z: 40 },
      { x: -20, z: 20 },
      { x: 20, z: -20 }
    ];

    spikeLocations.forEach((loc, idx) => {
      const group = new THREE.Group();
      group.name = `rising_spikes_group_${idx}`;
      group.position.set(loc.x, 0.01, loc.z);

      // Warning floor grid plane bounds (square indicator)
      const ringGeo = new THREE.RingGeometry(2.3, 2.5, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xff3200,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65
      });
      const warningGridMesh = new THREE.Mesh(ringGeo, ringMat);
      warningGridMesh.rotation.x = Math.PI / 2;
      warningGridMesh.position.y = 0.05;
      group.add(warningGridMesh);

      // Create a small metallic grated floor box covering
      const grateGeo = new THREE.BoxGeometry(4.2, 0.1, 4.2);
      const grateMat = new THREE.MeshStandardMaterial({
        color: 0x1f1f23,
        roughness: 0.9,
        metalness: 0.8,
      });
      const grate = new THREE.Mesh(grateGeo, grateMat);
      grate.receiveShadow = true;
      group.add(grate);

      // Spawn individual conical spears (9 metal spikes total per zone arranged in 3x3 grid)
      const spikeMeshes: THREE.Mesh[] = [];
      const offsets = [-1.1, 0, 1.1];

      offsets.forEach((sx) => {
        offsets.forEach((sz) => {
          const spikeGeo = new THREE.CylinderGeometry(0.01, 0.16, 1.6, 6);
          const spikeMat = new THREE.MeshStandardMaterial({
            color: 0xe00030,
            emissive: 0x990010,
            emissiveIntensity: 1.5,
            roughness: 0.1,
            metalness: 0.9
          });
          const spike = new THREE.Mesh(spikeGeo, spikeMat);
          
          // Position relative to group, initially buried under ground (y = -1.2)
          spike.position.set(sx, -1.2, sz);
          spike.castShadow = true;
          group.add(spike);
          spikeMeshes.push(spike);
        });
      });

      scene.add(group);

      hazardsRef.current.push({
        id: `rising_spikes_${idx}`,
        type: "rising_spikes",
        center: { x: loc.x, y: 0.0, z: loc.z },
        meshGroup: group,
        width: 4.2,
        depth: 4.2,
        cycleTimer: idx * 2.8, // staggered sequence
        warningGridMesh,
        spikeMeshes
      });
    });

    // 5. Kinetic Stompers (Heavy industrial blocks crushing things flat)
    const stomperLocations = [
      { x: -30, z: -15 },
      { x: 30, z: 15 },
      { x: -15, z: 30 },
      { x: 15, z: -30 },
      { x: -45, z: 15 },
      { x: 45, z: -15 },
      { x: -15, z: -45 },
      { x: 15, z: 45 },
      { x: 0, z: -25 },
      { x: 0, z: 25 }
    ];

    stomperLocations.forEach((loc, idx) => {
      const group = new THREE.Group();
      group.name = `stomper_group_${idx}`;
      group.position.set(loc.x, 8.5, loc.z); // initially suspended high at y=8.5

      // Stomper body (giant heavy hammer anvil box) This is a box of width 4, depth 4, height 4
      const stomperGeo = new THREE.BoxGeometry(4.0, 4.0, 4.0);
      const stomperMat = new THREE.MeshStandardMaterial({
        color: 0xfb5607,
        emissive: 0x4a0e00,
        emissiveIntensity: 0.5,
        roughness: 0.6,
        metalness: 0.7,
      });
      const stomperMesh = new THREE.Mesh(stomperGeo, stomperMat);
      stomperMesh.castShadow = true;
      group.add(stomperMesh);

      // Warning hazard yellow/black stripes wrap or details
      const stripeGeo = new THREE.BoxGeometry(4.1, 0.35, 4.1);
      const stripeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
      const stripe1 = new THREE.Mesh(stripeGeo, stripeMat);
      stripe1.position.y = -1.0;
      group.add(stripe1);

      const stripe2 = new THREE.Mesh(stripeGeo, stripeMat);
      stripe2.position.y = 1.0;
      group.add(stripe2);

      // Floor red warning ring footprint target decal directly below
      const footprintGeo = new THREE.RingGeometry(1.8, 2.0, 32);
      const footprintMat = new THREE.MeshBasicMaterial({
        color: 0xff0044,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.4
      });
      const warningGridMesh = new THREE.Mesh(footprintGeo, footprintMat);
      warningGridMesh.rotation.x = Math.PI / 2;
      warningGridMesh.position.set(loc.x, 0.05, loc.z);
      scene.add(warningGridMesh); // Added to scene directly to remain stuck on ground

      scene.add(group);

      hazardsRef.current.push({
        id: `stomper_${idx}`,
        type: "stomper",
        center: { x: loc.x, y: 8.5, z: loc.z },
        meshGroup: group,
        stomperMesh,
        warningGridMesh, // Store to animate pulsing
        cycleTimer: idx * 3.7, // staggered cycles
        width: 4.0,
        depth: 4.0
      });
    });

    // 6. Proximity Lethal Mines (Dynamic area denial beep traps!)
    const mineLocations = [
      { x: -10, z: -20 },
      { x: 10, z: 20 },
      { x: -20, z: 10 },
      { x: 20, z: -10 },
      { x: -35, z: -35 },
      { x: 35, z: 35 },
      { x: -35, z: 35 },
      { x: 35, z: -35 },
      { x: 0, z: -40 },
      { x: 0, z: 40 }
    ];

    mineLocations.forEach((loc, idx) => {
      const group = new THREE.Group();
      group.name = `proximity_mine_group_${idx}`;
      group.position.set(loc.x, 0.01, loc.z);

      // Mine base (small metallic puck disk)
      const puckGeo = new THREE.CylinderGeometry(0.5, 0.65, 0.12, 12);
      const puckMat = new THREE.MeshStandardMaterial({
        color: 0x22222b,
        roughness: 0.5,
        metalness: 0.8,
      });
      const puckMesh = new THREE.Mesh(puckGeo, puckMat);
      puckMesh.position.y = 0.06;
      puckMesh.castShadow = true;
      group.add(puckMesh);

      // Glowing hazard light cone core on top
      const coneGeo = new THREE.CylinderGeometry(0.12, 0.22, 0.2, 8);
      const coneMat = new THREE.MeshStandardMaterial({
        color: 0xff0044,
        emissive: 0xff0044,
        emissiveIntensity: 2.5,
      });
      const coneMesh = new THREE.Mesh(coneGeo, coneMat);
      coneMesh.position.y = 0.2;
      group.add(coneMesh);

      // Glowing pulse ring on ground around it
      const ringGeo = new THREE.RingGeometry(0.7, 0.8, 16);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xff0044,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.35,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = 0.02;
      group.add(ringMesh);

      scene.add(group);

      hazardsRef.current.push({
        id: `proximity_mine_${idx}`,
        type: "mine",
        center: { x: loc.x, y: 0.1, z: loc.z },
        meshGroup: group,
        mineState: "idle",
        cycleTimer: 0.0,
        mineMaterial: coneMat, // Store to animate blinking
        cooldownTimer: 0.0,
      });
    });
  };

  const createCharacterBodyTexture = (baseHex: number, accentHex: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const baseStr = "#" + baseHex.toString(16).padStart(6, '0');
    const accentStr = "#" + accentHex.toString(16).padStart(6, '0');

    ctx.fillStyle = baseStr;
    ctx.fillRect(0, 0, 128, 128);

    // Grid panels
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 120, 120);

    // Cyber jacket straps / armor plates
    ctx.fillStyle = "rgba(10,10,18,0.75)";
    ctx.fillRect(16, 0, 16, 128); // Left strap
    ctx.fillRect(96, 0, 16, 128); // Right strap

    ctx.strokeStyle = accentStr;
    ctx.lineWidth = 3;
    // Glowing accent lines on chest
    ctx.beginPath();
    ctx.moveTo(32, 40);
    ctx.lineTo(64, 80);
    ctx.lineTo(96, 40);
    ctx.stroke();

    // Core power source in center of chest
    ctx.fillStyle = accentStr;
    ctx.beginPath();
    ctx.arc(64, 60, 12, 0, Math.PI * 2);
    ctx.fill();

    // Inner glowing core
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(64, 60, 6, 0, Math.PI * 2);
    ctx.fill();

    // Belt/trim at bottom
    ctx.fillStyle = "#111116";
    ctx.fillRect(0, 110, 128, 18);

    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  };

  const createCharacterHeadTexture = (baseHex: number, accentHex: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const baseStr = "#" + baseHex.toString(16).padStart(6, '0');
    const accentStr = "#" + accentHex.toString(16).padStart(6, '0');

    ctx.fillStyle = baseStr;
    ctx.fillRect(0, 0, 64, 64);

    // Back of head panels
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 56, 56);

    // Cyber ears/side panel circuits
    ctx.fillStyle = "#111116";
    ctx.fillRect(0, 20, 6, 24);
    ctx.fillRect(58, 20, 6, 24);

    ctx.fillStyle = accentStr;
    ctx.fillRect(1, 28, 4, 8);
    ctx.fillRect(59, 28, 4, 8);

    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  };

  const createCharacterLimbTexture = (baseHex: number, accentHex: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const baseStr = "#" + baseHex.toString(16).padStart(6, '0');
    const accentStr = "#" + accentHex.toString(16).padStart(6, '0');

    ctx.fillStyle = baseStr;
    ctx.fillRect(0, 0, 64, 64);

    // Knee pad / elbow pad plates
    ctx.fillStyle = "#111116";
    ctx.fillRect(16, 20, 32, 24);

    // Cyber lines
    ctx.strokeStyle = accentStr;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.lineTo(64, 32);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    return tex;
  };

  // Construct rigged Limb-based character mesh (used for BOTH Player and Enemies)
  const createCharacterMeshInstance = (id: string, colorHex: number, isPlayer: boolean): Record<string, THREE.Object3D> => {
    const scene = sceneRef.current;
    if (!scene) return {};

    const containerGroup = new THREE.Group();
    containerGroup.name = `character-group-${id}`;

    // Color definitions with beautiful custom high-detail textures!
    const accentColor = isPlayer ? 0x00f0ff : 0xff3c00;

    const torsoTex = createCharacterBodyTexture(colorHex, accentColor);
    const headTex = createCharacterHeadTexture(colorHex, accentColor);
    const limbTex = createCharacterLimbTexture(colorHex, accentColor);

    const torsoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: torsoTex || undefined,
      roughness: 0.35,
      metalness: 0.45,
    });

    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: headTex || undefined,
      roughness: 0.35,
      metalness: 0.45,
    });

    const limbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: limbTex || undefined,
      roughness: 0.35,
      metalness: 0.45,
    });

    const highlightMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.25,
      metalness: 0.55,
      emissive: accentColor,
      emissiveIntensity: 1.2,
    });

    // 1. Torso
    const torsoGeo = new THREE.BoxGeometry(1.2, 1.8, 0.7);
    const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    containerGroup.add(torsoMesh);

    // 2. Head (with expressional eyes!)
    const headGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.position.y = 1.3;
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    torsoMesh.add(headMesh); // Child of torso

    // Mini decorative elements (Visor/Eyes to look like cool beat em up characters)
    const visorGeo = new THREE.BoxGeometry(0.65, 0.2, 0.2);
    const visorMesh = new THREE.Mesh(visorGeo, highlightMat);
    visorMesh.position.set(0, 0.1, 0.35);
    headMesh.add(visorMesh);

    const crownGeo = new THREE.BoxGeometry(0.9, 0.15, 0.9);
    const crownMesh = new THREE.Mesh(crownGeo, highlightMat);
    crownMesh.position.y = 0.45;
    headMesh.add(crownMesh);

    // Joint Pivots to ensure rotations move limbs correctly relative to hips/shoulders
    const createLimbMesh = (w: number, h: number, d: number) => {
      const limbGroup = new THREE.Group();
      const geom = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geom, limbMat);
      mesh.position.y = -h / 2; // Offset pivot to topmost edge of limb
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      limbGroup.add(mesh);
      return { group: limbGroup, mesh };
    };

    // 3. Left Arm
    const leftArm = createLimbMesh(0.4, 1.3, 0.4);
    leftArm.group.position.set(-0.8, 0.8, 0);
    torsoMesh.add(leftArm.group);

    // 4. Right Arm
    const rightArm = createLimbMesh(0.4, 1.3, 0.4);
    rightArm.group.position.set(0.8, 0.8, 0);
    torsoMesh.add(rightArm.group);

    // 5. Left Leg
    const leftLeg = createLimbMesh(0.5, 1.4, 0.5);
    leftLeg.group.position.set(-0.35, -0.9, 0);
    torsoMesh.add(leftLeg.group);

    // 6. Right Leg
    const rightLeg = createLimbMesh(0.5, 1.4, 0.5);
    rightLeg.group.position.set(0.35, -0.9, 0);
    torsoMesh.add(rightLeg.group);

    // Add health bar if not player
    let healthBarGroup: THREE.Group | undefined = undefined;
    let hpFillMesh: THREE.Mesh | undefined = undefined;

    if (!isPlayer) {
      healthBarGroup = new THREE.Group();
      healthBarGroup.name = `hp-bar-group-${id}`;

      // Background mesh
      const hpBgGeo = new THREE.PlaneGeometry(1.2, 0.15);
      const hpBgMat = new THREE.MeshBasicMaterial({
        color: 0x111111,
        side: THREE.DoubleSide,
        depthTest: false,
        transparent: true,
        opacity: 0.85,
      });
      const hpBgMesh = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBgMesh.renderOrder = 999;
      healthBarGroup.add(hpBgMesh);

      // Foreground fill mesh (pivot at left edge)
      const hpFillGeo = new THREE.PlaneGeometry(1.2, 0.15);
      hpFillGeo.translate(0.6, 0, 0); // translate pivot to left edge
      const hpFillMat = new THREE.MeshBasicMaterial({
        color: 0x00ff66,
        side: THREE.DoubleSide,
        depthTest: false,
        transparent: true,
        opacity: 0.95,
      });
      const fillMesh = new THREE.Mesh(hpFillGeo, hpFillMat);
      fillMesh.position.x = -0.6; // shift back so the actual box fits perfectly over background
      fillMesh.renderOrder = 1000;
      healthBarGroup.add(fillMesh);
      hpFillMesh = fillMesh;

      // Add custom high-contrast red border around health bar
      const borderGeo = new THREE.EdgesGeometry(hpBgGeo);
      const borderMat = new THREE.LineBasicMaterial({
        color: 0x444444,
        depthTest: false,
        transparent: true,
        opacity: 0.7,
      });
      const borderLines = new THREE.LineSegments(borderGeo, borderMat);
      borderLines.renderOrder = 1001;
      healthBarGroup.add(borderLines);

      // Add to container group so it can follow the torso position in update loop
      containerGroup.add(healthBarGroup);
    }

    // Add everything to scene
    scene.add(containerGroup);

    return {
      container: containerGroup,
      torso: torsoMesh,
      head: headMesh,
      leftArm: leftArm.group,
      rightArm: rightArm.group,
      leftLeg: leftLeg.group,
      rightLeg: rightLeg.group,
      // References to visual meshes inside the pivot groups for individual positioning in ragdoll node
      leftArmMesh: leftArm.mesh,
      rightArmMesh: rightArm.mesh,
      leftLegMesh: leftLeg.mesh,
      rightLegMesh: rightLeg.mesh,
      healthBarGroup: healthBarGroup as any,
      hpFillMesh: hpFillMesh as any,
    };
  };

  // Generate dynamic ragdoll particle nodes for a character when they collapse
  const initializeRagdollNodes = (char: Character) => {
    // If character is already a ragdoll with active nodes, maintain current physical coordinates to prevent teleport snapping
    if (char.isRagdoll && char.ragdollParticles && char.ragdollParticles.length > 0) {
      return;
    }

    const originalParts = [
      { name: "torso", w: 1.2, h: 1.8, d: 0.7, offset: { x: 0, y: 0, z: 0 }, mass: 5 },
      { name: "head", w: 0.8, h: 0.8, d: 0.8, offset: { x: 0, y: 1.3, z: 0 }, mass: 2 },
      { name: "leftArm", w: 0.4, h: 1.3, d: 0.4, offset: { x: -0.8, y: 0.8, z: 0 }, mass: 2.2 },
      { name: "rightArm", w: 0.4, h: 1.3, d: 0.4, offset: { x: 0.8, y: 0.8, z: 0 }, mass: 2.2 },
      { name: "leftLeg", w: 0.5, h: 1.4, d: 0.5, offset: { x: -0.35, y: -0.9, z: 0 }, mass: 2.5 },
      { name: "rightLeg", w: 0.5, h: 1.4, d: 0.5, offset: { x: 0.35, y: -0.9, z: 0 }, mass: 2.5 },
    ];

    const directionX = Math.sin(char.rotationY);
    const directionZ = Math.cos(char.rotationY);

    char.ragdollParticles = originalParts.map((part) => {
      // Align part positions based on player face vector plus height offset
      const worldPosX = char.position.x + part.offset.x * directionZ + part.offset.z * directionX;
      const worldPosY = char.position.y + part.offset.y + 2.3; // base offset
      const worldPosZ = char.position.z - part.offset.x * directionX + part.offset.z * directionZ;

      // Impart stable initial velocity plus minor realistic tumble variance
      const vel = {
        x: Math.max(-5.0, Math.min(5.0, char.velocity.x * 0.45)) + (Math.random() - 0.5) * 1.5,
        y: Math.max(0.0, Math.min(5.0, char.velocity.y * 0.45)) + (Math.random() + 0.5) * 2.0,
        z: Math.max(-5.0, Math.min(5.0, char.velocity.z * 0.45)) + (Math.random() - 0.5) * 1.5,
      };

      return {
        name: part.name,
        position: { x: worldPosX, y: worldPosY, z: worldPosZ },
        prevPosition: { x: worldPosX, y: worldPosY, z: worldPosZ },
        velocity: vel,
        width: part.w,
        height: part.h,
        depth: part.d,
        mass: part.mass,
        originalOffset: { ...part.offset },
      };
    });
  };

  const applyDamageFlash = (meshes: Record<string, THREE.Object3D>, flashTimer: number) => {
    const isFlashing = flashTimer > 0;
    const targetColor = isFlashing ? 0xff0000 : 0x000000;
    const intensity = isFlashing ? 1.5 : 0.0;

    if (meshes && meshes.container) {
      meshes.container.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((mat: any) => {
              if (mat.emissive) {
                mat.emissive.setHex(targetColor);
                mat.emissiveIntensity = intensity;
              }
            });
          } else {
            const mat = mesh.material as any;
            if (mat && mat.emissive) {
              mat.emissive.setHex(targetColor);
              mat.emissiveIntensity = intensity;
            }
          }
        }
      });
    }
  };

  const syncRagdollPhysics = (char: Character, dt: number, localGravity: number) => {
    const parts = char.ragdollParticles;
    if (!parts || parts.length === 0) return;

    const safeDt = Math.max(0.005, Math.min(0.033, dt));

    // 1. Euler Integration, Air Resistance, and Environmental Collisions
    parts.forEach((p) => {
      // Apply gravity to velocity
      p.velocity.y -= localGravity * safeDt;

      // Apply standard drag/friction (air resistance)
      const airDrag = char.thrownByPlayer ? 0.985 : 0.94;
      p.velocity.x *= airDrag;
      p.velocity.y *= airDrag;
      p.velocity.z *= airDrag;

      // Cap velocities to strictly prevent wild flinging
      const maxSpd = char.thrownByPlayer ? 110.0 : (char.isPlayer ? 24.0 : 36.0);
      const currentSpeed = Math.hypot(p.velocity.x, p.velocity.y, p.velocity.z);
      if (currentSpeed > maxSpd) {
        p.velocity.x = (p.velocity.x / currentSpeed) * maxSpd;
        p.velocity.y = (p.velocity.y / currentSpeed) * maxSpd;
        p.velocity.z = (p.velocity.z / currentSpeed) * maxSpd;
      }

      // Record current position before stepping
      p.prevPosition.x = p.position.x;
      p.prevPosition.y = p.position.y;
      p.prevPosition.z = p.position.z;

      // CONTINUOUS COLLISION DETECTION SUB-STEPPING
      const subSteps = 4;
      const subDt = safeDt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        // Update position
        p.position.x += p.velocity.x * subDt;
        p.position.y += p.velocity.y * subDt;
        p.position.z += p.velocity.z * subDt;

        // Ground Floor Collision Check with elastic slide responses
        const bottomDist = p.name === "torso" ? 0.9 : p.name === "head" ? 0.4 : p.name.includes("Arm") ? 1.3 : 1.4;
        if (p.position.y < bottomDist) {
          const landingSpeed = Math.abs(p.velocity.y);
          p.position.y = bottomDist;
          p.velocity.y = -p.velocity.y * 0.15; // light elastic bounce
          p.velocity.x *= 0.65; // high sliding friction
          p.velocity.z *= 0.65;

          // Apply fall damage on hard floor slam (for enemies)
          if (landingSpeed > 11.5 && !char.isPlayer && char.health > 0 && s === 0) {
            const dmg = Math.floor((landingSpeed - 7.0) * 1.8);
            if (dmg > 0) {
              char.health = Math.max(0, char.health - dmg);
              spawnFloatingDamageText(p.position, dmg);
              spawnParticlesAt(p.position, 0xff5500, 10, 1.2);
              sfx.playRagdollCrash();
            }
          }
        }

        // Arena Wall Boundary Check & Bounce with Wall Slam damage
        const bBound = 118.0;
        let hitWall = false;
        let wallSpeed = 0;
        if (p.position.x < -bBound) {
          p.position.x = -bBound;
          wallSpeed = Math.abs(p.velocity.x);
          p.velocity.x = -p.velocity.x * 0.35; // bounce off wall
          hitWall = true;
        } else if (p.position.x > bBound) {
          p.position.x = bBound;
          wallSpeed = Math.abs(p.velocity.x);
          p.velocity.x = -p.velocity.x * 0.35; // bounce off wall
          hitWall = true;
        }

        if (p.position.z < -bBound) {
          p.position.z = -bBound;
          wallSpeed = Math.max(wallSpeed, Math.abs(p.velocity.z));
          p.velocity.z = -p.velocity.z * 0.35; // bounce off wall
          hitWall = true;
        } else if (p.position.z > bBound) {
          p.position.z = bBound;
          wallSpeed = Math.max(wallSpeed, Math.abs(p.velocity.z));
          p.velocity.z = -p.velocity.z * 0.35; // bounce off wall
          hitWall = true;
        }

        if (hitWall && wallSpeed > 7.5 && s === 0) {
          spawnParticlesAt(p.position, 0xff0044, 15, 1.3);
          sfx.playRagdollCrash();
          if (!char.isPlayer && char.health > 0) {
            const wallDmg = Math.floor(wallSpeed * 1.6);
            if (wallDmg > 0) {
              char.health = Math.max(0, char.health - wallDmg);
              spawnFloatingDamageText(p.position, `WALL SLAM: ${wallDmg}`);
            }
          }
        }

        // Platforms & Obstacles Collision check (central pillars and peripheral crates)
        const platformColliders: Array<{ w: number; h: number; d: number; x: number; y: number; z: number }> = [
          { w: 6, h: 10, d: 6, x: 0, y: 5, z: 0 },
          { w: 10, h: 5, d: 10, x: 0, y: 2.5, z: 0 },
          { w: 12, h: 4, d: 3, x: -45, y: 2.0, z: -45 },
          { w: 3, h: 4, d: 12, x: -51, y: 2.0, z: -40 },
          { w: 12, h: 5, d: 12, x: 45, y: 2.5, z: 45 },
          { w: 8, h: 2.5, d: 2, x: -25, y: 1.25, z: -15 },
          { w: 2, h: 2.5, d: 8, x: 25, y: 1.25, z: 15 },
          { w: 3, h: 12, d: 3, x: -35, y: 6.0, z: 35 },
          { w: 3, h: 12, d: 3, x: 35, y: 6.0, z: -35 },
          { w: 3, h: 12, d: 3, x: -35, y: 6.0, z: -35 },
          { w: 3, h: 12, d: 3, x: 35, y: 6.0, z: 35 },
          { w: 8, h: 3.5, d: 8, x: -50, y: 1.75, z: 20 },
          { w: 8, h: 3.5, d: 8, x: 50, y: 1.75, z: -20 },
          { w: 6, h: 2, d: 12, x: -28, y: 1, z: -25 },
          { w: 12, h: 4, d: 6, x: 28, y: 2, z: 25 },
        ];

        // DYNAMICAL ARCH-DOOR & CLOSET CAVITY platform collision limits!
        if (interactablesRef.current) {
          interactablesRef.current.forEach((obj) => {
            if (obj.isBroken) return; // broken doors don't block
            
            if (obj.type === "door") {
              if (!obj.isOpen) {
                const isRotatedY = Math.abs(obj.rotationY - Math.PI/2) < 0.1 || Math.abs(obj.rotationY - 1.57) < 0.1;
                platformColliders.push({
                  w: isRotatedY ? obj.d : obj.w,
                  h: obj.h,
                  d: isRotatedY ? obj.w : obj.d,
                  x: obj.x,
                  y: obj.y + obj.h / 2,
                  z: obj.z
                });
              } else {
                const isRotatedY = Math.abs(obj.rotationY - Math.PI/2) < 0.1 || Math.abs(obj.rotationY - 1.57) < 0.1;
                const pillarOffset = obj.w / 2 + 0.2;
                if (!isRotatedY) {
                  platformColliders.push({ w: 0.4, h: obj.h, d: 0.6, x: obj.x - pillarOffset, y: obj.y, z: obj.z });
                  platformColliders.push({ w: 0.4, h: obj.h, d: 0.6, x: obj.x + pillarOffset, y: obj.y, z: obj.z });
                } else {
                  platformColliders.push({ w: 0.6, h: obj.h, d: 0.4, x: obj.x, y: obj.y, z: obj.z - pillarOffset });
                  platformColliders.push({ w: 0.6, h: obj.h, d: 0.4, x: obj.x, y: obj.y, z: obj.z + pillarOffset });
                }
              }
            } else if (obj.type === "closet") {
              if (!obj.isOpen) {
                const isRotatedY = Math.abs(obj.rotationY - Math.PI/2) < 0.1 || Math.abs(obj.rotationY - 1.57) < 0.1;
                platformColliders.push({
                  w: isRotatedY ? obj.d : obj.w,
                  h: obj.h,
                  d: isRotatedY ? obj.w : obj.d,
                  x: obj.x,
                  y: obj.y + obj.h / 2,
                  z: obj.z
                });
              } else {
                const isRotatedY = Math.abs(obj.rotationY - Math.PI/2) < 0.1 || Math.abs(obj.rotationY - 1.57) < 0.1;
                if (!isRotatedY) {
                  platformColliders.push({ w: obj.w, h: obj.h, d: 0.15, x: obj.x, y: obj.y + obj.h / 2, z: obj.z - obj.d / 2 + 0.075 });
                  platformColliders.push({ w: 0.15, h: obj.h, d: obj.d, x: obj.x - obj.w / 2 + 0.075, y: obj.y + obj.h / 2, z: obj.z });
                  platformColliders.push({ w: 0.15, h: obj.h, d: obj.d, x: obj.x + obj.w / 2 - 0.075, y: obj.y + obj.h / 2, z: obj.z });
                } else {
                  platformColliders.push({ w: 0.15, h: obj.h, d: obj.w, x: obj.x - obj.d / 2 + 0.075, y: obj.y + obj.h / 2, z: obj.z });
                  platformColliders.push({ w: obj.d, h: obj.h, d: 0.15, x: obj.x, y: obj.y + obj.h / 2, z: obj.z - obj.w / 2 + 0.075 });
                  platformColliders.push({ w: obj.d, h: obj.h, d: 0.15, x: obj.x, y: obj.y + obj.h / 2, z: obj.z + obj.w / 2 - 0.075 });
                }
              }
            }
          });
        }

        // Add dynamically loaded level static obstacles
        if (staticObstaclesRef.current) {
          staticObstaclesRef.current.forEach((obs) => {
            if (obs.noCollision) return;
            if (obs.type === "bounce" || obs.type === "boost") return; // Skip rigid collision
            const exists = platformColliders.some(
              (c) => Math.abs(c.x - obs.x) < 0.1 && Math.abs(c.z - obs.z) < 0.1 && Math.abs(c.w - obs.w) < 0.1
            );
            if (!exists) {
              platformColliders.push({
                w: obs.w,
                h: obs.h,
                d: obs.d,
                x: obs.x,
                y: obs.y,
                z: obs.z,
              });
            }
          });
        }

        const pRadius = 0.5;
        platformColliders.forEach((pCol) => {
          const halfW = pCol.w / 2;
          const halfH = pCol.h / 2;
          const halfD = pCol.d / 2;

          const minX = pCol.x - halfW - pRadius;
          const maxX = pCol.x + halfW + pRadius;
          const minZ = pCol.z - halfD - pRadius;
          const maxZ = pCol.z + halfD + pRadius;
          const minY = pCol.y - halfH;
          const maxY = pCol.y + halfH;

          // Is the particle inside this AABB?
          if (
            p.position.x > minX && p.position.x < maxX &&
            p.position.z > minZ && p.position.z < maxZ &&
            p.position.y > minY && p.position.y < (maxY + bottomDist)
          ) {
            // Find the shallowest penetration axis to push it out.
            const overlapX1 = p.position.x - minX;
            const overlapX2 = maxX - p.position.x;
            const overlapZ1 = p.position.z - minZ;
            const overlapZ2 = maxZ - p.position.z;
            const overlapY = (maxY + bottomDist) - p.position.y;

            const minOverlap = Math.min(overlapX1, overlapX2, overlapZ1, overlapZ2, overlapY);

            if (minOverlap === overlapY) {
              p.position.y = maxY + bottomDist;
              p.velocity.y = Math.max(0, p.velocity.y * -0.15); // bounce
              p.velocity.x *= 0.7; // friction
              p.velocity.z *= 0.7;
            } else if (minOverlap === overlapX1) {
              p.position.x = minX;
              p.velocity.x = -Math.abs(p.velocity.x) * 0.35; // bounce off wall
            } else if (minOverlap === overlapX2) {
              p.position.x = maxX;
              p.velocity.x = Math.abs(p.velocity.x) * 0.35; // bounce off wall
            } else if (minOverlap === overlapZ1) {
              p.position.z = minZ;
              p.velocity.z = -Math.abs(p.velocity.z) * 0.35; // bounce off wall
            } else {
              p.position.z = maxZ;
              p.velocity.z = Math.abs(p.velocity.z) * 0.35; // bounce off wall
            }
          }
        });
      }
    });

    // 2. Resolve Joint Distance Constraints
    const torso = parts.find((p) => p.name === "torso")!;
    const head = parts.find((p) => p.name === "head")!;
    const leftArm = parts.find((p) => p.name === "leftArm")!;
    const rightArm = parts.find((p) => p.name === "rightArm")!;
    const leftLeg = parts.find((p) => p.name === "leftLeg")!;
    const rightLeg = parts.find((p) => p.name === "rightLeg")!;

    const jointLinks = [
      { p1: torso, p2: head, len: 1.3, strength: 1.0 },
      { p1: torso, p2: leftArm, len: 1.13, strength: 1.0 },
      { p1: torso, p2: rightArm, len: 1.13, strength: 1.0 },
      { p1: torso, p2: leftLeg, len: 0.97, strength: 1.0 },
      { p1: torso, p2: rightLeg, len: 0.97, strength: 1.0 },
      
      // Structural triangulation for extreme skeletal binding (anti-shattering)
      { p1: head, p2: leftArm, len: 0.94, strength: 0.5 },
      { p1: head, p2: rightArm, len: 0.94, strength: 0.5 },
      { p1: leftArm, p2: rightArm, len: 1.6, strength: 0.8 },
      { p1: leftLeg, p2: rightLeg, len: 0.7, strength: 0.8 },
      { p1: leftArm, p2: leftLeg, len: 1.76, strength: 0.5 },
      { p1: rightArm, p2: rightLeg, len: 1.76, strength: 0.5 },
    ];

    // Satisfy multiple solver iterations for maximum structural binding
    for (let loop = 0; loop < 12; loop++) {
      jointLinks.forEach((link) => {
        if (!link.p1 || !link.p2) return;
        const dX = link.p2.position.x - link.p1.position.x;
        const dY = link.p2.position.y - link.p1.position.y;
        const dZ = link.p2.position.z - link.p1.position.z;
        const currentDist = Math.hypot(dX, dY, dZ);

        if (currentDist > 0.001) {
          const delta = currentDist - link.len;
          const pct = (delta / currentDist) * 0.45 * link.strength; // correction factor
          
          const pushX = dX * pct;
          const pushY = dY * pct;
          const pushZ = dZ * pct;

          // Push them opposite directions relative to their weight ratios
          link.p1.position.x += pushX;
          link.p1.position.y += pushY;
          link.p1.position.z += pushZ;

          link.p2.position.x -= pushX;
          link.p2.position.y -= pushY;
          link.p2.position.z -= pushZ;

          // Adjust velocity vectors in alignment with constraints to damp high-frequency spring noise
          const springForce = 0.25;
          link.p1.velocity.x += (pushX * springForce) / safeDt;
          link.p1.velocity.y += (pushY * springForce) / safeDt;
          link.p1.velocity.z += (pushZ * springForce) / safeDt;

          link.p2.velocity.x -= (pushX * springForce) / safeDt;
          link.p2.velocity.y -= (pushY * springForce) / safeDt;
          link.p2.velocity.z -= (pushZ * springForce) / safeDt;
        }
      });
    }

    // Keep logical character bound locked to current torso center so they don't drift away
    char.position.x = torso.position.x;
    char.position.y = torso.position.y - 0.9; // offset to stand level
    char.position.z = torso.position.z;
  };

  const spawnClosetContentOnOpen = (obj: any, scene: THREE.Scene) => {
    if (!obj.containsType) return;

    // Trigger visual opening flash / spark puff at the bottom
    spawnParticlesAt({ x: obj.x, y: obj.y + 0.1, z: obj.z + 0.4 }, 0x00ffcc, 25, 1.5);
    sfx.playPowerUp();

    if (obj.containsType === "enemy") {
      const id = `closet_enemy_${Math.floor(Math.random() * 1000)}`;
      
      const cosY = Math.cos(obj.rotationY);
      const sinY = Math.sin(obj.rotationY);

      const hiddenEnemy: EnemyAI = {
        id,
        isPlayer: false,
        health: 80,
        maxHealth: 100,
        stamina: 80,
        maxStamina: 100,
        position: { x: obj.x, y: 1.0, z: obj.z },
        velocity: { x: sinY * 5.0, y: 4.0, z: cosY * 5.0 }, // tumble forward out
        rotationY: obj.rotationY,
        isGrounded: false,
        isSprinting: false,
        isCrouching: false,
        isSliding: false,
        slideTimer: 0,
        isJumping: false,
        activeAttack: null,
        attackProgress: 0,
        isRagdoll: true,
        ragdollParticles: [],
        ragdollRecoverTimer: 4.5,
        highFallWarning: false,
        lastFallSpeed: 0,
        comboCount: 0,
        comboTimer: 0,
        aiState: "chase",
        patrolTarget: { x: 0, y: 0, z: 0 },
        aiTimer: 4.0
      };

      gameLoopRef.current.enemies.push(hiddenEnemy);
      initializeRagdollNodes(hiddenEnemy);

      spawnFloatingDamageText({ x: obj.x, y: obj.y + 3.0, z: obj.z }, "WOKE UP FIGHTER!");
      addCameraShake(0.65);

    } else {
      const pId = `closet_prop_${Math.floor(Math.random() * 10000)}`;
      let pObj: PropObject;

      const cosY = Math.cos(obj.rotationY);
      const sinY = Math.sin(obj.rotationY);

      if (obj.containsType === "barrel") {
        pObj = {
          id: pId,
          name: "Explosive Barrel",
          position: { x: obj.x, y: 1.0, z: obj.z },
          velocity: { x: sinY * 5.0, y: 1.0, z: cosY * 5.0 },
          width: 1.0,
          height: 1.6,
          depth: 1.0,
          color: "0xd90429",
          onGround: false,
          isHeld: false,
          thrownByPlayer: false,
          isExplosive: true
        };
      } else {
        const ammoMap = { laser: 24, plasma: 12, rocket: 5, grenade: 6 };
        const maxAmmoMap = { laser: 24, plasma: 12, rocket: 5, grenade: 6 };
        const colorMap = { laser: "0x1d2d44", plasma: "0x3e1f47", rocket: "0x2c3e50", grenade: "0x1e5a1e" };
        const wMap = { laser: 0.35, plasma: 0.45, rocket: 0.58, grenade: 0.45 };
        const hMap = { laser: 0.52, plasma: 0.62, rocket: 0.68, grenade: 0.60 };
        const dMap = { laser: 1.8, plasma: 1.4, rocket: 2.2, grenade: 0.45 };
        const nameMap = { laser: "Laser Rifle", plasma: "Plasma Blaster", rocket: "Rocket Launcher", grenade: "Frag Grenades" };

        const weaponKey = obj.containsType as "laser" | "plasma" | "rocket" | "grenade";
        pObj = {
          id: pId,
          name: nameMap[weaponKey],
          position: { x: obj.x, y: 1.2, z: obj.z },
          velocity: { x: sinY * 6.0, y: 5.0, z: cosY * 6.0 },
          width: wMap[weaponKey],
          height: hMap[weaponKey],
          depth: dMap[weaponKey],
          color: colorMap[weaponKey],
          onGround: false,
          isHeld: false,
          thrownByPlayer: false,
          isGun: true,
          gunType: weaponKey,
          ammo: ammoMap[weaponKey],
          maxAmmo: maxAmmoMap[weaponKey]
        };
      }

      const geo = pObj.isGun ? (pObj.gunType === "grenade" ? new THREE.SphereGeometry(0.25, 12, 12) : new THREE.BoxGeometry(pObj.width, pObj.height, pObj.depth)) : new THREE.CylinderGeometry(pObj.width / 2, pObj.width / 2, pObj.height, 16);
      const colStr = "#" + pObj.color.replace("0x", "").padStart(6, '0');
      
      let customMat: THREE.MeshStandardMaterial;
      if (pObj.isGun) {
        customMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(colStr),
          roughness: pObj.gunType === "grenade" ? 0.6 : 0.1,
          metalness: pObj.gunType === "grenade" ? 0.2 : 0.9,
          emissive: pObj.gunType === "grenade" ? new THREE.Color(0x0a1a0a) : new THREE.Color(colStr),
          emissiveIntensity: pObj.gunType === "grenade" ? 0.1 : 0.35
        });
      } else {
        customMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(colStr),
          roughness: 0.3,
          metalness: 0.7
        });
      }

      const freshMesh = new THREE.Mesh(geo, customMat);
      freshMesh.position.set(pObj.position.x, pObj.position.y, pObj.position.z);
      freshMesh.castShadow = true;
      freshMesh.receiveShadow = true;

      // Apply gorgeous segmented details to the grenade mesh!
      if (pObj.isGun && pObj.gunType === "grenade") {
        // Tactical green main body ribs
        const ribCount = 4;
        for (let r = 0; r < ribCount; r++) {
          const ribGeo = new THREE.BoxGeometry(0.52, 0.08, 0.52);
          const ribMat = new THREE.MeshStandardMaterial({
            color: 0x1d351d,
            roughness: 0.65,
            metalness: 0.2
          });
          const ribMesh = new THREE.Mesh(ribGeo, ribMat);
          ribMesh.position.set(0, -0.12 + r * 0.08, 0);
          freshMesh.add(ribMesh);
        }

        // Fuze head cylinder (on top of grenade)
        const fuzeGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8);
        const fuzeMat = new THREE.MeshStandardMaterial({
          color: 0x6e757d,
          metalness: 0.8,
          roughness: 0.3
        });
        const fuzeMesh = new THREE.Mesh(fuzeGeo, fuzeMat);
        fuzeMesh.position.set(0, 0.24, 0);
        freshMesh.add(fuzeMesh);

        // Lever/Handle strip
        const leverGeo = new THREE.BoxGeometry(0.05, 0.35, 0.06);
        const leverMat = new THREE.MeshStandardMaterial({
          color: 0x343a40,
          metalness: 0.7,
          roughness: 0.4
        });
        const leverMesh = new THREE.Mesh(leverGeo, leverMat);
        leverMesh.rotation.z = -0.15;
        leverMesh.position.set(0.12, 0.14, 0);
        freshMesh.add(leverMesh);

        // Safety Pin ring (Torus)
        const ringGeo = new THREE.TorusGeometry(0.08, 0.02, 8, 12);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0xcccccc,
          metalness: 0.9,
          roughness: 0.1
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.set(-0.13, 0.25, 0);
        freshMesh.add(ringMesh);
      }

      scene.add(freshMesh);

      meshesRef.current.props[pObj.id] = freshMesh;
      gameLoopRef.current.props.push(pObj);

      spawnFloatingDamageText({ x: obj.x, y: obj.y + 3.0, z: obj.z }, `REVEALED: ${pObj.name.toUpperCase()}!`);
    }
  };

  const spawnInteractables = (scene: THREE.Scene) => {
    if (interactablesRef.current) {
      interactablesRef.current.forEach((obj) => {
        scene.remove(obj.group);
        if (obj.doorPanel && obj.doorPanel.parent === scene) {
          scene.remove(obj.doorPanel);
        }
        obj.group.traverse((child: any) => {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach((m) => m.dispose());
            } else {
              child.material.dispose();
            }
          }
        });
      });
      interactablesRef.current = [];
    }

    const items: Array<{
      id: string;
      type: "door" | "closet";
      name: string;
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      d: number;
      rotationY: number;
      containsType?: "plasma" | "rocket" | "grenade" | "barrel" | "enemy";
    }> = [
      { id: "door_1", type: "door", name: "Cyber Gate Alpha", x: -16, y: 0, z: 12, w: 3.4, h: 4.2, d: 0.16, rotationY: 0 },
      { id: "door_2", type: "door", name: "Cyber Gate Beta", x: 16, y: 0, z: -12, w: 3.4, h: 4.2, d: 0.16, rotationY: Math.PI / 2 },
      { id: "door_3", type: "door", name: "Outer Boundary Gate", x: 0, y: 0, z: -26, w: 4.2, h: 5.0, d: 0.2, rotationY: 0 },
      { id: "closet_1", type: "closet", name: "Arsenal Locker A", x: -28, y: 0, z: -18, w: 2.2, h: 4.0, d: 1.3, rotationY: 0, containsType: "rocket" },
      { id: "closet_2", type: "closet", name: "Hazard Locker B", x: 28, y: 0, z: 18, w: 2.2, h: 4.0, d: 1.3, rotationY: Math.PI, containsType: "enemy" },
      { id: "closet_3", type: "closet", name: "Supply Locker C", x: -8, y: 0, z: -35, w: 2.2, h: 4.0, d: 1.3, rotationY: Math.PI / 2, containsType: "plasma" },
      { id: "closet_4", type: "closet", name: "Demolition Locker D", x: 8, y: 0, z: -35, w: 2.2, h: 4.0, d: 1.3, rotationY: Math.PI / 2, containsType: "grenade" },
    ];

    const list: typeof interactablesRef.current = [];

    items.forEach((item) => {
      const group = new THREE.Group();
      group.position.set(item.x, item.y, item.z);
      group.rotation.y = item.rotationY;
      scene.add(group);

      let doorLeft: THREE.Mesh | undefined;
      let doorRight: THREE.Mesh | undefined;
      let doorPanel: THREE.Mesh | undefined;

      if (item.type === "door") {
        const frameColor = 0x222228;
        const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.4, metalness: 0.8 });
        
        const pillarW = 0.4;
        const pillarH = item.h;
        const pillarD = 0.6;

        const leftPillarGeo = new THREE.BoxGeometry(pillarW, pillarH, pillarD);
        const leftPillarMesh = new THREE.Mesh(leftPillarGeo, frameMat);
        leftPillarMesh.position.set(-item.w / 2 - pillarW / 2, pillarH / 2, 0);
        leftPillarMesh.castShadow = true;
        leftPillarMesh.receiveShadow = true;
        group.add(leftPillarMesh);

        const rightPillarGeo = new THREE.BoxGeometry(pillarW, pillarH, pillarD);
        const rightPillarMesh = new THREE.Mesh(rightPillarGeo, frameMat);
        rightPillarMesh.position.set(item.w / 2 + pillarW / 2, pillarH / 2, 0);
        rightPillarMesh.castShadow = true;
        rightPillarMesh.receiveShadow = true;
        group.add(rightPillarMesh);

        const crossbarGeo = new THREE.BoxGeometry(item.w + pillarW * 2, pillarW, pillarD);
        const crossbarMesh = new THREE.Mesh(crossbarGeo, frameMat);
        crossbarMesh.position.set(0, pillarH + pillarW / 2, 0);
        crossbarMesh.castShadow = true;
        crossbarMesh.receiveShadow = true;
        group.add(crossbarMesh);

        const neonMat = new THREE.MeshStandardMaterial({
          color: 0x00f3ff,
          emissive: 0x00f3ff,
          emissiveIntensity: 2.0,
          roughness: 0.1,
          metalness: 0.1
        });
        const stripGeo = new THREE.BoxGeometry(0.08, pillarH - 0.4, 0.08);

        const leftStrip = new THREE.Mesh(stripGeo, neonMat);
        leftStrip.position.set(-item.w / 2 - pillarW / 2, pillarH / 2, pillarD / 2 + 0.01);
        group.add(leftStrip);

        const rightStrip = new THREE.Mesh(stripGeo, neonMat);
        rightStrip.position.set(item.w / 2 + pillarW / 2, pillarH / 2, pillarD / 2 + 0.01);
        group.add(rightStrip);

        const hingeGroup = new THREE.Group();
        hingeGroup.position.set(-item.w / 2, item.h / 2, 0);
        group.add(hingeGroup);

        const doorPanelGeo = new THREE.BoxGeometry(item.w, item.h - 0.1, item.d);
        const doorPanelMat = new THREE.MeshStandardMaterial({
          color: 0x51388b,
          roughness: 0.25,
          metalness: 0.75,
        });
        
        doorPanel = new THREE.Mesh(doorPanelGeo, doorPanelMat);
        doorPanel.position.set(item.w / 2, 0, 0);
        doorPanel.castShadow = true;
        doorPanel.receiveShadow = true;
        hingeGroup.add(doorPanel);

        const lockGeo = new THREE.BoxGeometry(0.3, 0.6, item.d + 0.04);
        const lockMat = new THREE.MeshStandardMaterial({
          color: 0xffa200,
          emissive: 0xffa200,
          emissiveIntensity: 0.4,
          roughness: 0.15,
          metalness: 0.95
        });
        const lockMesh = new THREE.Mesh(lockGeo, lockMat);
        lockMesh.position.set(item.w - 0.4, 0, 0);
        doorPanel.add(lockMesh);

        const handleGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8);
        const handleMat = new THREE.MeshStandardMaterial({ color: 0x888899, roughness: 0.1, metalness: 0.9 });
        const handleMesh = new THREE.Mesh(handleGeo, handleMat);
        handleMesh.position.set(item.w - 0.55, 0, item.d / 2 + 0.12);
        handleMesh.rotation.x = Math.PI / 2;
        doorPanel.add(handleMesh);

      } else if (item.type === "closet") {
        const shellMat = new THREE.MeshStandardMaterial({
          color: 0x181028,
          roughness: 0.45,
          metalness: 0.85
        });
        
        const backGeo = new THREE.BoxGeometry(item.w, item.h, 0.15);
        const backMesh = new THREE.Mesh(backGeo, shellMat);
        backMesh.position.set(0, item.h / 2, -item.d / 2);
        backMesh.castShadow = true;
        backMesh.receiveShadow = true;
        group.add(backMesh);

        const leftWallGeo = new THREE.BoxGeometry(0.15, item.h, item.d);
        const leftWallMesh = new THREE.Mesh(leftWallGeo, shellMat);
        leftWallMesh.position.set(-item.w / 2, item.h / 2, 0);
        leftWallMesh.castShadow = true;
        leftWallMesh.receiveShadow = true;
        group.add(leftWallMesh);

        const rightWallGeo = new THREE.BoxGeometry(0.15, item.h, item.d);
        const rightWallMesh = new THREE.Mesh(rightWallGeo, shellMat);
        rightWallMesh.position.set(item.w / 2, item.h / 2, 0);
        rightWallMesh.castShadow = true;
        rightWallMesh.receiveShadow = true;
        group.add(rightWallMesh);

        const roofGeo = new THREE.BoxGeometry(item.w, 0.15, item.d);
        const roofMesh = new THREE.Mesh(roofGeo, shellMat);
        roofMesh.position.set(0, item.h, 0);
        roofMesh.castShadow = true;
        roofMesh.receiveShadow = true;
        group.add(roofMesh);

        const closetBacklight = new THREE.PointLight(0xff00aa, 1.2, 5.0);
        closetBacklight.position.set(0, item.h * 0.75, 0);
        group.add(closetBacklight);

        const shelfMat = new THREE.MeshStandardMaterial({ color: 0x221a35, roughness: 0.3, metalness: 0.5 });
        const shelfGeo = new THREE.BoxGeometry(item.w - 0.2, 0.08, item.d - 0.2);
        for (let sy = 1; sy <= 2; sy++) {
          const sMesh = new THREE.Mesh(shelfGeo, shelfMat);
          sMesh.position.set(0, item.h * (sy / 3), 0);
          sMesh.receiveShadow = true;
          group.add(sMesh);
        }

        const leftHinge = new THREE.Group();
        leftHinge.position.set(-item.w / 2 + 0.05, item.h / 2, item.d / 2);
        group.add(leftHinge);

        const rightHinge = new THREE.Group();
        rightHinge.position.set(item.w / 2 - 0.05, item.h / 2, item.d / 2);
        group.add(rightHinge);

        const doorW = (item.w - 0.15) / 2;
        const doorH = item.h - 0.2;
        const doorD = 0.08;

        const closetDoorMat = new THREE.MeshStandardMaterial({
          color: 0x482d7c,
          roughness: 0.2,
          metalness: 0.8
        });

        const leftDoorGeo = new THREE.BoxGeometry(doorW, doorH, doorD);
        doorLeft = new THREE.Mesh(leftDoorGeo, closetDoorMat);
        doorLeft.position.set(doorW / 2, 0, 0);
        doorLeft.castShadow = true;
        doorLeft.receiveShadow = true;
        leftHinge.add(doorLeft);

        const lHandleGeo = new THREE.BoxGeometry(0.04, 0.5, 0.04);
        const handlesMat = new THREE.MeshStandardMaterial({ color: 0xffdd00, roughness: 0.1, metalness: 0.9 });
        const lHandle = new THREE.Mesh(lHandleGeo, handlesMat);
        lHandle.position.set(doorW / 2 - 0.1, 0, doorD / 2 + 0.05);
        doorLeft.add(lHandle);

        const rightDoorGeo = new THREE.BoxGeometry(doorW, doorH, doorD);
        doorRight = new THREE.Mesh(rightDoorGeo, closetDoorMat);
        doorRight.position.set(-doorW / 2, 0, 0);
        doorRight.castShadow = true;
        doorRight.receiveShadow = true;
        rightHinge.add(doorRight);

        const rHandle = new THREE.Mesh(lHandleGeo, handlesMat);
        rHandle.position.set(-doorW / 2 + 0.1, 0, doorD / 2 + 0.05);
        doorRight.add(rHandle);
      }

      list.push({
        id: item.id,
        type: item.type,
        name: item.name,
        x: item.x,
        y: item.y,
        z: item.z,
        w: item.w,
        h: item.h,
        d: item.d,
        angle: 0,
        targetAngle: 0,
        isOpen: false,
        isBroken: false,
        rotationY: item.rotationY,
        group,
        doorLeft,
        doorRight,
        doorPanel,
        containsType: item.containsType,
        revealed: false
      });
    });

    interactablesRef.current = list;
  };

  // SPAWN DYNAMIC LEVEL OBJECTS/PROPS THAT THE PLAYER CAN GRAB AND PUNCH WITH!
  const spawnProps = (scene: THREE.Scene) => {
    // Clear old visual props
    (Object.values(meshesRef.current.props) as THREE.Object3D[]).forEach((m) => scene.remove(m));
    meshesRef.current.props = {};

    // Re-filter hazardsRef.current to remove old cannons before pushing new ones
    if (hazardsRef.current) {
      hazardsRef.current = hazardsRef.current.filter((haz) => {
        if (haz.type === "cannon") {
          // Dispose of any lingering children
          haz.meshGroup.traverse((child: any) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
              if (Array.isArray(child.material)) {
                child.material.forEach((mat: any) => mat.dispose());
              } else {
                child.material.dispose();
              }
            }
          });
          scene.remove(haz.meshGroup);
          return false;
        }
        return true;
      });
    }

    const items = [
      { id: "prop_1", name: "Heavy Block", color: "0xfc3003", w: 1.1, h: 1.1, d: 1.1, x: -10, y: 0.55, z: -8 },
      { id: "prop_2", name: "Weapon Crate", color: "0xff9e00", w: 1.2, h: 0.8, d: 1.2, x: 8, y: 0.4, z: -12 },
      { id: "prop_3", name: "Explosive Barrel", color: "0xd90429", w: 1.0, h: 1.6, d: 1.0, x: -14, y: 0.8, z: 12, isExplosive: true },
      { id: "prop_4", name: "Explosive Barrel", color: "0xd90429", w: 1.0, h: 1.6, d: 1.0, x: 12, y: 0.8, z: -3, isExplosive: true },
      { id: "prop_5", name: "Neon Cylinder", color: "0x00f5d4", w: 0.8, h: 1.4, d: 0.8, x: -6, y: 0.7, z: 18 },
      { id: "prop_6", name: "Power Rock", color: "0x9b5de5", w: 1.3, h: 1.3, d: 1.3, x: 18, y: 0.65, z: 15 },
      { id: "prop_7", name: "Explosive Barrel", color: "0xd90429", w: 1.0, h: 1.6, d: 1.0, x: 4, y: 0.8, z: 10, isExplosive: true },
      { id: "prop_8", name: "Explosive Barrel", color: "0xd90429", w: 1.0, h: 1.6, d: 1.0, x: -10, y: 0.8, z: -16, isExplosive: true },
      { id: "gun_laser", name: "Laser Rifle", color: "0x1d2d44", w: 0.35, h: 0.52, d: 1.8, x: -4, y: 0.26, z: -3, isGun: true, gunType: "laser", ammo: 24, maxAmmo: 24 },
      { id: "gun_plasma", name: "Plasma Blaster", color: "0x3e1f47", w: 0.45, h: 0.62, d: 1.4, x: 6, y: 0.31, z: 5, isGun: true, gunType: "plasma", ammo: 12, maxAmmo: 12 },
      { id: "gun_rocket", name: "Rocket Launcher", color: "0x2c3e50", w: 0.58, h: 0.68, d: 2.2, x: 0, y: 0.34, z: 10, isGun: true, gunType: "rocket", ammo: 5, maxAmmo: 5 },
      { id: "gun_grenade_1", name: "Frag Grenades", color: "0x1e5a1e", w: 0.45, h: 0.60, d: 0.45, x: -5, y: 0.30, z: 4, isGun: true, gunType: "grenade", ammo: 6, maxAmmo: 6 },
      // Throwable Cannons positioned around the map
      { id: "cannon_prop_0", name: "Sentry Cannon", color: "0x3c096c", w: 1.5, h: 2.2, d: 1.5, x: -32, y: 1.1, z: 0, isCannon: true },
      { id: "cannon_prop_1", name: "Sentry Cannon", color: "0x3c096c", w: 1.5, h: 2.2, d: 1.5, x: 32, y: 1.1, z: 0, isCannon: true },
      { id: "cannon_prop_2", name: "Sentry Cannon", color: "0x3c096c", w: 1.5, h: 2.2, d: 1.5, x: 0, y: 1.1, z: -32, isCannon: true },
      { id: "cannon_prop_3", name: "Sentry Cannon", color: "0x3c096c", w: 1.5, h: 2.2, d: 1.5, x: 0, y: 1.1, z: 32, isCannon: true },
    ];

    const propList: PropObject[] = [];

    items.forEach((item, idx) => {
      let geo: THREE.BufferGeometry;
      
      if (item.isGun) {
        if (item.gunType === "grenade") {
          geo = new THREE.SphereGeometry(0.25, 12, 12);
        } else {
          geo = new THREE.BoxGeometry(item.w, item.h, item.d);
        }
      } else if (item.isCannon) {
        geo = new THREE.BoxGeometry(item.w, item.h, item.d);
      } else if (item.name.includes("Cylinder") || item.name.includes("Barrel")) {
        geo = new THREE.CylinderGeometry(item.w/2, item.w/2, item.h, 16);
      } else {
        geo = new THREE.BoxGeometry(item.w, item.h, item.d);
      }

      let mat: THREE.Material;
      if (item.isCannon) {
        // Cannon group is visually complex, make parent helper mesh invisible
        mat = new THREE.MeshBasicMaterial({ visible: false, transparent: true, opacity: 0 });
      } else if (item.isGun && item.gunType === "grenade") {
        mat = new THREE.MeshStandardMaterial({
          color: parseInt(item.color),
          roughness: 0.6,
          metalness: 0.2,
        });
      } else {
        mat = new THREE.MeshStandardMaterial({
          color: parseInt(item.color),
          roughness: 0.35,
          metalness: 0.5,
        });
      }

      const mesh = new THREE.Mesh(geo, mat);

      // Construct Sentry Cannon visual hierarchy if isCannon is true
      if (item.isCannon) {
        // Pedestal turret stand
        const pedestalGeo = new THREE.CylinderGeometry(0.65, 0.95, 1.3, 16);
        const pedestalMat = new THREE.MeshStandardMaterial({
          color: 0x240046,
          roughness: 0.5,
          metalness: 0.8
        });
        const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
        pedestal.position.y = -0.45; // center is at parent y
        pedestal.castShadow = true;
        pedestal.receiveShadow = true;
        mesh.add(pedestal);

        // Dome swivel head
        const domeBarrelGroup = new THREE.Group();
        domeBarrelGroup.name = "dome_barrel_group";
        domeBarrelGroup.position.y = 0.25;

        // Static center-aiming rotation
        const initAngle = Math.atan2(-item.x, -item.z);
        domeBarrelGroup.rotation.y = initAngle;

        const domeGeo = new THREE.SphereGeometry(0.6, 16, 16);
        const domeMat = new THREE.MeshStandardMaterial({
          color: 0x3c096c,
          emissive: 0x1a052e,
          roughness: 0.3,
          metalness: 0.9,
        });
        const dome = new THREE.Mesh(domeGeo, domeMat);
        dome.castShadow = true;
        dome.receiveShadow = true;
        domeBarrelGroup.add(dome);

        // Twin barrels
        const barrelGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 8);
        const barrelMat = new THREE.MeshStandardMaterial({
          color: 0x00f5d4,
          emissive: 0x00b4d8,
          emissiveIntensity: 1.8,
          roughness: 0.1
        });

        // Left twin barrel
        const leftBarrel = new THREE.Mesh(barrelGeo, barrelMat);
        leftBarrel.rotation.x = Math.PI / 2;
        leftBarrel.position.set(-0.25, 0.05, 0.7);
        leftBarrel.castShadow = true;
        domeBarrelGroup.add(leftBarrel);

        // Right twin barrel
        const rightBarrel = new THREE.Mesh(barrelGeo, barrelMat);
        rightBarrel.rotation.x = Math.PI / 2;
        rightBarrel.position.set(0.25, 0.05, 0.7);
        rightBarrel.castShadow = true;
        domeBarrelGroup.add(rightBarrel);

        mesh.add(domeBarrelGroup);
      }

      // Craft visually impressive design for guns:
      if (item.isGun) {
        if (item.gunType === "grenade") {
          // Tactical green main body ribs
          const ribCount = 4;
          for (let r = 0; r < ribCount; r++) {
            const ribGeo = new THREE.BoxGeometry(0.52, 0.08, 0.52);
            const ribMat = new THREE.MeshStandardMaterial({
              color: 0x1d351d,
              roughness: 0.65,
              metalness: 0.2
            });
            const ribMesh = new THREE.Mesh(ribGeo, ribMat);
            ribMesh.position.set(0, -0.12 + r * 0.08, 0);
            mesh.add(ribMesh);
          }

          // Fuze head cylinder (on top of grenade)
          const fuzeGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8);
          const fuzeMat = new THREE.MeshStandardMaterial({
            color: 0x6e757d,
            metalness: 0.8,
            roughness: 0.3
          });
          const fuzeMesh = new THREE.Mesh(fuzeGeo, fuzeMat);
          fuzeMesh.position.set(0, 0.24, 0);
          mesh.add(fuzeMesh);

          // Lever/Handle strip
          const leverGeo = new THREE.BoxGeometry(0.05, 0.35, 0.06);
          const leverMat = new THREE.MeshStandardMaterial({
            color: 0x343a40,
            metalness: 0.7,
            roughness: 0.4
          });
          const leverMesh = new THREE.Mesh(leverGeo, leverMat);
          leverMesh.rotation.z = -0.15;
          leverMesh.position.set(0.12, 0.14, 0);
          mesh.add(leverMesh);

          // Safety Pin ring (Torus)
          const ringGeo = new THREE.TorusGeometry(0.08, 0.02, 8, 12);
          const ringMat = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            metalness: 0.9,
            roughness: 0.1
          });
          const ringMesh = new THREE.Mesh(ringGeo, ringMat);
          ringMesh.position.set(-0.13, 0.25, 0);
          mesh.add(ringMesh);
        } else {
          // Add a long barrel cylinder pointing forward (towards negative Z relative to the model)
          const barrelGeo = new THREE.CylinderGeometry(item.w * 0.38, item.w * 0.38, item.d * 1.05, 8);
          const barrelMat = new THREE.MeshStandardMaterial({
            color: 0x111111,
            roughness: 0.2,
            metalness: 0.9,
          });
          const barrelMesh = new THREE.Mesh(barrelGeo, barrelMat);
          // Align barrel forward along Z
          barrelMesh.rotation.x = Math.PI / 2;
          barrelMesh.position.set(0, item.h * 0.1, -item.d * 0.6); // extend forward
          mesh.add(barrelMesh);

          // Add a nice glowing scope
          const scopeGeo = new THREE.CylinderGeometry(item.w * 0.22, item.w * 0.22, item.d * 0.35, 8);
          const scopeColor = item.gunType === "laser" ? 0x00ffff : (item.gunType === "plasma" ? 0xff00ff : 0xff5500);
          const scopeMat = new THREE.MeshStandardMaterial({
            color: scopeColor,
            emissive: scopeColor,
            emissiveIntensity: 2.5,
            roughness: 0.1,
          });
          const scopeMesh = new THREE.Mesh(scopeGeo, scopeMat);
          scopeMesh.rotation.x = Math.PI / 2;
          scopeMesh.position.set(0, item.h * 0.65, -item.d * 0.1);
          mesh.add(scopeMesh);

          // Add a handle grip block
          const gripGeo = new THREE.BoxGeometry(item.w * 0.6, item.h * 1.3, item.w * 0.6);
          const gripMat = new THREE.MeshStandardMaterial({
            color: 0x090909,
            roughness: 0.8,
          });
          const gripMesh = new THREE.Mesh(gripGeo, gripMat);
          // angled slightly
          gripMesh.rotation.x = 0.25;
          gripMesh.position.set(0, -item.h * 0.85, item.d * 0.25);
          mesh.add(gripMesh);
        }
      }

      // Craft visually impressive design for explosive barrels:
      if (item.isExplosive) {
        // Add yellow warning hazard stripe in the middle
        const bandGeo = new THREE.CylinderGeometry(item.w/2 + 0.02, item.w/2 + 0.02, 0.32, 16);
        const bandMat = new THREE.MeshStandardMaterial({
          color: 0xffcc00,
          roughness: 0.25,
          emissive: 0xff7700,
          emissiveIntensity: 0.35,
        });
        const bandMesh = new THREE.Mesh(bandGeo, bandMat);
        bandMesh.position.set(0, 0, 0);
        mesh.add(bandMesh);

        // Add visual dark steel reinforcing rings
        const ringGeo = new THREE.CylinderGeometry(item.w/2 + 0.01, item.w/2 + 0.01, 0.06, 16);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0x1a1a1a,
          roughness: 0.45,
          metalness: 0.8,
        });
        const ring1 = new THREE.Mesh(ringGeo, ringMat);
        ring1.position.set(0, item.h * 0.25, 0);
        const ring2 = new THREE.Mesh(ringGeo, ringMat);
        ring2.position.set(0, -item.h * 0.25, 0);
        mesh.add(ring1);
        mesh.add(ring2);
      }

      mesh.position.set(item.x, item.y, item.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);

      meshesRef.current.props[item.id] = mesh;

      propList.push({
        id: item.id,
        name: item.name,
        position: { x: item.x, y: item.y, z: item.z },
        velocity: { x: 0, y: 0, z: 0 },
        width: item.w,
        height: item.h,
        depth: item.d,
        color: item.color,
        onGround: true,
        isHeld: false,
        thrownByPlayer: false,
        isExplosive: item.isExplosive || false,
        isExploded: false,
        isGun: item.isGun || false,
        ammo: item.ammo,
        maxAmmo: item.maxAmmo,
        gunType: item.gunType as any,
        isCannon: item.isCannon || false,
        cannonYaw: item.isCannon ? Math.atan2(-item.x, -item.z) : undefined,
      });

      // Register with active hazards list to periodic firing triggers
      if (item.isCannon) {
        hazardsRef.current.push({
          id: item.id,
          type: "cannon",
          center: { x: item.x, y: item.y, z: item.z },
          meshGroup: mesh,
          domeBarrelGroup: mesh.getObjectByName("dome_barrel_group") as THREE.Group,
          cooldownTimer: idx * 0.5,
        });
      }
    });

    // Re-associate hotbar references to the newly spawned guns so we don't have broken pointers
    if (gameLoopRef.current.hotbar) {
      for (let i = 0; i < gameLoopRef.current.hotbar.length; i++) {
        const hProp = gameLoopRef.current.hotbar[i];
        if (hProp) {
          // Find the new prop with the same ID or gunType in the freshly spawned propList
          const newProp = propList.find((p) => p.id === hProp.id || p.gunType === hProp.gunType);
          if (newProp) {
            // Restore ammo state from previous hotbar gun to the new one
            newProp.ammo = hProp.ammo;
            newProp.isHeld = true;
            newProp.onGround = false;
            gameLoopRef.current.hotbar[i] = newProp;
          } else {
            // Keep the old prop and add its mesh back to the scene if it was somehow missing
            const oldMesh = meshesRef.current.props[hProp.id];
            if (oldMesh) {
              scene.add(oldMesh);
            }
            propList.push(hProp);
          }
        }
      }
    }

    gameLoopRef.current.props = propList;
  };

  // TRIGGER EXPLOSION AT COORD, DEAL MASSIVE RADIAL DAMAGE AND IMPULSE FORCE
  const triggerExplosionAt = (scene: THREE.Scene, x: number, y: number, z: number, radius = 9.5) => {
    // 1. Play procedural epic sound
    sfx.playExplosion();

    // Spawn warm orange-red fiery dynamic point light at explosion position!
    spawnTempLight(x, y + 1.2, z, 0xff5500, 4.5, 28, 0.45);

    // 2. Spawn explosion particle bursts
    spawnParticlesAt({ x, y, z }, 0xff4500, 50, 4.2); // Fast fiery expand
    spawnParticlesAt({ x, y: y + 0.6, z }, 0xffaa00, 30, 2.8); // Yellow core sparkles
    spawnParticlesAt({ x, y, z }, 0x9d4edd, 25, 2.2); // Cosmic energy shockwave ripple
    spawnParticlesAt({ x, y, z }, 0x444444, 45, 2.0); // Dark smoke clouds

    // Trigger proximity camera shake
    if (gameLoopRef.current && gameLoopRef.current.player) {
      const p = gameLoopRef.current.player.position;
      const dist = Math.hypot(p.x - x, p.z - z);
      const intensity = Math.max(0, 1.45 - dist / 28);
      if (intensity > 0) {
        addCameraShake(intensity);
      }
    }

    // Break doors or blow doors open dynamically in the explosion radius!
    if (interactablesRef.current) {
      interactablesRef.current.forEach((obj) => {
        if (obj.isBroken) return;
        const dX = obj.x - x;
        const dZ = obj.z - z;
        const dist = Math.hypot(dX, dZ);
        if (dist < radius) {
          if (dist < 6.5) {
            // Smash door completely!
            obj.isBroken = true;
            sfx.playRagdollCrash();
            spawnParticlesAt({ x: obj.x, y: obj.y + 2.0, z: obj.z }, 0xffa200, 35, 3.0);
            spawnParticlesAt({ x: obj.x, y: obj.y + 1.0, z: obj.z }, 0x333333, 20, 2.0);
            
            // Set launch direction!
            const normX = dX / (dist + 0.01);
            const normZ = dZ / (dist + 0.01);
            const push = 25.0 * (1.0 - dist / radius);
            obj.bvx = normX * push;
            obj.bvy = 10.0 + Math.random() * 8.0;
            obj.bvz = normZ * push;
            obj.brx = (Math.random() - 0.5) * 10;
            obj.bry = (Math.random() - 0.5) * 10;
            obj.brz = (Math.random() - 0.5) * 10;
          } else {
            // Just blow it open!
            if (!obj.isOpen) {
              obj.isOpen = true;
              obj.targetAngle = 1.6;
              sfx.playPickup();
              spawnParticlesAt({ x: obj.x, y: obj.y + 0.5, z: obj.z }, 0x00f3ff, 15, 1.2);
            }
          }
        }
      });
    }

    // 2B. Spawn epic 3D expanding mesh visual effects (VFX)
    if (gameLoopRef.current && gameLoopRef.current.vfxList) {
      // 1. Core white flash sphere
      const flashGeo = new THREE.SphereGeometry(1.0, 16, 16);
      const flashMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
      });
      const flashMesh = new THREE.Mesh(flashGeo, flashMat);
      flashMesh.position.set(x, y + 0.5, z);
      scene.add(flashMesh);
      gameLoopRef.current.vfxList.push({
        mesh: flashMesh,
        type: "flash",
        maxAge: 0.15,
        age: 0,
        startScale: 0.2,
        endScale: 5.0,
        startOpacity: 0.95,
      });

      // 2. Expanding orange fire dome
      const fireGeo = new THREE.SphereGeometry(1.0, 16, 16);
      const fireMat = new THREE.MeshBasicMaterial({
        color: 0xff4f00,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      });
      const fireMesh = new THREE.Mesh(fireGeo, fireMat);
      fireMesh.position.set(x, y + 0.3, z);
      scene.add(fireMesh);
      gameLoopRef.current.vfxList.push({
        mesh: fireMesh,
        type: "fire",
        maxAge: 0.45,
        age: 0,
        startScale: 0.4,
        endScale: 9.2,
        startOpacity: 0.85,
      });

      // 3. Flat expanding purple/neon ground shockwave ring
      const ringGeo = new THREE.RingGeometry(0.1, 1.2, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xaa00ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.set(x, 0.08, z);
      ringMesh.rotation.x = -Math.PI / 2;
      scene.add(ringMesh);
      gameLoopRef.current.vfxList.push({
        mesh: ringMesh,
        type: "shockwave",
        maxAge: 0.55,
        age: 0,
        startScale: 0.2,
        endScale: 11.8,
        startOpacity: 0.9,
      });
    }

    // 3. Radial impulse force and damage boundaries checking
    const playerInst = gameLoopRef.current.player;
    const enemyList = gameLoopRef.current.enemies;
    const allChars = [playerInst, ...enemyList].filter(Boolean) as Character[];

    allChars.forEach((char) => {
      const dX = char.position.x - x;
      const dZ = char.position.z - z;
      const dY = (char.position.y + 1.25) - y; // core center offset
      const dist = Math.hypot(dX, dZ);

      if (dist < radius && Math.abs(dY) < radius) {
        const damageRatio = Math.max(0.1, 1.0 - (dist / radius));
        const finalDmg = Math.round(45 + damageRatio * 50); // High max damage (up to 95!)

        if (!char.isPlayer || !sandboxImmortalityRef.current) {
          char.health = Math.max(0, char.health - finalDmg);
        }
        spawnFloatingDamageText(char.position, finalDmg);
        if (finalDmg >= 55) {
          triggerSkyLightningFlash();
        }

        // Blow character into ragdoll flight immediately
        char.isRagdoll = true;
        initializeRagdollNodes(char);
        char.ragdollRecoverTimer = char.isPlayer ? 3.3 : 6.0;

        // Propagate heavy impulse vectors across all anatomical nodes!
        const pushForce = 38.0 + damageRatio * 45.0; // Dynamic force
        const normX = dist > 0.05 ? dX / dist : (Math.random() - 0.5);
        const normZ = dist > 0.05 ? dZ / dist : (Math.random() - 0.5);

        if (char.ragdollParticles) {
          char.ragdollParticles.forEach((p) => {
            p.velocity.x += normX * pushForce + (Math.random() - 0.5) * 6;
            p.velocity.y += 16.0 + damageRatio * 18.0 + Math.random() * 6; // High skyward thrust
            p.velocity.z += normZ * pushForce + (Math.random() - 0.5) * 6;
          });
        }

        if (!char.isPlayer) {
          gameLoopRef.current.score += 150;
          setScore(gameLoopRef.current.score);
        }
      }
    });

    // --- MULTIPLAYER: BLAST IMPACT PROPAGATION TO REMOTE LOBBY PLAYERS ---
    Object.keys(remotePlayersRef.current).forEach((rpId) => {
      const rp = remotePlayersRef.current[rpId];
      if (!rp || rp.health <= 0) return;

      const dX = rp.position.x - x;
      const dZ = rp.position.z - z;
      const dY = (rp.position.y + 1.25) - y;
      const dist = Math.hypot(dX, dZ);

      if (dist < radius && Math.abs(dY) < radius) {
        const damageRatio = Math.max(0.1, 1.0 - (dist / radius));
        const finalDmg = Math.round(45 + damageRatio * 50);

        spawnFloatingDamageText(rp.position, finalDmg);

        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({
            type: "damage_player",
            targetId: rpId,
            damage: finalDmg,
            isExplosion: true,
            position: { x, y, z }
          }));
        }
      }
    });

    // 4. Propagate explosive kinetic chains to adjacent explosive boxes or barrels!
    gameLoopRef.current.props.forEach((prop: PropObject) => {
      if (prop.isExplosive && !prop.isExploded) {
        const dX = prop.position.x - x;
        const dZ = prop.position.z - z;
        const dist = Math.hypot(dX, dZ);

        if (dist > 0.1 && dist < radius) {
          prop.isExploded = true;
          prop.isHeld = false;

          // Detonate sequential barrels slightly staggered for cinema quality!
          setTimeout(() => {
            const currentScene = sceneRef.current;
            if (currentScene) {
              const otherMesh = meshesRef.current.props[prop.id];
              if (otherMesh) currentScene.remove(otherMesh);
              triggerExplosionAt(currentScene, prop.position.x, prop.position.y, prop.position.z, radius);
            }
          }, 150);
        }
      }
    });
  };

  // Dynamic Level Waves
  const startNextWave = (waveNum: number) => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Respawn all levels props/barrels fresh for the wave!
    spawnProps(scene);

    // Clear old visual enemies
    gameLoopRef.current.enemies.forEach((enemy: EnemyAI) => {
      const meshes = meshesRef.current.enemies[enemy.id];
      if (meshes && meshes.container) {
        scene.remove(meshes.container);
      }
    });
    meshesRef.current.enemies = {};

    // Spawn new enemies based on current wave level
    const count = waveNum + 1;
    const newList: EnemyAI[] = [];

    const colors = [0xff4d6d, 0xff7096, 0xff85a1, 0xf72585, 0x7209b7];

    for (let i = 0; i < count; i++) {
      const id = `enemy_${i}_wave_${waveNum}`;
      // Spawn at random points around the arena periphery
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const radius = 25 + Math.random() * 6;
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;

      const randomColor = colors[i % colors.length];
      const charMesh = createCharacterMeshInstance(id, randomColor, false);
      meshesRef.current.enemies[id] = charMesh;

      newList.push({
        id,
        isPlayer: false,
        health: 100 + (waveNum - 1) * 20, // progressively strong values
        maxHealth: 100 + (waveNum - 1) * 20,
        stamina: 100,
        maxStamina: 100,
        position: { x, y: 0.1, z },
        velocity: { x: 0, y: 0, z: 0 },
        rotationY: Math.random() * Math.PI * 2,
        isGrounded: true,
        isSprinting: false,
        isCrouching: false,
        isSliding: false,
        slideTimer: 0,
        isJumping: false,
        activeAttack: null,
        attackProgress: 0,
        isRagdoll: false,
        ragdollParticles: [],
        ragdollRecoverTimer: 0,
        highFallWarning: false,
        lastFallSpeed: 0,
        comboCount: 0,
        comboTimer: 0,
        aiState: "patrol",
        patrolTarget: { x: (Math.random() - 0.5) * 30, y: 0, z: (Math.random() - 0.5) * 30 },
        aiTimer: 2 + Math.random() * 3,
      });
    }

    gameLoopRef.current.enemies = newList;
    setLevelWave(waveNum);
    setEnemyCount(count);
    sfx.playPowerUp();
  };

  const handleEntityAttackCheck = (
    attacker: Character, 
    targets: Character[], 
    attackType: "punch" | "kick"
  ) => {
    // Attack physical damage boundaries
    const hitRadius = attackType === "kick" ? 2.5 : 1.9;
    const angleRange = attackType === "kick" ? 1.0 : 1.3; // radians of cone face

    // Facing vector
    const faceX = Math.sin(attacker.rotationY);
    const faceZ = Math.cos(attacker.rotationY);

    // Check if we hit any explosive barrels!
    const activeScene = sceneRef.current;
    if (activeScene && gameLoopRef.current && gameLoopRef.current.props) {
      gameLoopRef.current.props.forEach((prop: PropObject) => {
        if (prop.isExplosive && !prop.isExploded) {
          const dX = prop.position.x - attacker.position.x;
          const dZ = prop.position.z - attacker.position.z;
          const dist = Math.hypot(dX, dZ);
          if (dist < hitRadius && Math.abs(prop.position.y - attacker.position.y) < 2.2) {
            const normX = dist > 0.05 ? dX / dist : faceX;
            const normZ = dist > 0.05 ? dZ / dist : faceZ;
            const dot = normX * faceX + normZ * faceZ;

            if (dot > Math.cos(angleRange)) {
              prop.isExploded = true;
              prop.isHeld = false;

              // Detonate and remove mesh
              const propMesh = meshesRef.current.props[prop.id];
              if (propMesh) {
                activeScene.remove(propMesh);
                delete meshesRef.current.props[prop.id];
              }

              triggerExplosionAt(activeScene, prop.position.x, prop.position.y, prop.position.z);
            }
          }
        }
      });
    }

    // Check if we hit any interactable cyber doors or closets!
    if (activeScene && interactablesRef.current) {
      interactablesRef.current.forEach((obj) => {
        if (obj.isBroken) return;
        const dX = obj.x - attacker.position.x;
        const dZ = obj.z - attacker.position.z;
        const dist = Math.hypot(dX, dZ);
        if (dist < hitRadius && Math.abs(obj.y + 2.0 - attacker.position.y) < 2.5) {
          const normX = dist > 0.05 ? dX / dist : faceX;
          const normZ = dist > 0.05 ? dZ / dist : faceZ;
          const dot = normX * faceX + normZ * faceZ;

          if (dot > Math.cos(angleRange)) {
            if (obj.type === "door") {
              if (attackType === "kick") {
                // KICK SMASHES AND SHATTERS IT DOWN!
                obj.isBroken = true;
                sfx.playRagdollCrash();
                spawnParticlesAt({ x: obj.x, y: obj.y + 2.0, z: obj.z }, 0x9d4edd, 30, 2.8);
                spawnParticlesAt({ x: obj.x, y: obj.y + 1.0, z: obj.z }, 0x333333, 15, 1.8);
                
                // Blast panel in attacker face direction!
                obj.bx = obj.x;
                obj.by = obj.y + 2.1;
                obj.bz = obj.z;
                obj.bvx = faceX * 24.0;
                obj.bvy = 7.0 + Math.random() * 5.0;
                obj.bvz = faceZ * 24.0;
                obj.brx = (Math.random() - 0.5) * 8;
                obj.bry = (Math.random() - 0.5) * 8;
                obj.brz = (Math.random() - 0.5) * 8;

                spawnFloatingDamageText({ x: obj.x, y: obj.y + 3.0, z: obj.z }, "DOOR BUSTED!");
                addCameraShake(0.85);
              } else {
                // Punch just opens/closes it or swings it
                obj.isOpen = !obj.isOpen;
                obj.targetAngle = obj.isOpen ? 1.6 : 0;
                sfx.playPickup();
                spawnParticlesAt({ x: obj.x, y: obj.y + 2.0, z: obj.z }, 0x00f3ff, 8, 1.0);
              }
            } else if (obj.type === "closet") {
              // Punching/kicking locker swings it open
              if (!obj.isOpen) {
                obj.isOpen = true;
                obj.targetAngle = 1.0;
                sfx.playPickup();
                spawnParticlesAt({ x: obj.x, y: obj.y + 2.0, z: obj.z }, 0xffa200, 10, 1.2);
              }
            }
          }
        }
      });
    }

    targets.forEach((target) => {
      if (target.isRagdoll && attackType !== "kick") return; // don't push flat targets unless kicking them away

      const dX = target.position.x - attacker.position.x;
      const dZ = target.position.z - attacker.position.z;
      const dY = target.position.y - attacker.position.y;
      const dist = Math.hypot(dX, dZ);

      if (dist < hitRadius && Math.abs(dY) < 2.0) {
        // Dot product to verify attacker is pointing towards target
        const normX = dX / dist;
        const normZ = dZ / dist;
        const dot = normX * faceX + normZ * faceZ;

        if (dot > Math.cos(angleRange)) {
          // Hits target!
          let dmg = attackType === "kick" ? 18 : 12;

          // Multiplier-based Damage Scaling for Player
          if (attacker.isPlayer) {
            const mult = 1.0 + (attacker.comboCount || 0) * 0.1; // e.g. 10 combo = 2x damage!
            dmg = Math.round(dmg * mult);
          }
          
          if (!target.isPlayer || !sandboxImmortalityRef.current) {
            target.health = Math.max(0, target.health - dmg);
          }
          spawnFloatingDamageText(target.position, dmg);

          // Stamina reward on hit
          if (attacker.isPlayer) {
            const staminaRecoverAmount = 8.0 + Math.min(12.0, (attacker.comboCount || 0) * 0.8);
            attacker.stamina = Math.min(attacker.maxStamina || 100, attacker.stamina + staminaRecoverAmount);
          }
          if (attackType === "kick" && Math.random() < 0.45) {
            spawnLightningBolt(attacker.position, target.position, 0xbf5aff);
          }

          // Spawn gorgeous multi-colored spark hit bursts
          spawnParticlesAt(target.position, attackType === "kick" ? 0xff00ff : 0x00f0ff, 15, 1.3);
          spawnParticlesAt(target.position, 0xffffff, 8, 1.0); // secondary white flash sparks

          // Add rapid dynamic screenshake on hits
          if (attacker.isPlayer) {
            addCameraShake(attackType === "kick" ? 0.35 : 0.2);
          } else if (target.isPlayer) {
            addCameraShake(0.45); // higher shake if player is hit
          }

          // Add a vertical glowing impact sphere (Anime action flash)
          if (activeScene && gameLoopRef.current && gameLoopRef.current.vfxList) {
            const sphereGeo = new THREE.SphereGeometry(0.35, 12, 12);
            const sphereMat = new THREE.MeshBasicMaterial({
              color: attackType === "kick" ? 0xff33cc : 0x33f5ff,
              transparent: true,
              opacity: 0.95,
              blending: THREE.AdditiveBlending
            });
            const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
            sphereMesh.position.set(target.position.x - faceX * 0.3, target.position.y + 1.25, target.position.z - faceZ * 0.3);
            activeScene.add(sphereMesh);
            gameLoopRef.current.vfxList.push({
              mesh: sphereMesh,
              type: "flash",
              maxAge: 0.15,
              age: 0,
              startScale: 0.25,
              endScale: 4.8,
              startOpacity: 0.95
            });
          }

          // Create punch/kick 3D shockwave rings!
          if (activeScene && gameLoopRef.current && gameLoopRef.current.vfxList) {
            const hColor = attackType === "kick" ? 0xff00cc : 0x00f5ff;
            const hGeo = new THREE.RingGeometry(0.1, 0.8, 16);
            const hMat = new THREE.MeshBasicMaterial({
              color: hColor,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.9,
            });
            const hMesh = new THREE.Mesh(hGeo, hMat);
            // Position flat at hit level height
            hMesh.position.set(target.position.x, target.position.y + 1.2, target.position.z);
            hMesh.rotation.x = -Math.PI / 2;
            activeScene.add(hMesh);
            gameLoopRef.current.vfxList.push({
              mesh: hMesh,
              type: "shockwave",
              maxAge: attackType === "kick" ? 0.28 : 0.22,
              age: 0,
              startScale: 0.2,
              endScale: attackType === "kick" ? 3.8 : 2.8,
              startOpacity: 0.9,
            });
          }

          if (attackType === "kick") {
            // Kick initiates full organic tumbling or temporary ragdoll knockouts!
            sfx.playKick();
            
            const shouldRagdoll = target.isPlayer 
              ? (target.health < 30 || Math.random() < 0.15) 
              : true;

            if (shouldRagdoll) {
              target.isRagdoll = true;
              initializeRagdollNodes(target);
              target.ragdollRecoverTimer = target.isPlayer ? 1.5 : 3.5; // Shorten player knockout recovery to 1.5s for fun gameplay
              
              // Impart a robust yet balanced visual lift and backward fling velocity directly to all parts
              target.ragdollParticles.forEach((p) => {
                p.velocity.x += faceX * 5.5 + (Math.random() - 0.5) * 1.5;
                p.velocity.z += faceZ * 5.5 + (Math.random() - 0.5) * 1.5;
                p.velocity.y += 4.5 + Math.random() * 1.5;
              });
            } else {
              // Otherwise, just a heavy knockback impulse so the player can still move and react
              target.velocity.x += faceX * 6.0;
              target.velocity.z += faceZ * 6.0;
              target.velocity.y += 2.0;
              
              // Brief stun visual particles
              spawnParticlesAt(target.position, 0xff00ff, 10, 1.0);
            }
            
            attacker.comboCount = (attacker.comboCount || 0) + 1;
            attacker.comboTimer = 3.0;

            if (attacker.isPlayer) {
              setScore((prev) => {
                const add = 25 * (attacker.comboCount || 1);
                gameLoopRef.current.score += add;
                return prev + add;
              });
              setComboCount(attacker.comboCount);

              // Spawn splashy combat phrases
              if (attacker.comboCount % 5 === 0) {
                const splashPhrases = ["SAVAGE!", "CRITICAL KICK!", "FLAWLESS!", "SKELETON SLAM!", "UNSTOPPABLE!"];
                const phrase = splashPhrases[Math.floor(Math.random() * splashPhrases.length)];
                spawnFloatingDamageText({ x: target.position.x, y: target.position.y + 1.2, z: target.position.z }, phrase);
              }
            }
          } else {
            // Punch handles immediate recoil micro-impulses without full collapsing unless dead
            sfx.playPunch();
            
            // Push-back impulse
            target.velocity.x += faceX * 7.5;
            target.velocity.z += faceZ * 7.5;
            target.velocity.y += 2.0;

            attacker.comboCount = (attacker.comboCount || 0) + 1;
            attacker.comboTimer = 3.0;

            if (attacker.isPlayer) {
              setScore((prev) => {
                const add = 10 * (attacker.comboCount || 1);
                gameLoopRef.current.score += add;
                return prev + add;
              });
              setComboCount(attacker.comboCount);

              // Spawn splashy combat phrases
              if (attacker.comboCount % 5 === 0) {
                const splashPhrases = ["CRUSH!", "SWEET PUNCH!", "SKELETON DECAY!", "BONE RATTLE!", "COMBO HIT!"];
                const phrase = splashPhrases[Math.floor(Math.random() * splashPhrases.length)];
                spawnFloatingDamageText({ x: target.position.x, y: target.position.y + 1.2, z: target.position.z }, phrase);
              }
            }

            if (target.health <= 0) {
              // Dies -> Collapse and Ragdoll!
              target.isRagdoll = true;
              initializeRagdollNodes(target);
              target.ragdollRecoverTimer = target.isPlayer ? 9999 : 9999; // permanent death status
            }
          }
        }
      }
    });
  };

  const createCarMeshInstance = (colorHex: number): THREE.Group => {
    const carGroup = new THREE.Group();

    // 1. Chassis (bottom base)
    const baseGeo = new THREE.BoxGeometry(2.4, 0.6, 4.2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.15,
      metalness: 0.8,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.55;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    carGroup.add(baseMesh);

    // 2. Cabin (cockpit)
    const cabGeo = new THREE.BoxGeometry(2.0, 0.7, 2.2);
    const cabMat = new THREE.MeshStandardMaterial({
      color: 0x111116,
      roughness: 0.05,
      metalness: 0.95,
      transparent: true,
      opacity: 0.85,
    });
    const cabMesh = new THREE.Mesh(cabGeo, cabMat);
    cabMesh.position.set(0, 0.65, -0.3); // shifted slightly back
    cabMesh.castShadow = true;
    baseMesh.add(cabMesh);

    // Decorative neon stripes on sides of cockpit
    const stripeGeo = new THREE.BoxGeometry(0.05, 0.15, 2.0);
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x00f3ff,
      emissive: 0x00f3ff,
      emissiveIntensity: 2.5,
    });
    const leftStripe = new THREE.Mesh(stripeGeo, stripeMat);
    leftStripe.position.set(-1.02, 0.0, 0.0);
    const rightStripe = leftStripe.clone();
    rightStripe.position.x = 1.02;
    cabMesh.add(leftStripe);
    cabMesh.add(rightStripe);

    // Headlights (glowing yellow cylinders at the front)
    const lightGeo = new THREE.BoxGeometry(0.3, 0.15, 0.15);
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xffffaa,
      emissive: 0xffffaa,
      emissiveIntensity: 3.0,
    });
    const leftLight = new THREE.Mesh(lightGeo, lightMat);
    leftLight.position.set(-0.9, 0.0, 2.11);
    const rightLight = leftLight.clone();
    rightLight.position.x = 0.9;
    baseMesh.add(leftLight);
    baseMesh.add(rightLight);

    // Taillights (glowing red at the back)
    const tailGeo = new THREE.BoxGeometry(0.4, 0.1, 0.1);
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff0033,
      emissive: 0xff0033,
      emissiveIntensity: 3.0,
    });
    const tailLight = new THREE.Mesh(tailGeo, tailMat);
    tailLight.position.set(0, 0.0, -2.11);
    baseMesh.add(tailLight);

    // 4 wheels
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 16);
    wheelGeo.rotateZ(Math.PI / 2); // align horizontally
    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x111115,
      roughness: 0.5,
      metalness: 0.2,
    });

    const wheelOffset = { x: 1.25, y: -0.2, z: 1.3 };
    const wheels: THREE.Mesh[] = [];

    // Left Front
    const lf = new THREE.Mesh(wheelGeo, wheelMat);
    lf.position.set(-wheelOffset.x, wheelOffset.y, wheelOffset.z);
    lf.castShadow = true;
    baseMesh.add(lf);
    wheels.push(lf);

    // Right Front
    const rf = new THREE.Mesh(wheelGeo, wheelMat);
    rf.position.set(wheelOffset.x, wheelOffset.y, wheelOffset.z);
    rf.castShadow = true;
    baseMesh.add(rf);
    wheels.push(rf);

    // Left Rear
    const lr = new THREE.Mesh(wheelGeo, wheelMat);
    lr.position.set(-wheelOffset.x, wheelOffset.y, -wheelOffset.z);
    lr.castShadow = true;
    baseMesh.add(lr);
    wheels.push(lr);

    // Right Rear
    const rr = new THREE.Mesh(wheelGeo, wheelMat);
    rr.position.set(wheelOffset.x, wheelOffset.y, -wheelOffset.z);
    rr.castShadow = true;
    baseMesh.add(rr);
    wheels.push(rr);

    // Add glowing rims/LEDs to wheels for that cyberpunk look
    const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.42, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const rimMat = new THREE.MeshBasicMaterial({
      color: colorHex,
    });
    wheels.forEach((w) => {
      const rim = new THREE.Mesh(rimGeo, rimMat);
      w.add(rim);
    });

    return carGroup;
  };

  const initializeCars = () => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Clear old car meshes if any
    if (gameLoopRef.current.cars) {
      gameLoopRef.current.cars.forEach((car: any) => {
        if (car.mesh) {
          scene.remove(car.mesh);
        }
      });
    }

    const cars: CarObject[] = [];

    // Spawn 3 cool cyber cars on main roads or open lanes!
    const spawnPoints = [
      { x: -30, y: 0, z: -10, color: 0x00f3ff }, // Neon cyan muscle car
      { x: 30, y: 0, z: 10, color: 0xff00ff },  // Pink sport cybercar
      { x: 0, y: 0, z: -40, color: 0xffaa00 },  // Yellow utility racer
    ];

    spawnPoints.forEach((pt, idx) => {
      const carGroup = createCarMeshInstance(pt.color);
      carGroup.position.set(pt.x, pt.y, pt.z);
      scene.add(carGroup);

      cars.push({
        id: `car_${idx}`,
        position: { x: pt.x, y: pt.y, z: pt.z },
        velocity: { x: 0, y: 0, z: 0 },
        speed: 0,
        rotationY: 0,
        width: 2.4,
        height: 1.4,
        depth: 4.2,
        color: pt.color,
        isRidden: false,
        steerAngle: 0,
        mesh: carGroup,
      });
    });

    gameLoopRef.current.cars = cars;
  };

  // Core 60FPS Game loop and solver (Main thread ticking)
  useEffect(() => {
    let animationId: number;
    let lastTime = performance.now();

    // Initializer
    setupThreeScene();
    initializeCars();

    const handleResize = () => {
      const container = mountRef.current;
      const renderer = rendererRef.current;
      const camera = cameraRef.current;
      if (container && renderer && camera) {
        const width = container.clientWidth;
        const height = container.clientHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      }
    };

    window.addEventListener("resize", handleResize);

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    if (mountRef.current) {
      resizeObserver.observe(mountRef.current);
    }
    
    // Spawn player mesh
    const playerInst = createCharacterMeshInstance("myplayer", 0xa2d2ff, true);
    meshesRef.current.player = playerInst;

    // Set player structure
    const initialPlayer: Character = {
      id: "myplayer",
      isPlayer: true,
      health: 100,
      maxHealth: 100,
      stamina: 100,
      maxStamina: 100,
      position: { x: 0, y: 1.5, z: 20 },
      velocity: { x: 0, y: 0, z: 0 },
      rotationY: Math.PI,
      isGrounded: true,
      isSprinting: false,
      isCrouching: false,
      isSliding: false,
      slideTimer: 0,
      isJumping: false,
      activeAttack: null,
      attackProgress: 0,
      isRagdoll: false,
      ragdollParticles: [],
      ragdollRecoverTimer: 0,
      highFallWarning: false,
      lastFallSpeed: 0,
      comboCount: 0,
      comboTimer: 0,
      isStaminaDepleted: false,
    };
    gameLoopRef.current.player = initialPlayer;

    // Build Props and Items
    spawnProps(sceneRef.current!);

    // Run wave 1
    startNextWave(1);

    // KEYBOARD INPUT TRACKING
    const handleKeyDown = (e: KeyboardEvent) => {
      // If typing in any input field (like multiplayer chat or name customization), ignore game commands
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        if (e.key === "Escape") {
          (document.activeElement as HTMLElement).blur();
        }
        return;
      }

      const k = e.key.toLowerCase();
      // sfx on-demand activation key check to allow early sound context
      if (["w","a","s","d","z","q"," ","shift","c","e","f","r"].includes(k)) {
        // Init context
        sfx.toggleSound(soundEnabledRef.current);
      }

      // Enter key: shortcut to focus chat field
      if (e.key === "Enter") {
        const chatInp = document.getElementById("chat-input-field");
        if (chatInp) {
          gameLoopRef.current.keys = {}; // Reset moving keys to prevent infinite run while typing
          chatInp.focus();
          e.preventDefault();
          return;
        }
      }

      gameLoopRef.current.keys[e.key] = true;
      gameLoopRef.current.keys[e.code] = true;
      gameLoopRef.current.keys[k] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }

      const k = e.key.toLowerCase();
      gameLoopRef.current.keys[e.key] = false;
      gameLoopRef.current.keys[e.code] = false;
      gameLoopRef.current.keys[k] = false;
    };

    // MOUSE DRAG DRIVEN CAMERA ORBIT TRACKING (Full 3D rotation)
    const handleMouseDown = (e: MouseEvent) => {
      gameLoopRef.current.mouse.down = true;
      gameLoopRef.current.mouse.lastX = e.clientX;
      gameLoopRef.current.mouse.lastY = e.clientY;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const loop = gameLoopRef.current;
      if (loop.mouse.down) {
        const deltaX = e.clientX - loop.mouse.lastX;
        const deltaY = e.clientY - loop.mouse.lastY;

        loop.cameraYaw -= deltaX * 0.007;
        // Expanded pitch bounds allowing players to tilt the camera upwards to look up at the sky or downwards safely
        loop.cameraPitch = Math.max(-0.64, Math.min(1.4, loop.cameraPitch + deltaY * 0.005));

        loop.mouse.lastX = e.clientX;
        loop.mouse.lastY = e.clientY;
      }
    };

    const handleMouseUp = () => {
      gameLoopRef.current.mouse.down = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    // Bind to mount container to restrict drag coordinates
    const viewEl = mountRef.current;
    if (viewEl) {
      viewEl.addEventListener("mousedown", handleMouseDown);
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }

    // MAIN ANIMATION / PHYSICS TICK LOOP (Iterates at 60 FPS)
    const tick = () => {
      const now = performance.now();
      // Cap dt to prevent massive simulation tunnel on lag spikes
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const loop = gameLoopRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const renderer = rendererRef.current;
      
      const player = loop.player as Character;
      const enemies = loop.enemies as EnemyAI[];
      const props = loop.props as PropObject[];
      const keys = loop.keys;

      // Hotbar slot selection key listeners (1, 2, 3, 4)
      if (keys["1"] || keys["Digit1"]) {
        keys["1"] = false; keys["Digit1"] = false;
        loop.activeSlotIndex = 0;
        sfx.playPickup();
      } else if (keys["2"] || keys["Digit2"]) {
        keys["2"] = false; keys["Digit2"] = false;
        loop.activeSlotIndex = 1;
        sfx.playPickup();
      } else if (keys["3"] || keys["Digit3"]) {
        keys["3"] = false; keys["Digit3"] = false;
        loop.activeSlotIndex = 2;
        sfx.playPickup();
      } else if (keys["4"] || keys["Digit4"]) {
        keys["4"] = false; keys["Digit4"] = false;
        loop.activeSlotIndex = 3;
        sfx.playPickup();
      }

      // Sync active hotbar slots visual states & sync to React states
      if (loop.hotbar) {
        loop.hotbar.forEach((slotProp: any, index: number) => {
          if (!slotProp) return;
          const mesh = meshesRef.current.props[slotProp.id];
          if (index === loop.activeSlotIndex) {
            slotProp.isHeld = true;
            slotProp.onGround = false;
            if (mesh) {
              mesh.visible = true;
            }
          } else {
            slotProp.isHeld = true;
            slotProp.onGround = false;
            if (player) {
              slotProp.position.x = player.position.x;
              slotProp.position.y = player.position.y + 1.8;
              slotProp.position.z = player.position.z;
            }
            if (mesh) {
              mesh.visible = false;
            }
          }
        });
        
        // Push state updates back to React
        setHotbar([...loop.hotbar]);
        setActiveSlot(loop.activeSlotIndex);
        const currentActiveGun = loop.hotbar[loop.activeSlotIndex];
        setActiveGun(currentActiveGun ? { ...currentActiveGun } : null);
      }

      const heldNonGun = props ? props.find((p) => p.isHeld && !p.isGun) : undefined;
      const activeHotbarGun = loop.hotbar ? loop.hotbar[loop.activeSlotIndex] : null;
      const heldProp = heldNonGun || activeHotbarGun;
      const heldEnemy = enemies ? enemies.find((e) => e.isHeld) : undefined;

      if (!player || !scene || !camera || !renderer) {
        animationId = requestAnimationFrame(tick);
        return;
      }

      // Check level victory state (all enemies cleared!)
      const allDefeated = enemies.length > 0 && enemies.every((e) => e.health <= 0);
      if (allDefeated || loop.victoryBannerTimer > 0) {
        loop.victoryBannerTimer += dt;
        if (loop.victoryBannerTimer > 2.0) {
          // Next level!
          loop.victoryBannerTimer = 0;
          loop.wave += 1;
          startNextWave(loop.wave);
        }
      }

      // COMBO COUNTER CLEARER
      if (player.comboTimer > 0) {
        player.comboTimer -= dt;
        if (player.comboTimer <= 0) {
          player.comboCount = 0;
          setComboCount(0);
        }
      }

      // ACTIVE SANDBOX SPEED AND GRAVITY ACCELERATIONS
      const localGravity = sandboxGravityRef.current;
      const speedMul = sandboxSpeedMultiplierRef.current;

      // ==========================================
      // 1. UPDATE PLAYER PHYSICS AND CONTROLS
      // ==========================================
      if (player.isRagdoll) {
        setPlayerStateText("RAGDOLL COLLAPSE!");
        syncRagdollPhysics(player, dt, localGravity);

        // Check if player has depleted all health
        if (player.health <= 0) {
          onSetGameState(GameState.GAMEOVER);
        } else {
          // Temporary ragdoll recovery timer countdown (e.g. from hard falls)
          player.ragdollRecoverTimer -= dt;
          if (player.ragdollRecoverTimer <= 0) {
            player.isRagdoll = false;
            player.ragdollParticles = []; // Clear ragdoll particles to regenerate them fresh next knockdown
            setPlayerStateText("RECOVERING...");
            sfx.playPowerUp();
            // Stagger position upward to prevent clipping
            player.position.y += 1.5;
            player.velocity = { x: 0, y: 0, z: 0 };
          }
        }
      } else {
        let riddenCar = (loop.cars as CarObject[])?.find((c) => c.isRidden);

        // Proximity Approach Interaction Handler: Auto-mount unridden vehicle when close
        if (!riddenCar) {
          const approachThreshold = 2.6;
          const carsList = loop.cars as CarObject[];
          if (carsList) {
            const nearestUnriddenCar = carsList.find((car) => {
              if (car.isRidden) return false;
              const d = Math.hypot(car.position.x - player.position.x, car.position.z - player.position.z);
              return d < approachThreshold && Math.abs(car.position.y - player.position.y) < 2.5;
            });

            if (nearestUnriddenCar) {
              nearestUnriddenCar.isRidden = true;
              riddenCar = nearestUnriddenCar;
              if (heldProp) heldProp.isHeld = false;
              if (heldEnemy) heldEnemy.isHeld = false;
              sfx.playPowerUp();
              spawnFloatingDamageText(player.position, "VEHICLE MOUNTED!");
            }
          }
        }

        if (riddenCar) {
          setPlayerStateText("DRIVING CYBERCAR");

          // Lock player coordinate transformation inside car cabin, matching velocity exactly to avoid movement desync
          player.position.x = riddenCar.position.x;
          player.position.y = riddenCar.position.y + 0.6;
          player.position.z = riddenCar.position.z;
          player.velocity.x = riddenCar.velocity.x;
          player.velocity.y = riddenCar.velocity.y;
          player.velocity.z = riddenCar.velocity.z;
          player.rotationY = riddenCar.rotationY;
          player.isGrounded = true;

          // Exit Car interaction
          if (keys["e"] || keys["KeyE"] || keys["keye"]) {
            keys["e"] = false;
            keys["KeyE"] = false;
            keys["keye"] = false;
            riddenCar.isRidden = false;
            // Spawn player slightly to the side of the car
            player.position.x += Math.cos(riddenCar.rotationY) * 1.8;
            player.position.z += -Math.sin(riddenCar.rotationY) * 1.8;
            player.position.y = 1.0;
            player.velocity = { x: 0, y: 0, z: 0 };
            sfx.playPickup();
            spawnFloatingDamageText(player.position, "EXITED CAR");
          }
        } else {
          // --- NORMAL PLAYABLE STATE CONTROLS ---
        setPlayerStateText(
          player.isSliding ? "SLIDING!" : 
          player.isCrouching ? "CROUCHING" : 
          player.isSprinting ? "SPRINTING" : "NORMAL"
        );

        // Get movement input direction relative to visual Orbit Camera
        let inputX = 0;
        let inputZ = 0;

        if (keys["w"] || keys["z"] || keys["ArrowUp"] || keys["KeyW"] || keys["KeyZ"]) inputZ -= 1;
        if (keys["s"] || keys["ArrowDown"] || keys["KeyS"]) inputZ += 1;
        if (keys["a"] || keys["q"] || keys["ArrowLeft"] || keys["KeyA"] || keys["KeyQ"]) inputX += 1;
        if (keys["d"] || keys["ArrowRight"] || keys["KeyD"]) inputX -= 1;

        const hasMovement = inputX !== 0 || inputZ !== 0;

        // Vector projections relative to view angle
        const camFaceX = Math.sin(loop.cameraYaw);
        const camFaceZ = Math.cos(loop.cameraYaw);

        const moveDir = new THREE.Vector3(0, 0, 0);
        const isHoldingSomething = !!heldProp || !!heldEnemy;

        if (isHoldingSomething) {
          // Advanced aim systems auto-lock/align with camera direction!
          const targetRot = loop.cameraYaw + Math.PI;
          let diff = targetRot - player.rotationY;
          while (diff < -Math.PI) diff += Math.PI * 2;
          while (diff > Math.PI) diff -= Math.PI * 2;
          player.rotationY += diff * 0.22; // Quick turn rate for instant aiming snap
        }

        if (hasMovement) {
          // Forward/backward vector
          moveDir.x += camFaceX * inputZ;
          moveDir.z += camFaceZ * inputZ;
          // Sideways strafe vector
          // Perpendicular left/right
          moveDir.x += -camFaceZ * inputX;
          moveDir.z += camFaceX * inputX;

          moveDir.normalize();

          // Smoothly rotate player to match movement if NOT holding/aiming something
          if (!isHoldingSomething) {
            const targetRot = Math.atan2(moveDir.x, moveDir.z);
            // Angle interpolation
            let diff = targetRot - player.rotationY;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            player.rotationY += diff * 0.18;
          }
        }

        // Crouch and Sprint status configurations
        if (player.stamina <= 0) {
          player.isStaminaDepleted = true;
        } else if (player.isStaminaDepleted && player.stamina >= 25) {
          player.isStaminaDepleted = false;
        }

        const wantSprint = (!!keys["shift"] || !!keys["Shift"] || !!keys["ShiftLeft"] || !!keys["ShiftRight"]) && !player.isStaminaDepleted && player.stamina > 0 && hasMovement;
        const wantCrouch = !!keys["c"] || !!keys["Control"] || !!keys["KeyC"];

        // State Machine checking slide activation (Sprinting + Crouching triggers sliding)
        if (wantSprint && wantCrouch && !player.isSliding) {
          player.isSliding = true;
          player.slideTimer = 0.85; // slide for fixed duration
          sfx.playSlide();
        }

        if (player.isSliding) {
          player.slideTimer -= dt;
          if (player.slideTimer <= 0) {
            player.isSliding = false;
          }
          // Drain stamina quickly
          player.stamina = Math.max(0, player.stamina - dt * 38);

          // Spawn gorgeous continuous friction sparks and dust clouds!
          if (Math.random() < 0.45) {
            const slideFootPos = {
              x: player.position.x + (Math.random() - 0.5) * 0.4,
              y: player.position.y + 0.1,
              z: player.position.z + (Math.random() - 0.5) * 0.4
            };
            // Bright cybernetic cyan Sparks
            spawnParticlesAt(slideFootPos, 0x00f3ff, 2, 0.7);
            // Thick friction gray smoke
            spawnParticlesAt(slideFootPos, 0xcccccc, 1, 0.4);
          }
        } else {
          player.isCrouching = wantCrouch;
          player.isSprinting = wantSprint;
          
          if (player.isSprinting) {
            player.stamina = Math.max(0, player.stamina - dt * 25);
          } else {
            // Restore stamina (faster recovery if crouching!)
            const recoverySpeed = player.isCrouching ? 22 : 15;
            player.stamina = Math.min(player.maxStamina, player.stamina + dt * recoverySpeed);
          }
        }

        // Speed settings
        let currentMaxSpeed = 5.0; // wall speed
        if (player.isSliding) {
          // Slide starts with a powerful acceleration dash and decays to simulate friction
          const progress = player.slideTimer / 0.85; // 1 to 0
          currentMaxSpeed = 6.0 + 8.5 * progress;
        } else if (player.isSprinting) {
          currentMaxSpeed = 8.5; // sprinting
        } else if (player.isCrouching) {
          currentMaxSpeed = 2.4; // crouched walk is slower
        }

        currentMaxSpeed *= speedMul;

        // Apply friction or input acceleration
        if (hasMovement && !player.isSliding) {
          player.velocity.x += moveDir.x * 24 * dt;
          player.velocity.z += moveDir.z * 24 * dt;
        } else if (player.isSliding) {
          // Slide utilizes inertia fading
          const headingX = Math.sin(player.rotationY);
          const headingZ = Math.cos(player.rotationY);
          player.velocity.x += headingX * 8 * dt;
          player.velocity.z += headingZ * 8 * dt;
        } else {
          // Friction dampening on ground
          const drag = player.isGrounded ? 8.0 : 1.5;
          player.velocity.x -= player.velocity.x * drag * dt;
          player.velocity.z -= player.velocity.z * drag * dt;
        }

        // Clamp speed
        const currentXZSpeed = Math.hypot(player.velocity.x, player.velocity.z);
        if (currentXZSpeed > currentMaxSpeed) {
          player.velocity.x = (player.velocity.x / currentXZSpeed) * currentMaxSpeed;
          player.velocity.z = (player.velocity.z / currentXZSpeed) * currentMaxSpeed;
        }

        // JUMP MECHANIC
        if (keys[" "] && player.isGrounded && !player.isSliding) {
          player.velocity.y = 8.5; // Jump power
          player.isGrounded = false;
          sfx.playJump();
          spawnParticlesAt(player.position, 0x9d4edd, 8);
        }

        // CONTINUOUS COLLISION DETECTION (CCD) FOR PLAYER VIA SUB-STEPPING
        const pSubSteps = 4;
        const pSubDt = dt / pSubSteps;

        for (let s = 0; s < pSubSteps; s++) {
          // Apply standard Gravity
          player.velocity.y -= (localGravity * dt) / pSubSteps;

          // Apply kinematics movement
          player.position.x += player.velocity.x * pSubDt;
          player.position.y += player.velocity.y * pSubDt;
          player.position.z += player.velocity.z * pSubDt;

          // Arena Boundaries capping (expanded from 78 to 118 for 240x240 map size)
          const b = 118.0; // radius boundaries
          player.position.x = Math.max(-b, Math.min(b, player.position.x));
          player.position.z = Math.max(-b, Math.min(b, player.position.z));

          // Ground boundaries and Fall/Shock detection logic
          if (player.position.y < 0.05) {
            player.position.y = 0.05;

            // Catch if hard land triggers high fall ragdoll!
            if (!player.isGrounded) {
              const hitSpeed = Math.abs(player.velocity.y);
              player.lastFallSpeed = hitSpeed;

              if (hitSpeed > 17.5) {
                // FELL FROM TALL HEIGHT! Collapse dynamically into hilarious knockout ragdoll
                player.isRagdoll = true;
                initializeRagdollNodes(player);
                player.ragdollRecoverTimer = 2.8; // dizzy out!
                sfx.playRagdollCrash();
                spawnParticlesAt(player.position, 0xff0055, 30, 2);

                if (!sandboxImmortalityRef.current) {
                  const fDmg = Math.floor((hitSpeed - 15) * 5);
                  player.health = Math.max(0, player.health - fDmg);
                  spawnFloatingDamageText(player.position, fDmg);
                }
              } else if (hitSpeed > 10) {
                sfx.playPunch(); // thud impact sound
                spawnParticlesAt(player.position, 0xffbb00, 10);
              }
            }
            
            player.velocity.y = 0;
            player.isGrounded = true;
          }

          // ENVIRONMENT OBSTACLES COLLISIONS
          // Rigid boundaries so player is pressed away from blocks
          const colliders: Array<{ w: number; h: number; d: number; x: number; y: number; z: number }> = [];

          if (staticObstaclesRef.current) {
            staticObstaclesRef.current.forEach((obs) => {
              if (obs.noCollision) return;
              if (obs.type === "bounce" || obs.type === "boost") return; // Non-blocking triggers
              colliders.push({
                w: obs.w,
                h: obs.h,
                d: obs.d,
                x: obs.x,
                y: obs.y,
                z: obs.z
              });
            });
          }

          // DYNAMICAL ARCH-DOOR & CLOSET CAVITY COLLISION BOXES!
          if (interactablesRef.current) {
            interactablesRef.current.forEach((obj) => {
              if (obj.isBroken) return; // broken doors don't block anymore
              
              if (obj.type === "door") {
                if (!obj.isOpen) {
                  const isRotatedY = Math.abs(obj.rotationY - Math.PI/2) < 0.1 || Math.abs(obj.rotationY - 1.57) < 0.1;
                  colliders.push({
                    w: isRotatedY ? obj.d : obj.w,
                    h: obj.h,
                    d: isRotatedY ? obj.w : obj.d,
                    x: obj.x,
                    y: obj.y + obj.h / 2,
                    z: obj.z
                  });
                } else {
                  const isRotatedY = Math.abs(obj.rotationY - Math.PI/2) < 0.1 || Math.abs(obj.rotationY - 1.57) < 0.1;
                  const pillarOffset = obj.w / 2 + 0.2;
                  if (!isRotatedY) {
                    colliders.push({ w: 0.4, h: obj.h, d: 0.6, x: obj.x - pillarOffset, y: obj.y, z: obj.z });
                    colliders.push({ w: 0.4, h: obj.h, d: 0.6, x: obj.x + pillarOffset, y: obj.y, z: obj.z });
                  } else {
                    colliders.push({ w: 0.6, h: obj.h, d: 0.4, x: obj.x, y: obj.y, z: obj.z - pillarOffset });
                    colliders.push({ w: 0.6, h: obj.h, d: 0.4, x: obj.x, y: obj.y, z: obj.z + pillarOffset });
                  }
                }
              } else if (obj.type === "closet") {
                if (!obj.isOpen) {
                  const isRotatedY = Math.abs(obj.rotationY - Math.PI/2) < 0.1 || Math.abs(obj.rotationY - 1.57) < 0.1;
                  colliders.push({
                    w: isRotatedY ? obj.d : obj.w,
                    h: obj.h,
                    d: isRotatedY ? obj.w : obj.d,
                    x: obj.x,
                    y: obj.y + obj.h / 2,
                    z: obj.z
                  });
                } else {
                  const isRotatedY = Math.abs(obj.rotationY - Math.PI/2) < 0.1 || Math.abs(obj.rotationY - 1.57) < 0.1;
                  if (!isRotatedY) {
                    colliders.push({ w: obj.w, h: obj.h, d: 0.15, x: obj.x, y: obj.y + obj.h / 2, z: obj.z - obj.d / 2 + 0.075 });
                    colliders.push({ w: 0.15, h: obj.h, d: obj.d, x: obj.x - obj.w / 2 + 0.075, y: obj.y + obj.h / 2, z: obj.z });
                    colliders.push({ w: 0.15, h: obj.h, d: obj.d, x: obj.x + obj.w / 2 - 0.075, y: obj.y + obj.h / 2, z: obj.z });
                  } else {
                    colliders.push({ w: 0.15, h: obj.h, d: obj.w, x: obj.x - obj.d / 2 + 0.075, y: obj.y + obj.h / 2, z: obj.z });
                    colliders.push({ w: obj.d, h: obj.h, d: 0.15, x: obj.x, y: obj.y + obj.h / 2, z: obj.z - obj.w / 2 + 0.075 });
                    colliders.push({ w: obj.d, h: obj.h, d: 0.15, x: obj.x, y: obj.y + obj.h / 2, z: obj.z + obj.w / 2 - 0.075 });
                  }
                }
              }
            });
          }

          colliders.forEach((box) => {
            const halfW = box.w / 2;
            const halfD = box.d / 2;
            const pRadius = 0.7;

            // check bounding limits
            const inX = Math.abs(player.position.x - box.x) < (halfW + pRadius);
            const inZ = Math.abs(player.position.z - box.z) < (halfD + pRadius);
            const inY = player.position.y < (box.y + box.h/2) && (player.position.y + 1.8) > (box.y - box.h/2);

            if (inX && inZ && inY) {
              // Determine shallowest penetration to snap out
              const overlapX = (halfW + pRadius) - Math.abs(player.position.x - box.x);
              const overlapZ = (halfD + pRadius) - Math.abs(player.position.z - box.z);
              const overlapY = (box.y + box.h/2) - player.position.y;

              if (overlapY < 0.5 && player.velocity.y < 0) {
                // Land on topmost surface
                player.position.y = box.y + box.h/2;
                player.velocity.y = 0;
                player.isGrounded = true;
              } else {
                // Wall push back
                if (overlapX < overlapZ) {
                  player.position.x += player.position.x > box.x ? overlapX : -overlapX;
                  player.velocity.x *= -0.1;
                } else {
                  player.position.z += player.position.z > box.z ? overlapZ : -overlapZ;
                  player.velocity.z *= -0.1;
                }
              }
            }
          });
        }

        // CHECK SPECIAL INTERACTIVE PARKOUR OBJECT TRIGGERS (BOUNCE, BOOST, SPIKES)
        if (staticObstaclesRef.current) {
          staticObstaclesRef.current.forEach((obs) => {
            if (obs.noCollision) return;
            const halfW = obs.w / 2;
            const halfD = obs.d / 2;
            const pRadius = 0.5;

            // Check if player is directly on top or inside bounding box
            const inX = Math.abs(player.position.x - obs.x) < (halfW + pRadius);
            const inZ = Math.abs(player.position.z - obs.z) < (halfD + pRadius);
            const topY = obs.y + obs.h / 2;
            const inY = (obs.type === "bounce" || obs.type === "boost")
              ? (player.position.y >= (topY - 0.6) && player.position.y <= (topY + 0.8))
              : (player.position.y >= (topY - 0.25) && player.position.y <= (topY + 0.4));

            if (inX && inZ && inY) {
              if (obs.type === "bounce") {
                // TRAMPOLINE BOUNCE!
                player.velocity.y = obs.power || 18.0;
                player.isGrounded = false;
                sfx.playJump();
                // Splash green particle rings
                spawnParticlesAt({ x: obs.x, y: topY + 0.1, z: obs.z }, 0x39ff14, 25, 2.2);
                triggerSkyLightningFlash(); // screen flash trigger
              } else if (obs.type === "boost") {
                // SPEED BOOST PAD!
                const bDir = obs.boostDir || { x: 0, y: 0, z: -1 };
                player.velocity.x = bDir.x * 28.0;
                player.velocity.z = bDir.z * 28.0;
                if (bDir.y) {
                  player.velocity.y = bDir.y * 14.0;
                  player.isGrounded = false;
                }
                sfx.playSlide();
                // Speed trails
                spawnParticlesAt(player.position, 0xffaa00, 15, 2.2);
              } else if (obs.type === "spike") {
                // LETHAL METALLIC SPIKES!
                const dmg = 25.0 * dt; // persistent piercing tick
                if (!sandboxImmortalityRef.current) {
                  player.health = Math.max(0, player.health - dmg);
                }

                // Piercing bleed fx
                if (Math.random() < 0.22) {
                  spawnParticlesAt(player.position, 0xff0033, 10, 1.4);
                  sfx.playPunch(); // sound impact
                }

                // Force velocity launch to escape the spike bed
                player.velocity.y = 8.0;
                player.velocity.x += (player.position.x - obs.x) * 12.0 * dt;
                player.velocity.z += (player.position.z - obs.z) * 12.0 * dt;
                player.isGrounded = false;

                // Pain knockdown dizzy ragdoll!
                if (!player.isRagdoll && Math.random() < 0.1) {
                  player.isRagdoll = true;
                  initializeRagdollNodes(player);
                  player.ragdollRecoverTimer = 1.8;
                  sfx.playRagdollCrash();
                  spawnParticlesAt(player.position, 0xff0033, 20, 1.8);
                }
              }
            }
          });
        }

        // --- ATTACK TRIGGER MANAGEMENT ---
        if (player.activeAttack) {
          player.attackProgress += dt * 5.5; // punch animation speed
          if (player.attackProgress >= 1.0) {
            player.activeAttack = null;
            player.attackProgress = 0;
          }
        } else {
          // Check attack key triggers
          if (keys["f"] || keys["KeyF"] || keys["ClickLeft"]) {
            keys["f"] = false;
            keys["KeyF"] = false;
            keys["ClickLeft"] = false;

            if (heldProp && heldProp.isGun) {
              if (heldProp.ammo !== undefined && heldProp.ammo > 0) {
                heldProp.ammo -= 1;
                player.activeAttack = "punch"; // triggers rapid visual thrust animation
                player.attackProgress = 0.2; // faster punch reset for visual recoil kickback
                
                // Fire projectile!
                const headHeadingX = Math.sin(player.rotationY);
                const headHeadingZ = Math.cos(player.rotationY);

                const pitchAngle = -loop.cameraPitch; // negative pitch = look up
                const cosP = Math.cos(pitchAngle);

                const bulletId = "bullet_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6);
                
                // Spawn a bit away from body matching hands/barrel tip
                const bX = player.position.x + headHeadingX * 1.5;
                const bY = player.position.y + 1.8 + Math.sin(pitchAngle) * 1.0;
                const bZ = player.position.z + headHeadingZ * 1.5;

                let bulletSpd = 125.0;
                let bColor = 0x00f3ff;
                let bDmg = 35;
                let isRocket = false;
                let isPlasma = false;
                let isPlayerGrenade = false;

                if (heldProp.gunType === "plasma") {
                  bulletSpd = 50.0;
                  bColor = 0xff00ff;
                  bDmg = 55;
                  isPlasma = true;
                } else if (heldProp.gunType === "rocket") {
                  bulletSpd = 70.0;
                  bColor = 0xff9900;
                  bDmg = 100;
                  isRocket = true;
                } else if (heldProp.gunType === "grenade") {
                  bulletSpd = 26.0; // thrown velocity speed
                  bColor = 0x1e5a1e; // tactical military green
                  bDmg = 110; // high area of effect explosive damage
                  isPlayerGrenade = true;
                }

                const bVelX = headHeadingX * bulletSpd * cosP;
                // Add positive Y offset to give physical grenades a beautiful initial lob arc upward!
                const bVelY = Math.sin(pitchAngle) * bulletSpd + (isPlayerGrenade ? 8.0 : 0);
                const bVelZ = headHeadingZ * bulletSpd * cosP;

                const proj = {
                  id: bulletId,
                  position: { x: bX, y: bY, z: bZ },
                  velocity: { x: bVelX, y: bVelY, z: bVelZ },
                  color: bColor,
                  damage: bDmg,
                  isRocket,
                  isPlasma,
                  isPlayerGrenade,
                  byPlayer: true,
                  age: 0,
                  maxAge: isPlayerGrenade ? 2.5 : (isRocket ? 3.5 : (isPlasma ? 4.5 : 2.5)),
                  bounces: 0,
                };

                loop.projectiles.push(proj);

                if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                  wsRef.current.send(JSON.stringify({
                    type: "shoot",
                    projId: bulletId,
                    startX: bX,
                    startY: bY,
                    startZ: bZ,
                    velX: bVelX,
                    velY: bVelY,
                    velZ: bVelZ,
                    gunType: heldProp.gunType,
                    damage: bDmg
                  }));
                }

                // Spawn 3D tracer mesh for the bullet
                let projGeo;
                let projMat;
                if (isPlasma) {
                  projGeo = new THREE.SphereGeometry(0.35, 8, 8);
                  projMat = new THREE.MeshBasicMaterial({
                    color: bColor,
                    transparent: true,
                    opacity: 0.95,
                    blending: THREE.AdditiveBlending,
                  });
                } else if (isRocket) {
                  projGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.7, 8);
                  projMat = new THREE.MeshBasicMaterial({
                    color: bColor,
                    transparent: true,
                    opacity: 0.95,
                    blending: THREE.AdditiveBlending,
                  });
                } else if (isPlayerGrenade) {
                  // A beautiful segmented grenade projectile mesh!
                  projGeo = new THREE.SphereGeometry(0.24, 10, 10);
                  projMat = new THREE.MeshStandardMaterial({
                    color: 0x1e5a1e,
                    roughness: 0.6,
                    metalness: 0.2
                  });
                } else {
                  projGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8);
                  projMat = new THREE.MeshBasicMaterial({
                    color: bColor,
                    transparent: true,
                    opacity: 0.95,
                    blending: THREE.AdditiveBlending,
                  });
                }

                const projMesh = new THREE.Mesh(projGeo, projMat);
                if (isPlayerGrenade) {
                  // Add beautiful segmented tactical ribs to the thrown grenade projectile
                  const ribCount = 4;
                  for (let r = 0; r < ribCount; r++) {
                    const ribGeo = new THREE.BoxGeometry(0.50, 0.08, 0.50);
                    const ribMat = new THREE.MeshStandardMaterial({
                      color: 0x143c14,
                      roughness: 0.65,
                      metalness: 0.2
                    });
                    const ribMesh = new THREE.Mesh(ribGeo, ribMat);
                    ribMesh.position.set(0, -0.10 + r * 0.07, 0);
                    projMesh.add(ribMesh);
                  }

                  // Fuze head
                  const fuzeGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.18, 8);
                  const fuzeMat = new THREE.MeshStandardMaterial({
                    color: 0x6e757d,
                    metalness: 0.8,
                    roughness: 0.3
                  });
                  const fuzeMesh = new THREE.Mesh(fuzeGeo, fuzeMat);
                  fuzeMesh.position.set(0, 0.22, 0);
                  projMesh.add(fuzeMesh);

                  // Lever strip
                  const leverGeo = new THREE.BoxGeometry(0.04, 0.30, 0.05);
                  const leverMat = new THREE.MeshStandardMaterial({
                    color: 0x343a40,
                    metalness: 0.7,
                    roughness: 0.4
                  });
                  const leverMesh = new THREE.Mesh(leverGeo, leverMat);
                  leverMesh.rotation.z = -0.15;
                  leverMesh.position.set(0.10, 0.12, 0);
                  projMesh.add(leverMesh);
                } else if (!isPlasma) {
                  projMesh.rotation.x = Math.PI / 2;
                }
                
                projMesh.position.set(bX, bY, bZ);
                if (scene) {
                  scene.add(projMesh);
                }
                meshesRef.current.projectiles[bulletId] = projMesh;

                // Fire recoil
                loop.cameraPitch = Math.min(1.4, loop.cameraPitch + (isRocket ? 0.08 : (isPlasma ? 0.04 : (isPlayerGrenade ? 0.01 : 0.02))));

                // Sound Effect!
                if (isRocket) {
                  sfx.playRocketFire();
                } else if (isPlasma) {
                  sfx.playPlasmaBlast();
                } else if (isPlayerGrenade) {
                  sfx.playThrowObject(); // nice tactical thud slide
                } else {
                  sfx.playLaserShot();
                }

                spawnParticlesAt({ x: bX, y: bY, z: bZ }, bColor, 12, 1.8);
              } else {
                // Out of ammo! CLICK click Click
                sfx.playThrowObject();
                spawnParticlesAt(player.position, 0x444444, 4, 0.5);
              }
            } else {
              player.activeAttack = "punch";
              player.attackProgress = 0;
              // Run hit boundary damage check!
              handleEntityAttackCheck(player, enemies, "punch");
            }
          } else if (keys["r"] || keys["KeyR"] || keys["ClickRight"]) {
            keys["r"] = false;
            keys["KeyR"] = false;
            keys["ClickRight"] = false;

            if (player.isStaminaDepleted || player.stamina < 15) {
              spawnFloatingDamageText(player.position, "NEED STAMINA!");
              sfx.playThrowObject(); // Fail thud sound
            } else {
              player.activeAttack = "kick";
              player.attackProgress = 0;
              player.stamina = Math.max(0, player.stamina - 15);
              handleEntityAttackCheck(player, enemies, "kick");
            }
          }
        }

        // ==========================================
        // PICK UP AND THROW OBJECT MECHANICS
        // ==========================================

        // Drop current weapon/held item with G key
        if (keys["g"] || keys["KeyG"]) {
          keys["g"] = false;
          keys["KeyG"] = false;

          if (heldNonGun) {
            // Drop non-gun (crate or barrel)
            heldNonGun.isHeld = false;
            heldNonGun.onGround = false;

            const headHeadingX = Math.sin(player.rotationY);
            const headHeadingZ = Math.cos(player.rotationY);
            heldNonGun.position.x = player.position.x + headHeadingX * 1.3;
            heldNonGun.position.y = player.position.y + 0.6;
            heldNonGun.position.z = player.position.z + headHeadingZ * 1.3;

            heldNonGun.velocity.x = headHeadingX * 5.0 + player.velocity.x * 0.5;
            heldNonGun.velocity.y = 2.0;
            heldNonGun.velocity.z = headHeadingZ * 5.0 + player.velocity.z * 0.5;

            sfx.playPickup();
            setHeldPropName(null);
            spawnParticlesAt(heldNonGun.position, 0xcccccc, 10, 1.2);
          } else if (activeHotbarGun) {
            // Drop weapon in current hotbar slot
            const droppedGun = activeHotbarGun;
            loop.hotbar[loop.activeSlotIndex] = null;

            droppedGun.isHeld = false;
            droppedGun.onGround = false;

            const headHeadingX = Math.sin(player.rotationY);
            const headHeadingZ = Math.cos(player.rotationY);
            droppedGun.position.x = player.position.x + headHeadingX * 1.3;
            droppedGun.position.y = player.position.y + 1.2;
            droppedGun.position.z = player.position.z + headHeadingZ * 1.3;

            droppedGun.velocity.x = headHeadingX * 6.0 + player.velocity.x;
            droppedGun.velocity.y = 3.0;
            droppedGun.velocity.z = headHeadingZ * 6.0 + player.velocity.z;

            // Ensure mesh is visible in scene again
            const mesh = meshesRef.current.props[droppedGun.id];
            if (mesh) {
              mesh.visible = true;
            }

            sfx.playPickup();
            setHotbar([...loop.hotbar]);
            setActiveGun(null);
            spawnParticlesAt(droppedGun.position, 0x00ffcc, 12, 1.5);
          }
        }

        if (heldNonGun) {
          setHeldPropName(heldNonGun.name);

          // Anchor prop position visual point overhead
          const frontOffset = 1.1;
          const headHeadingX = Math.sin(player.rotationY);
          const headHeadingZ = Math.cos(player.rotationY);

          heldNonGun.position.x = player.position.x + headHeadingX * frontOffset;
          heldNonGun.position.z = player.position.z + headHeadingZ * frontOffset;
          heldNonGun.position.y = player.position.y + 3.3; // Held high overhead matching lifting pose

          // Throw command "E" trigger
          if (keys["e"] || keys["KeyE"] || keys["keye"]) {
            keys["e"] = false;
            keys["KeyE"] = false;
            keys["keye"] = false;
            heldNonGun.isHeld = false;
            heldNonGun.thrownByPlayer = true;
            
            // Launch prop extremely fast & powerful matching both Horizontal & Vertical look curves!
            const pitchAngle = -loop.cameraPitch; // negative pitch = look up
            const speedVal = 88.0;
            const cosP = Math.cos(pitchAngle);

            const tVelX = headHeadingX * speedVal * cosP;
            const tVelY = Math.sin(pitchAngle) * speedVal + 12.0;
            const tVelZ = headHeadingZ * speedVal * cosP;
            
            heldNonGun.velocity.x = tVelX;
            heldNonGun.velocity.y = tVelY;
            heldNonGun.velocity.z = tVelZ;
            heldNonGun.onGround = false;

            // Trigger player visual throw animation
            player.activeAttack = "throw";
            player.attackProgress = 0;

            sfx.playThrowObject();
            setHeldPropName(null);
            spawnParticlesAt(player.position, 0xffaa00, 35, 2.5);
          }
        } else if (activeHotbarGun) {
          // It's a gun! Position it at shoulder/chest height, but do NOT do throw command "E" trigger.
          // Set heldPropName to null as guns use the special Weapon HUD instead of throw banner
          setHeldPropName(null);

          const frontOffset = 1.0;
          const headHeadingX = Math.sin(player.rotationY);
          const headHeadingZ = Math.cos(player.rotationY);

          activeHotbarGun.position.x = player.position.x + headHeadingX * frontOffset;
          activeHotbarGun.position.z = player.position.z + headHeadingZ * frontOffset;
          activeHotbarGun.position.y = player.position.y + 1.8; // shoulder/chest height for guns
        } else if (heldEnemy) {
          setHeldPropName(
            heldEnemy.health <= 0 
              ? "Holding Enemy by Legs! [SLAM: Left-Click / F] [THROW: E]" 
              : "Holding Living Enemy by Legs! [SLAM: Left-Click / F] [THROW: E]"
          );
          const frontOffset = 1.1;
          const headHeadingX = Math.sin(player.rotationY);
          const headHeadingZ = Math.cos(player.rotationY);

          // Position enemy torso and head/limbs high overhead centered above the player
          const targetX = player.position.x + headHeadingX * frontOffset;
          const targetY = player.position.y + 3.2; // Adjusted lower so player reaches legs
          const targetZ = player.position.z + headHeadingZ * frontOffset;

          heldEnemy.position.x = targetX;
          heldEnemy.position.y = targetY;
          heldEnemy.position.z = targetZ;
          heldEnemy.velocity.x = 0;
          heldEnemy.velocity.y = 0;
          heldEnemy.velocity.z = 0;

          // Update ragdoll particle positions: Invert Y offset to show they are grabbed by the legs and head hangs upside down!
          if (heldEnemy.ragdollParticles && heldEnemy.ragdollParticles.length > 0) {
            heldEnemy.ragdollParticles.forEach((p) => {
              // Legs originalOffset Y is -0.9, head is +1.3, torso is 0
              // Inverting the originalOffset.y of the ragdoll parts makes legs go up/remain held, head/arms dangle down!
              const modifiedYOffset = -p.originalOffset.y * 0.9;
              p.position.x = targetX + p.originalOffset.x * 0.6;
              p.position.y = targetY + modifiedYOffset;
              p.position.z = targetZ + p.originalOffset.z * 0.6;
              p.velocity.x = 0;
              p.velocity.y = 0;
              p.velocity.z = 0;
            });
          }

          // SLAAM TRIGGER (Left-Click or F key)
          if (keys["f"] || keys["KeyF"] || keys["ClickLeft"] || keys["r"] || keys["KeyR"] || keys["ClickRight"]) {
            keys["f"] = false;
            keys["KeyF"] = false;
            keys["ClickLeft"] = false;
            keys["r"] = false;
            keys["KeyR"] = false;
            keys["ClickRight"] = false;

            if (player.isStaminaDepleted || player.stamina < 25) {
              spawnFloatingDamageText(player.position, "NEED STAMINA!");
              sfx.playThrowObject(); // fail thud sound
            } else {
              player.stamina = Math.max(0, player.stamina - 25);

              heldEnemy.isHeld = false;
              heldEnemy.thrownByPlayer = true;
              heldEnemy.ragdollRecoverTimer = 6.0; // keep unconscious for much longer after a heavy slam

            // Slam location in front on the ground
            const slamX = player.position.x + headHeadingX * 2.2;
            const slamY = 0.4;
            const slamZ = player.position.z + headHeadingZ * 2.2;

            heldEnemy.position.x = slamX;
            heldEnemy.position.y = slamY;
            heldEnemy.position.z = slamZ;
            heldEnemy.velocity.x = headHeadingX * 12.0;
            heldEnemy.velocity.y = -26.0; // intense vertical smash
            heldEnemy.velocity.z = headHeadingZ * 12.0;

            if (heldEnemy.ragdollParticles) {
              heldEnemy.ragdollParticles.forEach((p) => {
                p.position.x = slamX + (Math.random() - 0.5) * 0.3;
                p.position.y = slamY + 0.3;
                p.position.z = slamZ + (Math.random() - 0.5) * 0.3;
                p.velocity.x = heldEnemy.velocity.x;
                p.velocity.y = heldEnemy.velocity.y;
                p.velocity.z = heldEnemy.velocity.z;
              });
            }

            // High custom slam damage with combo scaling
            const mult = 1.0 + (player.comboCount || 0) * 0.1;
            const finalSlamDmg = Math.round(45 * mult);
            heldEnemy.health = Math.max(0, heldEnemy.health - finalSlamDmg);
            spawnFloatingDamageText({ x: slamX, y: slamY, z: slamZ }, finalSlamDmg);

            // Stamina reward on slam
            const staminaRecoverAmount = 15.0 + Math.min(15.0, (player.comboCount || 0) * 1.2);
            player.stamina = Math.min(player.maxStamina || 100, player.stamina + staminaRecoverAmount);

            // Trigger an epic lightning strike from the sky (Y = 15) directly onto the slam point!
            spawnLightningBolt({ x: slamX, y: 15.0, z: slamZ }, { x: slamX, y: slamY, z: slamZ }, 0xffd700);

            // Dynamic camera shake! (Triggered by the powerful slam)
            addCameraShake(1.6);

            // Combo count increment
            player.comboCount = (player.comboCount || 0) + 1;
            player.comboTimer = 3.0;
            setComboCount(player.comboCount);

            // Spawn dynamic slam impact words
            const slamPhrases = ["BODYSYSLAM!", "CRATER!!!", "OOF!!", "SKELETON SPLAT!", "GRAVITY SMASH!"];
            const phrase = slamPhrases[Math.floor(Math.random() * slamPhrases.length)];
            spawnFloatingDamageText({ x: slamX, y: slamY + 1.5, z: slamZ }, phrase);

            // Visual active attack slam animation trigger
            player.activeAttack = "slam";
            player.attackProgress = 0;

            // SFX & VFX trigger
            sfx.playRagdollCrash();
            sfx.playKick();
            setHeldPropName(null);

            // Ground fiery particles and shockwave rings
            spawnParticlesAt({ x: slamX, y: slamY, z: slamZ }, 0xff3b30, 35, 2.5); // fiery red
            spawnParticlesAt({ x: slamX, y: slamY, z: slamZ }, 0xff9500, 20, 1.8); // electric orange
            spawnParticlesAt({ x: slamX, y: slamY, z: slamZ }, 0xffffff, 10, 1.2); // flash core

            if (scene) {
              const ringGeo = new THREE.RingGeometry(0.1, 1.2, 32);
              const ringMat = new THREE.MeshBasicMaterial({
                color: 0xff1e27, // Crimson fury shockwave
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.95,
              });
              const ringMesh = new THREE.Mesh(ringGeo, ringMat);
              ringMesh.position.set(slamX, 0.08, slamZ);
              ringMesh.rotation.x = -Math.PI / 2;
              scene.add(ringMesh);

              loop.vfxList.push({
                mesh: ringMesh,
                type: "shockwave",
                maxAge: 0.65,
                age: 0,
                startScale: 0.2,
                endScale: 15.0, // Majestic superwide ring!
                startOpacity: 0.95,
              });
            }

            // Radial splash damage check for surrounding enemies!
            enemies.forEach((other) => {
              if (other !== heldEnemy && other.health > 0) {
                const distToSlam = Math.hypot(other.position.x - slamX, other.position.z - slamZ);
                if (distToSlam < 5.5) {
                  const splashDmg = Math.round(35 * (1.0 - distToSlam / 5.5));
                  if (splashDmg > 0) {
                    other.health = Math.max(0, other.health - splashDmg);
                    spawnFloatingDamageText(other.position, splashDmg);
                    other.isRagdoll = true;
                    initializeRagdollNodes(other);
                    other.ragdollRecoverTimer = 4.2;

                    // Blow away from center of slam
                    const dirX = distToSlam > 0.1 ? (other.position.x - slamX) / distToSlam : (Math.random() - 0.5);
                    const dirZ = distToSlam > 0.1 ? (other.position.z - slamZ) / distToSlam : (Math.random() - 0.5);
                    
                    if (other.ragdollParticles) {
                      other.ragdollParticles.forEach((p) => {
                        p.velocity.x += dirX * 18.0;
                        p.velocity.y += 12.0 + Math.random() * 5.0;
                        p.velocity.z += dirZ * 18.0;
                      });
                    }
                    spawnParticlesAt(other.position, 0xff0044, 15, 1.4);
                  }
                }
              }
            });
          }
        }
          // Throw command "E" trigger for enemy
          else if (keys["e"] || keys["KeyE"] || keys["keye"]) {
            keys["e"] = false;
            keys["KeyE"] = false;
            keys["keye"] = false;
            heldEnemy.isHeld = false;
            heldEnemy.thrownByPlayer = true;
            heldEnemy.ragdollRecoverTimer = 4.0; // Keep ragdolled for a while when thrown

            // Rocket-throw speed matching both Horizontal & Vertical look curves!
            const pitchAngle = -loop.cameraPitch; // negative pitch = look up
            const speedVal = 100.0;
            const cosP = Math.cos(pitchAngle);

            const tVelX = headHeadingX * speedVal * cosP;
            const tVelY = Math.sin(pitchAngle) * speedVal + 14.0;
            const tVelZ = headHeadingZ * speedVal * cosP;

            heldEnemy.velocity.x = tVelX;
            heldEnemy.velocity.y = tVelY;
            heldEnemy.velocity.z = tVelZ;

            if (heldEnemy.ragdollParticles) {
              heldEnemy.ragdollParticles.forEach((p) => {
                p.velocity.x = tVelX + (Math.random() - 0.5) * 6;
                p.velocity.y = tVelY + Math.random() * 4;
                p.velocity.z = tVelZ + (Math.random() - 0.5) * 6;
              });
            }

            // Trigger player visual throw animation
            player.activeAttack = "throw";
            player.attackProgress = 0;

            sfx.playThrowObject();
            setHeldPropName(null);
            spawnParticlesAt(player.position, 0xff3300, 40, 2.8);
          }
        } else {
          if (activeHotbarGun) {
            setHeldPropName(null);
            const frontOffset = 1.0;
            const headHeadingX = Math.sin(player.rotationY);
            const headHeadingZ = Math.cos(player.rotationY);

            activeHotbarGun.position.x = player.position.x + headHeadingX * frontOffset;
            activeHotbarGun.position.z = player.position.z + headHeadingZ * frontOffset;
            activeHotbarGun.position.y = player.position.y + 1.8; // shoulder height
          } else {
            setHeldPropName(null);
          }

          // Pickup command trigger check
          if (keys["e"] || keys["KeyE"] || keys["keye"]) {
            keys["e"] = false;
            keys["KeyE"] = false;
            keys["keye"] = false;

            // Check for nearby car first!
            let nearestCar: CarObject | null = null;
            let nearestCarDist = 4.0;
            const carsList = loop.cars as CarObject[];
            if (carsList) {
              carsList.forEach((car) => {
                if (car.isRidden) return;
                const d = Math.hypot(car.position.x - player.position.x, car.position.z - player.position.z);
                if (d < nearestCarDist && Math.abs(car.position.y - player.position.y) < 2.5) {
                  nearestCarDist = d;
                  nearestCar = car;
                }
              });
            }

            if (nearestCar) {
              (nearestCar as CarObject).isRidden = true;
              // Clear any leftover E key flags to be completely safe
              keys["e"] = false;
              keys["KeyE"] = false;
              keys["keye"] = false;
              sfx.playPowerUp();
              spawnFloatingDamageText(player.position, "DRIVING MODE!");
            } else {
              // Prioritize interactables (doors/closets)!
              let closestInteractable: any = null;
              let closestInteractableDist = 3.4;
              if (interactablesRef.current) {
                interactablesRef.current.forEach((obj) => {
                  if (obj.isBroken) return;
                  const d = Math.hypot(obj.x - player.position.x, obj.z - player.position.z);
                  if (d < closestInteractableDist && Math.abs(obj.y - player.position.y) < 2.5) {
                    closestInteractableDist = d;
                    closestInteractable = obj;
                  }
                });
              }

              if (closestInteractable) {
                // Toggle it!
                closestInteractable.isOpen = !closestInteractable.isOpen;
                closestInteractable.targetAngle = closestInteractable.isOpen ? 1.6 : 0.0;
                sfx.playPickup();
                
                const partColor = closestInteractable.type === "door" ? 0x00f3ff : 0xffaa00;
                spawnParticlesAt({ x: closestInteractable.x, y: closestInteractable.y + 2.0, z: closestInteractable.z }, partColor, 15, 1.2);
                spawnFloatingDamageText({ x: closestInteractable.x, y: closestInteractable.y + 3.0, z: closestInteractable.z }, closestInteractable.isOpen ? "OPENING" : "CLOSING");
              } else {
                // Find closest free prop or alive enemy within range (3.4 units)
                let closestProp: PropObject | null = null;
                let closestEnemy: EnemyAI | null = null;
                let bestDist = 3.4;

                props.forEach((p) => {
                  if (p.isExploded) return;
                const d = Math.hypot(
                  p.position.x - player.position.x,
                  p.position.z - player.position.z
                );
                // Allow picking up a gun even if it was previously in our hotbar but now dropped/disassociated
                if (d < bestDist && !p.isHeld) {
                  bestDist = d;
                  closestProp = p;
                }
              });

              enemies.forEach((e) => {
                // Allow grabbing any alive enemy! They instantly convert to floppy ragdolls
                if (e.health > 0 && !e.isHeld) {
                  const d = Math.hypot(
                    e.position.x - player.position.x,
                    e.position.z - player.position.z
                  );
                  if (d < bestDist) {
                    bestDist = d;
                    closestProp = null; // Prioritize the even closer target
                    closestEnemy = e;
                  }
                }
              });

              if (closestProp) {
                const propObj = closestProp as PropObject;
                if (propObj.isGun) {
                  // Custom Hotbar pickup and swap logic
                  let targetSlotIndex = loop.activeSlotIndex;
                  
                  // If current active slot has a gun, look for first empty slot in hotbar
                  if (loop.hotbar[targetSlotIndex] !== null) {
                    const emptyIdx = loop.hotbar.findIndex((slot: any) => slot === null);
                    if (emptyIdx !== -1) {
                      targetSlotIndex = emptyIdx;
                    }
                  }
                  
                  const existingGun = loop.hotbar[targetSlotIndex];
                  if (existingGun) {
                    // Drop existing gun back onto ground!
                    existingGun.isHeld = false;
                    existingGun.onGround = false;
                    existingGun.position.x = player.position.x;
                    existingGun.position.y = player.position.y + 0.5;
                    existingGun.position.z = player.position.z;
                    existingGun.velocity.x = (Math.random() - 0.5) * 4;
                    existingGun.velocity.y = 4.0;
                    existingGun.velocity.z = (Math.random() - 0.5) * 4;
                    
                    const mesh = meshesRef.current.props[existingGun.id];
                    if (mesh) {
                      mesh.visible = true;
                    }
                  }
                  
                  // Equip new gun
                  propObj.isHeld = true;
                  propObj.onGround = false;
                  loop.hotbar[targetSlotIndex] = propObj;
                  loop.activeSlotIndex = targetSlotIndex;
                  
                  sfx.playPickup();
                  spawnParticlesAt(propObj.position, 0x00ffcc, 15);
                  
                  // Sync states back to React
                  setHotbar([...loop.hotbar]);
                  setActiveSlot(targetSlotIndex);
                  setActiveGun({ ...propObj });
                } else {
                  // Normal prop pickup (crate/barrel)
                  propObj.isHeld = true;
                  propObj.onGround = false;
                  sfx.playPickup();
                  spawnParticlesAt(propObj.position, 0x00ffcc, 8);
                }
              } else if (closestEnemy) {
                // GRABBING INSTANTLY RAGDOLLS ENEMY!
                (closestEnemy as EnemyAI).isHeld = true;
                (closestEnemy as EnemyAI).isRagdoll = true;
                initializeRagdollNodes(closestEnemy as EnemyAI);
                (closestEnemy as EnemyAI).ragdollRecoverTimer = 10.0; // Prevent recovery while being held
                sfx.playPickup();
                spawnParticlesAt((closestEnemy as EnemyAI).position, 0xff00ff, 15);
              }
            }
          }
        }
      }
    }

      // Sync state back to React UI for HUD sliders
      setPlayerHP(Math.round(player.health));
      setPlayerStamina(Math.round(player.stamina));
      setIsStaminaLocked(!!player.isStaminaDepleted);
      setComboTimer(player.comboTimer);

      const isDriving = !!(loop.cars as CarObject[])?.some((c) => c.isRidden);
      if (isPlayerDriving !== isDriving) {
        setIsPlayerDriving(isDriving);
      }

      // 1B. PROXIMITY LIFT NOTIFIER & INTERACTIVE FLOATING PROMPTS
      let localNearest: string | null = null;
      if (!player.isRagdoll && !heldNonGun && !heldEnemy) {
        let bestDistLocal = 3.4;
        props.forEach((p) => {
          if (p.isExploded || p.isHeld) return;
          const d = Math.hypot(p.position.x - player.position.x, p.position.z - player.position.z);
          if (d < bestDistLocal && Math.abs(p.position.y - player.position.y) < 2.5) {
            bestDistLocal = d;
            if (p.isGun) {
              localNearest = `EQUIP ${p.name.toUpperCase()} [E]`;
            } else {
              localNearest = `LIFT ${p.name.toUpperCase()} [E]`;
            }
          }
        });
        enemies.forEach((e) => {
          if (e.health <= 0 || e.isHeld) return;
          const d = Math.hypot(e.position.x - player.position.x, e.position.z - player.position.z);
          if (d < bestDistLocal && Math.abs(e.position.y - player.position.y) < 2.5) {
            bestDistLocal = d;
            localNearest = "Fighter (" + Math.round(e.health) + " HP)";
          }
        });

        // Scan nearby cars
        const carsList = loop.cars as CarObject[];
        if (carsList) {
          carsList.forEach((car) => {
            if (car.isRidden) return;
            const d = Math.hypot(car.position.x - player.position.x, car.position.z - player.position.z);
            if (d < bestDistLocal && Math.abs(car.position.y - player.position.y) < 2.5) {
              bestDistLocal = d;
              localNearest = "Cybercar (E to Drive)";
            }
          });
        }

        // Scan nearby doors/closets
        if (interactablesRef.current) {
          interactablesRef.current.forEach((obj) => {
            if (obj.isBroken) return;
            const d = Math.hypot(obj.x - player.position.x, obj.z - player.position.z);
            if (d < bestDistLocal && Math.abs(obj.y - player.position.y) < 2.5) {
              bestDistLocal = d;
              if (obj.type === "door") {
                localNearest = `${obj.name}: ${obj.isOpen ? "CLOSE [E]" : "OPEN [E]"}`;
              } else {
                localNearest = `${obj.name}: ${obj.isOpen ? "CLOSE [E]" : "OPEN [E]"}`;
              }
            }
          });
        }
      }
      if (nearestPickName !== localNearest) {
        setNearestPickName(localNearest);
      }

      // 1C. ADVANCED TRIPLE-ENERGY TRAJECTORY PROJECTION SYSTEM
      const helper = aimHelperRef.current;
      if (helper) {
        if (!player.isRagdoll && (heldProp || heldEnemy)) {
          helper.group.visible = true;

          const isExplosive = heldProp?.isExplosive || false;
          const activeColor = isExplosive ? 0xff3700 : (heldEnemy ? 0xcc00ff : 0x00f3ff);

          // Render appropriate luminous aura
          helper.dots.forEach((dot) => {
            const mat = dot.material as THREE.MeshStandardMaterial;
            if (mat) {
              mat.color.setHex(activeColor);
              mat.emissive.setHex(activeColor);
              if (isExplosive) {
                mat.emissiveIntensity = 2.0 + Math.sin(performance.now() * 0.015) * 0.8;
              } else {
                mat.emissiveIntensity = 2.2;
              }
            }
          });

          const ringMat = helper.targetRing.material as THREE.MeshStandardMaterial;
          if (ringMat) {
            ringMat.color.setHex(activeColor);
            ringMat.emissive.setHex(activeColor);
            ringMat.emissiveIntensity = 2.5;
          }

          const isGun = heldProp?.isGun || false;
          const isPhysArc = !isGun || (heldProp && heldProp.gunType === "grenade");
          const frontOffset = isGun ? 1.4 : 1.1;
          const headHeadingX = Math.sin(player.rotationY);
          const headHeadingZ = Math.cos(player.rotationY);

          const startX = player.position.x + headHeadingX * frontOffset;
          const startZ = player.position.z + headHeadingZ * frontOffset;
          let startY = player.position.y + 1.8; // shoulder height for guns

          if (!isGun) {
            startY = heldProp ? (player.position.y + 3.3) : (player.position.y + 3.6);
          }

          const pitchAngle = -loop.cameraPitch; // negative pitch = look up
          let speedVal = heldProp ? (isGun ? 120.0 : 88.0) : 100.0;
          if (isGun && heldProp && heldProp.gunType === "plasma") speedVal = 50.0;
          if (isGun && heldProp && heldProp.gunType === "rocket") speedVal = 70.0;
          if (isGun && heldProp && heldProp.gunType === "grenade") speedVal = 26.0;

          const cosP = Math.cos(pitchAngle);

          const vX = headHeadingX * speedVal * cosP;
          const vY = Math.sin(pitchAngle) * speedVal + (isPhysArc ? (heldProp?.gunType === "grenade" ? 8.0 : (heldProp ? 12.0 : 14.0)) : 0);
          const vZ = headHeadingZ * speedVal * cosP;

          let landingPos = new THREE.Vector3(startX, 0.05, startZ);
          let landingFound = false;

          for (let i = 0; i < helper.dots.length; i++) {
            const t = !isPhysArc ? (i * 0.007) : (i * 0.012); // precise sample intervals
            const x = startX + vX * t;
            // Gravity falloff for physical arcing paths
            const y = startY + vY * t - (isPhysArc ? (0.5 * localGravity * t * t) : 0);
            const z = startZ + vZ * t;

            const dot = helper.dots[i];

            if (y < 0.05 && !landingFound) {
              landingFound = true;
              landingPos.set(x, 0.05, z);
            }

            if (landingFound) {
              dot.visible = false;
            } else {
              dot.visible = true;
              dot.position.set(x, y, z);
            }
          }

          // Render flat landing indicator ring
          helper.targetRing.visible = true;
          helper.targetRing.position.copy(landingPos);
          helper.targetRing.position.y = 0.06;
          helper.targetRing.rotation.z += dt * 3.0; // Dynamic rotation

          // Auto-target magnetic visual feedback
          let targetedEnemy: EnemyAI | null = null;
          enemies.forEach((enemy) => {
            if (enemy.health > 0) {
              const d = Math.hypot(enemy.position.x - landingPos.x, enemy.position.z - landingPos.z);
              if (d < 3.2 && Math.abs(enemy.position.y - landingPos.y) < 3.0) {
                targetedEnemy = enemy;
              }
            }
          });

          if (targetedEnemy) {
            const scaleAmount = 1.35 + Math.sin(performance.now() * 0.018) * 0.25;
            helper.targetRing.scale.set(scaleAmount, scaleAmount, scaleAmount);
            if (ringMat) {
              ringMat.color.setHex(0xffea00); // Yellow targetlock color!
              ringMat.emissive.setHex(0xffea00);
            }
          } else {
            helper.targetRing.scale.set(1, 1, 1);
          }
        } else {
          helper.group.visible = false;
          helper.targetRing.visible = false;
          helper.dots.forEach((dot) => {
            dot.visible = false;
          });
        }
      }
    }

      // ==========================================
      // 1D. INTERACTABLES SMOOTH ANIMATION LERPING & BREAKING PHYSICS
      // ==========================================
      if (interactablesRef.current && sceneRef.current) {
        interactablesRef.current.forEach((obj) => {
          if (obj.isBroken) {
            // Smashed door panel tumbling physical simulation
            if (obj.doorPanel) {
              // De-parent from hinges and put on root scene
              if (obj.doorPanel.parent && obj.doorPanel.parent !== sceneRef.current) {
                sceneRef.current.add(obj.doorPanel);
                // Position at scene root
                obj.doorPanel.position.set(obj.bx, obj.by, obj.bz);
              }

              // Apply drag, gravity, tumble physics
              obj.by += obj.bvy * dt;
              obj.bvy -= localGravity * dt;
              obj.bx += obj.bvx * dt;
              obj.bz += obj.bvz * dt;

              obj.brx += (obj.brx || 1.0) * dt;
              obj.bry += (obj.bry || 1.0) * dt;
              obj.brz += (obj.brz || 1.0) * dt;

              // Collision with the arena floor
              if (obj.by < 0.1) {
                obj.by = 0.1;
                obj.bvy = -obj.bvy * 0.35; // bounce dampening
                obj.bvx *= 0.6;
                obj.bvz *= 0.6;
                
                // Trigger floor spark particles on impact
                if (Math.abs(obj.bvy) > 1.5) {
                  spawnParticlesAt({ x: obj.bx, y: 0.1, z: obj.bz }, 0xff7700, 8, 1.2);
                  sfx.playRagdollCrash();
                }
              }

              obj.doorPanel.position.set(obj.bx, obj.by, obj.bz);
              obj.doorPanel.rotation.set(obj.brx, obj.bry, obj.brz);
            }
          } else {
            // Smooth opening swing lerps
            obj.angle += (obj.targetAngle - obj.angle) * 5.5 * dt;

            // Update 3D parts
            if (obj.type === "door" && obj.doorPanel && obj.doorPanel.parent) {
              obj.doorPanel.parent.rotation.y = obj.angle;
            } else if (obj.type === "closet" && obj.doorLeft && obj.doorLeft.parent && obj.doorRight && obj.doorRight.parent) {
              obj.doorLeft.parent.rotation.y = obj.angle;
              obj.doorRight.parent.rotation.y = -obj.angle;

              // Spawn contents on first open
              if (obj.isOpen && obj.angle > 0.45 && !obj.revealed) {
                obj.revealed = true;
                spawnClosetContentOnOpen(obj, sceneRef.current);
              }
            }
          }
        });
      }

      // ==========================================
      // 1.5 UPDATE CARS PHYSICS & INTERACTIONS
      // ==========================================
      const carsList = gameLoopRef.current.cars as CarObject[];
      if (carsList) {
        const riddenCar = carsList.find((c) => c.isRidden);

        if (riddenCar) {
          // Clear held items if riding a car
          if (heldProp) heldProp.isHeld = false;
          if (heldEnemy) heldEnemy.isHeld = false;

          // Drive controls for the ridden car!
          let steerInput = 0;
          let accelInput = 0;

          if (keys["w"] || keys["W"] || keys["ArrowUp"] || keys["KeyW"]) accelInput += 1;
          if (keys["s"] || keys["S"] || keys["ArrowDown"] || keys["KeyS"]) accelInput -= 1;
          if (keys["a"] || keys["A"] || keys["ArrowLeft"] || keys["KeyA"]) steerInput += 1;
          if (keys["d"] || keys["D"] || keys["ArrowRight"] || keys["KeyD"]) steerInput -= 1;

          // Accelerate with friction/drag
          const maxSpeed = 35.0; // even faster and more fun!
          const accelPower = 22.0;
          const drag = 1.6;

          if (accelInput > 0) {
            riddenCar.speed = Math.min(maxSpeed, riddenCar.speed + accelPower * accelInput * dt);
          } else if (accelInput < 0) {
            riddenCar.speed = Math.max(-maxSpeed * 0.5, riddenCar.speed + accelPower * accelInput * dt);
          } else {
            // Slow down due to drag
            if (riddenCar.speed > 0) {
              riddenCar.speed = Math.max(0, riddenCar.speed - drag * dt * 4);
            } else {
              riddenCar.speed = Math.min(0, riddenCar.speed + drag * dt * 4);
            }
          }

          // Steering
          const steerSpeed = 3.2;
          if (steerInput !== 0) {
            riddenCar.steerAngle = Math.max(-0.65, Math.min(0.65, riddenCar.steerAngle + steerInput * dt * 5.5));
          } else {
            riddenCar.steerAngle *= 0.75; // center wheels quicker
          }

          // Steer angle determines rate of yaw change based on current car speed direction
          const yawChange = riddenCar.steerAngle * (riddenCar.speed / 10.0) * steerSpeed * dt;
          riddenCar.rotationY += yawChange;

          // Update velocity
          riddenCar.velocity.x = Math.sin(riddenCar.rotationY) * riddenCar.speed;
          riddenCar.velocity.z = Math.cos(riddenCar.rotationY) * riddenCar.speed;

          // Apply position update
          riddenCar.position.x += riddenCar.velocity.x * dt;
          riddenCar.position.z += riddenCar.velocity.z * dt;
          riddenCar.position.y = 0.05; // keep on floor

          // Sync mesh position and rotation
          if (riddenCar.mesh) {
            riddenCar.mesh.position.set(riddenCar.position.x, riddenCar.position.y, riddenCar.position.z);
            riddenCar.mesh.rotation.y = riddenCar.rotationY;

            // Rotate wheels to match steering/speed!
            const baseMesh = riddenCar.mesh.children[0];
            if (baseMesh) {
              baseMesh.children.forEach((child: THREE.Object3D) => {
                if (child instanceof THREE.Mesh && child.geometry instanceof THREE.CylinderGeometry) {
                  if (child.position.z > 0) {
                    child.rotation.y = riddenCar.steerAngle;
                  }
                  child.rotation.x += riddenCar.speed * dt * 1.5;
                }
              });
            }
          }

          // Lock player position inside the car cabin, matching velocity exactly to avoid movement desync
          player.position.x = riddenCar.position.x;
          player.position.y = riddenCar.position.y + 0.6;
          player.position.z = riddenCar.position.z;
          player.velocity.x = riddenCar.velocity.x;
          player.velocity.y = riddenCar.velocity.y;
          player.velocity.z = riddenCar.velocity.z;
          player.rotationY = riddenCar.rotationY;

          // Spawn engine exhaust/skid particles
          if (Math.abs(riddenCar.speed) > 10.0 && Math.random() < 0.3) {
            spawnParticlesAt(riddenCar.position, 0x00f3ff, 1, 0.4);
          }

          // Exit Car interaction
          if (keys["e"] || keys["KeyE"] || keys["keye"]) {
            keys["e"] = false;
            keys["KeyE"] = false;
            keys["keye"] = false;
            riddenCar.isRidden = false;
            // Spawn player slightly to the side of the car
            player.position.x += Math.cos(riddenCar.rotationY) * 1.8;
            player.position.z += -Math.sin(riddenCar.rotationY) * 1.8;
            player.position.y = 1.0;
            player.velocity = { x: 0, y: 0, z: 0 };
            sfx.playPickup();
            spawnFloatingDamageText(player.position, "EXITED CAR");
          }

          // === CRASH INTO ENEMIES (FLING & RAGDOLL!) ===
          if (Math.abs(riddenCar.speed) > 1.5) {
            enemies.forEach((enemy: EnemyAI) => {
              if (enemy.health > 0) {
                // Translate enemy relative to car
                const dx = enemy.position.x - riddenCar.position.x;
                const dz = enemy.position.z - riddenCar.position.z;

                // Rotate relative coordinates to match car's local space
                // Local Z is along length, Local X is along width
                const localZ = dx * Math.sin(riddenCar.rotationY) + dz * Math.cos(riddenCar.rotationY);
                const localX = dx * Math.cos(riddenCar.rotationY) - dz * Math.sin(riddenCar.rotationY);

                // Car bounding dimensions: width 2.4, depth 4.2 (half-width: 1.2, half-depth: 2.1)
                // Add enemy collision radius (approx 0.9) to box bounds
                const colWidth = 1.2 + 0.9;
                const colDepth = 2.1 + 0.9;

                if (Math.abs(localX) < colWidth && Math.abs(localZ) < colDepth) {
                  // Collision detected! Fling them backwards/away in direction of travel!
                  const speed = Math.abs(riddenCar.speed);
                  const impactForce = Math.max(22.0, speed * 2.2);
                  
                  // Deal high impact damage scaling quadratically with speed/velocity
                  const damage = Math.round(speed * 3.8 + (speed * speed) * 0.18 + 20);
                  enemy.health = Math.max(0, enemy.health - damage);

                  // Instantly collapse to ragdoll state
                  enemy.isRagdoll = true;
                  initializeRagdollNodes(enemy);
                  enemy.ragdollRecoverTimer = enemy.health <= 0 ? 9999 : 5.0; // long recovery time

                  // Push in direction of car travel + outward slide vector for satisfying physics
                  const pushFwdX = riddenCar.velocity.x * 1.4;
                  const pushFwdZ = riddenCar.velocity.z * 1.4;
                  const outwardStrength = Math.max(6.0, Math.abs(riddenCar.speed) * 0.5);
                  const pushSideX = Math.sign(localX) * Math.cos(riddenCar.rotationY) * outwardStrength;
                  const pushSideZ = -Math.sign(localX) * Math.sin(riddenCar.rotationY) * outwardStrength;

                  const flingVel = {
                    x: pushFwdX + pushSideX,
                    y: Math.max(12.0, Math.abs(riddenCar.speed) * 0.65 + 6.0), // send flying high!
                    z: pushFwdZ + pushSideZ
                  };

                  enemy.velocity = { ...flingVel };
                  if (enemy.ragdollParticles && enemy.ragdollParticles.length > 0) {
                    enemy.ragdollParticles.forEach((part) => {
                      part.velocity = {
                        x: flingVel.x + (Math.random() - 0.5) * 8,
                        y: flingVel.y + (Math.random() - 0.5) * 8,
                        z: flingVel.z + (Math.random() - 0.5) * 8
                      };
                    });
                  }

                  // FX
                  spawnParticlesAt(enemy.position, 0xff0044, 15, 1.5); // cyber splash
                  spawnParticlesAt(enemy.position, 0xffaa00, 10, 1.0); // friction sparks
                  spawnFloatingDamageText(
                    { x: enemy.position.x, y: enemy.position.y + 1.8, z: enemy.position.z }, 
                    `CAR IMPACT! -${damage} HP`
                  );

                  addCameraShake(1.4);
                  sfx.playRagdollCrash();
                }
              }
            });
          }
        } else {
          // Player is NOT riding any car, update other cars' drag physics
          carsList.forEach((car) => {
            if (car.speed !== 0) {
              const drag = 2.0;
              if (car.speed > 0) {
                car.speed = Math.max(0, car.speed - drag * dt * 3);
              } else {
                car.speed = Math.min(0, car.speed + drag * dt * 3);
              }
              car.velocity.x = Math.sin(car.rotationY) * car.speed;
              car.velocity.z = Math.cos(car.rotationY) * car.speed;
              car.position.x += car.velocity.x * dt;
              car.position.z += car.velocity.z * dt;

              if (car.mesh) {
                car.mesh.position.set(car.position.x, car.position.y, car.position.z);
                const baseMesh = car.mesh.children[0];
                if (baseMesh) {
                  baseMesh.children.forEach((child: THREE.Object3D) => {
                    if (child instanceof THREE.Mesh && child.geometry instanceof THREE.CylinderGeometry) {
                      child.rotation.x += car.speed * dt * 1.5;
                    }
                  });
                }
              }
            }
          });
        }
      }

      // ==========================================
      // 2. UPDATE AI ENEMIES STATES
      // ==========================================
      enemies.forEach((enemy) => {
        // Handle death initialization for enemies
        if (enemy.health <= 0 && !enemy.isDead) {
          enemy.isDead = true;
          enemy.deathTimer = 2.5; // 2.5 seconds total: 1.5s ragdoll, 1s fade-out & shrink
          setEnemyCount((prev) => Math.max(0, prev - 1));
          spawnFloatingDamageText(enemy.position, "DEFEATED!");
          sfx.playExplosion();

          // Force ragdoll state and prevent recovery
          enemy.isRagdoll = true;
          initializeRagdollNodes(enemy);
          enemy.ragdollRecoverTimer = 9999;
        }

        if (enemy.isHeld) {
          // Skip normal physics or recovery when held
          return;
        }

        // Tick down death timer and handle vanishing for dead enemies
        if (enemy.isDead && enemy.deathTimer !== undefined) {
          enemy.deathTimer -= dt;

          const meshes = meshesRef.current.enemies[enemy.id];
          if (meshes && meshes.container) {
            if (enemy.deathTimer < 1.0) {
              // Smoothly shrink/fade during the last 1.0 second
              const scaleFactor = Math.max(0.001, enemy.deathTimer);
              meshes.container.scale.setScalar(scaleFactor);
            }
          }

          if (enemy.deathTimer <= 0) {
            // Remove from Three.js scene
            if (meshes && meshes.container) {
              sceneRef.current?.remove(meshes.container);
              // Clean up materials and geometries to avoid memory leaks
              meshes.container.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                  child.geometry.dispose();
                  if (Array.isArray(child.material)) {
                    child.material.forEach((mat) => mat.dispose());
                  } else {
                    child.material.dispose();
                  }
                }
              });
            }
            delete meshesRef.current.enemies[enemy.id];

            // Filter out of enemies list
            gameLoopRef.current.enemies = gameLoopRef.current.enemies.filter((e) => e.id !== enemy.id);
            return; // Skip remainder of loop as enemy has vanished and is no longer in array
          }
        }

        if (enemy.isRagdoll) {
          syncRagdollPhysics(enemy, dt, localGravity);
          
          if (enemy.thrownByPlayer) {
            // Check if we hit ground, if so stop being in flying state
            if (enemy.position.y <= 0.2) {
              enemy.thrownByPlayer = false;
            }

            // Hit explosive barrels during flight!
            props.forEach((prop) => {
              if (prop.isExplosive && !prop.isExploded) {
                const dist = Math.hypot(
                  prop.position.x - enemy.position.x,
                  prop.position.z - enemy.position.z
                );
                const insideY = Math.abs(prop.position.y - enemy.position.y) < 2.0;

                if (dist < 1.6 && insideY) {
                  prop.isExploded = true;
                  prop.isHeld = false;
                  
                  const propMesh = meshesRef.current.props[prop.id];
                  if (propMesh) {
                    sceneRef.current?.remove(propMesh);
                    delete meshesRef.current.props[prop.id];
                  }

                  enemy.thrownByPlayer = false;

                  triggerExplosionAt(sceneRef.current!, prop.position.x, prop.position.y, prop.position.z);
                }
              }
            });

            // Hit other active enemies during flight!
            enemies.forEach((other) => {
              if (other.id !== enemy.id && other.health > 0) {
                const dist = Math.hypot(
                  other.position.x - enemy.position.x,
                  other.position.z - enemy.position.z
                );
                const insideY = Math.abs(other.position.y - enemy.position.y) < 2.0;

                if (dist < 1.6 && insideY) {
                  other.health = Math.max(0, other.health - 55);
                  spawnFloatingDamageText(other.position, 55);
                  other.isRagdoll = true;
                  initializeRagdollNodes(other);
                  other.ragdollRecoverTimer = 5.5;

                  // Launch they away with massive kinetic force!
                  const fwdX = enemy.velocity.x;
                  const fwdZ = enemy.velocity.z;
                  const fwdLen = Math.hypot(fwdX, fwdZ) || 1;

                  other.ragdollParticles.forEach((p) => {
                    p.velocity.x = (fwdX / fwdLen) * 35.0 + (Math.random() - 0.5) * 4;
                    p.velocity.z = (fwdZ / fwdLen) * 35.0 + (Math.random() - 0.5) * 4;
                    p.velocity.y = 10.0 + Math.random() * 5.0;
                  });

                  enemy.velocity.x *= -0.3;
                  enemy.velocity.z *= -0.3;
                  enemy.thrownByPlayer = false;

                  spawnParticlesAt(other.position, 0xff0044, 30, 2.0);
                  sfx.playRagdollCrash();

                  loop.score += 100;
                  setScore(loop.score);
                }
              }
            });
          }

          enemy.ragdollRecoverTimer -= dt;
          if (enemy.ragdollRecoverTimer <= 0 && enemy.health > 0) {
            enemy.isRagdoll = false;
            enemy.thrownByPlayer = false;
            enemy.ragdollParticles = []; // Clear ragdoll particles to regenerate them fresh next knockdown
            enemy.position.y += 1.5;
            enemy.velocity = { x: 0, y: 0, z: 0 };
          }
        } else {
          // ACTIVE ENEMY AI CONTROL DECISION CYCLE
          enemy.aiTimer -= dt;
          
          const dToPlayer = Math.hypot(
            player.position.x - enemy.position.x,
            player.position.z - enemy.position.z
          );

          // State decision based on player proximity
          if (player.health > 0 && dToPlayer < 12.0 * sandboxEnemyAggressionRef.current && !player.isRagdoll) {
            enemy.aiState = dToPlayer < 2.0 ? "attack" : "chase";
          } else {
            if (enemy.aiTimer <= 0) {
              enemy.aiState = Math.random() > 0.4 ? "patrol" : "idle";
              enemy.patrolTarget = {
                x: (Math.random() - 0.5) * 45,
                y: 0.1,
                z: (Math.random() - 0.5) * 45,
              };
              enemy.aiTimer = 3 + Math.random() * 4;
            }
          }

          // Move enemy based on state decisions
          let desireX = 0;
          let desireZ = 0;

          if (enemy.aiState === "chase") {
            desireX = player.position.x - enemy.position.x;
            desireZ = player.position.z - enemy.position.z;
          } else if (enemy.aiState === "patrol") {
            desireX = enemy.patrolTarget.x - enemy.position.x;
            desireZ = enemy.patrolTarget.z - enemy.position.z;
          }

          const hasAiMovement = Math.hypot(desireX, desireZ) > 0.5;

          if (hasAiMovement && enemy.aiState !== "idle") {
            // Normalize direction
            const len = Math.hypot(desireX, desireZ);
            const dirX = desireX / len;
            const dirZ = desireZ / len;

            // Set face path direction
            enemy.rotationY = Math.atan2(dirX, dirZ);

            const aiSpeed = (enemy.aiState === "chase" ? 3.8 : 2.0) * sandboxEnemyAggressionRef.current;
            enemy.velocity.x += dirX * 12 * dt;
            enemy.velocity.z += dirZ * 12 * dt;

            // Clamp max walk
            const currSpeed = Math.hypot(enemy.velocity.x, enemy.velocity.z);
            if (currSpeed > aiSpeed) {
              enemy.velocity.x = (enemy.velocity.x / currSpeed) * aiSpeed;
              enemy.velocity.z = (enemy.velocity.z / currSpeed) * aiSpeed;
            }
          } else {
            enemy.velocity.x -= enemy.velocity.x * 6 * dt;
            enemy.velocity.z -= enemy.velocity.z * 6 * dt;
          }

          // Enemy attack logic
          if (enemy.aiState === "attack" && player.health > 0 && !player.isRagdoll) {
            if (!enemy.activeAttack) {
              // Trigger punch attack at random interval
              enemy.activeAttack = Math.random() > 0.55 ? "punch" : "kick";
              enemy.attackProgress = 0;

              // Check if hits player
              handleEntityAttackCheck(enemy, [player], enemy.activeAttack);
            }
          }

          if (enemy.activeAttack) {
            enemy.attackProgress += dt * 4.5;
            if (enemy.attackProgress >= 1.0) {
              enemy.activeAttack = null;
            }
          }

          // CONTINUOUS COLLISION DETECTION (CCD) FOR ENEMIES VIA SUB-STEPPING
          const eSubSteps = 4;
          const eSubDt = dt / eSubSteps;

          for (let s = 0; s < eSubSteps; s++) {
            // Apply Gravity and kinematics movement
            enemy.velocity.y -= (localGravity * dt) / eSubSteps;
            enemy.position.x += enemy.velocity.x * eSubDt;
            enemy.position.y += enemy.velocity.y * eSubDt;
            enemy.position.z += enemy.velocity.z * eSubDt;

            if (enemy.position.y < 0.05) {
              enemy.position.y = 0.05;
              enemy.velocity.y = 0;
              enemy.isGrounded = true;
            }

            // Rigid Colliders & interactive pad contacts for AI enemies!
            if (staticObstaclesRef.current) {
              staticObstaclesRef.current.forEach((obs) => {
                if (obs.noCollision) return;
                const halfW = obs.w / 2;
                const halfD = obs.d / 2;
                const eRadius = 0.6;

                // Check bounding box overlaps
                const inX = Math.abs(enemy.position.x - obs.x) < (halfW + eRadius);
                const inZ = Math.abs(enemy.position.z - obs.z) < (halfD + eRadius);

                // Handle bounce and boost pads as non-rigid overlap triggers
                if (obs.type === "bounce" || obs.type === "boost") {
                  const topY = obs.y + obs.h / 2;
                  const inYTrigger = enemy.position.y >= (topY - 0.6) && enemy.position.y <= (topY + 0.8);
                  if (inX && inZ && inYTrigger) {
                    if (obs.type === "bounce" && s === 0) {
                      enemy.velocity.y = obs.power || 18.0;
                      enemy.isGrounded = false;
                      sfx.playJump();
                      spawnParticlesAt({ x: obs.x, y: obs.y + obs.h/2 + 0.1, z: obs.z }, 0x39ff14, 15, 1.8);
                    } else if (obs.type === "boost" && s === 0) {
                      const bDir = obs.boostDir || { x: 0, y: 0, z: -1 };
                      enemy.velocity.x = bDir.x * 24.0;
                      enemy.velocity.z = bDir.z * 24.0;
                      if (bDir.y) {
                        enemy.velocity.y = bDir.y * 12.0;
                        enemy.isGrounded = false;
                      }
                      spawnParticlesAt(enemy.position, 0xffaa00, 8, 1.5);
                    }
                  }
                  return;
                }

                const inY = enemy.position.y < (obs.y + obs.h/2) && (enemy.position.y + 1.8) > (obs.y - obs.h/2);

                if (inX && inZ && inY) {
                  const overlapX = (halfW + eRadius) - Math.abs(enemy.position.x - obs.x);
                  const overlapZ = (halfD + eRadius) - Math.abs(enemy.position.z - obs.z);
                  const overlapY = (obs.y + obs.h/2) - enemy.position.y;

                  if (overlapY < 0.5 && enemy.velocity.y < 0) {
                    // Land on platform surface
                    enemy.position.y = obs.y + obs.h/2;
                    enemy.velocity.y = 0;
                    enemy.isGrounded = true;

                    // Trigger interactive behaviors!
                    if (obs.type === "bounce" && s === 0) {
                      enemy.velocity.y = obs.power || 18.0;
                      enemy.isGrounded = false;
                      sfx.playJump();
                      spawnParticlesAt({ x: obs.x, y: obs.y + obs.h/2 + 0.1, z: obs.z }, 0x39ff14, 15, 1.8);
                    } else if (obs.type === "boost" && s === 0) {
                      const bDir = obs.boostDir || { x: 0, y: 0, z: -1 };
                      enemy.velocity.x = bDir.x * 24.0;
                      enemy.velocity.z = bDir.z * 24.0;
                      if (bDir.y) {
                        enemy.velocity.y = bDir.y * 12.0;
                        enemy.isGrounded = false;
                      }
                      spawnParticlesAt(enemy.position, 0xffaa00, 8, 1.5);
                    } else if (obs.type === "spike") {
                      // Spikes pierce enemies!
                      enemy.health = Math.max(0, enemy.health - 60 * dt);
                      spawnParticlesAt(enemy.position, 0xff0033, 10, 1.3);
                      
                      // Knock enemies away
                      enemy.velocity.y = 7.5;
                      enemy.velocity.x += (enemy.position.x - obs.x) * 10.0 * dt;
                      enemy.velocity.z += (enemy.position.z - obs.z) * 10.0 * dt;
                      enemy.isGrounded = false;

                      if (!enemy.isRagdoll && Math.random() < 0.2 && s === 0) {
                        enemy.isRagdoll = true;
                        initializeRagdollNodes(enemy);
                        enemy.ragdollRecoverTimer = 2.4;
                        sfx.playRagdollCrash();
                      }
                    }
                  } else {
                    // Wall push back
                    if (overlapX < overlapZ) {
                      enemy.position.x += enemy.position.x > obs.x ? overlapX : -overlapX;
                      enemy.velocity.x *= -0.2;
                    } else {
                      enemy.position.z += enemy.position.z > obs.z ? overlapZ : -overlapZ;
                      enemy.velocity.z *= -0.2;
                    }
                  }
                }
              });
            }
          }
        }
      });

      // ==========================================
      // 2B. UPDATE ADVANCED ENVIRONMENTAL HAZARDS
      // ==========================================
      const currentSec = now / 1000;
      if (hazardsRef.current) {
        hazardsRef.current.forEach((haz) => {
          if (haz.type === "laser_grid") {
            // Periodic cycle (0s - 12s)
            haz.cycleTimer = (haz.cycleTimer || 0.0) + dt;
            if (haz.cycleTimer > 12.0) {
              haz.cycleTimer = 0.0;
            }

            const ct = haz.cycleTimer;

            // Inactive (0 to 6s)
            if (ct < 6.0) {
              if (haz.warningGridMesh) {
                const mat = haz.warningGridMesh.material as THREE.MeshBasicMaterial;
                mat.opacity = 0.0;
              }
              if (haz.laserBeams) {
                haz.laserBeams.forEach((beam) => {
                  beam.visible = false;
                  (beam.material as THREE.MeshStandardMaterial).opacity = 0.0;
                });
              }
            }
            // Warning flash (6s to 8.5s)
            else if (ct < 8.5) {
              const pulse = Math.abs(Math.sin(currentSec * 16.0));
              if (haz.warningGridMesh) {
                const mat = haz.warningGridMesh.material as THREE.MeshBasicMaterial;
                mat.opacity = 0.12 + pulse * 0.5;
              }
              if (haz.laserBeams) {
                haz.laserBeams.forEach((beam) => {
                  beam.visible = false;
                });
              }

              // Spark visuals
              if (Math.random() < 0.25) {
                spawnParticlesAt({
                  x: haz.center.x + (Math.random() - 0.5) * 8.2,
                  y: 0.1,
                  z: haz.center.z + (Math.random() - 0.5) * 8.2
                }, 0xff3200, 3, 1.2);
              }
            }
            // Active Laser Grid (8.5s to 11.5s)
            else if (ct < 11.5) {
              if (haz.warningGridMesh) {
                const mat = haz.warningGridMesh.material as THREE.MeshBasicMaterial;
                mat.opacity = 0.75;
              }
              if (haz.laserBeams) {
                haz.laserBeams.forEach((beam) => {
                  beam.visible = true;
                  const bMat = beam.material as THREE.MeshStandardMaterial;
                  bMat.opacity = 0.85;
                  bMat.emissiveIntensity = 5.0 + Math.random() * 2.5; // flicker lasers realistically
                });
              }

              // Spawn ambient sparks
              if (Math.random() < 0.5) {
                spawnParticlesAt({
                  x: haz.center.x + (Math.random() - 0.5) * 8.5,
                  y: 0.2 + Math.random() * 2.5,
                  z: haz.center.z + (Math.random() - 0.5) * 8.5
                }, 0xff0044, 4, 1.8);
              }

              // Apply area burn damage + knockbacks
              const allCandidates = [player, ...enemies].filter(Boolean) as Character[];
              allCandidates.forEach((char) => {
                const dx = char.position.x - haz.center.x;
                const dz = char.position.z - haz.center.z;
                const dy = char.position.y - haz.center.y;

                if (Math.abs(dx) < 5.0 && Math.abs(dz) < 5.0 && dy < 11.0) {
                  // Burn damage tick
                  const dmgTick = (char.isPlayer ? 28.0 : 65.0) * dt;
                  if (!char.isPlayer || !sandboxImmortalityRef.current) {
                    char.health = Math.max(0, char.health - dmgTick);
                  }

                  // Force ragdoll fall collapse
                  if (!char.isRagdoll && Math.random() < 0.22) {
                    char.isRagdoll = true;
                    initializeRagdollNodes(char);
                    char.ragdollRecoverTimer = char.isPlayer ? 2.4 : 4.5;
                    spawnParticlesAt(char.position, 0xff0044, 25, 2.0);
                    sfx.playRagdollCrash();
                  }

                  // Force continuous energetic upward lift vectors!
                  if (char.isRagdoll && char.ragdollParticles) {
                    char.ragdollParticles.forEach((p) => {
                      p.velocity.y += 24.0 * dt;
                      p.velocity.x += (Math.random() - 0.5) * 7.0 * dt;
                      p.velocity.z += (Math.random() - 0.5) * 7.0 * dt;
                    });
                  } else {
                    char.velocity.y += 12.0 * dt;
                  }
                }
              });

              // Apply burn force back to props/weapons!
              props.forEach((prop) => {
                if (prop.isExploded) return;
                const dx = prop.position.x - haz.center.x;
                const dz = prop.position.z - haz.center.z;
                if (Math.abs(dx) < 5.0 && Math.abs(dz) < 5.0 && prop.position.y < 11.0) {
                  if (prop.isExplosive) {
                    prop.isExploded = true;
                    const myMesh = meshesRef.current.props[prop.id];
                    if (myMesh) {
                      scene.remove(myMesh);
                      delete meshesRef.current.props[prop.id];
                    }
                    triggerExplosionAt(scene, prop.position.x, prop.position.y, prop.position.z);
                  } else {
                    prop.onGround = false;
                    prop.velocity.y += 22.0 * dt;
                    prop.velocity.x += (Math.random() - 0.5) * 6.0 * dt;
                    prop.velocity.z += (Math.random() - 0.5) * 6.0 * dt;
                  }
                }
              });

            }
            // Cool down (11.5s to 12s)
            else {
              const progress = (12.0 - ct) / 0.5; // 1 to 0
              if (haz.warningGridMesh) {
                (haz.warningGridMesh.material as THREE.MeshBasicMaterial).opacity = progress * 0.75;
              }
              if (haz.laserBeams) {
                haz.laserBeams.forEach((beam) => {
                  (beam.material as THREE.MeshStandardMaterial).opacity = progress * 0.85;
                });
              }
            }
          }

          else if (haz.type === "sweeper") {
            // Spin the horizontal beam
            haz.angle = (haz.angle || 0.0) + (haz.speed || 1.8) * dt;

            // Update mesh rotation
            const rotator = haz.meshGroup.children.find((c) => c.name === "blade_rotator");
            if (rotator) {
              rotator.rotation.y = haz.angle;
            }

            const angle = haz.angle;
            const speed = haz.speed || 1.8;
            const len = haz.bladeLength || 8.5;

            // Check contact with characters
            const allCandidates = [player, ...enemies].filter(Boolean) as Character[];
            allCandidates.forEach((char) => {
              if (char.isHeld) return;
              const dx = char.position.x - haz.center.x;
              const dz = char.position.z - haz.center.z;
              const dist2D = Math.hypot(dx, dz);

              const dy = char.position.y - haz.center.y;
              const inHeights = dy >= -0.2 && dy <= 3.2;

              if (dist2D < len + 1.0 && inHeights) {
                const dirX = Math.cos(angle);
                const dirZ = Math.sin(angle);
                const proj = dx * dirX + dz * dirZ;
                const perp = dx * (-dirZ) + dz * dirX;

                // Intersection bounds check
                if (Math.abs(proj) < len / 2 && Math.abs(perp) < 0.85) {
                  // Direct slash hit!
                  const dmg = char.isPlayer ? 22 : 36;
                  if (!char.isPlayer || !sandboxImmortalityRef.current) {
                    char.health = Math.max(0, char.health - dmg);
                  }
                  spawnFloatingDamageText(char.position, dmg);

                  // Force floppy active ragdoll
                  char.isRagdoll = true;
                  initializeRagdollNodes(char);
                  char.ragdollRecoverTimer = char.isPlayer ? 3.3 : 5.8;

                  // Sweep launch calculations
                  const pushOutX = dist2D > 0.05 ? dx / dist2D : 1.0;
                  const pushOutZ = dist2D > 0.05 ? dz / dist2D : 0.0;

                  const tangX = -dirZ;
                  const tangZ = dirX;
                  const swDir = Math.sign(proj) * Math.sign(speed);

                  const velX = tangX * swDir * 24.0 + pushOutX * 12.0;
                  const velZ = tangZ * swDir * 24.0 + pushOutZ * 12.0;
                  const velY = 12.5 + Math.random() * 4.5;

                  if (char.ragdollParticles) {
                    char.ragdollParticles.forEach((p) => {
                      p.velocity.x += velX + (Math.random() - 0.5) * 5.0;
                      p.velocity.z += velZ + (Math.random() - 0.5) * 5.0;
                      p.velocity.y += velY + Math.random() * 4.0;
                    });
                  } else {
                    char.velocity.x += velX;
                    char.velocity.z += velZ;
                    char.velocity.y += velY;
                  }

                  spawnParticlesAt(char.position, 0x00f5d4, 25, 2.0);
                  sfx.playRagdollCrash();
                }
              }
            });

            // Contact with physics props/barrels!
            props.forEach((prop) => {
              if (prop.isExploded || prop.isHeld) return;
              const dx = prop.position.x - haz.center.x;
              const dz = prop.position.z - haz.center.z;
              const dist2D = Math.hypot(dx, dz);

              const dy = prop.position.y - haz.center.y;
              const inHeights = dy >= -0.5 && dy <= 3.2;

              if (dist2D < len + 1.0 && inHeights) {
                const dirX = Math.cos(angle);
                const dirZ = Math.sin(angle);
                const proj = dx * dirX + dz * dirZ;
                const perp = dx * (-dirZ) + dz * dirX;

                if (Math.abs(proj) < len / 2 && Math.abs(perp) < 1.0) {
                  if (prop.isExplosive) {
                    prop.isExploded = true;
                    const myMesh = meshesRef.current.props[prop.id];
                    if (myMesh) {
                      scene.remove(myMesh);
                      delete meshesRef.current.props[prop.id];
                    }
                    triggerExplosionAt(scene, prop.position.x, prop.position.y, prop.position.z);
                  } else {
                    prop.onGround = false;
                    const pushOutX = dist2D > 0.05 ? dx / dist2D : 1.0;
                    const pushOutZ = dist2D > 0.05 ? dz / dist2D : 0.0;

                    const tangX = -dirZ;
                    const tangZ = dirX;
                    const swDir = Math.sign(proj) * Math.sign(speed);

                    prop.velocity.x += tangX * swDir * 28.0 + pushOutX * 10.0;
                    prop.velocity.z += tangZ * swDir * 28.0 + pushOutZ * 10.0;
                    prop.velocity.y += 11.0 + Math.random() * 4.0;
                    spawnParticlesAt(prop.position, parseInt(prop.color), 11, 1.6);
                  }
                }
              }
            });
          }

          else if (haz.type === "plasma_core") {
            // Track cool down
            if (haz.cooldownTimer && haz.cooldownTimer > 0) {
              haz.cooldownTimer -= dt;
              if (haz.cooldownTimer <= 0) {
                haz.meshGroup.visible = true;
                haz.meshGroup.scale.set(1.0, 1.0, 1.0);
                spawnParticlesAt(haz.center, 0xf72585, 15, 1.2);
                sfx.playPowerUp();
              }
              return;
            }

            // Move oscillating sphere along X
            const speed = haz.oscillateSpeed || 1.2;
            const oRange = haz.oscillateRange || { min: -15, max: 15 };
            const mX = (oRange.max + oRange.min) / 2;
            const hX = (oRange.max - oRange.min) / 2;

            const tX = mX + Math.sin(currentSec * speed) * hX;
            const tY = haz.center.y + Math.sin(currentSec * 4.0) * 0.28;

            haz.meshGroup.position.set(tX, tY, haz.center.z);

            // Spin torus containment ring
            const torusRing = haz.meshGroup.children.find((c) => c.geometry && c.geometry.type === "TorusGeometry");
            if (torusRing) {
              torusRing.rotation.x += dt * 3.5;
              torusRing.rotation.y += dt * 1.8;
            }

            // Ball check intersection
            const headCoord = { x: tX, y: tY, z: haz.center.z };
            let detonate = false;

            // Character trigger
            const allCandidates = [player, ...enemies].filter(Boolean) as Character[];
            for (let i = 0; i < allCandidates.length; i++) {
              const char = allCandidates[i];
              if (char.isHeld) continue;

              const dx = char.position.x - headCoord.x;
              // Siting check offset
              const dy = (char.position.y + 0.9) - headCoord.y;
              const dz = char.position.z - headCoord.z;
              const gap = Math.hypot(dx, dy, dz);

              if (gap < 1.7) {
                detonate = true;
                break;
              }
            }

            if (!detonate) {
              // Prop trigger
              for (let i = 0; i < props.length; i++) {
                const prop = props[i];
                if (prop.isExploded || prop.isHeld) continue;

                const dx = prop.position.x - headCoord.x;
                const dy = prop.position.y - headCoord.y;
                const dz = prop.position.z - headCoord.z;
                const gap = Math.hypot(dx, dy, dz);

                if (gap < 1.7) {
                  detonate = true;
                  break;
                }
              }
            }

            if (detonate) {
              haz.cooldownTimer = 4.0;
              haz.meshGroup.visible = false;
              haz.meshGroup.scale.set(0.001, 0.001, 0.001);
              triggerExplosionAt(scene, headCoord.x, headCoord.y, headCoord.z, 6.5);
            }
          }

          else if (haz.type === "rising_spikes") {
            haz.cycleTimer = (haz.cycleTimer || 0.0) + dt;
            if (haz.cycleTimer > 8.0) {
              haz.cycleTimer = 0.0;
            }

            const ct = haz.cycleTimer;

            // 0 - 4s: Retracted
            if (ct < 4.0) {
              if (haz.warningGridMesh) {
                (haz.warningGridMesh.material as THREE.MeshBasicMaterial).opacity = 0.0;
              }
              if (haz.spikeMeshes) {
                haz.spikeMeshes.forEach((sp) => {
                  sp.position.y = -1.5;
                });
              }
            }
            // 4.0 - 5.8s: Warning pulse
            else if (ct < 5.8) {
              const pulse = Math.abs(Math.sin(currentSec * 14.0));
              if (haz.warningGridMesh) {
                const mat = haz.warningGridMesh.material as THREE.MeshBasicMaterial;
                mat.color.setHex(0xffaa00);
                mat.opacity = 0.15 + pulse * 0.45;
              }
              if (haz.spikeMeshes) {
                haz.spikeMeshes.forEach((sp) => {
                  sp.position.y = -1.5;
                });
              }
            }
            // 5.8s - 6.0s: Rapidly Thrusting Up
            else if (ct < 6.0) {
              const ratio = (ct - 5.8) / 0.2; // 0 to 1
              const currentY = -1.5 + (0.8 - (-1.5)) * ratio;
              if (haz.spikeMeshes) {
                haz.spikeMeshes.forEach((sp) => {
                  sp.position.y = currentY;
                });
              }
              if (haz.warningGridMesh) {
                const mat = haz.warningGridMesh.material as THREE.MeshBasicMaterial;
                mat.color.setHex(0xe00030);
                mat.opacity = 0.9;
              }

              // Fire sound and burst particles right on the transition
              if (Math.random() < 0.2) {
                spawnParticlesAt(haz.center, 0xe00030, 8, 1.2);
              }
            }
            // 6.0s - 7.2s: Active Lethal Spikes (holds on ground)
            else if (ct < 7.2) {
              if (haz.warningGridMesh) {
                (haz.warningGridMesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
              }
              if (haz.spikeMeshes) {
                haz.spikeMeshes.forEach((sp) => {
                  sp.position.y = 0.8;
                });
              }

              // Apply spike contacts to characters (player + enemies)
              const allCandidates = [player, ...enemies].filter(Boolean) as Character[];
              allCandidates.forEach((char) => {
                if (char.isHeld) return;
                const dx = char.position.x - haz.center.x;
                const dz = char.position.z - haz.center.z;
                const dist2D = Math.hypot(dx, dz);

                // Spikes take up a 2.1 radius square
                if (dist2D < 2.1 && char.position.y < 1.8) {
                  // Damage tick
                  const dmg = (char.isPlayer ? 35.0 : 65.0) * dt;
                  if (!char.isPlayer || !sandboxImmortalityRef.current) {
                    char.health = Math.max(0, char.health - dmg);
                  }

                  // Punch upwards with high velocity and ragdoll
                  if (!char.isRagdoll) {
                    char.isRagdoll = true;
                    initializeRagdollNodes(char);
                    char.ragdollRecoverTimer = char.isPlayer ? 2.2 : 4.5;
                    spawnParticlesAt(char.position, 0xe00030, 20, 2.0);
                    sfx.playRagdollCrash();
                    spawnFloatingDamageText(char.position, char.isPlayer ? 35 : 65);
                  }

                  // Infuse vertical launch momentum
                  if (char.ragdollParticles) {
                    char.ragdollParticles.forEach((p) => {
                      p.velocity.y += 28.0 * dt;
                      p.velocity.x += (Math.random() - 0.5) * 6.0 * dt;
                      p.velocity.z += (Math.random() - 0.5) * 6.0 * dt;
                    });
                  } else {
                    char.velocity.y += 18.0 * dt;
                  }
                }
              });

              // Push physics props upwards
              props.forEach((prop) => {
                if (prop.isExploded || prop.isHeld) return;
                const dx = prop.position.x - haz.center.x;
                const dz = prop.position.z - haz.center.z;
                const dist2D = Math.hypot(dx, dz);

                if (dist2D < 2.1 && prop.position.y < 1.8) {
                  if (prop.isExplosive) {
                    prop.isExploded = true;
                    const myMesh = meshesRef.current.props[prop.id];
                    if (myMesh) {
                      scene.remove(myMesh);
                      delete meshesRef.current.props[prop.id];
                    }
                    triggerExplosionAt(scene, prop.position.x, prop.position.y, prop.position.z);
                  } else {
                    prop.onGround = false;
                    prop.velocity.y += 24.0 * dt;
                    prop.velocity.x += (Math.random() - 0.5) * 4.0 * dt;
                    prop.velocity.z += (Math.random() - 0.5) * 4.0 * dt;
                  }
                }
              });
            }
            // 7.2s - 8.0s: Retracting slowly under ground
            else {
              const ratio = (8.0 - ct) / 0.8; // 1 to 0
              const currentY = -1.5 + (0.8 - (-1.5)) * ratio;
              if (haz.spikeMeshes) {
                haz.spikeMeshes.forEach((sp) => {
                  sp.position.y = currentY;
                });
              }
              if (haz.warningGridMesh) {
                (haz.warningGridMesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.85;
              }
            }
          }

          else if (haz.type === "mine") {
            const mState = haz.mineState || "idle";

            if (mState === "idle") {
              // Pulse material emissive very slowly
              if (haz.mineMaterial) {
                haz.mineMaterial.emissiveIntensity = 1.0 + Math.sin(currentSec * 3.0) * 0.5;
              }

              // Check distance to player and alive enemies
              let trigger = false;
              const allCands = [player, ...enemies].filter(Boolean) as Character[];
              for (const char of allCands) {
                const dist = Math.hypot(char.position.x - haz.center.x, char.position.z - haz.center.z);
                if (dist < 3.2 && Math.abs(char.position.y - haz.center.y) < 2.0) {
                  trigger = true;
                  break;
                }
              }

              if (trigger) {
                haz.mineState = "triggered";
                haz.cycleTimer = 0.0;
                sfx.playPowerUp(); // metallic beep warning sound
              }
            } 
            else if (mState === "triggered") {
              // Blinking warning phase
              haz.cycleTimer = (haz.cycleTimer || 0.0) + dt;
              const elapsed = haz.cycleTimer;

              // Blink extremely rapidly
              const speed = elapsed > 0.8 ? 32.0 : 16.0;
              const isLightOn = Math.sin(elapsed * speed) > 0.0;
              if (haz.mineMaterial) {
                haz.mineMaterial.emissive.setHex(isLightOn ? 0xffff00 : 0xff0000);
                haz.mineMaterial.emissiveIntensity = isLightOn ? 8.0 : 0.5;
              }

              // Micro beep spark particles
              if (Math.random() < 0.4) {
                spawnParticlesAt({
                  x: haz.center.x + (Math.random() - 0.5) * 0.8,
                  y: 0.3,
                  z: haz.center.z + (Math.random() - 0.5) * 0.8
                }, 0xffaa00, 2, 0.8);
              }

              // Detonation trigger
              if (elapsed >= 1.2) {
                haz.mineState = "exploded";
                haz.cooldownTimer = 15.0; // 15 seconds to recharge/respawn
                haz.meshGroup.visible = false;
                haz.meshGroup.scale.set(0.001, 0.001, 0.001);

                // Big explosion!
                triggerExplosionAt(scene, haz.center.x, 0.15, haz.center.z, 7.5);

                // Apply damage & massive physical outward impulse to nearby characters!
                const allCands = [player, ...enemies].filter(Boolean) as Character[];
                allCands.forEach((char) => {
                  const dx = char.position.x - haz.center.x;
                  const dz = char.position.z - haz.center.z;
                  const dist = Math.hypot(dx, dz);
                  if (dist < 7.5) {
                    const factor = Math.max(0.15, 1.0 - (dist / 7.5));
                    const dmg = Math.round(48 * factor);

                    if (char === player) {
                      if (player.health > 0) {
                        if (!sandboxImmortalityRef.current) {
                          player.health = Math.max(0, player.health - dmg);
                        }
                        spawnFloatingDamageText(player.position, dmg);
                        addCameraShake(0.8);
                        sfx.playRagdollCrash();

                        // Force active ragdoll to fly away!
                        if (!player.isRagdoll && dmg > 8) {
                          player.isRagdoll = true;
                          initializeRagdollNodes(player);
                          player.ragdollRecoverTimer = 4.2;
                        }

                        // Push velocity outwards
                        const pushStrength = 24.0 * factor;
                        const angle = Math.atan2(dz, dx);
                        player.velocity.x += Math.cos(angle) * pushStrength;
                        player.velocity.y += 14.0 * factor;
                        player.velocity.z += Math.sin(angle) * pushStrength;
                      }
                    } else {
                      const enemy = char as any;
                      if (enemy.health > 0) {
                        enemy.health = Math.max(0, enemy.health - dmg);
                        spawnFloatingDamageText(enemy.position, dmg);

                        // Blow enemy into ragdoll flight!
                        enemy.isRagdoll = true;
                        enemy.ragdollTimer = 4.8;
                        const pushStrength = 26.0 * factor;
                        const angle = Math.atan2(char.position.z - haz.center.z, char.position.x - haz.center.x);
                        enemy.velocity.x = Math.cos(angle) * pushStrength;
                        enemy.velocity.y = 15.0 * factor + 5.0;
                        enemy.velocity.z = Math.sin(angle) * pushStrength;
                        enemy.onGround = false;
                      }
                    }
                  }
                });
              }
            } 
            else if (mState === "exploded") {
              // Cool down until respawn
              haz.cooldownTimer = (haz.cooldownTimer || 15.0) - dt;
              if (haz.cooldownTimer <= 0) {
                haz.mineState = "idle";
                haz.cycleTimer = 0.0;
                haz.meshGroup.visible = true;
                haz.meshGroup.scale.set(1.0, 1.0, 1.0);

                if (haz.mineMaterial) {
                  haz.mineMaterial.color.setHex(0xff0044);
                  haz.mineMaterial.emissive.setHex(0xff0044);
                  haz.mineMaterial.emissiveIntensity = 2.5;
                }

                // Recharge sparkle notification
                spawnParticlesAt({ x: haz.center.x, y: 0.15, z: haz.center.z }, 0x00ffaa, 12, 1.5);
                sfx.playPickup(); // small beep or pickup chime
              }
            }
          }

          else if (haz.type === "stomper") {
            haz.cycleTimer = (haz.cycleTimer || 0.0) + dt;
            if (haz.cycleTimer > 7.0) {
              haz.cycleTimer = 0.0;
            }

            const ct = haz.cycleTimer;

            // 0s - 3.5s: Hovering high, floor warning pulses
            if (ct < 3.5) {
              haz.meshGroup.position.y = 8.5;

              const pulse = Math.abs(Math.sin(currentSec * 10.0));
              if (haz.warningGridMesh) {
                const mat = haz.warningGridMesh.material as THREE.MeshBasicMaterial;
                mat.opacity = 0.15 + pulse * 0.5;
              }
            }
            // 3.5s - 3.7s: Rapid slamming down from 8.5 to 2.0 (takes 0.2s!)
            else if (ct < 3.7) {
              const ratio = (ct - 3.5) / 0.2; // 0 to 1
              const currentY = 8.5 - (8.5 - 2.0) * ratio;
              haz.meshGroup.position.y = currentY;

              if (haz.warningGridMesh) {
                (haz.warningGridMesh.material as THREE.MeshBasicMaterial).opacity = 1.0;
              }

              // Detect direct crash contact right when hitting bottom (ct close to 3.7)
              const hitThreshold = 3.65;
              if (ct >= hitThreshold && !haz.cooldownTimer) {
                // Ground slam effects!
                haz.cooldownTimer = 0.1; // lock trigger
                spawnParticlesAt({ x: haz.center.x, y: 0.1, z: haz.center.z }, 0xfb5607, 35, 3.5);
                sfx.playRagdollCrash();

                // Advanced screenshake on ground stomp
                if (player) {
                  const dist = Math.hypot(player.position.x - haz.center.x, player.position.z - haz.center.z);
                  const intensity = Math.max(0, 1.4 - dist / 25);
                  if (intensity > 0) {
                    addCameraShake(intensity);
                  }
                }

                // Check squash contacts within radius
                const allCandidates = [player, ...enemies].filter(Boolean) as Character[];
                allCandidates.forEach((char) => {
                  if (char.isHeld) return;
                  const dx = char.position.x - haz.center.x;
                  const dz = char.position.z - haz.center.z;
                  const dist2D = Math.hypot(dx, dz);

                  if (dist2D < 2.4 && char.position.y < 3.0) {
                    // Squash damage!
                    const dmg = char.isPlayer ? 55 : 95;
                    if (!char.isPlayer || !sandboxImmortalityRef.current) {
                      char.health = Math.max(0, char.health - dmg);
                    }
                    spawnFloatingDamageText(char.position, dmg);

                    // Punch outwards aggressively in all horizontal directions and ragdoll
                    char.isRagdoll = true;
                    initializeRagdollNodes(char);
                    char.ragdollRecoverTimer = char.isPlayer ? 3.5 : 6.0;

                    const angle = Math.atan2(dz, dx) || Math.random() * Math.PI * 2;
                    const launchVel = 26.0;

                    if (char.ragdollParticles) {
                      char.ragdollParticles.forEach((p) => {
                        p.velocity.x += Math.cos(angle) * launchVel + (Math.random() - 0.5) * 6.0;
                        p.velocity.z += Math.sin(angle) * launchVel + (Math.random() - 0.5) * 6.0;
                        p.velocity.y += 6.0 + Math.random() * 5.0;
                      });
                    } else {
                      char.velocity.x += Math.cos(angle) * launchVel;
                      char.velocity.z += Math.sin(angle) * launchVel;
                      char.velocity.y += 8.0;
                    }
                    spawnParticlesAt(char.position, 0xff0044, 25, 2.5);
                  }
                });

                // Blast props/weapons
                props.forEach((prop) => {
                  if (prop.isExploded || prop.isHeld) return;
                  const dx = prop.position.x - haz.center.x;
                  const dz = prop.position.z - haz.center.z;
                  const dist2D = Math.hypot(dx, dz);

                  if (dist2D < 2.5 && prop.position.y < 3.0) {
                    if (prop.isExplosive) {
                      prop.isExploded = true;
                      const myMesh = meshesRef.current.props[prop.id];
                      if (myMesh) {
                        scene.remove(myMesh);
                        delete meshesRef.current.props[prop.id];
                      }
                      triggerExplosionAt(scene, prop.position.x, prop.position.y, prop.position.z);
                    } else {
                      prop.onGround = false;
                      const angle = Math.atan2(dz, dx) || Math.random() * Math.PI * 2;
                      prop.velocity.x += Math.cos(angle) * 32.0;
                      prop.velocity.z += Math.sin(angle) * 32.0;
                      prop.velocity.y += 12.0 + Math.random() * 8.0;
                    }
                  }
                });
              }
            }
            // 3.7s - 4.7s: Rests slammed on floor
            else if (ct < 4.7) {
              haz.meshGroup.position.y = 2.0;
              if (haz.warningGridMesh) {
                (haz.warningGridMesh.material as THREE.MeshBasicMaterial).opacity = 0.8;
              }
            }
            // 4.7s - 7.0s: Re-ascending slowly to 8.5
            else {
              haz.cooldownTimer = 0.0; // reset hit lock
              const ratio = (ct - 4.7) / (7.0 - 4.7); // 0 to 1
              haz.meshGroup.position.y = 2.0 + (8.5 - 2.0) * ratio;

              if (haz.warningGridMesh) {
                (haz.warningGridMesh.material as THREE.MeshBasicMaterial).opacity = (1.0 - ratio) * 0.8;
              }
            }
          }

          else if (haz.type === "cannon") {
            // Find the corresponding PropObject in the props list
            const prop = props.find((p) => p.id === haz.id);
            if (!prop) return;

            // If the prop has been exploded, is currently held by the player, or is in mid-air (not onGround), do not update/fire
            if (prop.isExploded || prop.isHeld || !prop.onGround) {
              return;
            }

            // Sync the hazard's center position to the prop's current position
            haz.center.x = prop.position.x;
            haz.center.y = prop.position.y;
            haz.center.z = prop.position.z;

            // Cool down ticker
            if (haz.cooldownTimer && haz.cooldownTimer > 0) {
              haz.cooldownTimer -= dt;
            }

            // The cannon aims in one static, fixed direction (not turning to track the player)
            // This yaw angle is saved on the prop, aiming towards the center of the arena
            const yaw = prop.cannonYaw || 0;

            // Cannon dome is oriented in its static direction
            if (haz.domeBarrelGroup) {
              haz.domeBarrelGroup.rotation.set(0, 0, 0); // parent group handles the yaw rotation
            }

            // Firing check: Shoot physical arced cannonball in its constant pointing direction if player survives
            if ((!haz.cooldownTimer || haz.cooldownTimer <= 0) && player && player.health > 0) {
              haz.cooldownTimer = 2.6 + Math.random() * 0.8; // fire rate interval

              // Spawn twin muzzle flashes aligned with the static pointing direction and upward lob pitch
              const angle = yaw;
              const pitch = 0.28; // Upward lob angle in radians (~16 degrees) for physical arc

              const dirX = Math.sin(angle) * Math.cos(pitch);
              const dirY = Math.sin(pitch);
              const dirZ = Math.cos(angle) * Math.cos(pitch);

              // Spawn muzzle sparks
              const firePos = {
                x: haz.center.x + dirX * 1.5,
                y: haz.center.y + 0.25 + dirY * 1.5,
                z: haz.center.z + dirZ * 1.5
              };
              spawnParticlesAt(firePos, 0xffaa00, 15, 1.4); // Golden fiery sparks

              // Create projectile item
              const bulletId = "cannon_bullet_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6);
              const bulletSpd = 34.0; // Perfect speed for visible ballistic lob flight

              const proj = {
                id: bulletId,
                position: { ...firePos },
                velocity: {
                  x: dirX * bulletSpd,
                  y: dirY * bulletSpd,
                  z: dirZ * bulletSpd
                },
                color: 0xffaa00,
                damage: 35, // Slightly higher damage for heavy physical cannonballs
                isRocket: false,
                isPlasma: false, // Custom physical projectile handling
                isCannonBall: true,
                byPlayer: false, // hostile source
                age: 0,
                maxAge: 6.0, // Extra time for arcing flight to complete
              };

              loop.projectiles.push(proj);

              // Create matching ThreeJS cannonball mesh (dark matte heavy iron sphere)
              const projGeo = new THREE.SphereGeometry(0.48, 12, 12);
              const projMat = new THREE.MeshStandardMaterial({
                color: 0x1d1d1f, // Dark matte steel
                roughness: 0.4,
                metalness: 0.8
              });
              const projMesh = new THREE.Mesh(projGeo, projMat);

              // Add a small glowing fuse spark on top of the cannonball
              const fuseGeo = new THREE.SphereGeometry(0.14, 8, 8);
              const fuseMat = new THREE.MeshStandardMaterial({
                color: 0xff3700, // Fiery red
                emissive: 0xffaa00, // Bright glowing orange
                emissiveIntensity: 5.5,
                roughness: 0.1
              });
              const fuseMesh = new THREE.Mesh(fuseGeo, fuseMat);
              fuseMesh.position.set(0, 0.42, 0); // Positional offset on top
              projMesh.add(fuseMesh);

              projMesh.position.set(firePos.x, firePos.y, firePos.z);
              scene.add(projMesh);

              meshesRef.current.projectiles[bulletId] = projMesh;
              sfx.playLaserShot();
            }
          }
        });
      }

      // ==========================================
      // 3. PROP/WEAPON PHYSICS LOOP (BOX FALLS)
      // ==========================================
      props.forEach((prop) => {
        if (prop.isExploded) return;
        if (!prop.isHeld && !prop.onGround) {
          // Apply Gravitational falls
          prop.velocity.y -= localGravity * dt;
          prop.position.x += prop.velocity.x * dt;
          prop.position.y += prop.velocity.y * dt;
          prop.position.z += prop.velocity.z * dt;

          // Ground landing boundaries
          const hRadius = prop.height / 2;
          if (prop.position.y < hRadius) {
            if (prop.isExplosive && prop.thrownByPlayer) {
              prop.isExploded = true;
              const myMesh = meshesRef.current.props[prop.id];
              if (myMesh) {
                sceneRef.current?.remove(myMesh);
                delete meshesRef.current.props[prop.id];
              }
              triggerExplosionAt(sceneRef.current!, prop.position.x, prop.position.y, prop.position.z);
            } else {
              prop.position.y = hRadius;
              prop.velocity = { x: 0, y: 0, z: 0 };
              prop.onGround = true;
              prop.thrownByPlayer = false;
            }
          }

          // Throw boundaries hits checks
          if (prop.thrownByPlayer) {
            // 1. Did we hit another explosive barrel in mid-air or on ground?
            props.forEach((other) => {
              if (other.id !== prop.id && other.isExplosive && !other.isExploded) {
                const otherDist = Math.hypot(
                  other.position.x - prop.position.x,
                  other.position.z - prop.position.z
                );
                const insideYOther = Math.abs(other.position.y - prop.position.y) < 1.6;

                if (otherDist < 1.3 && insideYOther) {
                  other.isExploded = true;
                  other.isHeld = false;
                  const otherMesh = meshesRef.current.props[other.id];
                  if (otherMesh) {
                    sceneRef.current?.remove(otherMesh);
                    delete meshesRef.current.props[other.id];
                  }

                  prop.isExploded = true;
                  const myMesh = meshesRef.current.props[prop.id];
                  if (myMesh) {
                    sceneRef.current?.remove(myMesh);
                    delete meshesRef.current.props[prop.id];
                  }

                  triggerExplosionAt(sceneRef.current!, other.position.x, other.position.y, other.position.z);
                }
              }
            });

            // 2. Did we hit enemies?
            enemies.forEach((enemy) => {
              if (enemy.health > 0 && !prop.isExploded) {
                const dist = Math.hypot(
                  enemy.position.x - prop.position.x,
                  enemy.position.z - prop.position.z
                );
                const insideY = Math.abs(enemy.position.y + 2.3 - prop.position.y) < 1.6;

                if (dist < (enemy.isRagdoll ? 1.5 : 1.2) && insideY) {
                  if (prop.isExplosive) {
                    prop.isExploded = true;
                    const myMesh = meshesRef.current.props[prop.id];
                    if (myMesh) {
                      sceneRef.current?.remove(myMesh);
                      delete meshesRef.current.props[prop.id];
                    }
                    triggerExplosionAt(sceneRef.current!, prop.position.x, prop.position.y, prop.position.z);
                  } else {
                    // SMASHED! Trigger high damage + direct roll out ragdolling!
                    enemy.health = Math.max(0, enemy.health - 65);
                    spawnFloatingDamageText(enemy.position, 65);
                    enemy.isRagdoll = true;
                    enemy.thrownByPlayer = true;
                    initializeRagdollNodes(enemy);
                    enemy.ragdollRecoverTimer = 6.0;

                    // Expanded launch torque, full kinetic momentum transfer
                    enemy.ragdollParticles.forEach((p) => {
                      p.velocity.x = prop.velocity.x * 0.95 + (Math.random() - 0.5) * 5;
                      p.velocity.z = prop.velocity.z * 0.95 + (Math.random() - 0.5) * 5;
                      p.velocity.y = Math.max(6.0, Math.hypot(prop.velocity.x, prop.velocity.z) * 0.25) + 8.0 + Math.random() * 5.0;
                    });

                    // Smash particles
                    spawnParticlesAt(enemy.position, 0xff0044, 40, 2.4);
                    sfx.playRagdollCrash();

                    // Dampen prop on rebound
                    prop.velocity.x *= -0.3;
                    prop.velocity.y = 3.0;
                    prop.velocity.z *= -0.3;
                    prop.thrownByPlayer = false;

                    loop.score += 75;
                    setScore(loop.score);
                  }
                }
              }
            });
          }
        }
      });

      // Update particle speeds and coordinates
      updateParticles(dt);

      // Update bullets/projectiles
      if (loop.projectiles && loop.projectiles.length > 0) {
        loop.projectiles = loop.projectiles.filter((p: any) => {
          p.age += dt;
          if (p.age >= p.maxAge) {
            if (p.isPlayerGrenade) {
              // GRENADE TIMER EXPIRED: TRIGGER DEVASTATING EXPLOSION!
              triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 12.0); // larger explosive radius
            }
            const mesh = meshesRef.current.projectiles[p.id];
            if (mesh) {
              scene.remove(mesh);
              mesh.geometry.dispose();
              if (Array.isArray(mesh.material)) {
                mesh.material.forEach((mat: any) => mat.dispose());
              } else {
                mesh.material.dispose();
              }
              delete meshesRef.current.projectiles[p.id];
            }
            return false;
          }

          // CCD via 5 sub-steps to check for collisions mid-flight
          const projSubSteps = 5;
          const subDt = dt / projSubSteps;
          let hitTriggered = false;

          for (let s = 0; s < projSubSteps; s++) {
            // Apply gravity to physical arcing cannonballs and player grenades!
            if (p.id.startsWith("cannon_bullet_") || p.isCannonBall || p.isPlayerGrenade) {
              p.velocity.y -= localGravity * subDt;
            }

            p.position.x += p.velocity.x * subDt;
            p.position.y += p.velocity.y * subDt;
            p.position.z += p.velocity.z * subDt;

            // 1. Floor collision check
            if (p.position.y < 0.05) {
              if (p.isPlayerGrenade) {
                // Bounce grenade on floor!
                p.position.y = 0.05;
                p.velocity.y = -p.velocity.y * 0.45; // dampening
                p.velocity.x *= 0.72;
                p.velocity.z *= 0.72;
                p.bounces = (p.bounces || 0) + 1;
                // play nice clink sound on bounce
                if (Math.abs(p.velocity.y) > 1.2) {
                  sfx.playPickup(); // nice metallic sound
                }
              } else if (p.id.startsWith("cannon_bullet_") || p.isCannonBall) {
                triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 8.5);
                hitTriggered = true;
                break;
              } else if (p.isRocket) {
                triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 9.8);
                hitTriggered = true;
                break;
              } else if (p.isPlasma) {
                spawnParticlesAt(p.position, 0xff00ff, 25, 2.8);
                sfx.playExplosion();
                hitTriggered = true;
                break;
              } else {
                spawnParticlesAt(p.position, 0x00f3ff, 8, 1.4);
                sfx.playPunch();
                hitTriggered = true;
                break;
              }
            }

            // 2. Static level obstacles & box colliders check
            const boxColliders = [
              { w: 10, h: 5, d: 10, x: 0, y: 2.5, z: 0 },
              { w: 6, h: 10, d: 6, x: 0, y: 5, z: 0 },
              { w: 8, h: 1.5, d: 8, x: -15, y: 0.75, z: 15 },
              { w: 8, h: 1.5, d: 8, x: 15, y: 0.75, z: -15 },
            ];

            if (staticObstaclesRef.current) {
              staticObstaclesRef.current.forEach((obs) => {
                if (obs.noCollision) return;
                const exists = boxColliders.some(
                  (b) => Math.abs(b.x - obs.x) < 0.1 && Math.abs(b.z - obs.z) < 0.1 && Math.abs(b.w - obs.w) < 0.1
                );
                if (!exists) {
                  boxColliders.push({
                    w: obs.w,
                    h: obs.h,
                    d: obs.d,
                    x: obs.x,
                    y: obs.y,
                    z: obs.z
                  });
                }
              });
            }

            let hitPlatform = false;
            for (const box of boxColliders) {
              const halfW = box.w / 2;
              const halfD = box.d / 2;
              const inX = Math.abs(p.position.x - box.x) < halfW;
              const inZ = Math.abs(p.position.z - box.z) < halfD;
              const inY = p.position.y > 0 && p.position.y < box.h;
              if (inX && inZ && inY) {
                hitPlatform = true;
                break;
              }
            }

            if (hitPlatform) {
              if (p.isPlayerGrenade) {
                // Bounce grenade on platform!
                p.position.y = Math.max(0.1, p.position.y); // visual snap
                p.velocity.y = -p.velocity.y * 0.45; // dampening
                p.velocity.x *= 0.72;
                p.velocity.z *= 0.72;
                p.bounces = (p.bounces || 0) + 1;
                if (Math.abs(p.velocity.y) > 1.2) {
                  sfx.playPickup();
                }
              } else if (p.id.startsWith("cannon_bullet_") || p.isCannonBall) {
                triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 8.5);
                hitTriggered = true;
                break;
              } else if (p.isRocket) {
                triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 9.8);
                hitTriggered = true;
                break;
              } else if (p.isPlasma) {
                spawnParticlesAt(p.position, 0xff00ff, 25, 2.8);
                sfx.playExplosion();
                hitTriggered = true;
                break;
              } else {
                spawnParticlesAt(p.position, 0x00f3ff, 8, 1.4);
                sfx.playPunch();
                hitTriggered = true;
                break;
              }
            }

            // 3. Prop collision check
            let hitProp: PropObject | null = null;
            for (const otherProp of props) {
              if (!otherProp.isHeld && !otherProp.isExploded) {
                const d = Math.hypot(otherProp.position.x - p.position.x, otherProp.position.z - p.position.z);
                const insideY = Math.abs(otherProp.position.y - p.position.y) < (otherProp.height / 2 + 0.35);
                if (d < (otherProp.width / 2 + 0.35) && insideY) {
                  hitProp = otherProp;
                  break;
                }
              }
            }

            if (hitProp) {
              if (p.isPlayerGrenade) {
                // Bounce off the prop and nudge it!
                const bounceDirX = p.position.x - hitProp.position.x;
                const bounceDirZ = p.position.z - hitProp.position.z;
                const len = Math.sqrt(bounceDirX * bounceDirX + bounceDirZ * bounceDirZ) || 1;
                p.velocity.x = (bounceDirX / len) * 5.0;
                p.velocity.z = (bounceDirZ / len) * 5.0;
                p.velocity.y = Math.abs(p.velocity.y) * 0.4 + 2.0;
                hitProp.velocity.x -= p.velocity.x * 0.15;
                hitProp.velocity.z -= p.velocity.z * 0.15;
                hitProp.onGround = false;
                sfx.playPickup();
              } else if (hitProp.isExplosive) {
                hitProp.isExploded = true;
                const propMesh = meshesRef.current.props[hitProp.id];
                if (propMesh) {
                  scene.remove(propMesh);
                  delete meshesRef.current.props[hitProp.id];
                }
                triggerExplosionAt(scene, hitProp.position.x, hitProp.position.y, hitProp.position.z, 9.8);
              } else {
                const forceScale = (p.id.startsWith("cannon_bullet_") || p.isCannonBall) ? 1.5 : (p.isRocket ? 1.6 : (p.isPlasma ? 0.8 : 0.4));
                hitProp.velocity.x += p.velocity.x * forceScale * 0.12;
                hitProp.velocity.y += Math.max(3.0, p.velocity.y * forceScale * 0.05 + 4.0);
                hitProp.velocity.z += p.velocity.z * forceScale * 0.12;
                hitProp.onGround = false;

                if (p.id.startsWith("cannon_bullet_") || p.isCannonBall) {
                  triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 8.5);
                } else if (p.isRocket) {
                  triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 9.8);
                } else if (p.isPlasma) {
                  spawnParticlesAt(p.position, 0xff00ff, 25, 2.8);
                  sfx.playExplosion();
                } else {
                  spawnParticlesAt(p.position, 0x00f3ff, 8, 1.4);
                  sfx.playPunch();
                }
              }
              hitTriggered = true;
              break;
            }

            // 4. Player collision check
            let hitPlayer = false;
            if (player && player.health > 0 && !player.isHeld) {
              // Self damage from direct impact should only occur if the grenade has bounced at least once, or if launched by an enemy
              const canDamageSelf = !p.byPlayer || (p.isPlayerGrenade && (p.bounces || 0) > 0);
              if (canDamageSelf) {
                const d = Math.hypot(player.position.x - p.position.x, player.position.z - p.position.z);
                const insideY = Math.abs((player.position.y + 1.25) - p.position.y) < 1.45;
                if (d < 1.2 && insideY) {
                  hitPlayer = true;
                }
              }
            }

            if (hitPlayer) {
              if (p.isPlayerGrenade) {
                triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 12.0);
              } else {
                if (!sandboxImmortalityRef.current) {
                  player.health = Math.max(0, player.health - p.damage);
                }
                spawnFloatingDamageText(player.position, p.damage);
                player.isRagdoll = true;
                initializeRagdollNodes(player);
                player.ragdollRecoverTimer = (p.id.startsWith("cannon_bullet_") || p.isCannonBall) ? 4.0 : (p.isRocket ? 4.5 : (p.isPlasma ? 3.5 : 2.0));

                if (player.ragdollParticles && player.ragdollParticles.length > 0) {
                  player.ragdollParticles.forEach((part) => {
                    const impulse = (p.id.startsWith("cannon_bullet_") || p.isCannonBall) ? 0.65 : (p.isRocket ? 0.75 : (p.isPlasma ? 0.42 : 0.15));
                    part.velocity.x += p.velocity.x * impulse;
                    part.velocity.y += Math.max(5.0, Math.abs(p.velocity.y) * impulse * 0.35 + 5.0 + Math.random() * 4.0);
                    part.velocity.z += p.velocity.z * impulse;
                  });
                } else {
                  const impulse = (p.id.startsWith("cannon_bullet_") || p.isCannonBall) ? 0.65 : (p.isRocket ? 0.75 : (p.isPlasma ? 0.42 : 0.15));
                  player.velocity.x += p.velocity.x * impulse;
                  player.velocity.y += Math.max(10.0, Math.abs(p.velocity.y) * impulse * 0.35 + 5.0);
                  player.velocity.z += p.velocity.z * impulse;
                }

                if (p.id.startsWith("cannon_bullet_") || p.isCannonBall) {
                  triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 8.5);
                } else if (p.isRocket) {
                  triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 9.8);
                } else if (p.isPlasma) {
                  spawnParticlesAt(p.position, 0xff00ff, 35, 3.2);
                  sfx.playExplosion();
                } else {
                  spawnParticlesAt(p.position, 0x00f3ff, 12, 1.8);
                  sfx.playPunch();
                }
              }
              hitTriggered = true;
              break;
            }

            // 4.5. Remote Player collision check (for bullets fired by local player)
            if (p.byPlayer) {
              let hitRemoteId: string | null = null;
              for (const rpId of Object.keys(remotePlayersRef.current)) {
                const rp = remotePlayersRef.current[rpId];
                if (rp.health > 0) {
                  const d = Math.hypot(rp.position.x - p.position.x, rp.position.z - p.position.z);
                  const insideY = Math.abs((rp.position.y + 1.25) - p.position.y) < 1.45;
                  if (d < 1.2 && insideY) {
                    hitRemoteId = rpId;
                    break;
                  }
                }
              }

              if (hitRemoteId) {
                const rp = remotePlayersRef.current[hitRemoteId];
                let finalDmg = p.damage;
                if (player) {
                  const mult = 1.0 + (player.comboCount || 0) * 0.1;
                  finalDmg = Math.round(p.damage * mult);
                }

                spawnFloatingDamageText(rp.position, finalDmg);
                spawnParticlesAt(p.position, 0xff3330, 12, 1.8);
                sfx.playPunch();

                if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                  wsRef.current.send(JSON.stringify({
                    type: "damage_player",
                    targetId: hitRemoteId,
                    damage: finalDmg
                  }));
                }

                if (p.isPlayerGrenade) {
                  triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 12.0);
                } else if (p.id.startsWith("cannon_bullet_") || p.isCannonBall) {
                  triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 8.5);
                } else if (p.isRocket) {
                  triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 9.8);
                } else if (p.isPlasma) {
                  spawnParticlesAt(p.position, 0xff00ff, 35, 3.2);
                  sfx.playExplosion();
                } else {
                  spawnParticlesAt(p.position, 0x00f3ff, 12, 1.8);
                  sfx.playPunch();
                }

                hitTriggered = true;
                break;
              }
            }

            // 5. Enemy collision check
            let hitEnemy: EnemyAI | null = null;
            for (const enemy of enemies) {
              if (enemy.health > 0) {
                const d = Math.hypot(enemy.position.x - p.position.x, enemy.position.z - p.position.z);
                const insideY = Math.abs((enemy.position.y + 1.25) - p.position.y) < 1.45;
                if (d < 1.2 && insideY) {
                  hitEnemy = enemy;
                  break;
                }
              }
            }

            if (hitEnemy) {
              let finalProjDmg = p.damage;
              if (p.byPlayer && player) {
                const mult = 1.0 + (player.comboCount || 0) * 0.1;
                finalProjDmg = Math.round(p.damage * mult);
              }

              hitEnemy.health = Math.max(0, hitEnemy.health - finalProjDmg);
              spawnFloatingDamageText(hitEnemy.position, finalProjDmg);

              if (p.byPlayer && player) {
                player.comboCount = (player.comboCount || 0) + 1;
                player.comboTimer = 3.0;
                setComboCount(player.comboCount);

                setScore((prev) => {
                  const add = Math.round((p.isRocket ? 35 : (p.isPlasma ? 20 : 10)) * (player.comboCount || 1));
                  gameLoopRef.current.score += add;
                  return prev + add;
                });

                const staminaRecoverAmount = 4.0 + Math.min(8.0, (player.comboCount || 0) * 0.5);
                player.stamina = Math.min(player.maxStamina || 100, player.stamina + staminaRecoverAmount);

                if (player.comboCount % 5 === 0) {
                  const splashPhrases = ["SAVAGE!", "BLAST COMBO!", "BOOM!", "DIRECT HIT!", "UNBELIEVABLE!"];
                  const phrase = splashPhrases[Math.floor(Math.random() * splashPhrases.length)];
                  spawnFloatingDamageText({ x: hitEnemy.position.x, y: hitEnemy.position.y + 1.5, z: hitEnemy.position.z }, phrase);
                }
              }
              hitEnemy.isRagdoll = true;
              hitEnemy.thrownByPlayer = true;
              initializeRagdollNodes(hitEnemy);
              hitEnemy.ragdollRecoverTimer = (p.id.startsWith("cannon_bullet_") || p.isCannonBall) ? 5.5 : (p.isRocket ? 6.0 : (p.isPlasma ? 4.0 : 2.5));

              hitEnemy.ragdollParticles.forEach((part) => {
                const impulse = (p.id.startsWith("cannon_bullet_") || p.isCannonBall) ? 0.65 : (p.isRocket ? 0.75 : (p.isPlasma ? 0.42 : 0.15));
                part.velocity.x += p.velocity.x * impulse;
                part.velocity.y += Math.max(5.0, Math.abs(p.velocity.y) * impulse * 0.35 + 5.0 + Math.random() * 4.0);
                part.velocity.z += p.velocity.z * impulse;
              });

              if (p.isPlayerGrenade) {
                triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 12.0);
              } else if (p.id.startsWith("cannon_bullet_") || p.isCannonBall) {
                triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 8.5);
              } else if (p.isRocket) {
                triggerExplosionAt(scene, p.position.x, p.position.y, p.position.z, 9.8);
              } else if (p.isPlasma) {
                spawnParticlesAt(p.position, 0xff00ff, 35, 3.2);
                sfx.playExplosion();
              } else {
                spawnParticlesAt(p.position, 0x00f3ff, 12, 1.8);
                sfx.playPunch();
              }
              hitTriggered = true;
              break;
            }
          }

          if (hitTriggered) {
            return false;
          }

          // Spawn vibrant trail particles inside movement loop
          if (p.id.startsWith("cannon_bullet_") || p.isCannonBall) {
            if (Math.random() < 0.75) {
              const trailPos = {
                x: p.position.x - p.velocity.x * dt * 0.45,
                y: p.position.y - p.velocity.y * dt * 0.45,
                z: p.position.z - p.velocity.z * dt * 0.45,
              };
              // Golden orange sparks
              spawnParticlesAt(trailPos, 0xffaa00, 3, 0.4);
              // Small smoke puff sparks (darker grey)
              spawnParticlesAt(trailPos, 0x555555, 1, 0.25);
            }
          } else if (p.isRocket) {
            if (Math.random() < 0.65) {
              const trailPos = {
                x: p.position.x - p.velocity.x * dt * 0.5,
                y: p.position.y - p.velocity.y * dt * 0.5,
                z: p.position.z - p.velocity.z * dt * 0.5,
              };
              spawnParticlesAt(trailPos, 0xffaa00, 2, 0.35);
              spawnParticlesAt(trailPos, 0x444444, 2, 0.2);
            }
          } else if (p.isPlasma) {
            if (Math.random() < 0.45) {
              const trailPos = {
                x: p.position.x - p.velocity.x * dt * 0.4,
                y: p.position.y - p.velocity.y * dt * 0.4,
                z: p.position.z - p.velocity.z * dt * 0.4,
              };
              spawnParticlesAt(trailPos, 0xff00ff, 2, 0.45);
            }
          } else if (p.isPlayerGrenade) {
            // military green particles and small grey smoke puffs
            if (Math.random() < 0.45) {
              const trailPos = {
                x: p.position.x - p.velocity.x * dt * 0.4,
                y: p.position.y - p.velocity.y * dt * 0.4,
                z: p.position.z - p.velocity.z * dt * 0.4,
              };
              spawnParticlesAt(trailPos, 0x1e5a1e, 2, 0.35);
              spawnParticlesAt(trailPos, 0x666666, 1, 0.2);
            }
          } else {
            if (Math.random() < 0.3) {
              const trailPos = {
                x: p.position.x - p.velocity.x * dt * 0.3,
                y: p.position.y - p.velocity.y * dt * 0.3,
                z: p.position.z - p.velocity.z * dt * 0.3,
              };
              spawnParticlesAt(trailPos, 0x00f3ff, 1, 0.25);
            }
          }

          const mesh = meshesRef.current.projectiles[p.id];
          if (mesh) {
            mesh.position.set(p.position.x, p.position.y, p.position.z);
            if (p.isPlayerGrenade) {
              // Tumble/spin in air for satisfying visual realism
              mesh.rotation.x += dt * 8.5;
              mesh.rotation.y += dt * 4.5;
            } else if (!p.isPlasma && !p.isCannonBall) {
              const vector = new THREE.Vector3(p.velocity.x, p.velocity.y, p.velocity.z).normalize();
              const upVec = new THREE.Vector3(0, 1, 0);
              const quaternion = new THREE.Quaternion().setFromUnitVectors(upVec, vector);
              mesh.setRotationFromQuaternion(quaternion);
            }
          }

          return true;
        });
      }

      // Update dynamic 3D visual effects (Shockwaves, expanding rings, glowing fireball spheres)
      if (loop.vfxList && loop.vfxList.length > 0) {
        loop.vfxList = loop.vfxList.filter((vfx: any) => {
          vfx.age += dt;
          if (vfx.age >= vfx.maxAge) {
            scene.remove(vfx.mesh);
            if (vfx.mesh.geometry && vfx.type !== "damage_number") {
              vfx.mesh.geometry.dispose();
            }
            if (Array.isArray(vfx.mesh.material)) {
              vfx.mesh.material.forEach((mat: any) => {
                if (mat.map) mat.map.dispose();
                mat.dispose();
              });
            } else if (vfx.mesh.material) {
              if (vfx.mesh.material.map) vfx.mesh.material.map.dispose();
              vfx.mesh.material.dispose();
            }
            return false;
          }

          const ratio = Math.min(1.0, vfx.age / vfx.maxAge);
          
          if (vfx.type === "damage_number") {
            vfx.mesh.position.y += (vfx.velocityY || 2.0) * dt;
            vfx.mesh.position.x += (vfx.scatterX || 0) * dt;
            const scale = vfx.startScale + (vfx.endScale - vfx.startScale) * ratio;
            vfx.mesh.scale.set(scale, scale / 2, 1);
          } else {
            // Animate Scale
            const scale = vfx.startScale + (vfx.endScale - vfx.startScale) * ratio;
            vfx.mesh.scale.set(scale, scale, scale);
          }

          // Animate opacity properties
          const mat = vfx.mesh.material;
          if (mat) {
            mat.opacity = (1.0 - ratio) * (vfx.startOpacity || 0.85);
            if (vfx.type === "shockwave") {
              vfx.mesh.rotation.z += dt * 3.5;
            }
          }
          return true;
        });
      }

      // ==========================================
      // 4. ANIMATION PROCEDURAL INTERPOLATIONS (Active limb movements)
      // ==========================================
      const updateRiggedAnimations = (
        meshes: Record<string, THREE.Object3D>,
        char: Character,
        timeSec: number,
        animDt: number
      ) => {
        if (!meshes || !meshes.container) return;

        // Decouple parts for static ragdoll placement vs standard active skeletal poses
        if (char.isRagdoll) {
          const parts = char.ragdollParticles;
          if (!parts || parts.length === 0) return;

          // Align container
          meshes.container.position.set(0, 0, 0);
          meshes.container.rotation.set(0, 0, 0);

          // Temporarily attach limb pivot groups directly to container for world space placement
          if (meshes.head.parent !== meshes.container) meshes.container.add(meshes.head);
          if (meshes.leftArm.parent !== meshes.container) meshes.container.add(meshes.leftArm);
          if (meshes.rightArm.parent !== meshes.container) meshes.container.add(meshes.rightArm);
          if (meshes.leftLeg.parent !== meshes.container) meshes.container.add(meshes.leftLeg);
          if (meshes.rightLeg.parent !== meshes.container) meshes.container.add(meshes.rightLeg);

          // Position inner meshes to (0, -height/2) (original pivot offsets) so they dangle naturally from their joint pivots!
          if (meshes.leftArmMesh) meshes.leftArmMesh.position.set(0, -0.65, 0);
          if (meshes.rightArmMesh) meshes.rightArmMesh.position.set(0, -0.65, 0);
          if (meshes.leftLegMesh) meshes.leftLegMesh.position.set(0, -0.7, 0);
          if (meshes.rightLegMesh) meshes.rightLegMesh.position.set(0, -0.7, 0);

          const torsoParticle = parts.find((p) => p.name === "torso")!;
          const headParticle = parts.find((p) => p.name === "head")!;
          const leftArmParticle = parts.find((p) => p.name === "leftArm")!;
          const rightArmParticle = parts.find((p) => p.name === "rightArm")!;
          const leftLegParticle = parts.find((p) => p.name === "leftLeg")!;
          const rightLegParticle = parts.find((p) => p.name === "rightLeg")!;

          if (torsoParticle && headParticle && leftArmParticle && rightArmParticle && leftLegParticle && rightLegParticle) {
            // 1. POSITION AND ALIGN TORSO
            // Calculate average hip position and average shoulder position
            const hipX = (leftLegParticle.position.x + rightLegParticle.position.x) * 0.5;
            const hipY = (leftLegParticle.position.y + rightLegParticle.position.y) * 0.5;
            const hipZ = (leftLegParticle.position.z + rightLegParticle.position.z) * 0.5;

            // Vector pointing from hips to head represents the upright axis of the torso
            const upX = headParticle.position.x - hipX;
            const upY = headParticle.position.y - hipY;
            const upZ = headParticle.position.z - hipZ;
            const upLen = Math.hypot(upX, upY, upZ);
            const nUpX = upX / (upLen || 1);
            const nUpY = upY / (upLen || 1);
            const nUpZ = upZ / (upLen || 1);

            // Vector from right shoulder to left shoulder represents the lateral axis of the torso
            const shoulderX = leftArmParticle.position.x - rightArmParticle.position.x;
            const shoulderY = leftArmParticle.position.y - rightArmParticle.position.y;
            const shoulderZ = leftArmParticle.position.z - rightArmParticle.position.z;
            const shoulderLen = Math.hypot(shoulderX, shoulderY, shoulderZ);
            const nSideX = shoulderX / (shoulderLen || 1);
            const nSideY = shoulderY / (shoulderLen || 1);
            const nSideZ = shoulderZ / (shoulderLen || 1);

            // Forward vector is the cross product: Side x Up
            const nFwdX = nSideY * nUpZ - nSideZ * nUpY;
            const nFwdY = nSideZ * nUpX - nSideX * nUpZ;
            const nFwdZ = nSideX * nUpY - nSideY * nUpX;

            // Set 3D rotation matrix for torso
            const basisMatrix = new THREE.Matrix4();
            basisMatrix.makeBasis(
              new THREE.Vector3(nSideX, nSideY, nSideZ),
              new THREE.Vector3(nUpX, nUpY, nUpZ),
              new THREE.Vector3(nFwdX, nFwdY, nFwdZ)
            );
            meshes.torso.rotation.setFromRotationMatrix(basisMatrix);
            meshes.torso.position.set(torsoParticle.position.x, torsoParticle.position.y, torsoParticle.position.z);

            // 2. POSITION AND ALIGN HEAD (Tilted slightly relative to flight/gravity)
            const headTargetUp = new THREE.Vector3(0, 1, 0);
            headTargetUp.x -= headParticle.velocity.x * 0.08;
            headTargetUp.y -= headParticle.velocity.y * 0.08;
            headTargetUp.z -= headParticle.velocity.z * 0.08;
            headTargetUp.normalize();
            
            const qHead = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), headTargetUp);
            meshes.head.quaternion.copy(qHead);
            meshes.head.position.set(headParticle.position.x, headParticle.position.y, headParticle.position.z);

            // 3. POSITION AND ALIGN LIMBS (Inertial Dangling)
            const dangleLimbs = [
              { particle: leftArmParticle, mesh: meshes.leftArm },
              { particle: rightArmParticle, mesh: meshes.rightArm },
              { particle: leftLegParticle, mesh: meshes.leftLeg },
              { particle: rightLegParticle, mesh: meshes.rightLeg },
            ];

            dangleLimbs.forEach((l) => {
              if (l.mesh) {
                l.mesh.position.set(l.particle.position.x, l.particle.position.y, l.particle.position.z);

                // Dangle direction: pulled down by gravity, lagged backwards by movement velocity
                const targetDir = new THREE.Vector3(0, -1, 0);
                targetDir.x -= l.particle.velocity.x * 0.12;
                targetDir.y -= l.particle.velocity.y * 0.12;
                targetDir.z -= l.particle.velocity.z * 0.12;
                targetDir.normalize();

                const qDangle = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), targetDir);
                l.mesh.quaternion.copy(qDangle);
              }
            });
          }
        } else {
          // --- KINEMATIC PROCEDURAL STANDING ANIMATION SYSTEM ---
          // Re-couple limb mesh geometries to local relative offsets
          if (meshes.head.parent !== meshes.torso) meshes.torso.add(meshes.head);
          if (meshes.leftArm.parent !== meshes.torso) meshes.torso.add(meshes.leftArm);
          if (meshes.rightArm.parent !== meshes.torso) meshes.torso.add(meshes.rightArm);
          if (meshes.leftLeg.parent !== meshes.torso) meshes.torso.add(meshes.leftLeg);
          if (meshes.rightLeg.parent !== meshes.torso) meshes.torso.add(meshes.rightLeg);

          // Position torso immediately on X/Z, but smoothly slide on Y for breathing & impacts!
          const lerp = (cur: number, tgt: number, k: number) => cur + (tgt - cur) * Math.min(1.0, k);
          const lerpAngle = (cur: number, tgt: number, k: number) => {
            let diff = tgt - cur;
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            return cur + diff * Math.min(1.0, k);
          };
          const weight = Math.min(1.0, animDt * 16.0);

          meshes.torso.position.x = char.position.x;
          meshes.torso.position.z = char.position.z;

          let targetTorsoY = char.position.y + 2.3;
          let targetTorsoRotX = 0;
          let targetTorsoRotY = char.rotationY;
          let targetTorsoRotZ = 0;
          let targetHeadY = 1.3;
          let targetHeadRotX = 0;

          // Reset offset positions
          meshes.head.position.x = 0;
          meshes.head.position.z = 0;

          meshes.leftArm.position.set(-0.8, 0.8, 0);
          meshes.rightArm.position.set(0.8, 0.8, 0);
          meshes.leftLeg.position.set(-0.35, -0.9, 0);
          meshes.rightLeg.position.set(0.35, -0.9, 0);

          // Reset individual scaling pivots
          if (meshes.leftArmMesh) meshes.leftArmMesh.position.set(0, -0.65, 0);
          if (meshes.rightArmMesh) meshes.rightArmMesh.position.set(0, -0.65, 0);
          if (meshes.leftLegMesh) meshes.leftLegMesh.position.set(0, -0.7, 0);
          if (meshes.rightLegMesh) meshes.rightLegMesh.position.set(0, -0.7, 0);

          // State animations values
          const checkVelocityLen = Math.hypot(char.velocity.x, char.velocity.z);
          const moving = checkVelocityLen > 0.55;

          let leftArmRotX = 0;
          let leftArmRotY = 0;
          let leftArmRotZ = 0.08;
          let rightArmRotX = 0;
          let rightArmRotY = 0;
          let rightArmRotZ = -0.08;
          let leftLegRotX = 0;
          let leftLegRotY = 0;
          let leftLegRotZ = 0.03;
          let rightLegRotX = 0;
          let rightLegRotY = 0;
          let rightLegRotZ = -0.03;

          // Check if this character is holding a gun, physics prop, or enemy (local or remote)
          const isHoldingGun = (char.isPlayer && !!gameLoopRef.current.hotbar[gameLoopRef.current.activeSlotIndex]) || (!char.isPlayer && !!(char as any).gunType);
          const isHoldingProp = (char.isPlayer && gameLoopRef.current.props.some((p: any) => p.isHeld && !p.isGun)) || (!char.isPlayer && !!(char as any).heldPropName);
          const isHoldingEnemy = char.isPlayer && gameLoopRef.current.enemies.some((e: any) => e.isHeld);
          const isHoldingHeavy = isHoldingProp || isHoldingEnemy;

          if (char.isSliding) {
            // HIGH-CRAFT CINEMATIC ASYMMETRICAL POWERSLIDE POSE!
            targetTorsoRotX = -0.85; // lean back aggressively
            targetTorsoY -= 0.85;    // hug the ground closely
            targetHeadRotX = 0.5;    // tilt head forward to focus forward where sliding

            // Left arm is planted on the floor behind to balance
            leftArmRotX = -1.7;
            leftArmRotZ = -0.3;
            leftArmRotY = 0.1;

            // Right arm is extended forward for counter-balance
            rightArmRotX = 1.3;
            rightArmRotZ = 0.2;
            rightArmRotY = -0.15;

            // Stylish asymmetrical split legs
            leftLegRotX = -1.65;      // leg extended straight ahead
            leftLegRotY = 0.1;
            rightLegRotX = -0.55;     // leg bent under the torso
            rightLegRotY = -0.2;
          } else if (char.isCrouching) {
            // CROUCH POSE: Sinks center hip height, squats knees
            targetTorsoY -= 0.45;
            leftArmRotX = 0.2;
            rightArmRotX = 0.2;
            leftLegRotX = -0.3;
            rightLegRotX = -0.3;
          } else if (!char.isGrounded) {
            // JUMP POSE: Arms stretched to heaven, legs trailing back
            leftArmRotX = 2.4;
            rightArmRotX = 2.4;
            leftLegRotX = 0.25;
            rightLegRotX = 0.25;
            // Slightly lean back or forward in air depending on movement
            targetTorsoRotX = moving ? 0.12 : -0.05;
          } else if (moving) {
            // RUNNING/WALKING GAIT CYCLES (Mathematical sine joint matching!)
            const swingSpeed = char.isSprinting ? 14.5 : 8.5;
            const swingAmp = char.isSprinting ? 0.9 : 0.6;
            
            const swingCycle = Math.sin(timeSec * swingSpeed);

            leftLegRotX = swingCycle * swingAmp;
            rightLegRotX = -swingCycle * swingAmp;
            
            // Opposing arms swing forward and back
            leftArmRotX = -swingCycle * swingAmp * 1.1;
            rightArmRotX = swingCycle * swingAmp * 1.1;

            if (char.isSprinting) {
              targetTorsoRotX = 0.25; // lean forward sprinting!
              targetTorsoY += Math.abs(swingCycle) * 0.12; // vertical bounciness bounce
            } else {
              targetTorsoRotX = 0.08; // slight jog angle
              targetTorsoY += Math.abs(swingCycle) * 0.06;
            }
          } else {
            // IDLE POSE: Breathing motion
            const breathe = Math.sin(timeSec * 2.5);
            targetHeadY += breathe * 0.03;
            targetTorsoY += breathe * 0.02;
            leftArmRotX = breathe * 0.08 + 0.1;
            rightArmRotX = -breathe * 0.08 + 0.1;
          }

          // Override arm rotations based on equipped item type (gun aiming vs heavy overhead lift)
          if (isHoldingHeavy) {
            // Heavy item overhead lift pose
            leftArmRotX = -2.0;
            rightArmRotX = -2.0;
            leftArmRotY = 0.4;
            rightArmRotY = -0.4;
            leftArmRotZ = 0.25;
            rightArmRotZ = -0.25;
            targetTorsoRotX -= 0.15;
          } else if (isHoldingGun) {
            // Realistic dynamic gun holding / aiming forward pose
            rightArmRotX = -1.4;
            rightArmRotY = -0.15;
            rightArmRotZ = -0.1;
            
            leftArmRotX = -1.1;
            leftArmRotY = 0.35;
            leftArmRotZ = 0.1;
          }

          // OVERLAY ATTACKS ARM AND LEG kinematic updates
          if (char.activeAttack === "punch") {
            const punchPhase = char.attackProgress; // 0 to 1
            // Simple thrust cosine motion
            const punchSwing = Math.sin(punchPhase * Math.PI) * -2.1;
            
            // Fast arm rotation forward
            rightArmRotX = punchSwing;
            // Dynamic shoulder twist rotation: rotates body into the punch
            targetTorsoRotY += Math.sin(punchPhase * Math.PI) * 0.32;
          } else if (char.activeAttack === "kick") {
            const kickPhase = char.attackProgress;
            // High karate leg thrust swing - negative angle to swing FORWARD
            const kickSwing = -Math.sin(kickPhase * Math.PI) * 1.8;

            rightLegRotX = kickSwing;
            // Torso slides slightly backwards to counterbalance punch kick
            targetTorsoRotX -= Math.sin(kickPhase * Math.PI) * 0.35;
            targetTorsoRotY -= Math.sin(kickPhase * Math.PI) * 0.22;
          } else if (char.activeAttack === "throw") {
            const throwPhase = char.attackProgress; // 0 to 1
            // Throwing motion: arms cocked back, then flung completely forward and downwards!
            const swingArm = -2.1 + Math.sin(throwPhase * Math.PI) * 3.6;
            leftArmRotX = swingArm;
            rightArmRotX = swingArm;
            leftArmRotY = -0.15 * Math.sin(throwPhase * Math.PI);
            rightArmRotY = 0.15 * Math.sin(throwPhase * Math.PI);
            leftArmRotZ = 0.08;
            rightArmRotZ = -0.08;
            
            // Torso rotates/leans forward in a follow-through motion
            targetTorsoRotX += Math.sin(throwPhase * Math.PI) * 0.5;
          } else if (char.activeAttack === "slam") {
            const slamPhase = char.attackProgress; // 0 & 1
            // Overhead heavy hammer swing: both arms raise up high and fling forwards & downwards in fury!
            const slamSwing = -2.8 + Math.sin(slamPhase * Math.PI) * 4.4;
            leftArmRotX = slamSwing;
            rightArmRotX = slamSwing;

            // Torso leans heavily forward in momentum follow-through
            targetTorsoRotX += Math.sin(slamPhase * Math.PI) * 0.65;
          }

          // Apply rotation parameters with buttery-smooth linear interpolation (lerp)
          meshes.torso.position.y = lerp(meshes.torso.position.y, targetTorsoY, weight);
          meshes.torso.rotation.x = lerpAngle(meshes.torso.rotation.x, targetTorsoRotX, weight);
          meshes.torso.rotation.y = lerpAngle(meshes.torso.rotation.y, targetTorsoRotY, weight);
          meshes.torso.rotation.z = lerpAngle(meshes.torso.rotation.z, targetTorsoRotZ, weight);

          meshes.head.position.y = lerp(meshes.head.position.y, targetHeadY, weight);
          meshes.head.rotation.x = lerpAngle(meshes.head.rotation.x, targetHeadRotX, weight);

          meshes.leftArm.rotation.x = lerpAngle(meshes.leftArm.rotation.x, leftArmRotX, weight);
          meshes.leftArm.rotation.y = lerpAngle(meshes.leftArm.rotation.y, leftArmRotY, weight);
          meshes.leftArm.rotation.z = lerpAngle(meshes.leftArm.rotation.z, leftArmRotZ, weight);

          meshes.rightArm.rotation.x = lerpAngle(meshes.rightArm.rotation.x, rightArmRotX, weight);
          meshes.rightArm.rotation.y = lerpAngle(meshes.rightArm.rotation.y, rightArmRotY, weight);
          meshes.rightArm.rotation.z = lerpAngle(meshes.rightArm.rotation.z, rightArmRotZ, weight);

          meshes.leftLeg.rotation.x = lerpAngle(meshes.leftLeg.rotation.x, leftLegRotX, weight);
          meshes.leftLeg.rotation.y = lerpAngle(meshes.leftLeg.rotation.y, leftLegRotY, weight);
          meshes.leftLeg.rotation.z = lerpAngle(meshes.leftLeg.rotation.z, leftLegRotZ, weight);

          meshes.rightLeg.rotation.x = lerpAngle(meshes.rightLeg.rotation.x, rightLegRotX, weight);
          meshes.rightLeg.rotation.y = lerpAngle(meshes.rightLeg.rotation.y, rightLegRotY, weight);
          meshes.rightLeg.rotation.z = lerpAngle(meshes.rightLeg.rotation.z, rightLegRotZ, weight);
        }
      };

      // Apply procedural movements
      const globalTime = now / 1000;
      updateRiggedAnimations(meshesRef.current.player, player, globalTime, dt);

      // State-driven Minecraft damage flash effect for player
      const pMeshes = meshesRef.current.player;
      if (pMeshes) {
        const isDriving = !!gameLoopRef.current.cars?.some((c: any) => c.isRidden);
        if (pMeshes.container) {
          pMeshes.container.visible = !isDriving;
        }

        if (player.prevHealth !== undefined && player.health < player.prevHealth) {
          player.damageFlashTimer = 0.35; // flash red for 0.35s
        }
        player.prevHealth = player.health;

        if (player.damageFlashTimer && player.damageFlashTimer > 0) {
          player.damageFlashTimer -= dt;
        } else {
          player.damageFlashTimer = 0;
        }
        applyDamageFlash(pMeshes, player.damageFlashTimer || 0);
      }

      // --- MULTIPLAYER REMOTE PLAYERS RENDERING IN TICK LOOP ---
      Object.keys(remotePlayersRef.current).forEach((rpId) => {
        const rp = remotePlayersRef.current[rpId];
        const rpMeshes = remotePlayerMeshesRef.current[rpId];
        if (!rp || !rpMeshes || !sceneRef.current) return;

        // Ensure mesh container is added to scene
        if (rpMeshes.container && !rpMeshes.container.parent) {
          sceneRef.current.add(rpMeshes.container);
        }

        // Sync visual transforms
        if (rp.isRagdoll) {
          if (!rp.ragdollParticles || rp.ragdollParticles.length === 0) {
            initializeRagdollNodes(rp);
          }
          syncRagdollPhysics(rp, dt, localGravity);
        } else {
          // Smoothly interpolate positions to eliminate jitter
          const currentPos = rpMeshes.container.position;
          currentPos.x = THREE.MathUtils.lerp(currentPos.x, rp.position.x, 0.28);
          currentPos.y = THREE.MathUtils.lerp(currentPos.y, rp.position.y, 0.28);
          currentPos.z = THREE.MathUtils.lerp(currentPos.z, rp.position.z, 0.28);
          
          // Instantly snap rotation to look direction
          rpMeshes.container.rotation.y = rp.rotationY;
        }

        // Tick limb animations
        updateRiggedAnimations(rpMeshes, rp, globalTime, dt);

        // Match custom player skins
        if (rpMeshes.suitMesh && rpMeshes.suitMesh.material) {
          const colorVal = parseInt(rp.color.replace("#", "0x")) || 0xa2d2ff;
          (rpMeshes.suitMesh.material as THREE.MeshStandardMaterial).color.setHex(colorVal);
        }

        // Apply visual damage flash filter
        if (rp.damageFlashTimer && rp.damageFlashTimer > 0) {
          rp.damageFlashTimer -= dt;
        } else {
          rp.damageFlashTimer = 0;
        }
        applyDamageFlash(rpMeshes, rp.damageFlashTimer || 0);

        // Update floating health plate and billboard orientation
        if (rpMeshes.healthBar && rpMeshes.healthBar.container) {
          rpMeshes.healthBar.container.position.set(
            rp.position.x,
            rp.position.y + 3.4 + Math.sin(globalTime * 3.0) * 0.04,
            rp.position.z
          );

          if (cameraRef.current) {
            rpMeshes.healthBar.container.rotation.copy(cameraRef.current.rotation);
          }

          if (rpMeshes.healthBar.barFill) {
            const hRatio = Math.max(0, Math.min(1.0, rp.health / 100));
            rpMeshes.healthBar.barFill.scale.set(hRatio, 1, 1);
            rpMeshes.healthBar.barFill.position.set(-0.6 * (1.0 - hRatio), 0, 0.01);
            
            if (rpMeshes.healthBar.barFill.material) {
              const fillMat = rpMeshes.healthBar.barFill.material as THREE.MeshBasicMaterial;
              if (hRatio < 0.25) fillMat.color.setHex(0xff3330);
              else if (hRatio < 0.55) fillMat.color.setHex(0xffaa00);
              else fillMat.color.setHex(0x00ff88);
            }
          }
        }
      });

      // --- EMIT REAL-TIME CLIENT STATE TO THE WEBSOCKET HOST ---
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && myPlayerIdRef.current) {
        const nowMs = Date.now();
        if (!loop.lastNetworkSend || nowMs - loop.lastNetworkSend > 35) {
          loop.lastNetworkSend = nowMs;
          const localPlayer = loop.player;
          if (localPlayer) {
            const heldGun = loop.hotbar[loop.activeSlotIndex];
            const heldNonGun = loop.props.find((p: any) => p.isHeld && !p.isGun);
            
            wsRef.current.send(JSON.stringify({
              type: "update",
              position: localPlayer.position,
              rotationY: localPlayer.rotationY,
              velocity: localPlayer.velocity,
              health: localPlayer.health,
              isRagdoll: localPlayer.isRagdoll,
              isSprinting: localPlayer.isSprinting,
              isCrouching: localPlayer.isCrouching,
              isSliding: localPlayer.isSliding,
              gunType: heldGun ? heldGun.gunType : null,
              heldPropName: heldNonGun ? heldNonGun.name : null
            }));
          }
        }
      }

      // State-driven Minecraft damage flash effect & float health bars for enemies
      enemies.forEach((enemy) => {
        const meshes = meshesRef.current.enemies[enemy.id];
        if (meshes) {
          updateRiggedAnimations(meshes, enemy, globalTime, dt);

          // 1. Damage flash detection
          if (enemy.prevHealth !== undefined && enemy.health < enemy.prevHealth) {
            enemy.damageFlashTimer = 0.35;
          }
          enemy.prevHealth = enemy.health;

          if (enemy.damageFlashTimer && enemy.damageFlashTimer > 0) {
            enemy.damageFlashTimer -= dt;
          } else {
            enemy.damageFlashTimer = 0;
          }
          applyDamageFlash(meshes, enemy.damageFlashTimer || 0);

          // 2. Floating billboard health bars above enemy head
          if (meshes.healthBarGroup && meshes.hpFillMesh) {
            const hBar = meshes.healthBarGroup as THREE.Group;
            const hFill = meshes.hpFillMesh as THREE.Mesh;

            // Only show health bar if the enemy is damaged and still alive
            if (enemy.health > 0 && enemy.health < enemy.maxHealth) {
              hBar.visible = true;

              // Follow torso position + offset overhead
              hBar.position.copy(meshes.torso.position);
              hBar.position.y += 2.4; // offset 2.4 units above torso

              // Billboard effect: align bar rotation to face camera exactly
              if (cameraRef.current) {
                hBar.quaternion.copy(cameraRef.current.quaternion);
              }

              // Determine HP fill color based on current health ratio
              const hpRatio = Math.max(0, Math.min(1.0, enemy.health / enemy.maxHealth));
              let hpColor = 0x00ff66; // green
              if (hpRatio < 0.3) {
                hpColor = 0xff3300; // red
              } else if (hpRatio < 0.6) {
                hpColor = 0xff9900; // orange
              }
              (hFill.material as THREE.MeshBasicMaterial).color.setHex(hpColor);

              // Smoothly scale the health bar width for damage drain lag effect
              const currentScaleX = hFill.scale.x;
              hFill.scale.x = currentScaleX + (hpRatio - currentScaleX) * 12 * dt;
            } else {
              hBar.visible = false;
            }
          }
        }
      });

      // Update Throwable Prop objects three.js meshes positions
      props.forEach((prop) => {
        const mesh = meshesRef.current.props[prop.id];
        if (mesh) {
          mesh.position.set(prop.position.x, prop.position.y, prop.position.z);
          if (!prop.onGround && !prop.isHeld) {
            // spin in air
            mesh.rotation.x += dt * 5;
            mesh.rotation.y += dt * 3;
          } else if (prop.isHeld) {
            if (prop.isGun) {
              mesh.rotation.set(-loop.cameraPitch, player.rotationY + Math.PI, 0);
            } else {
              mesh.rotation.set(0, player.rotationY, 0);
            }
          } else {
            if (prop.isCannon) {
              mesh.rotation.set(0, prop.cannonYaw || 0, 0);
            } else {
              mesh.rotation.set(0, 0, 0);
            }
          }
        }
      });

      // ==========================================
      // 5. THIRD PERSON ORBIT CAMERA FOLLOWING
      // ==========================================
      const targetLook = new THREE.Vector3(player.position.x, player.position.y + 1.8, player.position.z);
      const camOffset = new THREE.Vector3(
        Math.sin(loop.cameraYaw) * Math.cos(loop.cameraPitch) * 7.5,
        Math.sin(loop.cameraPitch) * 7.5 + 1.5,
        Math.cos(loop.cameraYaw) * Math.cos(loop.cameraPitch) * 7.5
      );

      camera.position.copy(targetLook).add(camOffset);

      // Support dynamic advanced camera shaking mechanics (screenshake)
      if (loop.cameraShake && loop.cameraShake > 0.01) {
        const shake = loop.cameraShake;
        const offsetVal = 0.38 * shake;
        camera.position.x += (Math.random() - 0.5) * offsetVal;
        camera.position.y += (Math.random() - 0.5) * offsetVal;
        camera.position.z += (Math.random() - 0.5) * offsetVal;
        targetLook.x += (Math.random() - 0.5) * offsetVal * 0.45;
        targetLook.y += (Math.random() - 0.5) * offsetVal * 0.45;
        targetLook.z += (Math.random() - 0.5) * offsetVal * 0.45;

        // decay shake exponential drop-off
        loop.cameraShake *= Math.exp(-dt * 5.0);
      } else {
        loop.cameraShake = 0.0;
      }

      if (camera.position.y < 0.6) {
        camera.position.y = 0.6;
      }
      // Sky lightning flash effect light pulsing and decay
      if (lightningFlashIntensityRef.current > 0.01) {
        lightningFlashIntensityRef.current *= Math.exp(-dt * 6.5); // Fast decay flash!
        const flashVal = lightningFlashIntensityRef.current;
        const amb = scene.getObjectByName("AmbientLight") as THREE.AmbientLight;
        const dir = scene.getObjectByName("DirLight") as THREE.DirectionalLight;
        if (amb) {
          amb.intensity = 0.55 + flashVal * 3.5; // Massive volumetric electric surge!
        }
        if (dir) {
          dir.intensity = 1.2 + flashVal * 2.0;
        }
      } else {
        lightningFlashIntensityRef.current = 0;
        const amb = scene.getObjectByName("AmbientLight") as THREE.AmbientLight;
        const dir = scene.getObjectByName("DirLight") as THREE.DirectionalLight;
        if (amb) {
          amb.intensity = 0.55;
        }
        if (dir) {
          dir.intensity = 1.2;
        }
      }

      // Update dynamic temporary point lights (explosions, lightning strikes)
      if (tempLightsRef.current.length > 0) {
        tempLightsRef.current.forEach((tLight) => {
          tLight.timer -= dt;
          if (tLight.timer <= 0) {
            scene.remove(tLight.light);
            tLight.light.dispose();
          } else {
            // Smooth exponential/linear decay of intensity
            tLight.light.intensity = Math.max(0, (tLight.timer / tLight.maxTimer) * 4.0);
          }
        });
        tempLightsRef.current = tempLightsRef.current.filter((tLight) => tLight.timer > 0);
      }

      camera.lookAt(targetLook);

      // Render step
      renderer.render(scene, camera);

      animationId = requestAnimationFrame(tick);
    };

    // Begin Loop
    animationId = requestAnimationFrame(tick);

    // CLEANUP ON DISMOUNT
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("resize", handleResize);
      resizeObserver.disconnect();
      
      const el = mountRef.current;
      if (el) {
        el.removeEventListener("mousedown", handleMouseDown);
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      }
    };
  }, []);

  // Auto-connect to multiplayer on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      console.log("[Multiplayer] Auto-connecting to Room:", activeRoomId);
      connectMultiplayer();
    }, 400);
    return () => {
      clearTimeout(timer);
      disconnectMultiplayer();
    };
  }, []);

  // Action input handlers for on-screen accessible control key injects
  const simulateKeyTrigger = (keyCode: string) => {
    sfx.toggleSound(soundEnabled);
    gameLoopRef.current.keys[keyCode] = true;
    setTimeout(() => {
      gameLoopRef.current.keys[keyCode] = false;
    }, 120);
  };

  const handleManualKillAll = () => {
    // FUN sandbox helper to trigger wave victory
    gameLoopRef.current.enemies.forEach((enemy: EnemyAI) => {
      enemy.health = 0;
      enemy.isRagdoll = true;
      initializeRagdollNodes(enemy);
      enemy.ragdollRecoverTimer = 9999;
    });
    setScore((prev) => prev + 100);
    sfx.playRagdollCrash();
  };

  const handleManualSpawnEnemy = () => {
    const scene = sceneRef.current;
    if (!scene) return;

    const id = `manual_enemy_${Math.floor(Math.random() * 1000)}`;
    const x = (Math.random() - 0.5) * 15;
    const z = (Math.random() - 0.5) * 15;

    const charMesh = createCharacterMeshInstance(id, 0xff7096, false);
    meshesRef.current.enemies[id] = charMesh;

    const newEnemy: EnemyAI = {
      id,
      isPlayer: false,
      health: 100,
      maxHealth: 100,
      stamina: 100,
      maxStamina: 100,
      position: { x, y: 0.1, z },
      velocity: { x: 0, y: 0, z: 0 },
      rotationY: Math.random() * Math.PI * 2,
      isGrounded: true,
      isSprinting: false,
      isCrouching: false,
      isSliding: false,
      slideTimer: 0,
      isJumping: false,
      activeAttack: null,
      attackProgress: 0,
      isRagdoll: false,
      ragdollParticles: [],
      ragdollRecoverTimer: 0,
      highFallWarning: false,
      lastFallSpeed: 0,
      comboCount: 0,
      comboTimer: 0,
      aiState: "patrol",
      patrolTarget: { x: (Math.random() - 0.5) * 30, y: 0, z: (Math.random() - 0.5) * 30 },
      aiTimer: 3,
    };

    gameLoopRef.current.enemies.push(newEnemy);
    setEnemyCount((prev) => prev + 1);
    sfx.playPowerUp();
  };

  // High score tracking sync
  useEffect(() => {
    if (score > highScore) {
      onUpdateHighScore(score);
    }
  }, [score, highScore]);

  const gradeInfo = getComboGrade(comboCount);
  const dmgMult = 1.0 + comboCount * 0.1;
  const timerPercentage = Math.max(0, Math.min(100, (comboTimer / 3.0) * 100));

  return (
    <div className="relative w-full h-full flex flex-col md:flex-row bg-[#0e0f18] text-gray-100 font-sans select-none overflow-hidden" id="main-game-viewport">
      
      {/* 3D GRAPHICS PANEL */}
      <div className="relative flex-1 h-full min-h-[350px]" id="canvas-container-outer">
        
        {/* Core Canvas Target container */}
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" id="threejs-canvas-stage"></div>

        {/* --- MULTIPLAYER OVERLAYS --- */}
        {showMpSettings && (
          <div className="absolute top-20 right-4 w-80 bg-[#131520]/95 backdrop-blur-md rounded-2xl border border-purple-500/30 p-4 shadow-2xl flex flex-col gap-4 text-white z-50 pointer-events-auto max-h-[80%] overflow-y-auto" id="mp-settings-panel">
            <div className="flex justify-between items-center border-b border-gray-800 pb-2">
              <div className="flex items-center gap-2 font-bold text-sm tracking-wider uppercase text-purple-300">
                <Users className="w-4 h-4 text-purple-400" />
                <span>Multiplayer Lobby</span>
              </div>
              <button onClick={() => setShowMpSettings(false)} className="text-gray-400 hover:text-white transition-all text-xs" id="close-mp-settings-btn">
                ✕ Close
              </button>
            </div>

            {/* CONNECTION TOGGLE */}
            <div className="bg-[#0e0f18] p-3 rounded-xl border border-gray-800 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400 uppercase tracking-widest font-mono">Arena Server Link</span>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${multiplayerConnected ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`} />
                  <span className="text-xs font-mono font-bold">{multiplayerConnected ? "ONLINE" : "OFFLINE"}</span>
                </div>
              </div>

              {multiplayerConnected ? (
                <button
                  onClick={disconnectMultiplayer}
                  className="w-full py-2 bg-red-900/60 hover:bg-red-950 border border-red-500/30 hover:border-red-500 text-red-200 text-xs font-bold rounded-xl transition-all"
                  id="mp-disconnect-action-btn"
                >
                  Disconnect from Server
                </button>
              ) : (
                <button
                  onClick={connectMultiplayer}
                  className="w-full py-2 bg-purple-600 hover:bg-purple-700 hover:scale-[1.02] text-white text-xs font-black rounded-xl transition-all shadow-md shadow-purple-500/20"
                  id="mp-connect-action-btn"
                >
                  Connect & Join Match
                </button>
              )}
            </div>

            {/* CUSTOMIZE NAME & COLOR */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-gray-400 font-mono">CHOOSE PLAYER NAME</label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value.slice(0, 15))}
                  disabled={multiplayerConnected}
                  placeholder="Type name..."
                  className="bg-gray-900/80 border border-gray-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500 transition-all disabled:opacity-50 font-sans"
                  id="mp-name-input"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-gray-400 font-mono">MULTIPLAYER ROOM ID</label>
                <input
                  type="text"
                  value={activeRoomId}
                  onChange={(e) => setActiveRoomId(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20))}
                  disabled={multiplayerConnected}
                  placeholder="e.g. default, room123..."
                  className="bg-gray-900/80 border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500 transition-all disabled:opacity-50 font-mono"
                  id="mp-room-id-input"
                />
                {multiplayerConnected ? (
                  <span className="text-[10px] text-emerald-400 font-mono">Connected to Room: <b>{activeRoomId || "default"}</b></span>
                ) : (
                  <span className="text-[10px] text-gray-400 font-sans">Change the Room ID to connect to a different room.</span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-gray-400 font-mono">CHOOSE SKIN COLOR</label>
                <div className="flex flex-wrap gap-2">
                  {["#a2d2ff", "#ffafcc", "#ffc8dd", "#bde0fe", "#ffc300", "#55ff33", "#ff5533", "#ff33ff", "#a855f7", "#3b82f6"].map((color) => (
                    <button
                      key={color}
                      onClick={() => setPlayerColor(color)}
                      disabled={multiplayerConnected}
                      style={{ backgroundColor: color }}
                      className={`w-6 h-6 rounded-full border-2 transition-all ${
                        playerColor === color ? "border-white scale-125 shadow-md shadow-white/30" : "border-transparent hover:scale-110"
                      }`}
                      id={`mp-color-btn-${color.replace("#", "")}`}
                    />
                  ))}
                </div>
                {multiplayerConnected && (
                  <span className="text-[10px] text-yellow-400 font-mono">Disconnect to change nickname & color</span>
                )}
              </div>
            </div>

            {/* CURRENT LOBBY ROSTER */}
            <div className="flex flex-col gap-2 mt-2">
              <div className="text-xs text-gray-400 uppercase tracking-widest font-mono">Active Sandbox Roster ({onlinePlayersList.length + 1})</div>
              <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto bg-gray-950 p-2 rounded-xl border border-gray-900 scrollbar-none">
                {/* Local player */}
                <div className="flex items-center justify-between text-xs py-1" id="lobby-item-self">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: playerColor }} />
                    <span className="font-bold">{playerName}</span>
                  </div>
                  <span className="text-[9px] text-purple-400 font-mono px-1.5 py-0.5 bg-purple-500/10 rounded border border-purple-500/20">YOU</span>
                </div>

                {/* Remote players */}
                {onlinePlayersList.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs py-1 border-t border-gray-900/50" id={`lobby-item-${p.id}`}>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                      <span>{p.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[9px] text-gray-500">
                      <span>HP: {p.health}</span>
                      {p.isRagdoll && <span className="text-pink-400">RAGDOLL</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MULTIPLAYER CHAT BOX OVERLAY */}
        <div className="absolute bottom-6 left-4 w-72 sm:w-80 bg-[#131520]/80 backdrop-blur-md border border-gray-800/60 focus-within:border-purple-500/40 rounded-2xl p-3 flex flex-col gap-2 transition-all pointer-events-auto z-40 max-h-48 overflow-hidden shadow-xl" id="mp-chat-room">
          <div className="flex-1 overflow-y-auto flex flex-col gap-1 scrollbar-none max-h-32" id="chat-messages-container">
            {chatMessages.length === 0 ? (
              <div className="text-[10px] text-gray-500 italic font-mono">Press Enter to chat with active players in the sandbox...</div>
            ) : (
              chatMessages.map((msg) => (
                <div key={msg.id} className="text-xs break-words leading-tight" id={`chat-msg-${msg.id}`}>
                  <span className="font-bold mr-1.5 font-sans" style={{ color: msg.sender === "SYSTEM" ? "#00ffcc" : msg.color }}>
                    {msg.sender}:
                  </span>
                  <span className="text-gray-200 font-sans">{msg.text}</span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const inp = document.getElementById("chat-input-field") as HTMLInputElement;
              if (inp) {
                const text = inp.value;
                if (text.trim()) {
                  sendChatMessage(text);
                  inp.value = "";
                }
                inp.blur();
              }
            }}
            className="flex items-center gap-2 bg-gray-950/80 rounded-xl px-2.5 py-1.5 border border-gray-900"
            id="chat-send-form"
          >
            <input
              id="chat-input-field"
              type="text"
              placeholder="Press Enter to type..."
              autoComplete="off"
              className="flex-1 bg-transparent text-xs text-white focus:outline-none placeholder-gray-500 font-sans"
            />
            <button type="submit" className="text-xs text-purple-400 hover:text-purple-300 font-bold transition-all px-1" id="chat-submit-action-btn">
              SEND
            </button>
          </form>
        </div>

        {/* TOP LEVEL NAVIGATION HUD PANEL */}
        <div className="absolute top-4 left-4 right-4 flex flex-wrap gap-3 items-center justify-between pointer-events-none" id="top-hud-bar">
          
          <div className="flex items-center gap-3 bg-[#131520]/85 backdrop-blur-md px-3 py-2 rounded-xl border border-purple-500/30 pointer-events-auto shadow-lg" id="score-block">
            <Trophy className="w-5 h-5 text-yellow-400 animate-pulse" />
            <div>
              <div className="text-[10px] text-purple-300 font-mono tracking-wider uppercase">Score Points</div>
              <div className="text-lg font-black text-white leading-none">{score}</div>
            </div>
            <div className="text-[10px] text-gray-400 font-mono border-l border-gray-700 pl-3">
              HI: <span className="text-yellow-400 font-bold">{highScore}</span>
            </div>
          </div>

          <div className="flex gap-2 pointer-events-auto" id="wave-block">
            <div className="bg-[#131520]/85 backdrop-blur-md px-4 py-2 rounded-xl border border-pink-500/40 text-center shadow-lg">
              <div className="text-[9px] text-pink-300 font-mono uppercase tracking-widest">Wave Arena</div>
              <div className="text-xl font-black text-pink-400 leading-none">WAVE {levelWave}</div>
            </div>

            <div className="bg-[#131520]/85 backdrop-blur-md px-4 py-2 rounded-xl border border-cyan-500/30 text-center shadow-lg hidden sm:block">
              <div className="text-[9px] text-cyan-300 font-mono uppercase tracking-widest">Enemies Out</div>
              <div className="text-xl font-black text-cyan-400 leading-none">{enemyCount} Left</div>
            </div>
          </div>

          {/* QUICK CONTROLS OR TOGGLES */}
          <div className="flex items-center gap-2 pointer-events-auto" id="sound-controls">
            <button
              onClick={() => {
                onToggleSound();
                sfx.toggleSound(!soundEnabled);
              }}
              className="p-2 rounded-xl bg-[#131520]/85 hover:bg-purple-900 border border-gray-700 hover:border-purple-500 text-gray-200 transition-all shadow-md"
              title="Toggle retro synth game audio"
              id="sound-toggle-btn"
            >
              {soundEnabled ? <Volume2 className="w-5 h-5 text-cyan-400" /> : <VolumeX className="w-5 h-5 text-red-400" />}
            </button>

            <button
              onClick={() => setShowHelp(!showHelp)}
              className="p-2 rounded-xl bg-[#131520]/85 hover:bg-purple-900 border border-gray-700 hover:border-purple-500 text-gray-200 transition-all shadow-md"
              title="Show guide"
              id="instructions-btn"
            >
              <HelpCircle className="w-5 h-5 text-purple-300" />
            </button>

            <button
              onClick={() => setShowMpSettings(!showMpSettings)}
              className={`p-2 rounded-xl border transition-all shadow-md flex items-center gap-1.5 pointer-events-auto ${
                multiplayerConnected
                  ? "bg-emerald-950/85 hover:bg-emerald-900 border-emerald-500/50 text-emerald-300"
                  : "bg-[#131520]/85 hover:bg-purple-900 border-gray-700 hover:border-purple-500 text-gray-200"
              }`}
              title="Multiplayer Sandbox Controls"
              id="mp-toggle-btn"
            >
              <Users className="w-5 h-5" />
              {multiplayerConnected && <span className="text-xs font-bold font-mono">ON</span>}
            </button>

            <button
              onClick={handleToggleFullscreen}
              className="p-2 rounded-xl bg-[#131520]/85 hover:bg-purple-900 border border-gray-700 hover:border-purple-500 text-gray-200 transition-all shadow-md"
              title="Toggle Fullscreen Arena"
              id="fullscreen-toggle-btn"
            >
              {isFullscreen ? <Minimize className="w-5 h-5 text-pink-400" /> : <Maximize className="w-5 h-5 text-teal-400" />}
            </button>
          </div>
        </div>

        {/* ADVANCED COMBO MULTIPLIER HUD */}
        <AnimatePresence>
          {comboCount > 1 && gradeInfo && (
            <motion.div
              initial={{ opacity: 0, scale: 0.3, y: -50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.5, y: -20 }}
              transition={{ type: "spring", stiffness: 350, damping: 20 }}
              className="absolute top-24 left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center z-40 select-none"
              id="combo-advanced-hud"
            >
              {/* Visual Glow Aura behind the Grade circle */}
              <div 
                className="absolute blur-xl rounded-full transition-all duration-300"
                style={{
                  width: "120px",
                  height: "120px",
                  background: gradeInfo.glowColor,
                  top: "-20px",
                  zIndex: -1
                }}
              />

              <div className="flex items-center gap-3 bg-black/85 backdrop-blur-md px-5 py-3 rounded-2xl border border-gray-700/50 shadow-2xl">
                {/* Glowing Combat Grade Badge */}
                <motion.div
                  key={gradeInfo.grade}
                  initial={{ scale: 0.5, rotate: -45 }}
                  animate={{ scale: 1.0, rotate: 0 }}
                  className={`w-14 h-14 rounded-full flex items-center justify-center font-black text-2xl border border-gray-600 shadow-lg bg-gradient-to-br ${gradeInfo.color} ${gradeInfo.badgeColor}`}
                  id="combo-grade-badge"
                >
                  {gradeInfo.grade}
                </motion.div>

                {/* Combo Information */}
                <div className="flex flex-col">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[10px] text-gray-400 font-mono tracking-wider text-left">STREAK</span>
                    <motion.span 
                      key={comboCount}
                      initial={{ scale: 1.4 }}
                      animate={{ scale: 1.0 }}
                      className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-pink-500 to-purple-400"
                    >
                      {comboCount} HITS
                    </motion.span>
                  </div>

                  <span className="text-[9px] font-black text-purple-300 tracking-wider uppercase leading-none mt-0.5 text-left">
                    {gradeInfo.title}
                  </span>

                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[10px] bg-red-950 text-red-400 font-bold px-1.5 py-0.5 rounded border border-red-800/40">
                      x{dmgMult.toFixed(1)} DMG
                    </span>
                    <span className="text-[9px] text-emerald-400 font-medium font-mono">
                      +{(comboCount * 0.8).toFixed(0)}% STAMINA RECOV
                    </span>
                  </div>
                </div>
              </div>

              {/* Draining Progress bar indicating combo window remaining */}
              <div className="w-[180px] h-1.5 bg-gray-950/80 rounded-full mt-2 p-[1px] border border-gray-800 overflow-hidden shadow-inner">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-pink-500 rounded-full transition-all duration-100 ease-out"
                  style={{ width: `${timerPercentage}%` }}
                  id="combo-timer-fill"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Proximity Interaction Prompt */}
        {nearestPickName && (
          <div className="absolute bottom-[28%] left-1/2 -translate-x-1/2 bg-black/85 backdrop-blur-md border border-cyan-500/30 text-cyan-200 tracking-wider text-[11px] font-bold px-4 py-2 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce pointer-events-none" id="proximity-pick-hint">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            LIFT {nearestPickName.toUpperCase()} <span className="bg-cyan-950 text-cyan-400 font-black px-1.5 py-0.5 rounded ml-1 font-mono text-[10px]">E</span>
          </div>
        )}

        {/* DRAG-TO-ROTATE CAMERA CANVAS LABEL */}
        <div className="absolute bottom-20 left-4 text-[10px] text-gray-400/90 font-mono pointer-events-none bg-black/40 px-2 py-1 rounded backdrop-blur-sm hidden sm:block" id="mouse-drag-hint">
          🖱️ Tip: Drag cursor on the 3D grid area to Rotate Camera
        </div>

        {/* LOWER OVERLAY CHARACTER HP & STAMINA HUDS */}
        <div className="absolute bottom-4 left-4 right-4 pointer-events-none flex flex-col gap-3 max-w-lg" id="bottom-hud-system">
          
          {/* Active object pick lift indicator */}
          {heldPropName && (
            <div className="bg-gradient-to-r from-teal-500 to-cyan-600 border border-thin border-teal-200 tracking-wider text-[11px] font-black text-black px-3 py-1 rounded-lg shadow-xl w-fit py-1.5 px-3 self-start mr-auto flex items-center gap-1.5 animate-pulse pointer-events-auto" id="lifted-item-notice">
              <Sparkles className="w-3.5 h-3.5" /> LIFTED: {heldPropName.toUpperCase()} (E to THROW)
            </div>
          )}

          {/* SPECIAL GUN HUD (Only shown if a gun is equipped in active slot) */}
          {activeGun && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-gradient-to-r from-[#110e1a]/95 to-black/95 backdrop-blur-md border border-purple-500/40 px-4 py-3 rounded-2xl flex items-center justify-between shadow-2xl pointer-events-auto"
              id="special-weapon-hud"
            >
              <div className="flex items-center gap-3">
                <div 
                  className="w-10 h-10 rounded-xl flex items-center justify-center border text-white shadow-md bg-gradient-to-br"
                  style={{
                    backgroundColor: "rgba(20, 20, 30, 0.8)",
                    borderColor: activeGun.gunType === "rocket" ? "#f43f5e" : activeGun.gunType === "plasma" ? "#22c55e" : "#3b82f6"
                  }}
                >
                  <Crosshair className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="text-[9px] text-purple-300 font-mono tracking-wider uppercase">Active Weapon</div>
                  <div className="text-sm font-black text-white">{activeGun.name.toUpperCase()}</div>
                </div>
              </div>

              <div className="flex items-end gap-3">
                <div className="text-right">
                  <div className="text-[9px] font-mono text-gray-400 tracking-wider font-bold">AMMO CLIPS</div>
                  <div className="flex items-baseline gap-1">
                    <span className={`text-2xl font-mono font-black ${activeGun.ammo === 0 ? "text-red-500 animate-pulse" : "text-cyan-400"}`}>
                      {activeGun.ammo}
                    </span>
                    <span className="text-gray-500 font-mono text-xs">/</span>
                    <span className="text-gray-400 font-mono text-xs">{activeGun.maxAmmo}</span>
                  </div>
                </div>

                {activeGun.ammo === 0 ? (
                  <span className="bg-red-950 text-red-400 font-black px-2.5 py-1 rounded-lg border border-red-500/40 text-[9px] tracking-wider animate-pulse mb-1">
                    NO AMMO
                  </span>
                ) : (
                  <span className="bg-emerald-950 text-emerald-400 font-bold px-2 py-0.5 rounded-md border border-emerald-500/30 text-[9px] tracking-widest mb-1 font-mono">
                    READY
                  </span>
                )}
              </div>
            </motion.div>
          )}

          {/* DEDICATED WEAPONS HOTBAR (4 SLOTS) */}
          <div className="flex gap-2 items-center pointer-events-auto" id="weapon-hotbar">
            {hotbar.map((slotProp, index) => {
              const isActive = index === activeSlot;
              const hasItem = slotProp !== null;
              
              // Define style maps for each gun type
              const borderColor = isActive 
                ? "border-purple-500 shadow-[0_0_12px_rgba(168,85,247,0.5)] bg-purple-950/50"
                : hasItem 
                  ? "border-gray-700 hover:border-gray-500 bg-[#131520]/80"
                  : "border-gray-800/40 bg-[#131520]/40";

              return (
                <button
                  key={index}
                  onClick={() => {
                    if (gameLoopRef.current) {
                      gameLoopRef.current.activeSlotIndex = index;
                      setHotbar([...gameLoopRef.current.hotbar]);
                      setActiveSlot(index);
                      sfx.playPickup();
                    }
                  }}
                  className={`relative flex-1 aspect-square sm:aspect-auto sm:h-14 rounded-xl border-2 transition-all flex flex-col items-center justify-center p-1.5 cursor-pointer ${borderColor}`}
                  style={{ minWidth: "60px" }}
                  title={`Equip Slot ${index + 1}`}
                  id={`hotbar-slot-${index}`}
                >
                  {/* Slot Number Badge */}
                  <span className={`absolute top-1 left-1.5 text-[9px] font-black font-mono leading-none ${isActive ? "text-purple-300 font-extrabold" : "text-gray-500"}`}>
                    {index + 1}
                  </span>

                  {hasItem ? (
                    <div className="flex flex-col items-center justify-center w-full h-full mt-1.5">
                      <div 
                        className="text-[9px] font-black tracking-tighter truncate text-center max-w-full"
                        style={{
                          color: slotProp.gunType === "rocket" ? "#f43f5e" : slotProp.gunType === "plasma" ? "#22c55e" : "#3b82f6"
                        }}
                      >
                        {slotProp.name.split(" ")[0].toUpperCase()}
                      </div>
                      <div className="text-[10px] font-bold text-gray-300 font-mono mt-0.5">
                        {slotProp.ammo}/{slotProp.maxAmmo}
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-600/70 text-xs font-black select-none font-mono tracking-widest mt-1.5">
                      EMPTY
                    </div>
                  )}

                  {/* Equipped Active Indicator Dot */}
                  {isActive && (
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-purple-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active player motion label status */}
          <div className="flex gap-2 items-center" id="character-labels">
            <span className="bg-black/75 px-2.5 py-0.5 rounded-lg text-[10px] tracking-widest font-mono text-cyan-300 border border-cyan-500/20" id="status-bubble">
              SKELETON: {playerStateText}
            </span>
            {sandboxImmortality && (
              <span className="bg-red-950/80 text-red-300 px-2.5 py-0.5 rounded-lg text-[10px] tracking-wider font-bold border border-red-500/40" id="immortal-bubble">
                🛡️ GOD MODE IMMORTAL
              </span>
            )}
          </div>

          <div className="bg-[#131520]/90 backdrop-blur-md p-4 rounded-2xl border border-purple-500/30 flex flex-col gap-3 shadow-2xl pointer-events-auto" id="bars-hud">
            
            {/* HEALTH BAR CONTAINER */}
            <div id="health-bar-row">
              <div className="flex justify-between text-xs font-bold mb-1.5 items-center">
                <span className="flex items-center gap-1.5 text-rose-400">
                  <Heart className="w-4 h-4 fill-rose-500/20 text-rose-500" /> CHARACTER HEALTH (HP)
                </span>
                <span className="font-mono text-white text-sm bg-rose-950/60 px-1.5 py-0.5 rounded border border-rose-500/30">{playerHP} / 100</span>
              </div>
              <div className="w-full bg-gray-950 h-3 rounded-full overflow-hidden p-[2px] border border-gray-800" id="hp-progress-wrap">
                <div 
                  className="bg-gradient-to-r from-rose-600 via-rose-500 to-pink-500 h-full rounded-full transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, playerHP))}%` }}
                  id="hp-progress-fill"
                ></div>
              </div>
            </div>

            {/* STAMINA BAR CONTAINER */}
            <div id="stamina-bar-row" className="flex flex-col gap-1">
              <div className="flex justify-between text-xs font-bold items-center">
                <span className="flex items-center gap-1.5">
                  <Zap className={`w-4 h-4 ${isStaminaLocked ? "text-red-500 animate-pulse" : "text-cyan-400"}`} />
                  <span className={isStaminaLocked ? "text-red-400 font-extrabold" : "text-cyan-400"}>
                    {isStaminaLocked ? "EXHAUSTED - RECOVERING" : "STAMINA ENERGY"}
                  </span>
                </span>
                <span className={`font-mono text-xs px-2 py-0.5 rounded border ${
                  isStaminaLocked 
                    ? "text-red-400 bg-red-950/60 border-red-500/30 animate-pulse" 
                    : "text-cyan-400 bg-cyan-950/40 border-cyan-500/20"
                }`}>
                  {playerStamina} / 100
                </span>
              </div>

              {/* Progress bar with absolute markers */}
              <div className="relative w-full bg-gray-950 h-4 rounded-lg p-[2px] border border-gray-800 overflow-hidden" id="stamina-progress-wrap">
                {/* 15% Marker Line (Kick) */}
                <div className="absolute left-[15%] top-0 bottom-0 w-[2px] bg-red-500/40 z-10" title="Kick Cost (15)"></div>
                
                {/* 25% Marker Line (Slam) */}
                <div className="absolute left-[25%] top-0 bottom-0 w-[2px] bg-yellow-500/40 z-10" title="Slam Cost (25)"></div>

                {/* Progress bar fill */}
                <div 
                  className={`h-full rounded transition-all duration-150 ${
                    isStaminaLocked 
                      ? "bg-gradient-to-r from-red-600 via-orange-500 to-yellow-500 animate-pulse" 
                      : playerStamina < 25 
                        ? "bg-gradient-to-r from-yellow-500 to-amber-400"
                        : "bg-gradient-to-r from-cyan-600 via-teal-500 to-emerald-400"
                  }`}
                  style={{ width: `${playerStamina}%` }}
                  id="stamina-progress-fill"
                ></div>
              </div>

              {/* Threshold Labels Legend */}
              <div className="flex justify-between text-[9px] font-bold text-gray-500 uppercase px-1">
                <span className={`${playerStamina >= 15 ? "text-cyan-500" : "text-gray-600"}`}>
                  15 ST (KICK)
                </span>
                <span className={`${playerStamina >= 25 ? "text-cyan-500" : "text-gray-600"}`}>
                  25 ST (SLAM)
                </span>
                <span className="text-gray-500">
                  SPRINT (SHIFT)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ACCESSIVE MOBILE/TOUCH ON SCREEN CONTROLLERS */}
        {isPlayerDriving ? (
          <div className="absolute inset-x-4 bottom-4 flex justify-between items-end pointer-events-none" id="on-screen-driving-controls">
            {/* Steering Buttons on the Left */}
            <div className="flex gap-3 pointer-events-auto" id="driving-steering">
              <button
                onMouseDown={() => { gameLoopRef.current.keys["a"] = true; }}
                onMouseUp={() => { gameLoopRef.current.keys["a"] = false; }}
                onMouseLeave={() => { gameLoopRef.current.keys["a"] = false; }}
                onTouchStart={(e) => { e.preventDefault(); gameLoopRef.current.keys["a"] = true; }}
                onTouchEnd={(e) => { e.preventDefault(); gameLoopRef.current.keys["a"] = false; }}
                className="w-16 h-16 rounded-full bg-slate-800/95 active:bg-slate-900 border-2 border-slate-500/50 text-white font-black text-xl shadow-2xl flex flex-col justify-center items-center select-none"
                title="Steer Left"
              >
                <span>⬅️</span>
                <span className="text-[8px] opacity-70">STEER LEFT</span>
              </button>

              <button
                onMouseDown={() => { gameLoopRef.current.keys["d"] = true; }}
                onMouseUp={() => { gameLoopRef.current.keys["d"] = false; }}
                onMouseLeave={() => { gameLoopRef.current.keys["d"] = false; }}
                onTouchStart={(e) => { e.preventDefault(); gameLoopRef.current.keys["d"] = true; }}
                onTouchEnd={(e) => { e.preventDefault(); gameLoopRef.current.keys["d"] = false; }}
                className="w-16 h-16 rounded-full bg-slate-800/95 active:bg-slate-900 border-2 border-slate-500/50 text-white font-black text-xl shadow-2xl flex flex-col justify-center items-center select-none"
                title="Steer Right"
              >
                <span>➡️</span>
                <span className="text-[8px] opacity-70">STEER RIGHT</span>
              </button>
            </div>

            {/* Pedals & Exit on the Right */}
            <div className="flex gap-3 pointer-events-auto items-end" id="driving-pedals">
              <button
                onMouseDown={() => { gameLoopRef.current.keys["e"] = true; }}
                onMouseUp={() => { gameLoopRef.current.keys["e"] = false; }}
                onMouseLeave={() => { gameLoopRef.current.keys["e"] = false; }}
                onTouchStart={(e) => { e.preventDefault(); gameLoopRef.current.keys["e"] = true; }}
                onTouchEnd={(e) => { e.preventDefault(); gameLoopRef.current.keys["e"] = false; }}
                className="w-14 h-14 rounded-full bg-cyan-700/95 active:bg-cyan-900 border-2 border-cyan-400/50 text-white font-black text-xs shadow-2xl flex flex-col justify-center items-center select-none"
                title="Exit Car"
              >
                <span>🚪</span>
                <span className="text-[8px] opacity-70">EXIT CAR</span>
              </button>

              <button
                onMouseDown={() => { gameLoopRef.current.keys["s"] = true; }}
                onMouseUp={() => { gameLoopRef.current.keys["s"] = false; }}
                onMouseLeave={() => { gameLoopRef.current.keys["s"] = false; }}
                onTouchStart={(e) => { e.preventDefault(); gameLoopRef.current.keys["s"] = true; }}
                onTouchEnd={(e) => { e.preventDefault(); gameLoopRef.current.keys["s"] = false; }}
                className="w-16 h-16 rounded-lg bg-rose-700/95 active:bg-rose-900 border-2 border-rose-400/50 text-white font-black text-lg shadow-2xl flex flex-col justify-center items-center select-none"
                title="Reverse"
              >
                <span>🛑</span>
                <span className="text-[8px] opacity-70">REVERSE</span>
              </button>

              <button
                onMouseDown={() => { gameLoopRef.current.keys["w"] = true; }}
                onMouseUp={() => { gameLoopRef.current.keys["w"] = false; }}
                onMouseLeave={() => { gameLoopRef.current.keys["w"] = false; }}
                onTouchStart={(e) => { e.preventDefault(); gameLoopRef.current.keys["w"] = true; }}
                onTouchEnd={(e) => { e.preventDefault(); gameLoopRef.current.keys["w"] = false; }}
                className="w-16 h-20 rounded-lg bg-emerald-600/95 active:bg-emerald-800 border-2 border-emerald-400/50 text-white font-black text-xl shadow-2xl flex flex-col justify-center items-center select-none"
                title="Accelerate"
              >
                <span>⚡</span>
                <span className="text-[8px] opacity-70 font-bold">ACCEL</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="absolute right-4 bottom-4 flex flex-col gap-2 items-end pointer-events-none" id="on-screen-keypads">
            <div className="flex gap-2 pointer-events-auto" id="combos-actions">
              <button
                onClick={() => simulateKeyTrigger("KeyF")}
                className="w-14 h-14 rounded-full bg-purple-700/90 active:bg-purple-900 border-2 border-purple-400/50 text-white font-black text-xs shadow-2xl flex flex-col justify-center items-center"
                title="F Key"
                id="f-key-punch"
              >
                <span>👊</span>
                <span className="text-[8px] opacity-70">PUNCH</span>
              </button>

              <button
                onClick={() => simulateKeyTrigger("KeyR")}
                className="w-14 h-14 rounded-full bg-pink-700/90 active:bg-pink-900 border-2 border-pink-400/50 text-white font-black text-xs shadow-2xl flex flex-col justify-center items-center"
                title="R Key"
                id="r-key-kick"
              >
                <span>🦵</span>
                <span className="text-[8px] opacity-70">KICK</span>
              </button>

              <button
                onClick={() => simulateKeyTrigger("KeyE")}
                className="w-14 h-14 rounded-full bg-blue-700/95 active:bg-blue-900 border-2 border-blue-400/50 text-white font-black text-[11px] shadow-2xl flex flex-col justify-center items-center"
                title="E Key"
                id="e-key-grab"
              >
                <span>📦</span>
                <span className="text-[8px] opacity-70">GRAB/THROW</span>
              </button>

              <button
                onClick={() => simulateKeyTrigger("KeyG")}
                className="w-14 h-14 rounded-full bg-amber-700/95 active:bg-amber-900 border-2 border-amber-400/50 text-white font-black text-[11px] shadow-2xl flex flex-col justify-center items-center"
                title="G Key"
                id="g-key-drop"
              >
                <span>👇</span>
                <span className="text-[8px] opacity-70">DROP</span>
              </button>

              <button
                onClick={() => simulateKeyTrigger(" ")}
                className="w-14 h-14 rounded-full bg-cyan-700/90 active:bg-cyan-900 border-2 border-cyan-400/50 text-white font-black text-[11px] shadow-2xl flex flex-col justify-center items-center"
                title="Space Key"
                id="space-key-jump"
              >
                <span>⏫</span>
                <span className="text-[8px] opacity-70">JUMP</span>
              </button>
            </div>
          </div>
        )}

        {/* QUICK FLOATING GUIDE DIALOG */}
        {showHelp && (
          <div className="absolute inset-0 bg-[#000000]/80 backdrop-blur-md flex items-center justify-center p-6 z-40 pointer-events-auto" id="instructions-modal-guide">
            <div className="bg-[#131520] border-2 border-purple-500/50 max-w-md w-full rounded-2xl p-6 text-sm shadow-2xl relative" id="guide-modal-pane">
              <h3 className="text-xl font-black text-purple-400 mb-4 flex items-center gap-2">
                🎮 CONTROL INSTRUCTIONS
              </h3>
              
              <div className="space-y-3 font-medium text-gray-300" id="controls-list">
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">Z, Q, S, D / W, A, S, D</span> <span>Walk / Move Around</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">Shift</span> <span>Sprint Run (Stamina)</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">C / Control</span> <span>Crouch Slow Down</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">Sprint + Crouch</span> <span className="text-cyan-400 font-bold">Slide Attack!</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">Spacebar</span> <span>Jump Upwards</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">F / Left Click</span> <span className="text-blue-400">Punch (Deals DMG)</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">R / Right Click</span> <span className="text-pink-400">Kick (Triggers Ragdoll!)</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">E Key</span> <span className="text-teal-400">Pick / Throw nearest object</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">G Key</span> <span className="text-amber-400">Drop equipped weapon/item</span></div>
                <div className="flex justify-between border-b border-gray-800 pb-2"><span className="text-purple-300">Fall Speed</span> <span className="text-yellow-400">Hard landings trigger ragdoll daze!</span></div>
              </div>

              <div className="bg-purple-950/40 p-3 rounded-lg mt-4 border border-purple-900 text-xs text-purple-300">
                💡 <span className="font-bold">Pro Tip:</span> Kicking a blocky dummy sends them flying as a physical floppy ragdoll! Smashed objects do high impact crash damage.
              </div>

              <button
                onClick={() => setShowHelp(false)}
                className="w-full mt-5 py-2.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:opacity-90 font-bold rounded-xl text-white transition-all shadow-lg text-sm"
                id="close-guide-btn"
              >
                GOT IT, LETS PLAY
              </button>
            </div>
          </div>
        )}
      </div>

      {/* FULL FEATURED SANDBOX PARAMETER CONTROL SIDEBAR (Right Hand Side) */}
      <div 
        className="w-full md:w-80 bg-[#131520] border-t md:border-t-0 md:border-l border-purple-500/20 p-5 flex flex-col gap-6 overflow-y-auto"
        id="sandbox-sidebar-config"
      >
        <div id="sidebar-header">
          <h2 className="text-md font-black tracking-wider text-purple-400 uppercase flex items-center gap-2">
            ⚙️ SANDBOX SETTINGS
          </h2>
          <p className="text-[10px] text-gray-400 mt-1">Live tuning of the physical simulation mechanics and AI dummies.</p>
        </div>

        {/* GOD MODE / IMMORTALITY CONTROLLER */}
        <div className="bg-[#0e0f18] p-4 rounded-xl border border-gray-800 hover:border-purple-500/20 transition-all" id="immortality-sandbox-group">
          <label className="flex items-center justify-between cursor-pointer" id="god-mode-label">
            <div>
              <span className="text-xs font-bold text-gray-200 block">Player Immortality</span>
              <span className="text-[10px] text-gray-400">Never die from health loss.</span>
            </div>
            <input 
              type="checkbox" 
              checked={sandboxImmortality}
              onChange={(e) => {
                setSandboxImmortality(e.target.checked);
                sfx.playPowerUp();
              }}
              className="rounded bg-gray-900 border-gray-700 text-purple-600 focus:ring-purple-500 focus:ring-offset-gray-900 h-4 w-4"
              id="immortality-checkbox"
            />
          </label>
        </div>

        {/* ADAPTIVE PHYSICS ACCELERATIONS */}
        <div className="flex flex-col gap-4 bg-[#0e0f18] p-4 rounded-xl border border-gray-800" id="slidings-sliders-group">
          <h4 className="text-xs font-bold text-gray-300 flex items-center gap-1.5 uppercase tracking-wider">
            🌍 ENVIRONMENT ACCELERATIONS
          </h4>

          {/* GRAVITY PARAMETER ACCELERATION */}
          <div id="gravity-slider-row">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>Gravity Force</span>
              <span className="text-purple-400 font-mono font-bold">{sandboxGravity}m/s²</span>
            </div>
            <input 
              type="range"
              min="9.8"
              max="45.0"
              step="1.5"
              value={sandboxGravity}
              onChange={(e) => setSandboxGravity(parseFloat(e.target.value))}
              className="w-full accent-purple-500 bg-gray-900 h-1.5 rounded-lg appearance-none cursor-pointer"
              id="gravity-slider"
            />
            <span className="text-[9px] text-gray-500 block mt-1">High values trigger instant ragdoll splats on low fall!</span>
          </div>

          {/* RUN SPEED MULTIPLIER */}
          <div id="speed-slider-row">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>Sprint Speed Multiplier</span>
              <span className="text-purple-400 font-mono font-bold">x{sandboxSpeedMultiplier.toFixed(1)}</span>
            </div>
            <input 
              type="range"
              min="0.5"
              max="2.5"
              step="0.1"
              value={sandboxSpeedMultiplier}
              onChange={(e) => setSandboxSpeedMultiplier(parseFloat(e.target.value))}
              className="w-full accent-purple-500 bg-gray-900 h-1.5 rounded-lg appearance-none cursor-pointer"
              id="speed-multiplier-slider"
            />
          </div>
        </div>

        {/* AI INTENSITIES BAR */}
        <div className="flex flex-col gap-4 bg-[#0e0f18] p-4 rounded-xl border border-gray-800" id="ai-intensities-group">
          <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider">
            🤖 ENEMY BOT INTENSITIES
          </h4>

          {/* ENEMY AGGRESSION LEVEL */}
          <div id="aggression-slider-row">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>Enemy Intelligence</span>
              <span className="text-pink-400 font-mono font-bold">x{sandboxEnemyAggression.toFixed(1)}</span>
            </div>
            <input 
              type="range"
              min="0.3"
              max="2.5"
              step="0.1"
              value={sandboxEnemyAggression}
              onChange={(e) => setSandboxEnemyAggression(parseFloat(e.target.value))}
              className="w-full accent-pink-500 bg-gray-900 h-1.5 rounded-lg appearance-none cursor-pointer"
              id="aggression-slider"
            />
          </div>
        </div>

        {/* RAGDOLL MANIPULATION BUTTON ACTIONS */}
        <div className="flex flex-col gap-2.5" id="developer-manipulations-group">
          <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">⚡ Sandbox Manipulation Actions</span>
          
          <button
            onClick={() => {
              // Instantly trigger player ragdoll manually for funny physics preview testing!
              const p = gameLoopRef.current.player;
              if (p) {
                p.isRagdoll = true;
                initializeRagdollNodes(p);
                p.ragdollRecoverTimer = 4.0; // dizzy daze recovery timer
                sfx.playRagdollCrash();
                spawnParticlesAt(p.position, 0x00ff00, 20);
              }
            }}
            className="w-full py-2 bg-purple-900/60 hover:bg-purple-950/80 hover:border-purple-500 border border-purple-800/50 rounded-xl text-xs font-bold text-purple-200 transition-all flex items-center justify-center gap-1.5"
            id="force-ragdoll-self-btn"
          >
            <span>🌀</span> Trigger Self Ragdoll Tumble
          </button>

          <button
            onClick={handleManualSpawnEnemy}
            className="w-full py-2 bg-[#131520] hover:bg-pink-900/40 hover:border-pink-500 border border-gray-800 rounded-xl text-xs font-bold text-pink-300 transition-all flex items-center justify-center gap-1.5"
            id="spawn-enemy-btn"
          >
            <span>🧟</span> Spawn Enemy Target Bot
          </button>

          <button
            onClick={handleManualKillAll}
            className="w-full py-2 bg-[#131520] hover:bg-red-950 border border-gray-800 rounded-xl text-xs font-bold text-red-400 transition-all flex items-center justify-center gap-1.5"
            id="kill-all-btn"
          >
            <span>💥</span> Instant Annihilate Wave
          </button>
        </div>

        {/* CONCISE HOW TO COMBO BOX */}
        <div className="mt-auto bg-gradient-to-br from-purple-950/30 to-[#0e0f18] p-4 rounded-xl border border-purple-500/10 text-xs" id="quick-tip-card">
          <div className="flex items-center gap-2 text-purple-300 font-bold mb-1">
            <Compass className="w-4 h-4 text-purple-400" />
            <span>BEAT EM UP TIP</span>
          </div>
          <p className="text-gray-400 leading-relaxed leading-normal">
            PUNCHES deal quick damage. <span className="text-pink-400 font-semibold">KICKS</span> instigate active ragdoll flight. Pick up glowing blocks using the <kbd className="bg-gray-800 text-white px-1 rounded-sm text-[10px]">E</kbd> key and hurl them to wipe waves!
          </p>
        </div>

      </div>
    </div>
  );
}
