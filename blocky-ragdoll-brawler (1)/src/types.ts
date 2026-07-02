export enum GameState {
  START = "START",
  PLAYING = "PLAYING",
  GAMEOVER = "GAMEOVER",
}

export enum SoundType {
  HIT = "HIT",
  KICK = "KICK",
  JUMP = "JUMP",
  FALL = "FALL",
  PICKUP = "PICKUP",
}

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

// Custom simple physics particle for each limb when ragdoll is active
export interface RagdollJoint {
  name: string; // "head", "torso", "leftArm", "rightArm", "leftLeg", "rightLeg"
  position: Vector3D;
  prevPosition: Vector3D;
  velocity: Vector3D;
  width: number;
  height: number;
  depth: number;
  mass: number;
  originalOffset: Vector3D; // Offset from torso when standing
}

export interface Character {
  id: string;
  isPlayer: boolean;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  damageFlashTimer?: number;
  prevHealth?: number;
  
  // Positional status
  position: Vector3D;
  velocity: Vector3D;
  rotationY: number;
  isGrounded: boolean;

  // Animation & actions state
  isSprinting: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  slideTimer: number; // Length of slide
  isJumping: boolean;
  activeAttack: "punch" | "kick" | "throw" | "slam" | null;
  attackProgress: number; // 0 to 1

  // Ragdoll mechanics
  isRagdoll: boolean;
  ragdollParticles: RagdollJoint[];
  ragdollRecoverTimer: number; // countdown until returning to state
  highFallWarning: boolean; // Flag if falling from lethal heights
  lastFallSpeed: number; // for shock calculation on landing
  isHeld?: boolean;
  thrownByPlayer?: boolean;
  isStaminaDepleted?: boolean; // lockout when stamina is fully drained
  isDead?: boolean;
  deathTimer?: number;

  // Score & status for game feedback
  score?: number;
  comboCount: number;
  comboTimer: number;
}

export interface PropObject {
  id: string;
  name: string; // "Crate", "Barrel", "Rock"
  position: Vector3D;
  velocity: Vector3D;
  width: number;
  height: number;
  depth: number;
  color: string;
  onGround: boolean;
  isHeld: boolean;
  thrownByPlayer: boolean;
  isExplosive?: boolean;
  isExploded?: boolean;
  isGun?: boolean;
  ammo?: number;
  maxAmmo?: number;
  gunType?: "laser" | "plasma" | "rocket" | "grenade";
  isCannon?: boolean;
  cannonYaw?: number;
}

export interface CarObject {
  id: string;
  position: Vector3D;
  velocity: Vector3D;
  speed: number;
  rotationY: number;
  width: number;
  height: number;
  depth: number;
  color: number;
  isRidden: boolean;
  steerAngle: number;
  mesh?: any;
}

export interface EnemyAI extends Character {
  aiState: "idle" | "patrol" | "chase" | "attack";
  patrolTarget: Vector3D;
  aiTimer: number;
}

export interface GameScore {
  score: number;
  kills: number;
  wave: number;
  highScore: number;
}
