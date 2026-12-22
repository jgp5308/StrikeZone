import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LANE_DESIGN, LANE_TEMPLATE } from "./lane-design.js";
import { createPerformanceMonitor } from "./performance-monitor.js";
import RAPIER from "@dimforge/rapier3d-compat";

// Initialize Rapier
await RAPIER.init();

console.log("Rapier Physics Initialized!");

// Create physics world
const gravity = { x: 0, y: -9.81, z: 0 };
const physicsWorld = new RAPIER.World(gravity);
const PHYSICS_TIMESTEP = 1 / 60;
physicsWorld.timestep = PHYSICS_TIMESTEP;
physicsWorld.numSolverIterations = 8;
physicsWorld.numInternalPgsIterations = 2;
physicsWorld.maxCcdSubsteps = 4;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x36545b);

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.1,
  200
);
camera.position.set(0, 0, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const performanceMonitor = createPerformanceMonitor(renderer);

scene.add(new THREE.HemisphereLight(0xffffff, 0x24324a, 2));

const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(4, 10, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0001;
scene.add(keyLight);

const BOARD_COUNT = LANE_DESIGN.boardCount;
const PIN_FRONT_DISTANCE_FEET = LANE_DESIGN.pinFrontDistanceFeet;
const PIN_DECK_BACK_EXTRA_FEET = LANE_DESIGN.pinDeckBackExtraFeet;
const LANE_LENGTH_FEET = PIN_FRONT_DISTANCE_FEET + PIN_DECK_BACK_EXTRA_FEET;
const LANE_LENGTH_WORLD = LANE_LENGTH_FEET * 0.6;
const WORLD_UNITS_PER_FOOT = LANE_LENGTH_WORLD / LANE_LENGTH_FEET;
const BOARD_WIDTH_INCHES = LANE_DESIGN.boardWidthInches;
const LANE_WIDTH_FEET = (BOARD_COUNT * BOARD_WIDTH_INCHES) / 12;
const LANE_WIDTH = LANE_WIDTH_FEET * WORLD_UNITS_PER_FOOT;
const BOARD_WIDTH = LANE_WIDTH / BOARD_COUNT;
const LANE_FRONT_Z = LANE_TEMPLATE.startZ;
const LANE_SURFACE_Y = LANE_TEMPLATE.surfaceY;
const FOUL_LINE_DEPTH_WORLD = LANE_DESIGN.foulLineDepthWorld;
const LANE_SURFACE_LENGTH_WORLD = LANE_LENGTH_WORLD - FOUL_LINE_DEPTH_WORLD;
const APPROACH_LENGTH_FEET = LANE_TEMPLATE.approachLengthFeet + 0.5;
const APPROACH_LENGTH_WORLD = APPROACH_LENGTH_FEET * WORLD_UNITS_PER_FOOT;
// Leave a deeper area behind the seating for additional lounge props. Keep
// this separate from the original floor depth so the existing tile scale can
// be preserved while the same floor design repeats across the extension.
const SPECTATOR_LOUNGE_BACK_EXTENSION_WORLD = 16 * WORLD_UNITS_PER_FOOT;
const APPROACH_SIDE_BOARD_COUNT = LANE_TEMPLATE.approachSideBoardCount;
const APPROACH_GUTTER_WIDTH_WORLD = APPROACH_SIDE_BOARD_COUNT * BOARD_WIDTH;
const APPROACH_WIDTH_WORLD = LANE_WIDTH + 2 * APPROACH_GUTTER_WIDTH_WORLD;
const APPROACH_BOARD_WIDTH = BOARD_WIDTH;
const APPROACH_START_Z = LANE_FRONT_Z + FOUL_LINE_DEPTH_WORLD / 2;
const APPROACH_CENTER_Z = APPROACH_START_Z + APPROACH_LENGTH_WORLD / 2;
const APPROACH_END_Z = APPROACH_START_Z + APPROACH_LENGTH_WORLD;
const PLAYER_VIEW_HEIGHT_FEET = 4;
const PLAYER_HEIGHT_WORLD = PLAYER_VIEW_HEIGHT_FEET * WORLD_UNITS_PER_FOOT;
camera.position.y = PLAYER_HEIGHT_WORLD;
const PIN_HEIGHT_INCHES = LANE_DESIGN.pinHeightInches;
const PIN_REFERENCE_HEIGHT = 1.66;
const PIN_HEIGHT_WORLD = (PIN_HEIGHT_INCHES / 12) * WORLD_UNITS_PER_FOOT;
const PIN_FRONT_Z = LANE_FRONT_Z - PIN_FRONT_DISTANCE_FEET * WORLD_UNITS_PER_FOOT;
const PIN_SPACING_INCHES = LANE_DESIGN.pinSpacingInches;
const PIN_SPACING_WORLD = (PIN_SPACING_INCHES / 12) * WORLD_UNITS_PER_FOOT;
const BALL_DIAMETER_INCHES = LANE_DESIGN.ballDiameterInches;
const BALL_DIAMETER_WORLD = (BALL_DIAMETER_INCHES / 12) * WORLD_UNITS_PER_FOOT;
const BALL_RADIUS_WORLD = BALL_DIAMETER_WORLD / 2;
const BALL_RETURN_HOUSING_DEPTH_WORLD = 3.5 * WORLD_UNITS_PER_FOOT;
const BALL_RETURN_RAIL_LENGTH_WORLD = BALL_DIAMETER_WORLD * 6;
const BALL_RETURN_APPROACH_STICK_OUT_WORLD = 0.1;
const BALL_RETURN_HOUSING_BASE_Z =
  APPROACH_START_Z + APPROACH_LENGTH_WORLD + BALL_RETURN_APPROACH_STICK_OUT_WORLD -
  (BALL_RETURN_HOUSING_DEPTH_WORLD + BALL_RETURN_RAIL_LENGTH_WORLD - 0.2);
const BALL_RETURN_OUTLET_Z =
  BALL_RETURN_HOUSING_BASE_Z + BALL_RETURN_HOUSING_DEPTH_WORLD;
const BALL_RETURN_RACK_Z =
  BALL_RETURN_OUTLET_Z + BALL_RETURN_RAIL_LENGTH_WORLD;
const BALL_MASS_KG = 6.804; // 15 lb bowling ball
const PIN_MASS_KG = 1.6; // Regulation pins are approximately 1.6 kg.
const PIN_BASE_MASS_KG = 1.53;
const PIN_MASS_SCALE = PIN_MASS_KG / PIN_BASE_MASS_KG;
const PIN_GRAVITY_SCALE = 1;
// The broad lower body puts the real pin's balance point below its midpoint.
const PIN_CENTER_OF_MASS_RATIO = 0.4;
const LANE_FRICTION = 0.55;
const BALL_FRICTION = 0.35;
const BALL_RESTITUTION = 0.08;
const PIN_FRICTION = 0.48;
const PIN_RESTITUTION = 0.22;
const LANE_WOOD_BASE_COLOR = LANE_TEMPLATE.laneWoodBaseColor;
const BALL_START_POSITION = new THREE.Vector3(0, LANE_SURFACE_Y + BALL_RADIUS_WORLD, 5.5);
const BALL_FOUL_POSITION = new THREE.Vector3(
  0,
  LANE_SURFACE_Y + BALL_RADIUS_WORLD,
  LANE_FRONT_Z
);
const BALL_LATERAL_SPEED = 1.5;
const FOLLOW_CAMERA_DISTANCE = 2.2;
const FOLLOW_CAMERA_HEIGHT = 1.1;
const FOLLOW_CAMERA_LOOK_AHEAD = 5;
const FOLLOW_PIN_CAMERA_DISTANCE_FEET = 45;
const PIN_CAMERA_DISTANCE = 4.5;
const PIN_CAMERA_HEIGHT = 1.05;
const followCameraDirection = new THREE.Vector3();
const followCameraTarget = new THREE.Vector3();
const playerCollisionBoxes = [];
const playerWalkableRamps = [];
const playerWalkableRaisedFloors = [];
const playerJumpPlatforms = [];
const seatingAreaLayouts = [];
const spectatorRailFloorLayouts = [];
let playerPlatformTopY = null;
const PLAYER_JUMP_SPEED = 4.6;
const PLAYER_JUMP_GRAVITY = 13;
const PLAYER_PLATFORM_EDGE_MARGIN = 0.22;
let playerJumpOffset = 0;
let playerJumpVelocity = 0;
const STAIR_STEP_COUNT = 5;
const STAIR_STEP_HEIGHT = 0.2;
const STAIR_STEP_DEPTH = 0.48;
const stairRiserMaterial = new THREE.MeshStandardMaterial({
  color: 0xe8d7b4,
  roughness: 0.68,
  metalness: 0.01,
});
const stairAccentMaterial = new THREE.MeshStandardMaterial({
  color: 0x249da0,
  roughness: 0.86,
  metalness: 0,
});
const railingMaterial = new THREE.MeshStandardMaterial({
  color: 0x0b0b0b,
  roughness: 0.36,
  metalness: 0.62,
});
const barTabletopMaterial = new THREE.MeshStandardMaterial({
  color: 0x4a2c1b,
  roughness: 0.42,
  metalness: 0.08,
});
const spectatorCoralMaterial = new THREE.MeshStandardMaterial({
  color: 0xd95b50,
  roughness: 0.52,
  metalness: 0.02,
});
const spectatorTurquoiseMaterial = new THREE.MeshStandardMaterial({
  color: 0x2cabb0,
  roughness: 0.66,
  metalness: 0.03,
});
const spectatorCreamMaterial = new THREE.MeshStandardMaterial({
  color: 0xf0e2c4,
  roughness: 0.72,
  metalness: 0.01,
});
const spectatorWalnutTexture = new THREE.TextureLoader().load(
  "/warm-reddish-brown-hardwood.png"
);
spectatorWalnutTexture.wrapS = THREE.RepeatWrapping;
spectatorWalnutTexture.wrapT = THREE.RepeatWrapping;
spectatorWalnutTexture.repeat.set(1.2, 1.35);
spectatorWalnutTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
spectatorWalnutTexture.colorSpace = THREE.SRGBColorSpace;
const spectatorWalnutFloorMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  map: spectatorWalnutTexture,
  roughness: 0.5,
  metalness: 0.01,
});
const spectatorPlatformTexture = spectatorWalnutTexture.clone();
spectatorPlatformTexture.repeat.set(1.6, 2.4);
spectatorPlatformTexture.needsUpdate = true;
const spectatorPlatformWalnutMaterial = new THREE.MeshStandardMaterial({
  color: 0x70452f,
  map: spectatorPlatformTexture,
  roughness: 0.6,
  metalness: 0.01,
});
const spectatorPlatformPanelMaterial = new THREE.MeshStandardMaterial({
  color: 0x70452f,
  map: spectatorPlatformTexture,
  roughness: 0.66,
  metalness: 0.01,
});
const spectatorPlatformCreamMaterial = new THREE.MeshStandardMaterial({
  color: 0xe8d7b4,
  roughness: 0.62,
  metalness: 0.01,
});
const spectatorPlatformTurquoiseMaterial = new THREE.MeshStandardMaterial({
  color: 0x249da0,
  roughness: 0.58,
  metalness: 0.03,
});

const spectatorChairWhiteMaterial = new THREE.MeshStandardMaterial({
  color: 0xe6eeee,
  roughness: 0.56,
  metalness: 0.02,
});
const spectatorChairEdgeMaterial = new THREE.MeshStandardMaterial({
  color: 0x19767b,
  roughness: 0.7,
  metalness: 0.04,
});
const spectatorChairBarMaterial = new THREE.MeshStandardMaterial({
  color: 0x24292b,
  roughness: 0.42,
  metalness: 0.64,
});
const spectatorTableMaterial = new THREE.MeshPhysicalMaterial({
  color: 0xe6eeee,
  roughness: 0.4,
  metalness: 0.02,
  clearcoat: 0.26,
  clearcoatRoughness: 0.2,
});
const spectatorBarstoolBaseMaterial = barTabletopMaterial.clone();
spectatorBarstoolBaseMaterial.side = THREE.DoubleSide;
const spectatorBarstoolCushionMaterials = [
  spectatorTurquoiseMaterial,
  spectatorCreamMaterial,
  spectatorCoralMaterial,
].map((material) => {
  const cushionMaterial = material.clone();
  cushionMaterial.side = THREE.DoubleSide;
  return cushionMaterial;
});

const spectatorStaticMergeCandidates = [];
function markSpectatorStatic(mesh, batchKey) {
  mesh.userData.spectatorStaticBatch = batchKey;
  spectatorStaticMergeCandidates.push(mesh);
  return mesh;
}

function mergeSpectatorStaticGeometry() {
  const groups = new Map();
  for (const mesh of spectatorStaticMergeCandidates) {
    if (!mesh.parent || !mesh.geometry || Array.isArray(mesh.material)) continue;
    mesh.updateMatrixWorld(true);
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const attributeSignature = Object.entries(mesh.geometry.attributes)
      .map(([name, attribute]) => `${name}:${attribute.itemSize}:${attribute.normalized}`)
      .sort()
      .join("|");
    const key = `${mesh.userData.spectatorStaticBatch}:${mesh.material.uuid}:${Boolean(mesh.geometry.index)}:${attributeSignature}`;
    if (!groups.has(key)) {
      groups.set(key, { material: mesh.material, geometries: [], meshes: [] });
    }
    groups.get(key).geometries.push(geometry);
    groups.get(key).meshes.push(mesh);
  }

  for (const { material, geometries, meshes } of groups.values()) {
    const mergedGeometry = mergeGeometries(geometries, false);
    if (!mergedGeometry) {
      for (const geometry of geometries) geometry.dispose();
      continue;
    }
    for (const mesh of meshes) {
      mesh.parent.remove(mesh);
      mesh.geometry.dispose();
    }
    const mergedMesh = new THREE.Mesh(mergedGeometry, material);
    mergedMesh.name = "merged spectator static geometry";
    mergedMesh.castShadow = true;
    mergedMesh.receiveShadow = true;
    scene.add(mergedMesh);
  }
}

function beveledBoxGeometry(width, height, depth, radius = 0.018) {
  const cornerRadius = Math.min(
    radius,
    width / 2 - 0.001,
    height / 2 - 0.001
  );
  const shape = new THREE.Shape();
  const left = -width / 2;
  const right = width / 2;
  const bottom = -height / 2;
  const top = height / 2;
  shape.moveTo(left + cornerRadius, bottom);
  shape.lineTo(right - cornerRadius, bottom);
  shape.quadraticCurveTo(right, bottom, right, bottom + cornerRadius);
  shape.lineTo(right, top - cornerRadius);
  shape.quadraticCurveTo(right, top, right - cornerRadius, top);
  shape.lineTo(left + cornerRadius, top);
  shape.quadraticCurveTo(left, top, left, top - cornerRadius);
  shape.lineTo(left, bottom + cornerRadius);
  shape.quadraticCurveTo(left, bottom, left + cornerRadius, bottom);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: cornerRadius * 0.35,
    bevelThickness: Math.min(cornerRadius * 0.3, depth / 2 - 0.001),
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function addPlayerCollisionBox(width, depth, centerX, centerZ, padding = 0.2) {
  playerCollisionBoxes.push({
    centerX,
    centerZ,
    halfWidth: width / 2 + padding,
    halfDepth: depth / 2 + padding,
  });
}

function resolvePlayerCollisions() {
  if (playerPlatformTopY !== null || playerJumpOffset > 0.05) return;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    let wasPushed = false;
    for (const box of playerCollisionBoxes) {
      const deltaX = camera.position.x - box.centerX;
      const deltaZ = camera.position.z - box.centerZ;
      const overlapX = box.halfWidth - Math.abs(deltaX);
      const overlapZ = box.halfDepth - Math.abs(deltaZ);
      if (overlapX <= 0 || overlapZ <= 0) continue;

      if (overlapX < overlapZ) {
        camera.position.x += (deltaX < 0 ? -1 : 1) * overlapX;
      } else {
        camera.position.z += (deltaZ < 0 ? -1 : 1) * overlapZ;
      }
      wasPushed = true;
    }
    if (!wasPushed) break;
  }
}

function getPlayerRampCameraHeight() {
  let targetHeight = PLAYER_HEIGHT_WORLD;
  for (const ramp of playerWalkableRamps) {
    if (
      camera.position.x < ramp.minX ||
      camera.position.x > ramp.maxX ||
      camera.position.z < ramp.startZ ||
      camera.position.z > ramp.endZ
    ) continue;

    const progress = THREE.MathUtils.clamp(
      (camera.position.z - ramp.startZ) / (ramp.endZ - ramp.startZ),
      0,
      1
    );
    targetHeight = THREE.MathUtils.lerp(
      ramp.startHeight,
      ramp.endHeight,
      progress
    );
    break;
  }
  for (const raisedFloor of playerWalkableRaisedFloors) {
    if (
      camera.position.x < raisedFloor.minX ||
      camera.position.x > raisedFloor.maxX ||
      camera.position.z < raisedFloor.startZ ||
      camera.position.z > raisedFloor.endZ
    ) continue;
    targetHeight = Math.max(targetHeight, raisedFloor.cameraHeight);
    break;
  }
  return targetHeight;
}

function updatePlayerRampHeight() {
  let targetHeight = getPlayerRampCameraHeight();
  if (playerPlatformTopY !== null) {
    const standingPlatform = playerJumpPlatforms.find(
      (platform) =>
        platform.topY === playerPlatformTopY &&
        Math.abs(camera.position.x - platform.centerX) <=
          platform.halfWidth + PLAYER_PLATFORM_EDGE_MARGIN &&
        Math.abs(camera.position.z - platform.centerZ) <=
          platform.halfDepth + PLAYER_PLATFORM_EDGE_MARGIN
    );
    if (standingPlatform) {
      targetHeight = Math.max(
        targetHeight,
        standingPlatform.topY + PLAYER_HEIGHT_WORLD
      );
    } else {
      playerPlatformTopY = null;
    }
  }
  camera.position.y = targetHeight + playerJumpOffset;
}

function addPlayerJumpPlatform(width, depth, centerX, centerZ, topY) {
  playerJumpPlatforms.push({
    centerX,
    centerZ,
    halfWidth: width / 2,
    halfDepth: depth / 2,
    topY,
  });
}

function jumpPlayer() {
  if (isBallView || ballInPlay || pinResetAnimation || playerJumpOffset > 0) {
    return;
  }
  playerJumpVelocity = PLAYER_JUMP_SPEED;
}

function updatePlayerJump(deltaSeconds) {
  if (isBallView || pinResetAnimation) return;
  if (playerJumpVelocity === 0 && playerJumpOffset === 0) return;

  playerJumpVelocity -= PLAYER_JUMP_GRAVITY * deltaSeconds;
  playerJumpOffset += playerJumpVelocity * deltaSeconds;
  if (playerJumpVelocity <= 0) {
    const rampFeetY = getPlayerRampCameraHeight() - PLAYER_HEIGHT_WORLD;
    const currentSupportY = playerPlatformTopY ?? rampFeetY;
    const currentFeetY = currentSupportY + playerJumpOffset;
    const landingPlatform = playerJumpPlatforms.find(
      (platform) =>
        platform.topY > currentSupportY + 0.05 &&
        currentFeetY <= platform.topY + 0.12 &&
        currentFeetY >= platform.topY - 0.35 &&
        Math.abs(camera.position.x - platform.centerX) <=
          platform.halfWidth + PLAYER_PLATFORM_EDGE_MARGIN &&
        Math.abs(camera.position.z - platform.centerZ) <=
          platform.halfDepth + PLAYER_PLATFORM_EDGE_MARGIN
    );
    if (landingPlatform) {
      playerPlatformTopY = landingPlatform.topY;
      playerJumpOffset = 0;
      playerJumpVelocity = 0;
      return;
    }
  }
  if (playerJumpOffset <= 0) {
    playerJumpOffset = 0;
    playerJumpVelocity = 0;
    playerPlatformTopY = null;
  }
}

const lane = new THREE.InstancedMesh(
  new THREE.BoxGeometry(LANE_WIDTH, 0.2, LANE_SURFACE_LENGTH_WORLD),
  new THREE.MeshStandardMaterial({ color: LANE_WOOD_BASE_COLOR, roughness: 0.48 }),
  20
);
lane.count = 0;
lane.position.set(
  0,
  0,
  LANE_FRONT_Z - FOUL_LINE_DEPTH_WORLD / 2 - LANE_SURFACE_LENGTH_WORLD / 2
);
lane.receiveShadow = true;
scene.add(lane);
const laneInstanceMatrix = new THREE.Matrix4();
function addLaneSurface(centerX) {
  laneInstanceMatrix.makeTranslation(centerX, 0, 0);
  lane.setMatrixAt(lane.count, laneInstanceMatrix);
  lane.count += 1;
}
addLaneSurface(0);

const lanePhysicsBody = physicsWorld.createRigidBody(
  RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0, lane.position.z)
);
physicsWorld.createCollider(
  RAPIER.ColliderDesc.cuboid(
    LANE_WIDTH / 2,
    0.1,
    LANE_SURFACE_LENGTH_WORLD / 2
  )
    .setFriction(LANE_FRICTION)
    .setRestitution(0.08),
  lanePhysicsBody
);

const foulLine = new THREE.InstancedMesh(
  new THREE.BoxGeometry(LANE_WIDTH + 0.02, 0.004, FOUL_LINE_DEPTH_WORLD),
  new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.35 }),
  20
);
foulLine.count = 0;
foulLine.position.set(0, 0, 0);
foulLine.receiveShadow = true;
scene.add(foulLine);
function addFoulLine(centerX) {
  laneInstanceMatrix.makeTranslation(centerX, LANE_SURFACE_Y - 0.002, LANE_FRONT_Z);
  foulLine.setMatrixAt(foulLine.count, laneInstanceMatrix);
  foulLine.count += 1;
}
addFoulLine(0);

const approach = new THREE.InstancedMesh(
  new THREE.BoxGeometry(APPROACH_WIDTH_WORLD, 0.2, APPROACH_LENGTH_WORLD),
  new THREE.MeshStandardMaterial({ color: LANE_WOOD_BASE_COLOR, roughness: 0.48 }),
  20
);
approach.count = 0;
approach.position.set(0, 0, APPROACH_CENTER_Z);
approach.receiveShadow = true;
scene.add(approach);
function addApproachSurface(centerX) {
  laneInstanceMatrix.makeTranslation(centerX, 0, 0);
  approach.setMatrixAt(approach.count, laneInstanceMatrix);
  approach.count += 1;
}
addApproachSurface(0);

const approachWoodMaterials = LANE_TEMPLATE.approachWoodMaterials.map((color) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.5 })
);
const approachWoodRunLengths = LANE_TEMPLATE.approachWoodRunLengths;
const approachWoodRunMaterials = LANE_TEMPLATE.approachWoodRunMaterials;
const staticLaneInstances = new Map();
const STATIC_WOOD_INSTANCE_CAPACITY = 400;

function addStaticLaneInstance(
  key,
  geometryFactory,
  material,
  capacity,
  x,
  y,
  z,
  name
) {
  let mesh = staticLaneInstances.get(key);
  if (!mesh) {
    mesh = new THREE.InstancedMesh(geometryFactory(), material, capacity);
    mesh.name = name;
    mesh.count = 0;
    mesh.receiveShadow = true;
    scene.add(mesh);
    staticLaneInstances.set(key, mesh);
  }
  laneInstanceMatrix.makeTranslation(x, y, z);
  mesh.setMatrixAt(mesh.count, laneInstanceMatrix);
  mesh.count += 1;
}

function addLaneWoodRun(width, materialIndex, centerX, centerZ) {
  const key = `lane-wood-${width.toFixed(6)}-${materialIndex}`;
  addStaticLaneInstance(
    key,
    () => new THREE.BoxGeometry(width * 0.96, 0.006, LANE_SURFACE_LENGTH_WORLD),
    approachWoodMaterials[materialIndex],
    STATIC_WOOD_INSTANCE_CAPACITY,
    centerX,
    0.103,
    centerZ,
    "instanced lane wood runs"
  );
}

function addApproachWoodRun(width, materialIndex, centerX) {
  const key = `approach-wood-${width.toFixed(6)}-${materialIndex}`;
  addStaticLaneInstance(
    key,
    () => new THREE.BoxGeometry(width * 0.96, 0.006, APPROACH_LENGTH_WORLD),
    approachWoodMaterials[materialIndex],
    STATIC_WOOD_INSTANCE_CAPACITY,
    centerX,
    0.103,
    APPROACH_CENTER_Z,
    "instanced approach wood runs"
  );
}

const approachBoardMaterialIndices = [];
let patternBoardIndex = 0;
let patternRunIndex = 0;
while (patternBoardIndex < BOARD_COUNT) {
  const runLength = Math.min(
    approachWoodRunLengths[patternRunIndex % approachWoodRunLengths.length],
    BOARD_COUNT - patternBoardIndex
  );
  const materialIndex =
    approachWoodRunMaterials[patternRunIndex % approachWoodRunMaterials.length];
  for (let runBoardIndex = 0; runBoardIndex < runLength; runBoardIndex += 1) {
    approachBoardMaterialIndices.push(materialIndex);
  }
  patternBoardIndex += runLength;
  patternRunIndex += 1;
}
let approachBoardIndex = 0;
let approachRunIndex = 0;
while (approachBoardIndex < BOARD_COUNT) {
  const runLength = Math.min(
    approachWoodRunLengths[approachRunIndex % approachWoodRunLengths.length],
    BOARD_COUNT - approachBoardIndex
  );
  const runWidth = runLength * APPROACH_BOARD_WIDTH;
  addApproachWoodRun(
    runWidth,
    approachWoodRunMaterials[approachRunIndex % approachWoodRunMaterials.length],
    -LANE_WIDTH / 2 + (approachBoardIndex + runLength / 2) * APPROACH_BOARD_WIDTH
  );
  approachBoardIndex += runLength;
  approachRunIndex += 1;
}

for (const side of [-1, 1]) {
  for (let boardIndex = 0; boardIndex < APPROACH_SIDE_BOARD_COUNT; boardIndex += 1) {
    const matchingLaneBoardIndex = side < 0
      ? boardIndex
      : BOARD_COUNT - 1 - boardIndex;
    const distanceFromLaneEdge = (boardIndex + 0.5) * BOARD_WIDTH;
    addApproachWoodRun(
      BOARD_WIDTH,
      approachBoardMaterialIndices[matchingLaneBoardIndex],
      side * (LANE_WIDTH / 2 + distanceFromLaneEdge)
    );
  }
}

let laneBoardIndex = 0;
let laneRunIndex = 0;
while (laneBoardIndex < BOARD_COUNT) {
  const runLength = Math.min(
    approachWoodRunLengths[laneRunIndex % approachWoodRunLengths.length],
    BOARD_COUNT - laneBoardIndex
  );
  const runWidth = runLength * BOARD_WIDTH;
  addLaneWoodRun(
    runWidth,
    approachWoodRunMaterials[laneRunIndex % approachWoodRunMaterials.length],
    -LANE_WIDTH / 2 + (laneBoardIndex + runLength / 2) * BOARD_WIDTH,
    lane.position.z
  );
  laneBoardIndex += runLength;
  laneRunIndex += 1;
}

const approachPhysicsBody = physicsWorld.createRigidBody(
  RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0, APPROACH_CENTER_Z)
);
physicsWorld.createCollider(
  RAPIER.ColliderDesc.cuboid(
    APPROACH_WIDTH_WORLD / 2,
    0.1,
    APPROACH_LENGTH_WORLD / 2
  )
    .setFriction(LANE_FRICTION)
    .setRestitution(0.04),
  approachPhysicsBody
);

function approachBoardCenter(boardNumber) {
  return (boardNumber - (BOARD_COUNT + 1) / 2) * BOARD_WIDTH;
}

const approachBoardLineMaterial = new THREE.MeshStandardMaterial({
  color: 0xa77e50,
  roughness: 0.82,
});
const approachBoardLineCount = BOARD_COUNT + APPROACH_SIDE_BOARD_COUNT * 2 - 1;
const APPROACH_PAIR_GAP_COUNT = 10;
const approachBoardLines = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.012, 0.012, APPROACH_LENGTH_WORLD),
  approachBoardLineMaterial,
  approachBoardLineCount * 20 + APPROACH_PAIR_GAP_COUNT * 100
);
approachBoardLines.count = 0;
approachBoardLines.name = "instanced approach board dividing lines";
scene.add(approachBoardLines);
function addApproachBoardLines(centerX) {
  for (let boundary = 1; boundary <= approachBoardLineCount; boundary += 1) {
    laneInstanceMatrix.makeTranslation(
      centerX - APPROACH_WIDTH_WORLD / 2 + boundary * APPROACH_BOARD_WIDTH,
      0.108,
      APPROACH_CENTER_Z
    );
    approachBoardLines.setMatrixAt(approachBoardLines.count, laneInstanceMatrix);
    approachBoardLines.count += 1;
  }
}
addApproachBoardLines(0);

const approachDotMaterial = new THREE.MeshStandardMaterial({
  color: 0x050505,
  roughness: 0.55,
});
const approachDotGeometries = {
  regular: new THREE.CylinderGeometry(0.035, 0.035, 0.012, 24),
  center: new THREE.CylinderGeometry(0.045, 0.045, 0.012, 24),
};
const approachDotBoards = LANE_TEMPLATE.approachDots.boardNumbers;
const approachDotDistancesFeet = LANE_TEMPLATE.approachDots.distanceFeet;
function addApproachDots(centerX = 0) {
  for (const distanceFeet of approachDotDistancesFeet) {
    for (const boardNumber of approachDotBoards) {
      const isCenterDot = boardNumber === 20;
      const key = isCenterDot ? "approach-center-dots" : "approach-dots";
      let dots = staticLaneInstances.get(key);
      if (!dots) {
        dots = new THREE.InstancedMesh(
          isCenterDot ? approachDotGeometries.center : approachDotGeometries.regular,
          approachDotMaterial,
          20 * approachDotDistancesFeet.length * approachDotBoards.length
        );
        dots.count = 0;
        dots.name = isCenterDot ? "instanced approach center dots" : "instanced approach dots";
        dots.receiveShadow = true;
        scene.add(dots);
        staticLaneInstances.set(key, dots);
      }
      laneInstanceMatrix.makeTranslation(
        centerX + approachBoardCenter(boardNumber),
        0.112,
        LANE_FRONT_Z + (distanceFeet - 1) * WORLD_UNITS_PER_FOOT
      );
      dots.setMatrixAt(dots.count, laneInstanceMatrix);
      dots.count += 1;
    }
  }
}
addApproachDots();

const boardLineMaterial = new THREE.MeshStandardMaterial({
  color: 0xa77e50,
  roughness: 0.82,
});

const laneBoardLineCount = BOARD_COUNT - 1;
const laneBoardLines = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.012, 0.012, LANE_SURFACE_LENGTH_WORLD),
  boardLineMaterial,
  laneBoardLineCount * 20
);
laneBoardLines.count = 0;
laneBoardLines.name = "instanced lane board dividing lines";
scene.add(laneBoardLines);
function addLaneBoardLines(centerX) {
  for (let boundary = 1; boundary <= laneBoardLineCount; boundary += 1) {
    laneInstanceMatrix.makeTranslation(
      centerX - LANE_WIDTH / 2 + boundary * BOARD_WIDTH,
      0.108,
      lane.position.z
    );
    laneBoardLines.setMatrixAt(laneBoardLines.count, laneInstanceMatrix);
    laneBoardLines.count += 1;
  }
}
addLaneBoardLines(0);

function createAdjacentLaneVisual(centerX, laneIndex = 1) {
  addLaneSurface(centerX);
  addApproachSurface(centerX);

  const approachBoardMaterialIndices = [];
  let approachPatternIndex = 0;
  let approachPatternRunIndex = 0;
  while (approachPatternIndex < BOARD_COUNT) {
    const runLength = Math.min(
      approachWoodRunLengths[
        approachPatternRunIndex % approachWoodRunLengths.length
      ],
      BOARD_COUNT - approachPatternIndex
    );
    const materialIndex =
      approachWoodRunMaterials[
        approachPatternRunIndex % approachWoodRunMaterials.length
      ];
    for (let index = 0; index < runLength; index += 1) {
      approachBoardMaterialIndices.push(materialIndex);
    }
    approachPatternIndex += runLength;
    approachPatternRunIndex += 1;
  }

  let approachBoardIndex = 0;
  let approachRunIndex = 0;
  while (approachBoardIndex < BOARD_COUNT) {
    const runLength = Math.min(
      approachWoodRunLengths[approachRunIndex % approachWoodRunLengths.length],
      BOARD_COUNT - approachBoardIndex
    );
    const runWidth = runLength * APPROACH_BOARD_WIDTH;
    addApproachWoodRun(
      runWidth,
      approachWoodRunMaterials[approachRunIndex % approachWoodRunMaterials.length],
      centerX - LANE_WIDTH / 2 + (approachBoardIndex + runLength / 2) * APPROACH_BOARD_WIDTH
    );
    approachBoardIndex += runLength;
    approachRunIndex += 1;
  }

  for (const side of [-1, 1]) {
    for (let boardIndex = 0; boardIndex < APPROACH_SIDE_BOARD_COUNT; boardIndex += 1) {
      const matchingLaneBoardIndex = side < 0
        ? boardIndex
        : BOARD_COUNT - 1 - boardIndex;
      const distanceFromLaneEdge = (boardIndex + 0.5) * BOARD_WIDTH;
      addApproachWoodRun(
        BOARD_WIDTH,
        approachBoardMaterialIndices[matchingLaneBoardIndex],
        centerX + side * (LANE_WIDTH / 2 + distanceFromLaneEdge)
      );
    }
  }

  addFoulLine(centerX);

  let boardIndex = 0;
  let runIndex = 0;
  while (boardIndex < BOARD_COUNT) {
    const runLength = Math.min(
      approachWoodRunLengths[runIndex % approachWoodRunLengths.length],
      BOARD_COUNT - boardIndex
    );
    const runWidth = runLength * BOARD_WIDTH;
    addLaneWoodRun(
      runWidth,
      approachWoodRunMaterials[runIndex % approachWoodRunMaterials.length],
      centerX - LANE_WIDTH / 2 + (boardIndex + runLength / 2) * BOARD_WIDTH,
      lane.position.z
    );
    boardIndex += runLength;
    runIndex += 1;
  }

  addLaneBoardLines(centerX);

  for (let arrowIndex = 0; arrowIndex < targetBoardNumbers.length; arrowIndex += 1) {
    addTargetArrow(
      targetBoardNumbers[arrowIndex],
      arrowDistancesFeet[arrowIndex],
      centerX
    );
  }

  addApproachBoardLines(centerX);

  const adjacentOverhead = overheadRectangle.clone();
  adjacentOverhead.position.x += centerX;
  scene.add(adjacentOverhead);
  for (const light of shotLights) {
    const adjacentLight = light.clone();
    adjacentLight.material = light.material.clone();
    adjacentLight.position.x += centerX;
    scene.add(adjacentLight);
  }
  createLaneNumber(laneIndex, centerX);
}

function fillBetweenLaneApproaches(centerX = 0) {
  const gapStartX = centerX + APPROACH_WIDTH_WORLD / 2;
  const gapEndX = centerX + SECOND_LANE_CENTER_X - APPROACH_WIDTH_WORLD / 2;
  const gapWidth = gapEndX - gapStartX;
  if (gapWidth <= 0) return;

  const gapBoardCount = Math.ceil(gapWidth / APPROACH_BOARD_WIDTH);
  let boardIndex = 0;
  let runIndex = 0;
  while (boardIndex < gapBoardCount) {
    const remainingWidth = gapWidth - boardIndex * APPROACH_BOARD_WIDTH;
    const boardWidth = Math.min(APPROACH_BOARD_WIDTH, remainingWidth);
    const material = approachWoodMaterials[
      approachWoodRunMaterials[runIndex % approachWoodRunMaterials.length]
    ];
    addStaticLaneInstance(
      `approach-wood-${boardWidth.toFixed(6)}-${
        approachWoodRunMaterials[runIndex % approachWoodRunMaterials.length]
      }`,
      () => new THREE.BoxGeometry(boardWidth * 0.96, 0.006, APPROACH_LENGTH_WORLD),
      material,
      STATIC_WOOD_INSTANCE_CAPACITY,
      gapStartX + boardIndex * APPROACH_BOARD_WIDTH + boardWidth / 2,
      0.103,
      APPROACH_CENTER_Z,
      "instanced approach wood runs"
    );
    boardIndex += 1;
    runIndex += 1;
  }

  for (let boundary = 1; boundary < gapBoardCount; boundary += 1) {
    laneInstanceMatrix.makeTranslation(
      gapStartX + boundary * APPROACH_BOARD_WIDTH,
      0.108,
      APPROACH_CENTER_Z
    );
    approachBoardLines.setMatrixAt(approachBoardLines.count, laneInstanceMatrix);
    approachBoardLines.count += 1;
  }
}

function createSeatingArea(offsetX = 0, collisionEnabled = true) {
  const spectatorBatchKey = `seating-${offsetX}`;
  const seatingCenterX = SECOND_LANE_CENTER_X / 2 + offsetX;
  const seatingCenterZ = APPROACH_END_Z + 2.05;
  const gutterLineOffset = SECOND_LANE_CENTER_X / 2 + GUTTER_TRACK_X;
  const backrestCenterInset = 0.285;
  const rowXs = [
    seatingCenterX - gutterLineOffset + backrestCenterInset,
    seatingCenterX + gutterLineOffset - backrestCenterInset,
  ];
  const seatZs = [
    seatingCenterZ - 1.32,
    seatingCenterZ - 0.44,
    seatingCenterZ + 0.44,
    seatingCenterZ + 1.32,
  ];
  const crescentOffsets = [0, 0, 0, 0];
  const chairLift = 0.08;

  const turquoiseMaterial = spectatorTurquoiseMaterial;
  const turquoiseEdgeMaterial = spectatorChairEdgeMaterial;
  const whiteOutlineMaterial = spectatorChairWhiteMaterial;
  const barMaterial = spectatorChairBarMaterial;
  const seatingFloorMaterial = spectatorWalnutFloorMaterial;
  const tableMaterial = spectatorTableMaterial;
  const roundedBoxGeometry = (width, height, depth, radius) => {
    const cornerRadius = Math.min(
      radius,
      width / 2 - 0.001,
      height / 2 - 0.001
    );
    const shape = new THREE.Shape();
    const left = -width / 2;
    const right = width / 2;
    const bottom = -height / 2;
    const top = height / 2;
    shape.moveTo(left + cornerRadius, bottom);
    shape.lineTo(right - cornerRadius, bottom);
    shape.quadraticCurveTo(right, bottom, right, bottom + cornerRadius);
    shape.lineTo(right, top - cornerRadius);
    shape.quadraticCurveTo(right, top, right - cornerRadius, top);
    shape.lineTo(left + cornerRadius, top);
    shape.quadraticCurveTo(left, top, left, top - cornerRadius);
    shape.lineTo(left, bottom + cornerRadius);
    shape.quadraticCurveTo(left, bottom, left + cornerRadius, bottom);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: cornerRadius * 0.4,
      bevelThickness: cornerRadius * 0.35,
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  };

  const concaveSeatGeometry = (width, height, depth, dip) => {
    const geometry = new THREE.BoxGeometry(width, height, depth, 8, 1, 8);
    const positions = geometry.attributes.position;
    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index);
      const y = positions.getY(index);
      const z = positions.getZ(index);
      if (y <= 0) continue;

      const xEdgeDistance = Math.min(1, Math.abs(x) / (width / 2));
      const zEdgeDistance = Math.min(1, Math.abs(z) / (depth / 2));
      const centerWeight =
        Math.pow(1 - xEdgeDistance, 1.4) * Math.pow(1 - zEdgeDistance, 1.4);
      positions.setY(index, y - dip * centerWeight);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    return geometry;
  };

  const addPart = (group, geometry, material, x, y, z) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    part.castShadow = true;
    part.receiveShadow = true;
    markSpectatorStatic(part, spectatorBatchKey);
    group.add(part);
    return part;
  };

  const addFurnitureCollider = (
    width,
    height,
    depth,
    x,
    y,
    z,
    rotationY = 0,
    blocksPlayer = true
  ) => {
    if (!collisionEnabled) return;
    if (blocksPlayer) {
      const cosRotation = Math.abs(Math.cos(rotationY));
      const sinRotation = Math.abs(Math.sin(rotationY));
      addPlayerCollisionBox(
        width * cosRotation + depth * sinRotation,
        width * sinRotation + depth * cosRotation,
        x,
        z
      );
    }
    const body = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z)
    );
    body.setRotation(
      {
        x: 0,
        y: Math.sin(rotationY / 2),
        z: 0,
        w: Math.cos(rotationY / 2),
      },
      true
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2)
        .setFriction(0.7)
        .setRestitution(0),
      body
    );
  };

  const requestedSeatingFloorWidth = Math.abs(rowXs[1] - rowXs[0]) + 1.45;
  const lanePairSpacing =
    SECOND_LANE_CENTER_X + LANE_WIDTH + 2 * GUTTER_WIDTH_WORLD;
  // Make neighboring textured seating floors meet exactly at the pair seam
  // without overlapping or leaving a visible gap.
  const seatingFloorWidth = Math.min(
    requestedSeatingFloorWidth,
    lanePairSpacing
  );
  const seatingFloorBackExtension = 3 * WORLD_UNITS_PER_FOOT;
  const seatingFloorDepth =
    seatZs[seatZs.length - 1] - seatZs[0] + 1.1 + seatingFloorBackExtension;
  // Lift the lounge floor clear of the environment floor to prevent
  // coplanar texture flicker along the seating base.
  const seatingFloorY = floor.position.y + 0.15;
  const baseY = seatingFloorY + 0.02;
  const seatingFloorCenterZ = seatingCenterZ - 0.2 + seatingFloorBackExtension / 2;
  const seatingFloor = markSpectatorStatic(new THREE.Mesh(
    new THREE.BoxGeometry(seatingFloorWidth, 0.04, seatingFloorDepth),
    seatingFloorMaterial
  ), spectatorBatchKey);
  seatingFloor.position.set(
    seatingCenterX,
    seatingFloorY,
    seatingFloorCenterZ
  );
  seatingFloor.receiveShadow = true;
  scene.add(seatingFloor);

  seatingAreaLayouts.push({
    minX: seatingCenterX - seatingFloorWidth / 2,
    maxX: seatingCenterX + seatingFloorWidth / 2,
    frontZ: seatingFloorCenterZ - seatingFloorDepth / 2,
    backZ: seatingFloorCenterZ + seatingFloorDepth / 2,
    floorY: seatingFloorY,
  });
  playerWalkableRaisedFloors.push({
    minX: seatingCenterX - seatingFloorWidth / 2,
    maxX: seatingCenterX + seatingFloorWidth / 2,
    startZ: seatingFloorCenterZ - seatingFloorDepth / 2,
    endZ: seatingFloorCenterZ + seatingFloorDepth / 2,
    cameraHeight: seatingFloorY + 0.02 + PLAYER_HEIGHT_WORLD,
  });
  addFurnitureCollider(
    seatingFloorWidth,
    0.04,
    seatingFloorDepth,
    seatingCenterX,
    seatingFloorY,
    seatingFloorCenterZ,
    0,
    false
  );

  const stepCount = STAIR_STEP_COUNT;
  const stepHeight = STAIR_STEP_HEIGHT;
  const stepDepth = STAIR_STEP_DEPTH;
  const stepWidth = Math.min(2.6, seatingFloorWidth * 0.58);
  const seatingFloorBackZ = seatingFloorCenterZ + seatingFloorDepth / 2;
  const seatingFloorTopY = seatingFloorY + 0.02;
  for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) {
    const height = (stepIndex + 1) * stepHeight;
    const step = markSpectatorStatic(new THREE.Mesh(
      beveledBoxGeometry(stepWidth, height, stepDepth, 0.012),
      spectatorPlatformWalnutMaterial
    ), spectatorBatchKey);
    step.position.set(
      seatingCenterX,
      seatingFloorTopY + height / 2,
      seatingFloorBackZ + stepIndex * stepDepth + stepDepth / 2
    );
    step.castShadow = true;
    step.receiveShadow = true;
    scene.add(step);
    const stepFrontZ = step.position.z - stepDepth / 2;
    const stairAccentHeight = 0.025;
    const riser = markSpectatorStatic(new THREE.Mesh(
      beveledBoxGeometry(stepWidth, height - stairAccentHeight, 0.014, 0.004),
      stairRiserMaterial
    ), spectatorBatchKey);
    riser.name = "cream stair riser";
    riser.position.set(
      seatingCenterX,
      step.position.y - stairAccentHeight / 2,
      stepFrontZ - 0.003
    );
    riser.castShadow = true;
    riser.receiveShadow = true;
    scene.add(riser);
    const stepAccent = markSpectatorStatic(new THREE.Mesh(
      beveledBoxGeometry(stepWidth, stairAccentHeight, 0.014, 0.004),
      stairAccentMaterial
    ), spectatorBatchKey);
    stepAccent.name = "turquoise stair front accent";
    stepAccent.position.set(
      seatingCenterX,
      step.position.y + height / 2 - stairAccentHeight / 2,
      stepFrontZ - 0.003
    );
    stepAccent.castShadow = true;
    stepAccent.receiveShadow = true;
    scene.add(stepAccent);
    addFurnitureCollider(
      stepWidth,
      height,
      stepDepth,
      seatingCenterX,
      step.position.y,
      step.position.z,
      0,
      false
    );
  }
  playerWalkableRamps.push({
    minX: seatingCenterX - stepWidth / 2,
    maxX: seatingCenterX + stepWidth / 2,
    startZ: seatingFloorBackZ,
    endZ: seatingFloorBackZ + stepCount * stepDepth,
    baseY: seatingFloorTopY,
    startHeight: PLAYER_HEIGHT_WORLD,
    endHeight: PLAYER_HEIGHT_WORLD + stepCount * stepHeight,
  });

  const createSeat = (rowIndex, seatIndex, seatX, seatZ) => {
    const seat = new THREE.Group();
    seat.name =
      "classic bowling chair " +
      (rowIndex + 1) +
      "-" +
      (seatIndex + 1);
    const facesRight = rowIndex === 0;
    const pivotRightChair = seatIndex === 3;
    const chairRotation =
      (facesRight ? -Math.PI / 2 : Math.PI / 2) +
      (pivotRightChair
        ? (facesRight ? 1 : -1) * THREE.MathUtils.degToRad(35)
        : 0);
    const backOffset = 0.36;
    const backrestX = seatX + Math.sin(chairRotation) * backOffset;
    const backrestZ = seatZ + Math.cos(chairRotation) * backOffset;
    const rotateChairGeometry = (geometry) => {
      geometry.rotateY(chairRotation);
      return geometry;
    };
    seat.rotation.y = 0;
    const chairShell = new THREE.Group();
    chairShell.name = "connected turquoise and white chair shell";
    seat.add(chairShell);

    addPart(
      chairShell,
      rotateChairGeometry(roundedBoxGeometry(0.86, 0.11, 0.9, 0.065)),
      whiteOutlineMaterial,
      seatX,
      baseY + 0.36 + chairLift,
      seatZ
    );
    addPart(
      chairShell,
      rotateChairGeometry(concaveSeatGeometry(0.8, 0.15, 0.84, 0.032)),
      turquoiseMaterial,
      seatX,
      baseY + 0.405 + chairLift,
      seatZ
    );

    addPart(
      chairShell,
      rotateChairGeometry(roundedBoxGeometry(0.8, 0.8, 0.15, 0.065)),
      whiteOutlineMaterial,
      backrestX,
      baseY + 0.66 + chairLift,
      backrestZ
    );
    addPart(
      chairShell,
      rotateChairGeometry(roundedBoxGeometry(0.74, 0.74, 0.16, 0.075)),
      turquoiseMaterial,
      backrestX,
      baseY + 0.67 + chairLift,
      backrestZ
    );

    addPart(
      seat,
      new THREE.CylinderGeometry(0.035, 0.05, 0.38, 8),
      turquoiseEdgeMaterial,
      seatX,
      baseY + 0.19 + chairLift,
      seatZ - 0.31
    );
    addPart(
      seat,
      new THREE.CylinderGeometry(0.035, 0.05, 0.38, 8),
      turquoiseEdgeMaterial,
      seatX,
      baseY + 0.19 + chairLift,
      seatZ + 0.31
    );
    addFurnitureCollider(
      0.9,
      0.15,
      0.86,
      seatX,
      baseY + 0.36 + chairLift,
      seatZ,
      chairRotation
    );
    addFurnitureCollider(
      0.8,
      0.8,
      0.15,
      backrestX,
      baseY + 0.66 + chairLift,
      backrestZ,
      chairRotation
    );
    scene.add(seat);
  };

  // Four individual chairs run down each side of the table.
  for (const [rowIndex, rowX] of rowXs.entries()) {
    const towardCenter = rowIndex === 0 ? 1 : -1;
    const seatPositions = seatZs.map((seatZ, seatIndex) => ({
      x:
        rowX +
        towardCenter * crescentOffsets[seatIndex] +
        (seatIndex === 3 ? towardCenter * 0.24 : 0),
      z: seatZ + (seatIndex === 3 ? 0.28 : 0),
    }));

    for (const [seatIndex, position] of seatPositions.entries()) {
      createSeat(rowIndex, seatIndex, position.x, position.z);
    }

    const rowBar = new THREE.Group();
    rowBar.name = "under-seat connecting bar row " + (rowIndex + 1);
    for (let seatIndex = 0; seatIndex < seatPositions.length - 1; seatIndex += 1) {
      const start = seatPositions[seatIndex];
      const end = seatPositions[seatIndex + 1];
      const barDirection = new THREE.Vector3(
        end.x - start.x,
        0,
        end.z - start.z
      );
      const bar = markSpectatorStatic(new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, barDirection.length(), 12),
        barMaterial
      ), spectatorBatchKey);
      bar.position.set(
        (start.x + end.x) / 2,
        baseY + 0.2 + chairLift,
        (start.z + end.z) / 2
      );
      bar.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        barDirection.normalize()
      );
      bar.castShadow = true;
      bar.receiveShadow = true;
      rowBar.add(bar);
    }

    for (const position of seatPositions) {
      const support = markSpectatorStatic(new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.035, 0.19, 8),
        barMaterial
      ), spectatorBatchKey);
      support.position.set(position.x, baseY + 0.11 + chairLift, position.z);
      support.castShadow = true;
      rowBar.add(support);
    }
    addFurnitureCollider(
      0.09,
      0.09,
      3.55,
      rowX,
      baseY + 0.2 + chairLift,
      seatingCenterZ,
      0,
      false
    );
    scene.add(rowBar);
  }

  const table = new THREE.Group();
  table.name = "oval center bowling table";
  const tableLift = 0.08;
  const tableY = baseY + 0.56 + tableLift;
  const tableZ = seatingCenterZ;
  const tabletop = markSpectatorStatic(new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 0.1, 32),
    tableMaterial
  ), spectatorBatchKey);
  tabletop.scale.x = 0.7;
  tabletop.position.set(seatingCenterX, tableY, tableZ);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  table.add(tabletop);
  const turquoiseTableRing = markSpectatorStatic(new THREE.Mesh(
    new THREE.RingGeometry(1.11, 1.25, 64),
    turquoiseMaterial
  ), spectatorBatchKey);
  turquoiseTableRing.rotation.x = -Math.PI / 2;
  turquoiseTableRing.scale.x = 0.7;
  turquoiseTableRing.position.set(seatingCenterX, tableY + 0.051, tableZ);
  turquoiseTableRing.castShadow = true;
  turquoiseTableRing.receiveShadow = true;
  table.add(turquoiseTableRing);
  const turquoiseTableBand = markSpectatorStatic(new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.25, 0.1, 64, 1, true),
    turquoiseMaterial
  ), spectatorBatchKey);
  turquoiseTableBand.scale.x = 0.7;
  turquoiseTableBand.position.set(seatingCenterX, tableY, tableZ);
  turquoiseTableBand.castShadow = true;
  turquoiseTableBand.receiveShadow = true;
  table.add(turquoiseTableBand);
  for (const edgeY of [tableY - 0.05, tableY + 0.05]) {
    const roundedTableEdge = markSpectatorStatic(new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.018, 6, 64),
      turquoiseMaterial
    ), spectatorBatchKey);
    roundedTableEdge.rotation.x = Math.PI / 2;
    roundedTableEdge.scale.x = 0.7;
    roundedTableEdge.position.set(seatingCenterX, edgeY, tableZ);
    roundedTableEdge.castShadow = true;
    roundedTableEdge.receiveShadow = true;
    table.add(roundedTableEdge);
  }
  addFurnitureCollider(
    1.568,
    0.1,
    2.24,
    seatingCenterX,
    tableY,
    tableZ,
    0,
    true
  );

  const tableLegHeight = 0.5;
  const tableLegY = baseY + 0.25;
  for (const xOffset of [-0.48, 0.48]) {
    for (const zOffset of [-0.58, 0.58]) {
      addPart(
        table,
        new THREE.CylinderGeometry(0.035, 0.05, tableLegHeight, 8),
        barMaterial,
        seatingCenterX + xOffset,
        tableLegY,
        tableZ + zOffset
      );
      addFurnitureCollider(
        0.1,
        tableLegHeight,
        0.1,
        seatingCenterX + xOffset,
        tableLegY,
        tableZ + zOffset
      );
    }
  }
  scene.add(table);
}

function createConnectedSeatingFloor() {
  if (seatingAreaLayouts.length === 0) return;

  const minX = Math.min(...seatingAreaLayouts.map((layout) => layout.minX));
  const maxX = Math.max(...seatingAreaLayouts.map((layout) => layout.maxX));
  const startZ = Math.max(...playerWalkableRamps.map((ramp) => ramp.endZ));
  const baseFloorDepth = Math.max(
    3.5,
    ...seatingAreaLayouts.map((layout) => layout.backZ - layout.frontZ)
  );
  const floorDepth = baseFloorDepth + SPECTATOR_LOUNGE_BACK_EXTENSION_WORLD;
  const endZ = startZ + floorDepth;
  const floorThickness = 0.04;
  const topSurfaceY = Math.max(
    ...playerWalkableRamps.map(
      (ramp) => ramp.baseY + (ramp.endHeight - ramp.startHeight)
    )
  );
  const floorY = topSurfaceY - floorThickness / 2;
  const connectedFloor = new THREE.Mesh(
    new THREE.BoxGeometry(
      maxX - minX,
      floorThickness,
      floorDepth
    ),
    spectatorWalnutFloorMaterial
  );
  connectedFloor.name = "continuous walnut floor behind seating areas";
  connectedFloor.position.set(
    (minX + maxX) / 2,
    floorY,
    (startZ + endZ) / 2
  );
  connectedFloor.receiveShadow = true;
  scene.add(connectedFloor);
  playerWalkableRaisedFloors.push({
    minX,
    maxX,
    startZ,
    endZ,
    patternDepth: baseFloorDepth,
    cameraHeight: topSurfaceY + PLAYER_HEIGHT_WORLD,
  });
}

function createSpectatorLoungeDecor() {
  const topFloor = playerWalkableRaisedFloors.reduce((highest, floorLayout) =>
    floorLayout.endZ > highest.endZ ? floorLayout : highest
  );
  if (!topFloor || seatingAreaLayouts.length === 0) return;

  const minX = Math.min(...seatingAreaLayouts.map((layout) => layout.minX));
  const maxX = Math.max(...seatingAreaLayouts.map((layout) => layout.maxX));
  const topSurfaceY = topFloor.cameraHeight - PLAYER_HEIGHT_WORLD;
  const addProShopCollider = (width, height, depth, x, y, z) => {
    addPlayerCollisionBox(width, depth, x, z);
    const body = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z)
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2)
        .setFriction(0.7)
        .setRestitution(0),
      body
    );
  };
  const wallZ = topFloor.endZ + 0.08;
  const carpetMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0,
    clearcoat: 0.16,
    clearcoatRoughness: 0.24,
    sheen: 0.04,
  });
  const carpetTilesPerTextureSide = 16;
  const carpetTilePixels = 32;
  const carpetCanvas = document.createElement("canvas");
  carpetCanvas.width = carpetTilesPerTextureSide * carpetTilePixels;
  carpetCanvas.height = carpetTilesPerTextureSide * carpetTilePixels;
  const carpetContext = carpetCanvas.getContext("2d");
  const roughnessCanvas = document.createElement("canvas");
  roughnessCanvas.width = carpetCanvas.width;
  roughnessCanvas.height = carpetCanvas.height;
  const roughnessContext = roughnessCanvas.getContext("2d");
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = carpetCanvas.width;
  bumpCanvas.height = carpetCanvas.height;
  const bumpContext = bumpCanvas.getContext("2d");
  const carpetGroutPixels = 1;
  carpetContext.fillStyle = "#234d50";
  carpetContext.fillRect(0, 0, carpetCanvas.width, carpetCanvas.height);
  roughnessContext.fillStyle = "#a0a0a0";
  roughnessContext.fillRect(0, 0, roughnessCanvas.width, roughnessCanvas.height);
  bumpContext.fillStyle = "#808080";
  bumpContext.fillRect(0, 0, bumpCanvas.width, bumpCanvas.height);
  const seededRandom = (seed) => {
    const value = Math.sin(seed * 12.9898) * 43758.5453;
    return value - Math.floor(value);
  };
  for (let row = 0; row < carpetTilesPerTextureSide; row += 1) {
    for (let column = 0; column < carpetTilesPerTextureSide; column += 1) {
      const tileX = column * carpetTilePixels + carpetGroutPixels / 2;
      const tileY = row * carpetTilePixels + carpetGroutPixels / 2;
      const tileDrawSize = carpetTilePixels - carpetGroutPixels;
      const tileColor =
        (row + column) % 2 === 0 ? "#e2d0ad" : "#c05650";
      const tileSeed = row * carpetTilesPerTextureSide + column + 1;
      // Leave only a very thin grout line between adjacent tile faces.
      carpetContext.fillStyle = tileColor;
      carpetContext.fillRect(tileX, tileY, tileDrawSize, tileDrawSize);

      // Preserve the original tile colors while adding restrained ceramic
      // variation, mineral speckles, and tiny surface imperfections.
      const isCreamTile = (row + column) % 2 === 0;
      carpetContext.fillStyle = isCreamTile
        ? "rgba(255, 244, 214, 0.045)"
        : "rgba(105, 47, 36, 0.045)";
      carpetContext.fillRect(tileX, tileY, tileDrawSize, tileDrawSize);
      const speckleCount = 7 + Math.floor(seededRandom(tileSeed + 101) * 6);
      for (let speckleIndex = 0; speckleIndex < speckleCount; speckleIndex += 1) {
        const speckleSeed = tileSeed * 47 + speckleIndex * 13;
        carpetContext.fillStyle = isCreamTile
          ? "rgba(126, 101, 77, 0.075)"
          : "rgba(75, 31, 27, 0.075)";
        carpetContext.beginPath();
        carpetContext.arc(
          tileX + 1.5 + seededRandom(speckleSeed) * 28,
          tileY + 1.5 + seededRandom(speckleSeed + 1) * 28,
          0.18 + seededRandom(speckleSeed + 2) * 0.42,
          0,
          Math.PI * 2
        );
        carpetContext.fill();
      }

      const tileRoughness = 78 + Math.floor(seededRandom(tileSeed + 211) * 30);
      roughnessContext.fillStyle = `rgb(${tileRoughness}, ${tileRoughness}, ${tileRoughness})`;
      roughnessContext.fillRect(tileX, tileY, tileDrawSize, tileDrawSize);
      bumpContext.fillStyle = "#808080";
      bumpContext.fillRect(tileX, tileY, tileDrawSize, tileDrawSize);
      for (let bumpIndex = 0; bumpIndex < 8; bumpIndex += 1) {
        const bumpSeed = tileSeed * 61 + bumpIndex * 7;
        const bumpValue = seededRandom(bumpSeed) > 0.5 ? 142 : 114;
        bumpContext.fillStyle = `rgb(${bumpValue}, ${bumpValue}, ${bumpValue})`;
        bumpContext.beginPath();
        bumpContext.arc(
          tileX + 1 + seededRandom(bumpSeed + 1) * 29,
          tileY + 1 + seededRandom(bumpSeed + 2) * 29,
          0.25 + seededRandom(bumpSeed + 3) * 0.45,
          0,
          Math.PI * 2
        );
        bumpContext.fill();
      }

      // A soft directional highlight gives the tile a subtle polished sheen.
      const highlight = carpetContext.createLinearGradient(
        tileX,
        tileY,
        tileX + tileDrawSize,
        tileY + tileDrawSize
      );
      highlight.addColorStop(0, "rgba(255, 255, 255, 0.16)");
      highlight.addColorStop(0.42, "rgba(255, 255, 255, 0.025)");
      highlight.addColorStop(1, "rgba(20, 25, 30, 0.12)");
      carpetContext.fillStyle = highlight;
      carpetContext.fillRect(tileX, tileY, tileDrawSize, tileDrawSize);

      // Scatter wear across the larger atlas so it does not repeat with every
      // four tiles. Most tiles stay clean while walked-on tiles get varied,
      // irregular scuffs and faded pressure marks.
      const wearSeed = tileSeed;
      if (seededRandom(wearSeed) > 0.68) {
        const markCount = 1 + Math.floor(seededRandom(wearSeed + 19) * 2);
        for (let markIndex = 0; markIndex < markCount; markIndex += 1) {
          const markSeed = wearSeed * 31 + markIndex * 17;
          const markX = tileX + 5 + seededRandom(markSeed) * 20;
          const markY = tileY + 5 + seededRandom(markSeed + 1) * 20;
          const markLength = 4 + seededRandom(markSeed + 2) * 8;
          const markBend = (seededRandom(markSeed + 3) - 0.5) * 3;
          carpetContext.strokeStyle = `rgba(55, 45, 40, ${
            0.035 + seededRandom(markSeed + 4) * 0.055
          })`;
          carpetContext.lineWidth = 0.55 + seededRandom(markSeed + 5) * 0.85;
          carpetContext.beginPath();
          carpetContext.moveTo(markX, markY);
          carpetContext.quadraticCurveTo(
            markX + markLength * 0.45,
            markY + markBend,
            markX + markLength,
            markY + (seededRandom(markSeed + 6) - 0.5) * 2
          );
          carpetContext.stroke();

          // A faint light edge makes the scuff look like compressed fibers.
          carpetContext.strokeStyle = "rgba(255, 248, 225, 0.06)";
          carpetContext.lineWidth *= 0.55;
          carpetContext.beginPath();
          carpetContext.moveTo(markX, markY - 1);
          carpetContext.quadraticCurveTo(
            markX + markLength * 0.45,
            markY + markBend - 1,
            markX + markLength,
            markY + (seededRandom(markSeed + 6) - 0.5) * 2 - 1
          );
          carpetContext.stroke();
        }

        const smudgeSeed = wearSeed * 43;
        carpetContext.save();
        carpetContext.translate(
          tileX + 7 + seededRandom(smudgeSeed) * 18,
          tileY + 7 + seededRandom(smudgeSeed + 1) * 18
        );
        carpetContext.rotate((seededRandom(smudgeSeed + 2) - 0.5) * 0.8);
        carpetContext.scale(1, 0.32 + seededRandom(smudgeSeed + 3) * 0.25);
        carpetContext.fillStyle = "rgba(75, 55, 45, 0.035)";
        carpetContext.beginPath();
        carpetContext.ellipse(0, 0, 7, 2.2, 0, 0, Math.PI * 2);
        carpetContext.fill();
        carpetContext.restore();
      }
    }
  }
  const carpetTexture = new THREE.CanvasTexture(carpetCanvas);
  carpetTexture.wrapS = THREE.RepeatWrapping;
  carpetTexture.wrapT = THREE.RepeatWrapping;
  carpetTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  carpetTexture.colorSpace = THREE.SRGBColorSpace;
  carpetMaterial.map = carpetTexture;
  const roughnessTexture = new THREE.CanvasTexture(roughnessCanvas);
  roughnessTexture.wrapS = THREE.RepeatWrapping;
  roughnessTexture.wrapT = THREE.RepeatWrapping;
  roughnessTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.RepeatWrapping;
  bumpTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  carpetMaterial.roughnessMap = roughnessTexture;
  carpetMaterial.bumpMap = bumpTexture;
  carpetMaterial.bumpScale = 0.012;
  const carpetTilesAlongDepth = 6;
  const carpetTileWorldSize =
    (topFloor.patternDepth ?? wallZ - topFloor.startZ) /
    carpetTilesAlongDepth;
  const createCarpetMaterial = (width, depth) => {
    const material = carpetMaterial.clone();
    const texture = carpetTexture.clone();
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(
      width / (carpetTileWorldSize * carpetTilesPerTextureSide),
      depth / (carpetTileWorldSize * carpetTilesPerTextureSide)
    );
    texture.needsUpdate = true;
    material.map = texture;
    const materialRoughnessTexture = roughnessTexture.clone();
    materialRoughnessTexture.wrapS = THREE.RepeatWrapping;
    materialRoughnessTexture.wrapT = THREE.RepeatWrapping;
    materialRoughnessTexture.repeat.copy(texture.repeat);
    materialRoughnessTexture.needsUpdate = true;
    material.roughnessMap = materialRoughnessTexture;
    const materialBumpTexture = bumpTexture.clone();
    materialBumpTexture.wrapS = THREE.RepeatWrapping;
    materialBumpTexture.wrapT = THREE.RepeatWrapping;
    materialBumpTexture.repeat.copy(texture.repeat);
    materialBumpTexture.needsUpdate = true;
    material.bumpMap = materialBumpTexture;
    material.bumpScale = 0.012;
    material.needsUpdate = true;
    return material;
  };

  const carpetFloorOffset = 0.001;
  const upperCarpetStartZ = topFloor.startZ;
  const upperCarpetEndZ = wallZ;
  const upperCarpetWidth = maxX - minX;
  const upperCarpetDepth = upperCarpetEndZ - upperCarpetStartZ;
  const carpetThickness = 0.018;
  const carpetGeometries = [];
  const addCarpetBox = (minRectangleX, maxRectangleX, startZ, endZ, floorY) => {
    const width = maxRectangleX - minRectangleX;
    const depth = endZ - startZ;
    const geometry = new THREE.BoxGeometry(width, carpetThickness, depth);
    geometry.translate(
      (minRectangleX + maxRectangleX) / 2,
      floorY + carpetFloorOffset + carpetThickness / 2,
      (startZ + endZ) / 2
    );
    carpetGeometries.push(geometry);
  };
  addCarpetBox(minX, maxX, upperCarpetStartZ, upperCarpetEndZ, topSurfaceY);
  for (const railFloor of spectatorRailFloorLayouts) {
    addCarpetBox(
      railFloor.minX,
      railFloor.maxX,
      railFloor.startZ,
      railFloor.endZ,
      railFloor.topY
    );
  }
  const loungeCarpetGeometry = mergeGeometries(carpetGeometries);
  const loungeCarpetPositions = loungeCarpetGeometry.attributes.position;
  const loungeCarpetUvs = loungeCarpetGeometry.attributes.uv;
  for (let index = 0; index < loungeCarpetPositions.count; index += 1) {
    loungeCarpetUvs.setXY(
      index,
      (loungeCarpetPositions.getX(index) - minX) / upperCarpetWidth,
      (loungeCarpetPositions.getZ(index) - upperCarpetStartZ) /
        upperCarpetDepth
    );
  }
  loungeCarpetUvs.needsUpdate = true;
  const loungeCarpet = new THREE.Mesh(
    loungeCarpetGeometry,
    createCarpetMaterial(upperCarpetWidth, upperCarpetDepth)
  );
  loungeCarpet.name = "continuous raised lounge carpet excluding stair sections";
  loungeCarpet.receiveShadow = true;
  scene.add(loungeCarpet);

  const wallHeight = 5.4;
  const paintMaterial = new THREE.MeshStandardMaterial({
    color: 0x197f83,
    roughness: 0.72,
    metalness: 0,
  });
  const paintCanvas = document.createElement("canvas");
  paintCanvas.width = 64;
  paintCanvas.height = 64;
  const paintContext = paintCanvas.getContext("2d");
  paintContext.fillStyle = "#197f83";
  paintContext.fillRect(0, 0, 64, 64);
  for (let index = 0; index < 420; index += 1) {
    const shade = 105 + Math.floor(Math.random() * 20);
    paintContext.fillStyle = `rgba(${shade - 25}, ${shade + 35}, ${shade + 38}, 0.08)`;
    paintContext.fillRect(
      Math.floor(Math.random() * 64),
      Math.floor(Math.random() * 64),
      1,
      1
    );
  }
  const paintTexture = new THREE.CanvasTexture(paintCanvas);
  paintTexture.wrapS = THREE.RepeatWrapping;
  paintTexture.wrapT = THREE.RepeatWrapping;
  paintTexture.repeat.set(Math.max(2, (maxX - minX) / 3), 2);
  paintTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  paintTexture.colorSpace = THREE.SRGBColorSpace;
  paintMaterial.map = paintTexture;

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(maxX - minX, wallHeight, 0.12),
    paintMaterial
  );
  wall.name = "retro wallpaper spectator lounge wall";
  wall.position.set((minX + maxX) / 2, topSurfaceY + wallHeight / 2, wallZ);
  wall.receiveShadow = true;
  scene.add(wall);
  const loungeWallCenterX = (minX + maxX) / 2;
  const loungeWallDepth = 0.12;
  addPlayerCollisionBox(maxX - minX, loungeWallDepth, loungeWallCenterX, wallZ);
  const loungeWallBody = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(
      loungeWallCenterX,
      topSurfaceY + wallHeight / 2,
      wallZ
    )
  );
  physicsWorld.createCollider(
    RAPIER.ColliderDesc.cuboid(maxX - minX, wallHeight / 2, loungeWallDepth / 2)
      .setFriction(0.7)
      .setRestitution(0),
    loungeWallBody
  );

  const entranceWidth = 2.7;
  const entranceHeight = 3.1;
  const entranceBottomY = topSurfaceY + 0.02;
  const entranceCenterX = loungeWallCenterX;
  const entranceFrontZ = wallZ - 0.085;
  const entranceOpeningMaterial = new THREE.MeshStandardMaterial({
    color: 0x111820,
    roughness: 0.78,
    metalness: 0.08,
  });
  const entranceOpening = new THREE.Mesh(
    new THREE.BoxGeometry(entranceWidth, entranceHeight, 0.018),
    entranceOpeningMaterial
  );
  entranceOpening.name = "dark recessed main entrance opening";
  entranceOpening.position.set(
    entranceCenterX,
    entranceBottomY + entranceHeight / 2,
    entranceFrontZ
  );
  entranceOpening.receiveShadow = true;
  scene.add(entranceOpening);

  const slidingDoorMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x6f9ba0,
    roughness: 0.2,
    metalness: 0.08,
    transparent: true,
    opacity: 0.76,
    transmission: 0.08,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
  });
  const doorFrameMaterial = new THREE.MeshStandardMaterial({
    color: 0x37261d,
    roughness: 0.3,
    metalness: 0.42,
  });
  const doorPanelWidth = entranceWidth / 2 - 0.025;
  const doorPanelDepth = 0.035;
  for (const side of [-1, 1]) {
    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(doorPanelWidth, entranceHeight - 0.08, doorPanelDepth),
      slidingDoorMaterial
    );
    doorPanel.name = side < 0 ? "left sliding entrance door" : "right sliding entrance door";
    doorPanel.position.set(
      entranceCenterX + side * (doorPanelWidth / 2 + 0.012),
      entranceBottomY + (entranceHeight - 0.08) / 2 + 0.025,
      entranceFrontZ - 0.035
    );
    doorPanel.castShadow = true;
    doorPanel.receiveShadow = true;
    scene.add(doorPanel);

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.42, 0.035),
      doorFrameMaterial
    );
    handle.position.set(
      entranceCenterX + side * 0.12,
      entranceBottomY + entranceHeight / 2,
      entranceFrontZ - 0.075
    );
    handle.castShadow = true;
    scene.add(handle);
  }

  const entranceFrameParts = [
    [entranceWidth + 0.12, 0.09, 0.1, entranceCenterX, entranceBottomY + entranceHeight + 0.045],
    [0.08, entranceHeight + 0.12, 0.1, entranceCenterX - entranceWidth / 2 - 0.02, entranceBottomY + entranceHeight / 2],
    [0.08, entranceHeight + 0.12, 0.1, entranceCenterX + entranceWidth / 2 + 0.02, entranceBottomY + entranceHeight / 2],
    [0.035, entranceHeight - 0.03, 0.07, entranceCenterX, entranceBottomY + entranceHeight / 2],
  ];
  for (const [width, height, depth, x, y] of entranceFrameParts) {
    const framePart = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      doorFrameMaterial
    );
    framePart.position.set(x, y, entranceFrontZ - 0.08);
    framePart.castShadow = true;
    framePart.receiveShadow = true;
    scene.add(framePart);
  }

  const entranceThreshold = new THREE.Mesh(
    new THREE.BoxGeometry(entranceWidth + 0.16, 0.06, 0.2),
    doorFrameMaterial
  );
  entranceThreshold.position.set(
    entranceCenterX,
    entranceBottomY + 0.03,
    entranceFrontZ - 0.08
  );
  entranceThreshold.castShadow = true;
  entranceThreshold.receiveShadow = true;
  scene.add(entranceThreshold);

  const entranceMatWidth = entranceWidth + 0.5;
  const entranceMatDepth = 1.5;
  // Keep the rear edge tucked under the threshold and extend the mat toward
  // the room so it reads as a substantial, functional entrance mat.
  const entranceMatZ = entranceFrontZ - 0.08 - entranceMatDepth / 2;
  const entranceMatBase = new THREE.Mesh(
    new THREE.BoxGeometry(entranceMatWidth, 0.035, entranceMatDepth),
    new THREE.MeshStandardMaterial({
      color: 0x15262b,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  entranceMatBase.name = "raised main entrance floor mat";
  entranceMatBase.position.set(
    entranceCenterX,
    topSurfaceY + 0.02 + 0.0175,
    entranceMatZ
  );
  entranceMatBase.castShadow = true;
  entranceMatBase.receiveShadow = true;
  scene.add(entranceMatBase);

  const matCanvas = document.createElement("canvas");
  matCanvas.width = 512;
  matCanvas.height = 256;
  const matContext = matCanvas.getContext("2d");
  matContext.fillStyle = "#1b3035";
  matContext.fillRect(0, 0, matCanvas.width, matCanvas.height);
  matContext.strokeStyle = "rgba(107, 151, 151, 0.2)";
  matContext.lineWidth = 2;
  for (let weave = 0; weave < matCanvas.width; weave += 8) {
    matContext.beginPath();
    matContext.moveTo(weave, 0);
    matContext.lineTo(weave, matCanvas.height);
    matContext.stroke();
  }
  for (let weave = 0; weave < matCanvas.height; weave += 8) {
    matContext.beginPath();
    matContext.moveTo(0, weave);
    matContext.lineTo(matCanvas.width, weave);
    matContext.stroke();
  }
  for (let fiberIndex = 0; fiberIndex < 1700; fiberIndex += 1) {
    const fiberShade = 28 + (fiberIndex % 5) * 3;
    matContext.strokeStyle = `rgba(${fiberShade + 10}, ${fiberShade + 38}, ${fiberShade + 42}, 0.34)`;
    matContext.lineWidth = fiberIndex % 7 === 0 ? 2 : 1;
    const fiberX = (fiberIndex * 73) % matCanvas.width;
    const fiberY = (fiberIndex * 137) % matCanvas.height;
    matContext.beginPath();
    matContext.moveTo(fiberX, fiberY);
    matContext.lineTo(fiberX + 3 + (fiberIndex % 6), fiberY + (fiberIndex % 3) - 1);
    matContext.stroke();
  }
  matContext.strokeStyle = "#c18a55";
  matContext.lineWidth = 12;
  matContext.strokeRect(18, 18, matCanvas.width - 36, matCanvas.height - 36);
  matContext.strokeStyle = "rgba(226, 208, 173, 0.4)";
  matContext.lineWidth = 3;
  matContext.strokeRect(34, 34, matCanvas.width - 68, matCanvas.height - 68);
  matContext.fillStyle = "#e2d0ad";
  matContext.font = "bold 44px sans-serif";
  matContext.textAlign = "center";
  matContext.textBaseline = "middle";
  matContext.fillText("WELCOME", matCanvas.width / 2, matCanvas.height / 2 + 2);
  const entranceMatTexture = new THREE.CanvasTexture(matCanvas);
  entranceMatTexture.colorSpace = THREE.SRGBColorSpace;
  entranceMatTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const matBumpCanvas = document.createElement("canvas");
  matBumpCanvas.width = matCanvas.width;
  matBumpCanvas.height = matCanvas.height;
  const matBumpContext = matBumpCanvas.getContext("2d");
  matBumpContext.fillStyle = "#808080";
  matBumpContext.fillRect(0, 0, matBumpCanvas.width, matBumpCanvas.height);
  matBumpContext.strokeStyle = "rgba(170, 170, 170, 0.55)";
  matBumpContext.lineWidth = 1;
  for (let fiberIndex = 0; fiberIndex < 1100; fiberIndex += 1) {
    const fiberX = (fiberIndex * 73) % matBumpCanvas.width;
    const fiberY = (fiberIndex * 137) % matBumpCanvas.height;
    matBumpContext.beginPath();
    matBumpContext.moveTo(fiberX, fiberY);
    matBumpContext.lineTo(fiberX + 4 + (fiberIndex % 5), fiberY);
    matBumpContext.stroke();
  }
  const matBumpTexture = new THREE.CanvasTexture(matBumpCanvas);
  const entranceMatTop = new THREE.Mesh(
    new THREE.PlaneGeometry(entranceMatWidth - 0.08, entranceMatDepth - 0.08),
    new THREE.MeshPhysicalMaterial({
      map: entranceMatTexture,
      roughness: 0.86,
      metalness: 0,
      bumpMap: matBumpTexture,
      bumpScale: 0.018,
    })
  );
  entranceMatTop.name = "welcome lettering on main entrance mat";
  entranceMatTop.rotation.x = -Math.PI / 2;
  entranceMatTop.position.set(
    entranceCenterX,
    // Place the textured face just above the base so it cannot be hidden by it.
    topSurfaceY + 0.058,
    entranceMatZ
  );
  entranceMatTop.receiveShadow = true;
  scene.add(entranceMatTop);

  // Reception desk: a quarter-circle counter that starts along the wall to
  // the right of the entrance and curves out toward arriving guests.
  const deskOuterRadius = 4.9;
  const deskInnerRadius = 3.7;
  const deskAttachX = Math.min(
    entranceCenterX + entranceWidth / 2 + 4.4,
    maxX - deskOuterRadius - 0.15
  );
  // Place the circle center toward the room from the wall connection so the
  // quarter-circle sweeps outward instead of curling back into the wall.
  const deskCenterX = deskAttachX + deskOuterRadius;
  const deskCenterZ = wallZ - 0.2;
  const deskTopY = topSurfaceY + 1.02;
  const deskDepth = 0.13;
  const deskSurfaceY = deskTopY + deskDepth;
  const deskShape = new THREE.Shape();
  deskShape.moveTo(deskCenterX - deskOuterRadius, deskCenterZ);
  deskShape.absarc(
    deskCenterX,
    deskCenterZ,
    deskOuterRadius,
    Math.PI,
    Math.PI * 1.5,
    false
  );
  deskShape.lineTo(deskCenterX, deskCenterZ - deskInnerRadius);
  deskShape.absarc(
    deskCenterX,
    deskCenterZ,
    deskInnerRadius,
    Math.PI * 1.5,
    Math.PI,
    true
  );
  deskShape.closePath();
  const deskTop = new THREE.Mesh(
    new THREE.ExtrudeGeometry(deskShape, {
      depth: deskDepth,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.035,
      bevelThickness: 0.025,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xe8d7b4,
      roughness: 0.38,
      metalness: 0.05,
    })
  );
  deskTop.name = "quarter circle reception desk countertop";
  deskTop.rotation.x = Math.PI / 2;
  deskTop.position.y = deskTopY + deskDepth;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  scene.add(deskTop);

  const deskFrontMaterial = new THREE.MeshStandardMaterial({
    color: 0x321b16,
    roughness: 0.48,
    metalness: 0.04,
  });
  const deskAccentMaterial = new THREE.MeshStandardMaterial({
    color: 0xc18a55,
    roughness: 0.28,
    metalness: 0.38,
  });
  const deskSlatMaterial = new THREE.MeshStandardMaterial({
    color: 0x0f666d,
    roughness: 0.38,
    metalness: 0.05,
  });
  const deskFrontRadius = deskOuterRadius - 0.08;
  const deskFrontHeight = deskTopY - topSurfaceY + 0.01;
  const deskFrontCenterY = topSurfaceY + deskFrontHeight / 2;
  const deskSegmentCount = 16;
  const deskSegmentAngle = (Math.PI / 2) / deskSegmentCount;
  for (let segmentIndex = 0; segmentIndex < deskSegmentCount; segmentIndex += 1) {
    const angle = Math.PI + (segmentIndex + 0.5) * deskSegmentAngle;
    const segment = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, deskFrontHeight, 0.22),
      deskSlatMaterial
    );
    segment.position.set(
      deskCenterX + deskFrontRadius * Math.cos(angle),
      deskFrontCenterY,
      deskCenterZ + deskFrontRadius * Math.sin(angle)
    );
    segment.rotation.y = -angle;
    segment.castShadow = true;
    segment.receiveShadow = true;
    scene.add(segment);
  }
  const deskCurvedFront = new THREE.Mesh(
    new THREE.CylinderGeometry(
      deskFrontRadius,
      deskFrontRadius,
      deskFrontHeight,
      48,
      1,
      true,
      Math.PI,
      Math.PI / 2
    ),
    deskFrontMaterial
  );
  deskCurvedFront.name = "continuous curved quarter circle desk front";
  deskCurvedFront.position.set(deskCenterX, deskFrontCenterY, deskCenterZ);
  deskCurvedFront.castShadow = true;
  deskCurvedFront.receiveShadow = true;
  scene.add(deskCurvedFront);
  const deskAccent = new THREE.Mesh(
    new THREE.RingGeometry(
      deskInnerRadius,
      deskOuterRadius,
      20,
      1,
      Math.PI,
      Math.PI / 2
    ),
    deskAccentMaterial
  );
  deskAccent.rotation.x = Math.PI / 2;
  deskAccent.position.set(deskCenterX, deskTopY + 0.006, deskCenterZ);
  deskAccent.scale.set(1, 1, 1);
  scene.add(deskAccent);
  const deskBrassStrip = new THREE.Mesh(
    new THREE.CylinderGeometry(
      deskFrontRadius + 0.015,
      deskFrontRadius + 0.015,
      0.045,
      48,
      1,
      true,
      Math.PI,
      Math.PI / 2
    ),
    deskAccentMaterial
  );
  deskBrassStrip.name = "thin brass strip beneath reception countertop";
  deskBrassStrip.position.set(deskCenterX, deskTopY - 0.025, deskCenterZ);
  scene.add(deskBrassStrip);
  const deskBottomTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(
      deskFrontRadius + 0.01,
      deskFrontRadius + 0.01,
      0.1,
      48,
      1,
      true,
      Math.PI,
      Math.PI / 2
    ),
    deskFrontMaterial
  );
  deskBottomTrim.name = "walnut lower trim on reception counter";
  deskBottomTrim.position.set(deskCenterX, topSurfaceY + 0.1, deskCenterZ);
  scene.add(deskBottomTrim);

  const deskLetterCanvas = document.createElement("canvas");
  deskLetterCanvas.width = 512;
  deskLetterCanvas.height = 96;
  const deskLetterContext = deskLetterCanvas.getContext("2d");
  deskLetterContext.clearRect(0, 0, deskLetterCanvas.width, deskLetterCanvas.height);
  deskLetterContext.font = "bold 52px sans-serif";
  deskLetterContext.textAlign = "center";
  deskLetterContext.textBaseline = "middle";
  deskLetterContext.shadowColor = "#42e1dc";
  deskLetterContext.shadowBlur = 18;
  deskLetterContext.fillStyle = "#42e1dc";
  deskLetterContext.fillText("STRIKEZONE", deskLetterCanvas.width / 2, 48);
  const deskLetterTexture = new THREE.CanvasTexture(deskLetterCanvas);
  deskLetterTexture.colorSpace = THREE.SRGBColorSpace;
  const deskLettering = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.35),
    new THREE.MeshBasicMaterial({
      map: deskLetterTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const deskLetterAngle = Math.PI * 1.25;
  deskLettering.name = "illuminated STRIKEZONE reception lettering";
  deskLettering.rotation.y = Math.PI / 2 - deskLetterAngle;
  deskLettering.position.set(
    deskCenterX + (deskOuterRadius + 0.01) * Math.cos(deskLetterAngle),
    topSurfaceY + 0.48,
    deskCenterZ + (deskOuterRadius + 0.01) * Math.sin(deskLetterAngle)
  );
  scene.add(deskLettering);

  // Old-school reception computer and a few familiar bowling desk details.
  const monitorBodyMaterial = new THREE.MeshStandardMaterial({
    color: 0x4a4036,
    roughness: 0.65,
    metalness: 0.04,
  });
  const monitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.5, 0.46),
    monitorBodyMaterial
  );
  monitor.name = "old school CRT bowling desk computer";
  const deskWorkAngle = Math.PI * 1.25;
  const deskWorkRadius = deskInnerRadius + 0.3;
  const deskWorkX = deskCenterX + deskWorkRadius * Math.cos(deskWorkAngle);
  const deskWorkZ = deskCenterZ + deskWorkRadius * Math.sin(deskWorkAngle);
  monitor.position.set(deskWorkX, deskSurfaceY + 0.25, deskWorkZ);
  monitor.castShadow = true;
  const monitorScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.29, 0.018),
    new THREE.MeshStandardMaterial({
      color: 0x183a3b,
      emissive: 0x0b3030,
      emissiveIntensity: 0.22,
      roughness: 0.3,
    })
  );
  monitorScreen.position.set(
    monitor.position.x,
    monitor.position.y + 0.025,
    monitor.position.z + 0.235
  );
  const monitorStand = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.14, 0.14),
    monitorBodyMaterial
  );
  monitorStand.position.set(monitor.position.x, deskSurfaceY + 0.07, monitor.position.z);
  monitorStand.castShadow = true;
  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.035, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x292827, roughness: 0.55 })
  );
  keyboard.position.set(deskWorkX, deskSurfaceY + 0.02, deskWorkZ - 0.25);
  keyboard.rotation.x = -0.08;
  const deskPhone = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.1, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x242323, roughness: 0.5 })
  );
  deskPhone.position.set(
    deskCenterX + (deskInnerRadius + 0.28) * Math.cos(Math.PI * 1.42),
    deskSurfaceY + 0.06,
    deskCenterZ + (deskInnerRadius + 0.28) * Math.sin(Math.PI * 1.42)
  );
  deskPhone.castShadow = true;
  const receiptPrinter = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.18, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.5 })
  );
  receiptPrinter.name = "small reception receipt printer";
  receiptPrinter.position.set(
    deskCenterX + (deskInnerRadius + 0.3) * Math.cos(Math.PI * 1.34),
    deskSurfaceY + 0.09,
    deskCenterZ + (deskInnerRadius + 0.3) * Math.sin(Math.PI * 1.34)
  );
  receiptPrinter.castShadow = true;
  const receiptPaper = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.07, 0.015),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
  );
  receiptPaper.position.set(
    receiptPrinter.position.x,
    receiptPrinter.position.y + 0.11,
    receiptPrinter.position.z - 0.02
  );
  const deskBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 12),
    new THREE.MeshPhysicalMaterial({
      color: 0xc64236,
      roughness: 0.22,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
    })
  );
  deskBall.position.set(
    deskCenterX + (deskInnerRadius + 0.3) * Math.cos(Math.PI * 1.1),
    deskSurfaceY + 0.12,
    deskCenterZ + (deskInnerRadius + 0.3) * Math.sin(Math.PI * 1.1)
  );
  deskBall.castShadow = true;

  // Square shoe cubbies sit against the back wall behind the counter.
  const cubbyColumns = 6;
  const cubbyRows = 4;
  const cubbyCellWidth = 0.5;
  const cubbyCellHeight = 0.36;
  const cubbyGap = 0.07;
  const cubbyWidth = cubbyColumns * cubbyCellWidth + (cubbyColumns - 1) * cubbyGap;
  const cubbyHeight = cubbyRows * cubbyCellHeight + (cubbyRows - 1) * cubbyGap;
  // Keep the shelving end aligned with the desk's outer endpoint so the new
  // side partition can connect the two features cleanly.
  const cubbyStartX = deskCenterX - cubbyWidth;
  const cubbyBottomY = topSurfaceY + 1.57;
  const cubbyZ = wallZ - 0.11;
  const cubbyBacking = new THREE.Mesh(
    new THREE.BoxGeometry(cubbyWidth + 0.16, cubbyHeight + 0.16, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x3a2118, roughness: 0.55 })
  );
  cubbyBacking.name = "bowling shoe cubby wall backing";
  cubbyBacking.position.set(
    cubbyStartX + cubbyWidth / 2,
    cubbyBottomY + cubbyHeight / 2,
    cubbyZ + 0.035
  );
  cubbyBacking.castShadow = true;
  cubbyBacking.receiveShadow = true;
  scene.add(cubbyBacking);
  const cubbyFrameMaterial = new THREE.MeshStandardMaterial({
    color: 0x6a3a25,
    roughness: 0.4,
    metalness: 0.04,
  });
  for (let column = 0; column <= cubbyColumns; column += 1) {
    const verticalFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, cubbyHeight + 0.1, 0.09),
      cubbyFrameMaterial
    );
    verticalFrame.position.set(
      cubbyStartX + column * (cubbyCellWidth + cubbyGap) - cubbyGap / 2,
      cubbyBottomY + cubbyHeight / 2,
      cubbyZ - 0.055
    );
    verticalFrame.castShadow = true;
    scene.add(verticalFrame);
  }
  for (let row = 0; row <= cubbyRows; row += 1) {
    const horizontalFrame = new THREE.Mesh(
      new THREE.BoxGeometry(cubbyWidth + 0.1, 0.055, 0.09),
      cubbyFrameMaterial
    );
    horizontalFrame.position.set(
      cubbyStartX + cubbyWidth / 2,
      cubbyBottomY + row * (cubbyCellHeight + cubbyGap) - cubbyGap / 2,
      cubbyZ - 0.055
    );
    horizontalFrame.castShadow = true;
    scene.add(horizontalFrame);
  }
  const cubbyInteriorMaterial = new THREE.MeshStandardMaterial({
    color: 0x171719,
    roughness: 0.78,
  });
  const cubbyShelfMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a2118,
    roughness: 0.48,
    metalness: 0.03,
  });
  const cubbyDepth = 0.26;
  const shoeColors = [0xc2a06b, 0x7a9a9c, 0xb34d42, 0xd0c3a3];
  for (let row = 0; row < cubbyRows; row += 1) {
    for (let column = 0; column < cubbyColumns; column += 1) {
      const cellX = cubbyStartX + column * (cubbyCellWidth + cubbyGap);
      const cellY = cubbyBottomY + row * (cubbyCellHeight + cubbyGap);
      const cubbyOpening = new THREE.Mesh(
        new THREE.BoxGeometry(cubbyCellWidth - 0.08, cubbyCellHeight - 0.08, 0.08),
        cubbyInteriorMaterial
      );
      cubbyOpening.position.set(
        cellX + cubbyCellWidth / 2,
        cellY + cubbyCellHeight / 2,
        cubbyZ + 0.015
      );
      cubbyOpening.receiveShadow = true;
      scene.add(cubbyOpening);
      const cubbyParts = [
        [0.05, cubbyCellHeight, cubbyDepth, cellX + 0.025, cellY + cubbyCellHeight / 2],
        [0.05, cubbyCellHeight, cubbyDepth, cellX + cubbyCellWidth - 0.025, cellY + cubbyCellHeight / 2],
        [cubbyCellWidth, 0.05, cubbyDepth, cellX + cubbyCellWidth / 2, cellY + cubbyCellHeight - 0.025],
        [cubbyCellWidth, 0.05, cubbyDepth, cellX + cubbyCellWidth / 2, cellY + 0.025],
      ];
      for (const [partWidth, partHeight, partDepth, partX, partY] of cubbyParts) {
        const cubbyPart = new THREE.Mesh(
          new THREE.BoxGeometry(partWidth, partHeight, partDepth),
          cubbyShelfMaterial
        );
        cubbyPart.name = "projecting bowling shoe cubby frame";
        cubbyPart.position.set(partX, partY, cubbyZ - 0.11);
        cubbyPart.castShadow = true;
        cubbyPart.receiveShadow = true;
        scene.add(cubbyPart);
      }

      const shoeMaterial = new THREE.MeshStandardMaterial({
        color: shoeColors[(row * cubbyColumns + column) % shoeColors.length],
        roughness: 0.58,
        metalness: 0.02,
      });
      for (const shoeSide of [-1, 1]) {
        const shoe = new THREE.Mesh(
          new THREE.BoxGeometry(0.13, 0.075, 0.24),
          shoeMaterial
        );
        shoe.position.set(
          cellX + cubbyCellWidth / 2 + shoeSide * 0.085,
          cellY + 0.105,
          cubbyZ - 0.065
        );
        shoe.rotation.y = shoeSide * 0.12;
        shoe.castShadow = true;
        scene.add(shoe);
        const shoeToe = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 8, 6),
          shoeMaterial
        );
        shoeToe.scale.set(1, 0.6, 1.35);
        shoeToe.position.set(
          shoe.position.x,
          shoe.position.y + 0.018,
          shoe.position.z - 0.12
        );
        scene.add(shoeToe);
      }
    }
  }

  // A built-in side wall closes the reception area from the end of the
  // cubbies to the front of the quarter-circle desk.
  const partitionWallX = cubbyStartX + cubbyWidth;
  const partitionBackZ = wallZ - 0.075;
  const partitionFrontZ = deskCenterZ - deskOuterRadius + 0.04;
  const partitionDepth = partitionBackZ - partitionFrontZ;
  const partitionHeight = wallHeight;
  const partitionDoorWidth = 1.05;
  const partitionDoorHeight = 2.25;
  const partitionDoorZ = partitionFrontZ + partitionDepth * 0.56;
  const partitionWallMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a2118,
    roughness: 0.56,
    metalness: 0.03,
  });
  const partitionFrameMaterial = new THREE.MeshStandardMaterial({
    color: 0xc18a55,
    roughness: 0.3,
    metalness: 0.32,
  });
  const addPartitionSection = (startZ, endZ) => {
    const depth = endZ - startZ;
    if (depth <= 0.02) return;
    const section = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, partitionHeight, depth),
      partitionWallMaterial
    );
    section.name = "solid reception side partition wall";
    section.position.set(
      partitionWallX,
      topSurfaceY + partitionHeight / 2,
      (startZ + endZ) / 2
    );
    section.castShadow = true;
    section.receiveShadow = true;
    scene.add(section);
    addPlayerCollisionBox(0.14, depth, partitionWallX, (startZ + endZ) / 2);
    const body = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(
        partitionWallX,
        topSurfaceY + partitionHeight / 2,
        (startZ + endZ) / 2
      )
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(0.07, partitionHeight / 2, depth / 2)
        .setFriction(0.7)
        .setRestitution(0),
      body
    );
  };
  addPartitionSection(partitionFrontZ, partitionBackZ);

  const partitionDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.045, partitionDoorHeight, partitionDoorWidth - 0.08),
    new THREE.MeshPhysicalMaterial({
      color: 0x557c80,
      roughness: 0.28,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    })
  );
  partitionDoor.name = "reception side partition door";
  partitionDoor.position.set(
    partitionWallX - 0.085,
    topSurfaceY + partitionDoorHeight / 2,
    partitionDoorZ
  );
  partitionDoor.castShadow = true;
  partitionDoor.receiveShadow = true;
  for (const doorPostZ of [
    partitionDoorZ - partitionDoorWidth / 2,
    partitionDoorZ + partitionDoorWidth / 2,
  ]) {
    const doorPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, partitionDoorHeight + 0.12, 0.08),
      partitionFrameMaterial
    );
    doorPost.position.set(
      partitionWallX - 0.1,
      topSurfaceY + (partitionDoorHeight + 0.12) / 2,
      doorPostZ
    );
    doorPost.castShadow = true;
  }
  const partitionDoorHeader = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.1, partitionDoorWidth + 0.12),
    partitionFrameMaterial
  );
  partitionDoorHeader.position.set(
    partitionWallX - 0.1,
    topSurfaceY + partitionDoorHeight + 0.05,
    partitionDoorZ
  );
  partitionDoorHeader.castShadow = true;

  const connectingWallPanelMaterial = new THREE.MeshStandardMaterial({
    color: 0x24130e,
    roughness: 0.5,
    metalness: 0.03,
  });
  const connectingWallPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.78, partitionDepth - 0.18),
    connectingWallPanelMaterial
  );
  connectingWallPanel.name = "walnut decorative paneling on connecting wall";
  connectingWallPanel.position.set(
    partitionWallX - 0.08,
    topSurfaceY + 0.39,
    (partitionFrontZ + partitionBackZ) / 2
  );
  connectingWallPanel.receiveShadow = true;
  scene.add(connectingWallPanel);
  for (let panelIndex = 1; panelIndex < 6; panelIndex += 1) {
    const panelDivider = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.76, 0.035),
      partitionFrameMaterial
    );
    panelDivider.position.set(
      partitionWallX - 0.13,
      topSurfaceY + 0.39,
      partitionFrontZ + (partitionDepth * panelIndex) / 6
    );
    panelDivider.castShadow = true;
    scene.add(panelDivider);
  }
  const photoFrameMaterial = new THREE.MeshStandardMaterial({
    color: 0x17100d,
    roughness: 0.34,
    metalness: 0.22,
  });
  const photoPositions = [
    partitionFrontZ + partitionDepth * 0.2,
    partitionFrontZ + partitionDepth * 0.5,
    partitionFrontZ + partitionDepth * 0.8,
  ];
  for (const [photoIndex, photoZ] of photoPositions.entries()) {
    const photoFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.78, 0.98),
      photoFrameMaterial
    );
    photoFrame.position.set(partitionWallX - 0.13, topSurfaceY + 1.92, photoZ);
    photoFrame.castShadow = true;
    scene.add(photoFrame);
    const photoCanvas = document.createElement("canvas");
    photoCanvas.width = 256;
    photoCanvas.height = 192;
    const photoContext = photoCanvas.getContext("2d");
    photoContext.fillStyle = "#b58b61";
    photoContext.fillRect(0, 0, 256, 192);
    photoContext.fillStyle = photoIndex % 2 === 0 ? "#304b52" : "#6c3b31";
    photoContext.fillRect(0, 112, 256, 80);
    photoContext.strokeStyle = "#f0d5a5";
    photoContext.lineWidth = 7;
    photoContext.beginPath();
    photoContext.moveTo(18, 145);
    photoContext.lineTo(238, 145);
    photoContext.stroke();
    photoContext.fillStyle = "#f1e1b8";
    photoContext.beginPath();
    photoContext.arc(128, 92, 22, 0, Math.PI * 2);
    photoContext.fill();
    photoContext.fillStyle = "#8b2f2a";
    photoContext.beginPath();
    photoContext.arc(113, 72, 6, 0, Math.PI * 2);
    photoContext.arc(128, 68, 6, 0, Math.PI * 2);
    photoContext.arc(143, 72, 6, 0, Math.PI * 2);
    photoContext.fill();
    const photoTexture = new THREE.CanvasTexture(photoCanvas);
    photoTexture.colorSpace = THREE.SRGBColorSpace;
    const photo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.62),
      new THREE.MeshStandardMaterial({ map: photoTexture, roughness: 0.72 })
    );
    photo.name = "framed vintage bowling photograph";
    photo.rotation.y = -Math.PI / 2;
    photo.position.set(partitionWallX - 0.16, topSurfaceY + 1.92, photoZ);
    scene.add(photo);
  }
  const backdropPictureTopY = topSurfaceY + 1.92 + 0.39;
  const backdropWallExtensionHeight = Math.max(0.1, topSurfaceY + wallHeight - backdropPictureTopY);
  const backdropWallExtension = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, backdropWallExtensionHeight, partitionDepth),
    paintMaterial
  );
  backdropWallExtension.name = "backdrop wall extension above bowling pictures";
  backdropWallExtension.position.set(
    partitionWallX - 0.08,
    backdropPictureTopY + backdropWallExtensionHeight / 2,
    (partitionFrontZ + partitionBackZ) / 2
  );
  backdropWallExtension.receiveShadow = true;
  scene.add(backdropWallExtension);
  for (const lightZ of [
    partitionFrontZ + partitionDepth * 0.33,
    partitionFrontZ + partitionDepth * 0.67,
  ]) {
    const wallLight = new THREE.PointLight(0xffb76a, 0.34, 2.6, 2);
    wallLight.position.set(partitionWallX - 0.42, topSurfaceY + 2.2, lightZ);
    scene.add(wallLight);
  }

  // Pro-shop room extending out from the partition wall toward the lanes.
  const proShopWidth = 12;
  const proShopStartX = partitionWallX + 0.14;
  const proShopBackZ = partitionBackZ;
  const proShopFrontZ = deskCenterZ - deskOuterRadius;
  const proShopDepth = proShopBackZ - proShopFrontZ;
  const proShopCenterX = proShopStartX + proShopWidth / 2;
  const proShopHeight = wallHeight;
  const proShopGlassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x8fbfc0,
    roughness: 0.16,
    metalness: 0.05,
    transparent: true,
    opacity: 0.3,
    transmission: 0.18,
    clearcoat: 0.75,
    clearcoatRoughness: 0.1,
    side: THREE.DoubleSide,
  });
  const proShopFrameMaterial = new THREE.MeshStandardMaterial({
    color: 0x27150f,
    roughness: 0.32,
    metalness: 0.18,
  });
  const proShopFloor = new THREE.Mesh(
    new THREE.BoxGeometry(proShopWidth, 0.04, proShopDepth),
    spectatorWalnutFloorMaterial
  );
  proShopFloor.name = "pro-shop room floor extension";
  proShopFloor.position.set(
    proShopCenterX,
    topSurfaceY - 0.02,
    (proShopBackZ + proShopFrontZ) / 2
  );
  proShopFloor.receiveShadow = true;
  scene.add(proShopFloor);

  const proShopShellMaterial = new THREE.MeshStandardMaterial({
    color: 0x26343a,
    roughness: 0.72,
    metalness: 0.04,
  });
  const proShopBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(proShopWidth, proShopHeight, 0.12),
    proShopShellMaterial
  );
  proShopBackWall.name = "pro-shop enclosed back wall";
  proShopBackWall.position.set(
    proShopCenterX,
    topSurfaceY + proShopHeight / 2,
    proShopBackZ + 0.06
  );
  proShopBackWall.castShadow = true;
  proShopBackWall.receiveShadow = true;
  scene.add(proShopBackWall);
  for (const side of [-1, 1]) {
    const proShopSideWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, proShopHeight, proShopDepth),
      proShopShellMaterial
    );
    proShopSideWall.name = "pro-shop enclosed side wall";
    proShopSideWall.position.set(
      side < 0 ? proShopStartX : proShopStartX + proShopWidth,
      topSurfaceY + proShopHeight / 2,
      (proShopBackZ + proShopFrontZ) / 2
    );
    proShopSideWall.castShadow = true;
    proShopSideWall.receiveShadow = true;
    scene.add(proShopSideWall);
  }
  const proShopCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(proShopWidth, 0.1, proShopDepth),
    proShopShellMaterial
  );
  proShopCeiling.name = "pro-shop enclosed ceiling";
  proShopCeiling.position.set(
    proShopCenterX,
    topSurfaceY + proShopHeight + 0.05,
    (proShopBackZ + proShopFrontZ) / 2
  );
  proShopCeiling.castShadow = true;
  proShopCeiling.receiveShadow = true;
  scene.add(proShopCeiling);

  // Keep the pro shop as a real enclosed room in the player physics world.
  addProShopCollider(
    proShopWidth,
    proShopHeight,
    0.12,
    proShopCenterX,
    topSurfaceY + proShopHeight / 2,
    proShopBackZ + 0.06
  );
  for (const sideX of [proShopStartX, proShopStartX + proShopWidth]) {
    addProShopCollider(
      0.12,
      proShopHeight,
      proShopDepth,
      sideX,
      topSurfaceY + proShopHeight / 2,
      (proShopBackZ + proShopFrontZ) / 2
    );
  }

  const proShopFrontWall = new THREE.Mesh(
    new THREE.BoxGeometry(proShopWidth, proShopHeight, 0.12),
    barTabletopMaterial
  );
  proShopFrontWall.name = "solid pro-shop front wall";
  proShopFrontWall.position.set(
    proShopCenterX,
    topSurfaceY + proShopHeight / 2,
    proShopFrontZ + 0.1
  );
  proShopFrontWall.castShadow = true;
  proShopFrontWall.receiveShadow = true;
  proShopFrontWall.visible = false;

  const proShopWindowWidth = 3.0;
  const proShopDoorWidth = 1.3;
  const proShopPanelGap = 0.16;
  const proShopDoorCenterX = proShopCenterX;
  const proShopLeftPanelEnd = proShopDoorCenterX - proShopDoorWidth / 2;
  const proShopRightPanelStart = proShopDoorCenterX + proShopDoorWidth / 2;
  const proShopLeftWindowX = (proShopStartX + proShopLeftPanelEnd) / 2;
  const proShopRightWindowX =
    (proShopRightPanelStart + proShopStartX + proShopWidth) / 2;
  const proShopCaseWidth = 2.72;
  const proShopCaseHeight = 1.82;
  const proShopCaseBottomY = topSurfaceY + 0.82;
  const proShopCaseTopY = proShopCaseBottomY + proShopCaseHeight;
  const proShopCaseCenterY = (proShopCaseBottomY + proShopCaseTopY) / 2;
  const addProShopPanel = (name, startX, endX, caseCenterX) => {
    const width = endX - startX;
    const panelShape = new THREE.Shape();
    panelShape.moveTo(0, 0);
    panelShape.lineTo(width, 0);
    panelShape.lineTo(width, proShopHeight);
    panelShape.lineTo(0, proShopHeight);
    panelShape.closePath();
    const caseHole = new THREE.Path();
    const holeLeft = caseCenterX - startX - proShopCaseWidth / 2;
    const holeRight = holeLeft + proShopCaseWidth;
    caseHole.moveTo(holeLeft, proShopCaseBottomY - topSurfaceY);
    caseHole.lineTo(holeLeft, proShopCaseTopY - topSurfaceY);
    caseHole.lineTo(holeRight, proShopCaseTopY - topSurfaceY);
    caseHole.lineTo(holeRight, proShopCaseBottomY - topSurfaceY);
    caseHole.closePath();
    panelShape.holes.push(caseHole);
    const wallPanel = new THREE.Mesh(
      new THREE.ExtrudeGeometry(panelShape, { depth: 0.12, bevelEnabled: false }),
      barTabletopMaterial
    );
    wallPanel.name = `${name} continuous dark walnut pro-shop wall panel`;
    wallPanel.position.set(startX, topSurfaceY, proShopFrontZ + 0.1);
    wallPanel.castShadow = true;
    wallPanel.receiveShadow = true;
    scene.add(wallPanel);
  };
  addProShopPanel("left", proShopStartX, proShopLeftPanelEnd, proShopLeftWindowX);
  addProShopPanel(
    "right",
    proShopRightPanelStart,
    proShopStartX + proShopWidth,
    proShopRightWindowX
  );
  addProShopCollider(
    proShopLeftPanelEnd - proShopStartX,
    proShopHeight,
    0.22,
    (proShopStartX + proShopLeftPanelEnd) / 2,
    topSurfaceY + proShopHeight / 2,
    proShopFrontZ + 0.1
  );
  addProShopCollider(
    proShopStartX + proShopWidth - proShopRightPanelStart,
    proShopHeight,
    0.22,
    (proShopRightPanelStart + proShopStartX + proShopWidth) / 2,
    topSurfaceY + proShopHeight / 2,
    proShopFrontZ + 0.1
  );
  const proShopDoorHeader = new THREE.Mesh(
    new THREE.BoxGeometry(proShopDoorWidth, proShopHeight - entranceHeight, 0.12),
    barTabletopMaterial
  );
  proShopDoorHeader.name = "solid pro-shop wall above entrance door";
  proShopDoorHeader.position.set(
    proShopDoorCenterX,
    topSurfaceY + entranceHeight + (proShopHeight - entranceHeight) / 2,
    proShopFrontZ + 0.1
  );
  proShopDoorHeader.castShadow = true;
  proShopDoorHeader.receiveShadow = true;
  scene.add(proShopDoorHeader);
  addProShopCollider(
    proShopDoorWidth,
    proShopHeight - entranceHeight,
    0.12,
    proShopDoorCenterX,
    topSurfaceY + entranceHeight + (proShopHeight - entranceHeight) / 2,
    proShopFrontZ + 0.1
  );
  for (const [name, x, width] of [
    ["left", proShopLeftWindowX, proShopWindowWidth],
    ["right", proShopRightWindowX, proShopWindowWidth],
  ]) {
    const windowPanel = new THREE.Mesh(
      new THREE.BoxGeometry(proShopCaseWidth, proShopCaseHeight, 0.045),
      proShopGlassMaterial
    );
    windowPanel.name = `${name} recessed pro-shop display case glass`;
    windowPanel.position.set(x, proShopCaseCenterY, proShopFrontZ - 0.055);
    windowPanel.castShadow = true;
    windowPanel.receiveShadow = true;
    scene.add(windowPanel);
    const caseBacking = new THREE.Mesh(
      new THREE.BoxGeometry(proShopCaseWidth + 0.08, proShopCaseHeight + 0.08, 0.12),
      barTabletopMaterial
    );
    caseBacking.name = `${name} walnut backing inside recessed pro-shop display case`;
    caseBacking.position.set(x, proShopCaseCenterY, proShopFrontZ + 0.66);
    caseBacking.castShadow = true;
    caseBacking.receiveShadow = true;
    scene.add(caseBacking);
    const caseEnclosureDepth = 0.72;
    const caseEnclosureCenterZ = proShopFrontZ + caseEnclosureDepth / 2;
    const caseEnclosurePieces = [
      [
        new THREE.BoxGeometry(proShopCaseWidth + 0.16, 0.1, caseEnclosureDepth),
        x,
        proShopCaseBottomY - 0.05,
        "bottom",
      ],
      [
        new THREE.BoxGeometry(proShopCaseWidth + 0.16, 0.1, caseEnclosureDepth),
        x,
        proShopCaseTopY - 0.05,
        "top",
      ],
      [
        new THREE.BoxGeometry(0.16, proShopCaseHeight, caseEnclosureDepth),
        x - proShopCaseWidth / 2,
        proShopCaseCenterY,
        "left side",
      ],
      [
        new THREE.BoxGeometry(0.16, proShopCaseHeight, caseEnclosureDepth),
        x + proShopCaseWidth / 2,
        proShopCaseCenterY,
        "right side",
      ],
    ];
    for (const [geometry, panelX, panelY, panelName] of caseEnclosurePieces) {
      const enclosurePanel = new THREE.Mesh(geometry, barTabletopMaterial);
      enclosurePanel.name = `${name} connected walnut display case ${panelName}`;
      enclosurePanel.position.set(panelX, panelY, caseEnclosureCenterZ);
      enclosurePanel.castShadow = true;
      enclosurePanel.receiveShadow = true;
      scene.add(enclosurePanel);
    }
    const caseFrameDepth = 0.14;
    const caseFramePieces = [
      [new THREE.BoxGeometry(proShopCaseWidth + 0.16, 0.1, caseFrameDepth), x, proShopCaseTopY + 0.04],
      [new THREE.BoxGeometry(proShopCaseWidth + 0.16, 0.1, caseFrameDepth), x, proShopCaseBottomY - 0.04],
      [new THREE.BoxGeometry(0.1, proShopCaseHeight + 0.16, caseFrameDepth), x - proShopCaseWidth / 2 - 0.04, proShopCaseCenterY],
      [new THREE.BoxGeometry(0.1, proShopCaseHeight + 0.16, caseFrameDepth), x + proShopCaseWidth / 2 + 0.04, proShopCaseCenterY],
    ];
    for (const [geometry, frameX, frameY] of caseFramePieces) {
      const caseFrame = new THREE.Mesh(geometry, proShopFrameMaterial);
      caseFrame.name = "dark walnut recessed display case frame";
      caseFrame.position.set(frameX, frameY, proShopFrontZ - 0.105);
      caseFrame.castShadow = true;
      scene.add(caseFrame);
    }
  }
  const proShopDoorHeight = entranceHeight;
  const proShopDoor = new THREE.Mesh(
    new THREE.BoxGeometry(proShopDoorWidth, proShopDoorHeight, 0.22),
    new THREE.MeshPhysicalMaterial({
      color: 0x6c9da1,
      roughness: 0.32,
      metalness: 0.08,
      transparent: true,
      opacity: 0.84,
      transmission: 0.04,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      side: THREE.DoubleSide,
    })
  );
  proShopDoor.name = "centered pro-shop glass entrance door";
  proShopDoor.position.set(
    proShopDoorCenterX,
    topSurfaceY + proShopDoorHeight / 2,
    proShopFrontZ + 0.1
  );
  proShopDoor.castShadow = true;
  scene.add(proShopDoor);
  addProShopCollider(
    proShopDoorWidth,
    proShopDoorHeight,
    0.22,
    proShopDoorCenterX,
    topSurfaceY + proShopDoorHeight / 2,
    proShopFrontZ + 0.1
  );
  const proShopDoorHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.48, 16),
    new THREE.MeshStandardMaterial({
      color: 0xb9c4c1,
      roughness: 0.2,
      metalness: 0.82,
    })
  );
  proShopDoorHandle.name = "pro-shop door handle";
  proShopDoorHandle.position.set(
    proShopDoorCenterX + 0.38,
    topSurfaceY + proShopDoorHeight / 2,
    proShopFrontZ - 0.09
  );
  proShopDoorHandle.castShadow = true;
  scene.add(proShopDoorHandle);
  for (const handleY of [-0.17, 0.17]) {
    const handleMount = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.07, 12),
      proShopDoorHandle.material
    );
    handleMount.rotation.x = Math.PI / 2;
    handleMount.position.set(
      proShopDoorCenterX + 0.38,
      topSurfaceY + proShopDoorHeight / 2 + handleY,
      proShopFrontZ - 0.1
    );
    handleMount.castShadow = true;
    scene.add(handleMount);
  }

  const proShopFrameHeight = proShopHeight + 0.12;
  const proShopFrameXs = [
    proShopStartX,
    proShopLeftPanelEnd,
    proShopRightPanelStart,
    proShopStartX + proShopWidth,
  ];
  for (const frameX of proShopFrameXs) {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, proShopFrameHeight, 0.12),
      proShopFrameMaterial
    );
    frame.position.set(frameX, topSurfaceY + proShopFrameHeight / 2, proShopFrontZ + 0.1);
    frame.castShadow = true;
    scene.add(frame);
  }
  const proShopTopFrame = new THREE.Mesh(
    new THREE.BoxGeometry(proShopWidth + 0.12, 0.1, 0.12),
    proShopFrameMaterial
  );
  proShopTopFrame.position.set(
    proShopCenterX,
    topSurfaceY + proShopHeight + 0.05,
    proShopFrontZ + 0.1
  );
  proShopTopFrame.castShadow = true;
  scene.add(proShopTopFrame);
  const proShopFrontSill = new THREE.Mesh(
    new THREE.BoxGeometry(proShopWidth + 0.12, 0.1, 0.12),
    proShopFrameMaterial
  );
  proShopFrontSill.position.set(
    proShopCenterX,
    topSurfaceY + 0.05,
    proShopFrontZ + 0.1
  );
  proShopFrontSill.castShadow = true;
  scene.add(proShopFrontSill);
  for (const cornerX of [proShopStartX, proShopStartX + proShopWidth]) {
    for (const cornerZ of [proShopFrontZ, proShopBackZ]) {
      const cornerPost = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, proShopHeight + 0.12, 0.18),
        proShopFrameMaterial
      );
      cornerPost.name = "connected pro-shop black frame corner";
      cornerPost.position.set(
        cornerX,
        topSurfaceY + (proShopHeight + 0.12) / 2,
        cornerZ
      );
      cornerPost.castShadow = true;
      cornerPost.receiveShadow = true;
      scene.add(cornerPost);
    }
  }

  const hoursCanvas = document.createElement("canvas");
  hoursCanvas.width = 512;
  hoursCanvas.height = 192;
  const hoursContext = hoursCanvas.getContext("2d");
  hoursContext.fillStyle = "#171313";
  hoursContext.fillRect(0, 0, hoursCanvas.width, hoursCanvas.height);
  hoursContext.strokeStyle = "#c18a55";
  hoursContext.lineWidth = 8;
  hoursContext.strokeRect(8, 8, hoursCanvas.width - 16, hoursCanvas.height - 16);
  hoursContext.fillStyle = "#fff0d0";
  hoursContext.textAlign = "center";
  hoursContext.textBaseline = "middle";
  hoursContext.font = "bold 34px sans-serif";
  hoursContext.fillText("HOURS", hoursCanvas.width / 2, 42);
  hoursContext.font = "21px sans-serif";
  hoursContext.fillText("MON–THU  4–10 PM", hoursCanvas.width / 2, 92);
  hoursContext.fillText("FRI–SUN  12–11 PM", hoursCanvas.width / 2, 136);
  const hoursTexture = new THREE.CanvasTexture(hoursCanvas);
  hoursTexture.colorSpace = THREE.SRGBColorSpace;
  const hoursSignBacking = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.48, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0x171313,
      roughness: 0.42,
      metalness: 0.28,
    })
  );
  hoursSignBacking.name = "small hours plaque backing on pro-shop door";
  hoursSignBacking.position.set(
    proShopDoorCenterX,
    topSurfaceY + proShopDoorHeight - 0.38,
    proShopFrontZ - 0.055
  );
  hoursSignBacking.castShadow = true;
  scene.add(hoursSignBacking);
  const hoursSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.37),
    new THREE.MeshBasicMaterial({
      map: hoursTexture,
      side: THREE.DoubleSide,
    })
  );
  hoursSign.name = "pro-shop hours of operation sign";
  hoursSign.rotation.y = Math.PI;
  hoursSign.position.set(
    proShopDoorCenterX,
    topSurfaceY + proShopDoorHeight - 0.38,
    proShopFrontZ - 0.09
  );
  scene.add(hoursSign);

  const ballShelfMaterial = new THREE.MeshStandardMaterial({
    color: 0x5b321f,
    roughness: 0.38,
    metalness: 0.04,
  });
  const ballColors = [0xd3453c, 0x263c8c, 0xe2b24d, 0x27969b, 0x242424];
  for (const shelfX of [proShopLeftWindowX, proShopRightWindowX]) {
    for (let shelfIndex = 0; shelfIndex < 2; shelfIndex += 1) {
      const shelfY = proShopCaseBottomY + 0.34 + shelfIndex * 0.72;
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(proShopCaseWidth - 0.18, 0.07, 0.58),
        ballShelfMaterial
      );
      shelf.name = "pro-shop bowling ball display shelf";
      shelf.position.set(shelfX, shelfY, proShopFrontZ + 0.31);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      scene.add(shelf);
      for (let ballIndex = 0; ballIndex < 3; ballIndex += 1) {
        const displayBall = new THREE.Mesh(
          new THREE.SphereGeometry(BALL_RADIUS_WORLD, 20, 14),
          new THREE.MeshPhysicalMaterial({
            color: ballColors[(shelfIndex + ballIndex) % ballColors.length],
            roughness: 0.2,
            clearcoat: 0.62,
            clearcoatRoughness: 0.12,
          })
        );
        displayBall.name = "pro-shop bowling ball display";
        displayBall.position.set(
          shelfX - 0.62 + ballIndex * 0.62,
          shelfY + 0.2,
          proShopFrontZ + 0.24
        );
        displayBall.castShadow = true;
        scene.add(displayBall);
      }
    }
  }

  for (const caseX of [proShopLeftWindowX, proShopRightWindowX]) {
    const caseLight = new THREE.PointLight(0xffc878, 0.62, 2.5, 2);
    caseLight.name = "warm recessed pro-shop case spotlight";
    caseLight.position.set(caseX, proShopCaseTopY - 0.14, proShopFrontZ - 0.22);
    scene.add(caseLight);
  }
  const proShopInteriorLight = new THREE.PointLight(0xffc878, 0.72, 6.5, 2);
  proShopInteriorLight.position.set(
    proShopCenterX,
    topSurfaceY + proShopHeight - 0.35,
    (proShopBackZ + proShopFrontZ) / 2
  );
  scene.add(proShopInteriorLight);
  const cubbyWarmLight = new THREE.PointLight(0xffb35f, 0.65, 3.2, 2);
  cubbyWarmLight.position.set(
    cubbyStartX + cubbyWidth / 2,
    cubbyBottomY + cubbyHeight + 0.35,
    cubbyZ - 0.28
  );
  scene.add(cubbyWarmLight);

  const neonCanvas = document.createElement("canvas");
  neonCanvas.width = 768;
  neonCanvas.height = 180;
  const neonContext = neonCanvas.getContext("2d");
  neonContext.clearRect(0, 0, neonCanvas.width, neonCanvas.height);
  neonContext.font = "bold italic 104px sans-serif";
  neonContext.textAlign = "center";
  neonContext.textBaseline = "middle";
  neonContext.shadowColor = "#159ba0";
  neonContext.shadowBlur = 24;
  neonContext.fillStyle = "#159ba0";
  neonContext.fillText("PRO-SHOP", neonCanvas.width / 2, neonCanvas.height / 2);
  neonContext.shadowBlur = 5;
  neonContext.fillStyle = "#f4e3bb";
  neonContext.fillText("PRO-SHOP", neonCanvas.width / 2, neonCanvas.height / 2);
  const neonTexture = new THREE.CanvasTexture(neonCanvas);
  neonTexture.colorSpace = THREE.SRGBColorSpace;
  const neonSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 0.68),
    new THREE.MeshBasicMaterial({
      map: neonTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  neonSign.name = "PRO-SHOP neon sign above glass door";
  neonSign.rotation.y = Math.PI;
  neonSign.position.set(
    proShopDoorCenterX,
    topSurfaceY + proShopHeight + 0.42,
    proShopFrontZ - 0.14
  );
  scene.add(neonSign);
  const neonLight = new THREE.PointLight(0x159ba0, 0.55, 3.4, 2);
  neonLight.position.set(
    proShopDoorCenterX,
    topSurfaceY + proShopHeight + 0.38,
    proShopFrontZ - 0.3
  );
  scene.add(neonLight);

  // Men's and women's restrooms occupy the open span immediately right of the
  // pro shop, sharing the same back-wall alignment and enclosed room depth.
  const restroomStartX = proShopStartX + proShopWidth;
  // Lane 20 is the third lane beyond the pro-shop boundary. Include the
  // gutter spacing so the restroom wall aligns with that lane's right gutter.
  const restroomEndX =
    restroomStartX + 3 * LANE_WIDTH + 4 * GUTTER_WIDTH_WORLD + 2 * carpetTileWorldSize;
  const restroomWidth = restroomEndX - restroomStartX;
  const restroomDepth = proShopDepth;
  const restroomFrontZ = proShopFrontZ;
  const restroomDoorWidth = 1.2;
  const restroomDoorHeight = 3.0;
  const restroomRoomWidth = restroomWidth / 2;
  const restroomWallMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a2118,
    roughness: 0.56,
    metalness: 0.04,
  });
  const restroomTrimMaterial = new THREE.MeshStandardMaterial({
    color: 0x6a3a25,
    roughness: 0.4,
    metalness: 0.04,
  });
  const restroomDoorMaterial = new THREE.MeshStandardMaterial({
    color: 0x326f73,
    roughness: 0.34,
    metalness: 0.08,
  });
  const restroomFloor = new THREE.Mesh(
    new THREE.BoxGeometry(restroomWidth, 0.04, restroomDepth),
    spectatorWalnutFloorMaterial
  );
  restroomFloor.name = "restroom floor extension beside pro shop";
  restroomFloor.position.set(
    (restroomStartX + restroomEndX) / 2,
    topSurfaceY - 0.02,
    (restroomFrontZ + wallZ) / 2
  );
  restroomFloor.receiveShadow = true;
  scene.add(restroomFloor);
  const addRestroomSolid = (name, width, height, depth, x, y, z, material) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      material
    );
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    addProShopCollider(width, height, depth, x, y, z);
    return mesh;
  };
  const restroomCenterY = topSurfaceY + proShopHeight / 2;
  addRestroomSolid(
    "restroom connected back wall",
    restroomWidth,
    proShopHeight,
    0.12,
    (restroomStartX + restroomEndX) / 2,
    restroomCenterY,
    wallZ + 0.06,
    restroomWallMaterial
  );
  addRestroomSolid(
    "restroom outer left wall",
    0.12,
    proShopHeight,
    restroomDepth,
    restroomStartX,
    restroomCenterY,
    (restroomFrontZ + wallZ) / 2,
    restroomWallMaterial
  );
  addRestroomSolid(
    "restroom wall beside pro shop",
    0.12,
    proShopHeight,
    restroomDepth,
    restroomEndX,
    restroomCenterY,
    (restroomFrontZ + wallZ) / 2,
    restroomWallMaterial
  );
  addRestroomSolid(
    "restroom center divider",
    0.12,
    proShopHeight,
    restroomDepth,
    restroomStartX + restroomRoomWidth,
    restroomCenterY,
    (restroomFrontZ + wallZ) / 2,
    restroomWallMaterial
  );
  const restroomDoorXs = [
    restroomStartX + restroomRoomWidth / 2,
    restroomStartX + restroomRoomWidth + restroomRoomWidth / 2,
  ];
  for (const [roomIndex, doorX] of restroomDoorXs.entries()) {
    const roomStartX = roomIndex === 0 ? restroomStartX : restroomStartX + restroomRoomWidth;
    const roomEndX = roomIndex === 0 ? restroomStartX + restroomRoomWidth : restroomEndX;
    const doorLeft = doorX - restroomDoorWidth / 2;
    const doorRight = doorX + restroomDoorWidth / 2;
    const frontWallPieces = [
      [roomStartX, doorLeft],
      [doorRight, roomEndX],
    ];
    for (const [pieceStartX, pieceEndX] of frontWallPieces) {
      if (pieceEndX - pieceStartX <= 0.04) continue;
      addRestroomSolid(
        "restroom solid front wall section",
        pieceEndX - pieceStartX,
        proShopHeight,
        0.12,
        (pieceStartX + pieceEndX) / 2,
        restroomCenterY,
        restroomFrontZ + 0.06,
        restroomWallMaterial
      );
    }
    addRestroomSolid(
      "restroom wall above door and neon sign",
      restroomDoorWidth,
      proShopHeight - restroomDoorHeight,
      0.12,
      doorX,
      topSurfaceY + restroomDoorHeight + (proShopHeight - restroomDoorHeight) / 2,
      restroomFrontZ + 0.06,
      restroomWallMaterial
    );
    addRestroomSolid(
      "closed restroom door",
      restroomDoorWidth,
      restroomDoorHeight,
      0.12,
      doorX,
      topSurfaceY + restroomDoorHeight / 2,
      restroomFrontZ + 0.06,
      restroomDoorMaterial
    );
    const doorHandle = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xc18a55, roughness: 0.25, metalness: 0.4 })
    );
    doorHandle.name = "restroom brass door handle";
    doorHandle.position.set(doorX + 0.27, topSurfaceY + restroomDoorHeight / 2, restroomFrontZ - 0.02);
    doorHandle.castShadow = true;
    scene.add(doorHandle);
  }
  const restroomSignCanvas = document.createElement("canvas");
  restroomSignCanvas.width = 512;
  restroomSignCanvas.height = 160;
  const restroomSignContext = restroomSignCanvas.getContext("2d");
  restroomSignContext.fillStyle = "#171313";
  restroomSignContext.fillRect(0, 0, restroomSignCanvas.width, restroomSignCanvas.height);
  restroomSignContext.strokeStyle = "#c18a55";
  restroomSignContext.lineWidth = 8;
  restroomSignContext.strokeRect(8, 8, restroomSignCanvas.width - 16, restroomSignCanvas.height - 16);
  restroomSignContext.textAlign = "center";
  restroomSignContext.textBaseline = "middle";
  restroomSignContext.font = "bold 44px sans-serif";
  const restroomSignTexture = new THREE.CanvasTexture(restroomSignCanvas);
  restroomSignTexture.colorSpace = THREE.SRGBColorSpace;
  for (const [label, doorX] of [["MEN", restroomDoorXs[0]], ["WOMEN", restroomDoorXs[1]]]) {
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 512;
    signCanvas.height = 160;
    const signContext = signCanvas.getContext("2d");
    signContext.fillStyle = "#171313";
    signContext.fillRect(0, 0, signCanvas.width, signCanvas.height);
    signContext.strokeStyle = "#c18a55";
    signContext.lineWidth = 8;
    signContext.strokeRect(8, 8, signCanvas.width - 16, signCanvas.height - 16);
    signContext.textAlign = "center";
    signContext.textBaseline = "middle";
    signContext.font = "bold 60px sans-serif";
    signContext.shadowColor = "#20aeb0";
    signContext.shadowBlur = 22;
    signContext.fillStyle = "#20aeb0";
    signContext.fillText(label, signCanvas.width / 2, signCanvas.height / 2);
    signContext.shadowBlur = 5;
    signContext.fillStyle = "#fff0c8";
    signContext.fillText(label, signCanvas.width / 2, signCanvas.height / 2);
    const signTexture = new THREE.CanvasTexture(signCanvas);
    signTexture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(label === "WOMEN" ? 1.18 : 0.98, 0.4),
      new THREE.MeshBasicMaterial({
        map: signTexture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    sign.name = `${label.toLowerCase()} restroom sign`;
    sign.rotation.y = Math.PI;
    sign.position.set(doorX, topSurfaceY + restroomDoorHeight + 0.25, restroomFrontZ - 0.075);
    scene.add(sign);
    const signGlow = new THREE.PointLight(0x20aeb0, 0.28, 1.8, 2);
    signGlow.name = `${label.toLowerCase()} restroom neon glow`;
    signGlow.position.set(doorX, topSurfaceY + restroomDoorHeight + 0.25, restroomFrontZ - 0.14);
    scene.add(signGlow);
  }
  const restroomLight = new THREE.PointLight(0xffc878, 0.8, 6, 2);
  restroomLight.position.set(
    (restroomStartX + restroomEndX) / 2,
    topSurfaceY + proShopHeight - 0.35,
    (restroomFrontZ + wallZ) / 2
  );
  scene.add(restroomLight);
  const restroomCeiling = new THREE.Mesh(
    new THREE.BoxGeometry(restroomWidth + 0.24, 0.14, restroomDepth + 0.24),
    restroomWallMaterial
  );
  restroomCeiling.name = "continuous restroom roof connecting side walls";
  restroomCeiling.position.set(
    (restroomStartX + restroomEndX) / 2,
    topSurfaceY + proShopHeight + 0.07,
    (restroomFrontZ + wallZ) / 2
  );
  restroomCeiling.castShadow = true;
  restroomCeiling.receiveShadow = true;
  scene.add(restroomCeiling);
  for (const [capName, capX] of [
    ["left", restroomStartX],
    ["right", restroomEndX],
  ]) {
    const sideWallCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, proShopHeight + 0.12, restroomDepth + 0.12),
      restroomTrimMaterial
    );
    sideWallCap.name = `${capName} restroom side wall connecting cap`;
    sideWallCap.position.set(
      capX,
      topSurfaceY + (proShopHeight + 0.12) / 2,
      (restroomFrontZ + wallZ) / 2
    );
    sideWallCap.castShadow = true;
    sideWallCap.receiveShadow = true;
    scene.add(sideWallCap);
  }
  for (const [edgeName, edgeZ] of [["front", restroomFrontZ], ["back", wallZ]]) {
    const roofBeam = new THREE.Mesh(
      new THREE.BoxGeometry(restroomWidth + 0.3, 0.12, 0.16),
      restroomTrimMaterial
    );
    roofBeam.name = `${edgeName} restroom roof connecting beam`;
    roofBeam.position.set(
      (restroomStartX + restroomEndX) / 2,
      topSurfaceY + proShopHeight + 0.02,
      edgeZ
    );
    roofBeam.castShadow = true;
    scene.add(roofBeam);
  }
  const restroomFrontTrimMaterial = new THREE.MeshStandardMaterial({
    color: 0x24140f,
    roughness: 0.34,
    metalness: 0.14,
  });
  for (const [trimName, trimY, trimHeight] of [
    ["base", topSurfaceY + 0.08, 0.16],
    ["upper", topSurfaceY + proShopHeight - 0.08, 0.16],
  ]) {
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(restroomWidth + 0.18, trimHeight, 0.18),
      restroomFrontTrimMaterial
    );
    trim.name = `restroom front ${trimName} walnut trim`;
    trim.position.set(
      (restroomStartX + restroomEndX) / 2,
      trimY,
      restroomFrontZ - 0.03
    );
    trim.castShadow = true;
    scene.add(trim);
  }
  const restroomAccentMaterial = new THREE.MeshStandardMaterial({
    color: 0x1d777b,
    roughness: 0.42,
    metalness: 0.08,
  });
  for (const [roomIndex, doorX] of restroomDoorXs.entries()) {
    for (const [frameX, frameY, frameWidth, frameHeight] of [
      [doorX - restroomDoorWidth / 2 - 0.06, topSurfaceY + restroomDoorHeight / 2, 0.1, restroomDoorHeight + 0.16],
      [doorX + restroomDoorWidth / 2 + 0.06, topSurfaceY + restroomDoorHeight / 2, 0.1, restroomDoorHeight + 0.16],
      [doorX, topSurfaceY + restroomDoorHeight + 0.06, restroomDoorWidth + 0.22, 0.1],
    ]) {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(frameWidth, frameHeight, 0.16),
        restroomTrimMaterial
      );
      frame.name = "walnut restroom door trim";
      frame.position.set(frameX, frameY, restroomFrontZ - 0.03);
      frame.castShadow = true;
      scene.add(frame);
    }
    const roomStartX = roomIndex === 0 ? restroomStartX : restroomStartX + restroomRoomWidth;
    const roomEndX = roomIndex === 0 ? restroomStartX + restroomRoomWidth : restroomEndX;
    const doorLeft = doorX - restroomDoorWidth / 2;
    const doorRight = doorX + restroomDoorWidth / 2;
    for (const [panelStartX, panelEndX] of [[roomStartX, doorLeft], [doorRight, roomEndX]]) {
      const panelWidth = panelEndX - panelStartX;
      if (panelWidth <= 0.12) continue;
      const accentPanel = new THREE.Mesh(
        new THREE.BoxGeometry(panelWidth - 0.06, 0.07, 0.035),
        restroomAccentMaterial
      );
      accentPanel.name = "segmented deep teal restroom wall accent";
      accentPanel.position.set(
        (panelStartX + panelEndX) / 2,
        topSurfaceY + 1.08,
        restroomFrontZ - 0.012
      );
      accentPanel.castShadow = true;
      scene.add(accentPanel);
      const slatCount = Math.max(1, Math.floor(panelWidth / 0.42));
      for (let slatIndex = 0; slatIndex < slatCount; slatIndex += 1) {
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.035, 0.92, 0.04),
          restroomTrimMaterial
        );
        slat.name = "vertical walnut restroom wall slat";
        slat.position.set(
          panelStartX + 0.16 + slatIndex * 0.42,
          topSurfaceY + 1.58,
          restroomFrontZ - 0.015
        );
        slat.castShadow = true;
        scene.add(slat);
      }
    }
  }
  for (const lightX of [restroomStartX + 0.42, restroomEndX - 0.42]) {
    const restroomSconce = new THREE.PointLight(0xffb96d, 0.32, 2.8, 2);
    restroomSconce.name = "warm restroom wall sconce";
    restroomSconce.position.set(lightX, topSurfaceY + 2.18, restroomFrontZ - 0.28);
    scene.add(restroomSconce);
  }

  const retroWalnutWallMaterial = new THREE.MeshStandardMaterial({
    color: 0x5a3422,
    map: spectatorWalnutTexture,
    roughness: 0.48,
    metalness: 0.04,
  });
  const retroTealWallMaterial = new THREE.MeshStandardMaterial({
    color: 0x315d62,
    roughness: 0.68,
    metalness: 0.01,
  });
  const retroWallTrimMaterial = new THREE.MeshStandardMaterial({
    color: 0x6a3a25,
    roughness: 0.38,
    metalness: 0.08,
  });
  const addRetroWallTreatment = (name, startX, endX, frontZ, openings = []) => {
    const boundaries = [startX, ...openings.flatMap(([openStart, openEnd]) => [openStart, openEnd]), endX]
      .filter((boundary) => boundary >= startX && boundary <= endX)
      .sort((left, right) => left - right);
    for (let boundaryIndex = 0; boundaryIndex < boundaries.length - 1; boundaryIndex += 2) {
      const segmentStartX = boundaries[boundaryIndex];
      const segmentEndX = boundaries[boundaryIndex + 1];
      const segmentWidth = segmentEndX - segmentStartX;
      if (segmentWidth <= 0.08) continue;
      const segmentCenterX = (segmentStartX + segmentEndX) / 2;
      const lowerWall = new THREE.Mesh(
        new THREE.BoxGeometry(segmentWidth, 3 * WORLD_UNITS_PER_FOOT, 0.035),
        retroWalnutWallMaterial
      );
      lowerWall.name = `${name} walnut wainscoting`;
      lowerWall.position.set(segmentCenterX, topSurfaceY + 1.5 * WORLD_UNITS_PER_FOOT, frontZ - 0.025);
      lowerWall.castShadow = true;
      scene.add(lowerWall);
      const upperWall = new THREE.Mesh(
        new THREE.BoxGeometry(segmentWidth, wallHeight - 3 * WORLD_UNITS_PER_FOOT, 0.035),
        retroTealWallMaterial
      );
      upperWall.name = `${name} muted teal wall finish`;
      upperWall.position.set(
        segmentCenterX,
        topSurfaceY + 3 * WORLD_UNITS_PER_FOOT + (wallHeight - 3 * WORLD_UNITS_PER_FOOT) / 2,
        frontZ - 0.025
      );
      upperWall.receiveShadow = true;
      scene.add(upperWall);
      for (const [stripeName, stripeY, stripeMaterial] of [
        ["coral", topSurfaceY + 2.16, spectatorCoralMaterial],
        ["cream", topSurfaceY + 2.32, spectatorCreamMaterial],
      ]) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(segmentWidth, 0.07, 0.045),
          stripeMaterial
        );
        stripe.name = `${name} ${stripeName} horizontal accent stripe`;
        stripe.position.set(segmentCenterX, stripeY, frontZ - 0.09);
        stripe.castShadow = true;
        scene.add(stripe);
      }
      const divider = new THREE.Mesh(
        new THREE.BoxGeometry(segmentWidth, 0.08, 0.05),
        retroWallTrimMaterial
      );
      divider.name = `${name} decorative walnut wainscot trim`;
      divider.position.set(segmentCenterX, topSurfaceY + 3 * WORLD_UNITS_PER_FOOT, frontZ - 0.05);
      divider.castShadow = true;
      scene.add(divider);
      for (let divisionX = segmentStartX + 0.48; divisionX < segmentEndX - 0.12; divisionX += 1.1) {
        const verticalDivision = new THREE.Mesh(
          new THREE.BoxGeometry(0.035, 3 * WORLD_UNITS_PER_FOOT - 0.08, 0.045),
          retroWallTrimMaterial
        );
        verticalDivision.name = `${name} vertical walnut panel division`;
        verticalDivision.position.set(divisionX, topSurfaceY + 1.5 * WORLD_UNITS_PER_FOOT, frontZ - 0.05);
        verticalDivision.castShadow = true;
        scene.add(verticalDivision);
      }
      const brassDetail = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(0.55, segmentWidth - 0.1), 0.025, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xc18a55, roughness: 0.28, metalness: 0.46 })
      );
      brassDetail.name = `${name} brass wall detail`;
      brassDetail.position.set(segmentCenterX, topSurfaceY + 2.34, frontZ - 0.055);
      scene.add(brassDetail);
    }
  };
  addRetroWallTreatment(
    "pro-shop front",
    proShopStartX,
    proShopStartX + proShopWidth,
    proShopFrontZ,
    [
      [proShopDoorCenterX - proShopDoorWidth / 2, proShopDoorCenterX + proShopDoorWidth / 2],
      [proShopLeftWindowX - proShopCaseWidth / 2, proShopLeftWindowX + proShopCaseWidth / 2],
      [proShopRightWindowX - proShopCaseWidth / 2, proShopRightWindowX + proShopCaseWidth / 2],
    ]
  );
  addRetroWallTreatment(
    "restroom front",
    restroomStartX,
    restroomEndX,
    restroomFrontZ,
    restroomDoorXs.map((doorX) => [doorX - restroomDoorWidth / 2, doorX + restroomDoorWidth / 2])
  );
  const addRaisedWoodAccents = (name, startX, endX, frontZ, openings = []) => {
    const boundaries = [startX, ...openings.flatMap(([openStart, openEnd]) => [openStart, openEnd]), endX]
      .filter((boundary) => boundary >= startX && boundary <= endX)
      .sort((left, right) => left - right);
    for (let boundaryIndex = 0; boundaryIndex < boundaries.length - 1; boundaryIndex += 2) {
      const segmentStartX = boundaries[boundaryIndex];
      const segmentEndX = boundaries[boundaryIndex + 1];
      for (let panelX = segmentStartX + 0.8; panelX < segmentEndX - 0.2; panelX += 2.4) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, wallHeight - 0.24, 0.08),
          retroWalnutWallMaterial
        );
        panel.name = `${name} raised walnut vertical accent panel`;
        panel.position.set(panelX, topSurfaceY + (wallHeight - 0.24) / 2, frontZ - 0.065);
        panel.castShadow = true;
        panel.receiveShadow = true;
        scene.add(panel);
        const panelCap = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.045, 0.1),
          retroWallTrimMaterial
        );
        panelCap.name = `${name} raised accent cap`;
        panelCap.position.set(panelX, topSurfaceY + wallHeight - 0.14, frontZ - 0.07);
        panelCap.castShadow = true;
        scene.add(panelCap);
        const insetFrame = new THREE.Mesh(
          new THREE.BoxGeometry(0.82, 0.72, 0.045),
          retroWallTrimMaterial
        );
        insetFrame.name = `${name} lower wainscot inset frame`;
        insetFrame.position.set(panelX, topSurfaceY + 0.72, frontZ - 0.075);
        insetFrame.castShadow = true;
        scene.add(insetFrame);
        const insetPanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.58, 0.05),
          spectatorCreamMaterial
        );
        insetPanel.name = `${name} lower wainscot inset panel`;
        insetPanel.position.set(panelX, topSurfaceY + 0.72, frontZ - 0.09);
        insetPanel.receiveShadow = true;
        scene.add(insetPanel);
      }
    }
  };
  const addCrownMolding = (name, startX, endX, frontZ) => {
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(endX - startX, 0.14, 0.18),
      retroWalnutWallMaterial
    );
    crown.name = `${name} walnut crown molding`;
    crown.position.set((startX + endX) / 2, topSurfaceY + wallHeight - 0.07, frontZ - 0.055);
    crown.castShadow = true;
    scene.add(crown);
  };
  const addWallSconce = (name, x, y, z) => {
    const sconceBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.42, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x8c6237, roughness: 0.28, metalness: 0.55 })
    );
    sconceBack.name = `${name} brass wall sconce backing`;
    sconceBack.position.set(x, y, z);
    sconceBack.castShadow = true;
    scene.add(sconceBack);
    const sconceGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd28a })
    );
    sconceGlow.name = `${name} warm sconce lamp`;
    sconceGlow.position.set(x, y, z - 0.06);
    scene.add(sconceGlow);
    const sconceLight = new THREE.PointLight(0xffbd72, 0.48, 4.0, 2);
    sconceLight.name = `${name} warm sconce light`;
    sconceLight.position.set(x, y, z - 0.18);
    scene.add(sconceLight);
  };
  const addTealOpeningHeader = (name, x, width, openingTopY, frontZ) => {
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(width, topSurfaceY + wallHeight - openingTopY, 0.035),
      retroTealWallMaterial
    );
    header.name = `${name} teal wall above opening`;
    header.position.set(
      x,
      (openingTopY + topSurfaceY + wallHeight) / 2,
      frontZ - 0.025
    );
    header.receiveShadow = true;
    scene.add(header);
  };
  for (const windowX of [proShopLeftWindowX, proShopRightWindowX]) {
    addTealOpeningHeader("pro-shop display", windowX, proShopCaseWidth, proShopCaseTopY, proShopFrontZ);
  }
  addTealOpeningHeader("pro-shop entrance", proShopDoorCenterX, proShopDoorWidth, topSurfaceY + proShopDoorHeight, proShopFrontZ);
  for (const doorX of restroomDoorXs) {
    addTealOpeningHeader("restroom entrance", doorX, restroomDoorWidth, topSurfaceY + restroomDoorHeight, restroomFrontZ);
  }
  addCrownMolding("pro-shop front", proShopStartX, proShopStartX + proShopWidth, proShopFrontZ);
  addCrownMolding("restroom front", restroomStartX, restroomEndX, restroomFrontZ);
  for (const doorX of [proShopDoorCenterX, ...restroomDoorXs]) {
    const doorIsProShop = doorX === proShopDoorCenterX;
    const doorWidth = doorIsProShop ? proShopDoorWidth : restroomDoorWidth;
    const doorHeight = doorIsProShop ? proShopDoorHeight : restroomDoorHeight;
    const doorFrontZ = doorIsProShop ? proShopFrontZ : restroomFrontZ;
    for (const [frameX, frameY, frameWidth, frameHeight] of [
      [doorX - doorWidth / 2 - 0.07, topSurfaceY + doorHeight / 2, 0.12, doorHeight + 0.18],
      [doorX + doorWidth / 2 + 0.07, topSurfaceY + doorHeight / 2, 0.12, doorHeight + 0.18],
      [doorX, topSurfaceY + doorHeight + 0.07, doorWidth + 0.26, 0.12],
    ]) {
      const doorTrim = new THREE.Mesh(
        new THREE.BoxGeometry(frameWidth, frameHeight, 0.1),
        retroWalnutWallMaterial
      );
      doorTrim.name = "continuous walnut doorway surround";
      doorTrim.position.set(frameX, frameY, doorFrontZ - 0.08);
      doorTrim.castShadow = true;
      scene.add(doorTrim);
    }
  }
  addWallSconce("restroom center", (restroomStartX + restroomEndX) / 2, topSurfaceY + 2.55, restroomFrontZ - 0.1);
  for (const windowX of [proShopLeftWindowX, proShopRightWindowX]) {
    const lowerCaseWall = new THREE.Mesh(
      new THREE.BoxGeometry(proShopCaseWidth, proShopCaseBottomY - topSurfaceY, 0.035),
      retroWalnutWallMaterial
    );
    lowerCaseWall.name = "walnut wainscoting beneath pro-shop ball display window";
    lowerCaseWall.position.set(
      windowX,
      topSurfaceY + (proShopCaseBottomY - topSurfaceY) / 2,
      proShopFrontZ - 0.025
    );
    lowerCaseWall.castShadow = true;
    lowerCaseWall.receiveShadow = true;
    scene.add(lowerCaseWall);
    const lowerCaseTrim = new THREE.Mesh(
      new THREE.BoxGeometry(proShopCaseWidth + 0.12, 0.07, 0.05),
      retroWallTrimMaterial
    );
    lowerCaseTrim.name = "walnut trim beneath pro-shop ball display window";
    lowerCaseTrim.position.set(windowX, proShopCaseBottomY - 0.03, proShopFrontZ - 0.05);
    lowerCaseTrim.castShadow = true;
    scene.add(lowerCaseTrim);
  }
  const artworkCanvas = document.createElement("canvas");
  artworkCanvas.width = 320;
  artworkCanvas.height = 240;
  const artworkContext = artworkCanvas.getContext("2d");
  artworkContext.fillStyle = "#efe0bd";
  artworkContext.fillRect(0, 0, artworkCanvas.width, artworkCanvas.height);
  artworkContext.fillStyle = "#315d62";
  artworkContext.fillRect(0, 145, artworkCanvas.width, 95);
  artworkContext.fillStyle = "#c9574c";
  artworkContext.beginPath();
  artworkContext.arc(160, 112, 36, 0, Math.PI * 2);
  artworkContext.fill();
  artworkContext.fillStyle = "#f8e7bf";
  artworkContext.fillRect(75, 175, 170, 9);
  const artworkTexture = new THREE.CanvasTexture(artworkCanvas);
  artworkTexture.colorSpace = THREE.SRGBColorSpace;
  for (const [artIndex, artX] of [].entries()) {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.78, 0.08),
      retroWalnutWallMaterial
    );
    frame.name = "framed vintage bowling wall art walnut frame";
    frame.position.set(artX, topSurfaceY + 3.02, restroomFrontZ - 0.075);
    frame.castShadow = true;
    scene.add(frame);
    const artMat = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.68),
      new THREE.MeshBasicMaterial({ color: 0xf0e2c4, side: THREE.DoubleSide })
    );
    artMat.name = "cream mat around vintage bowling wall art";
    artMat.rotation.y = Math.PI;
    artMat.position.set(artX, topSurfaceY + 3.02, restroomFrontZ - 0.115);
    scene.add(artMat);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 0.58),
      new THREE.MeshStandardMaterial({ map: artworkTexture, roughness: 0.7 })
    );
    art.name = `vintage bowling wall illustration ${artIndex + 1}`;
    art.rotation.y = Math.PI;
    art.position.set(artX, topSurfaceY + 3.02, restroomFrontZ - 0.125);
    scene.add(art);
  }

  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(maxX - minX, 0.52, 0.16),
    barTabletopMaterial
  );
  wainscot.name = "dark wood lounge wall wainscot";
  wainscot.position.set((minX + maxX) / 2, topSurfaceY + 0.26, wallZ - 0.03);
  wainscot.castShadow = true;
  wainscot.receiveShadow = true;
  scene.add(wainscot);

  const wallTrim = new THREE.Mesh(
    new THREE.BoxGeometry(maxX - minX, 0.07, 0.18),
    barTabletopMaterial
  );
  wallTrim.position.set((minX + maxX) / 2, topSurfaceY + 0.55, wallZ - 0.04);
  wallTrim.castShadow = true;
  scene.add(wallTrim);

  const stripeWidth = maxX - minX;
  for (const stripe of [
    { y: topSurfaceY + 2.16, material: spectatorCreamMaterial },
    { y: topSurfaceY + 2.32, material: spectatorCoralMaterial },
  ]) {
    for (const [stripeStartX, stripeEndX] of [
      [minX, entranceCenterX - entranceWidth / 2],
      [entranceCenterX + entranceWidth / 2, maxX],
    ]) {
      const segmentWidth = stripeEndX - stripeStartX;
      if (segmentWidth <= 0.05) continue;
      const accentStripe = new THREE.Mesh(
        new THREE.BoxGeometry(segmentWidth, 0.075, 0.025),
        stripe.material
      );
      accentStripe.position.set(
        (stripeStartX + stripeEndX) / 2,
        stripe.y,
        wallZ - 0.14
      );
      accentStripe.receiveShadow = true;
      scene.add(accentStripe);
    }
  }

  const panelDivisionCount = Math.max(4, Math.floor(stripeWidth / 1.5));
  const panelDivisionSpacing = stripeWidth / panelDivisionCount;
  for (let divisionIndex = 1; divisionIndex < panelDivisionCount; divisionIndex += 1) {
    const panelDivision = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.43, 0.025),
      railingMaterial
    );
    panelDivision.position.set(
      minX + divisionIndex * panelDivisionSpacing,
      topSurfaceY + 0.29,
      wallZ - 0.12
    );
    panelDivision.castShadow = true;
    scene.add(panelDivision);
  }

  const pinLightGeometry = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.06, 0),
      new THREE.Vector2(0.1, 0.08),
      new THREE.Vector2(0.12, 0.28),
      new THREE.Vector2(0.1, 0.48),
      new THREE.Vector2(0.07, 0.63),
      new THREE.Vector2(0.08, 0.76),
      new THREE.Vector2(0.11, 0.86),
      new THREE.Vector2(0.08, 0.98),
      new THREE.Vector2(0, 1.04),
    ],
    12
  );
  const pinLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xffefd0,
    emissive: 0xffa94f,
    emissiveIntensity: 0.28,
    roughness: 0.42,
    metalness: 0.02,
  });
  const pinStripeMaterial = new THREE.MeshStandardMaterial({
    color: 0xc95a4c,
    emissive: 0x3d100a,
    emissiveIntensity: 0.12,
    roughness: 0.5,
  });
  const lightCount = Math.max(4, Math.min(8, Math.floor(stripeWidth / 3.5)));
  const lightSpacing = stripeWidth / lightCount;
  for (let lightIndex = 0; lightIndex < lightCount; lightIndex += 1) {
    const lightX = minX + lightSpacing * (lightIndex + 0.5);
    const mountingPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.4, 0.05),
      barTabletopMaterial
    );
    mountingPlate.position.set(lightX, topSurfaceY + 2.42, wallZ - 0.095);
    mountingPlate.castShadow = true;
    scene.add(mountingPlate);

    const pinLight = new THREE.Mesh(pinLightGeometry, pinLightMaterial);
    pinLight.position.set(lightX, topSurfaceY + 1.72, wallZ - 0.14);
    pinLight.castShadow = true;
    scene.add(pinLight);

    for (const stripeY of [1.77, 1.93]) {
      const pinStripe = new THREE.Mesh(
        new THREE.TorusGeometry(0.092, 0.013, 6, 12),
        pinStripeMaterial
      );
      pinStripe.rotation.x = Math.PI / 2;
      pinStripe.position.set(lightX, topSurfaceY + stripeY, wallZ - 0.145);
      scene.add(pinStripe);
    }

    const pinLightSource = new THREE.PointLight(0xffbd70, 0.28, 3.2, 2);
    pinLightSource.position.set(lightX, topSurfaceY + 2.45, wallZ - 0.3);
    scene.add(pinLightSource);
  }
  const shellVisualLanePairGap =
    SECOND_LANE_CENTER_X - LANE_WIDTH - GUTTER_WIDTH_WORLD;
  const shellVisualLanePairStartX =
    SECOND_LANE_CENTER_X * 2 - shellVisualLanePairGap + GUTTER_WIDTH_WORLD;
  const shellLane20PairStartX = shellVisualLanePairStartX * 9;
  const laneOneLeftGutterX = -LANE_WIDTH / 2 - GUTTER_WIDTH_WORLD;
  const laneTwentyRightGutterX =
    shellLane20PairStartX +
    SECOND_LANE_CENTER_X +
    LANE_WIDTH / 2 +
    GUTTER_WIDTH_WORLD;
  const sideWalkwayWidth = 1.5;
  const buildingLeftX = laneOneLeftGutterX - sideWalkwayWidth;
  const buildingRightX =
    laneTwentyRightGutterX + sideWalkwayWidth;
  const buildingWidth = buildingRightX - buildingLeftX;
  const buildingCenterX = (buildingLeftX + buildingRightX) / 2;
  const buildingFloorFrontZ = floor.position.z - floor.geometry.parameters.depth / 2;
  const buildingBackZ = wallZ;
  const buildingDepth = buildingBackZ - buildingFloorFrontZ;
  const buildingCenterZ = (buildingFloorFrontZ + buildingBackZ) / 2;
  const buildingWallThickness = 0.2;
  const buildingWallMaterial = new THREE.MeshStandardMaterial({
    color: 0x26343a,
    roughness: 0.66,
    metalness: 0.03,
  });
  const addBuildingShellPart = (name, width, height, depth, x, y, z) => {
    const requestedTopY = y + height / 2;
    const adjustedHeight = Math.max(0.05, requestedTopY - LANE_SURFACE_Y);
    const adjustedCenterY = LANE_SURFACE_Y + adjustedHeight / 2;
    const wallPart = new THREE.Mesh(
      new THREE.BoxGeometry(width, adjustedHeight, depth),
      buildingWallMaterial
    );
    wallPart.name = name;
    wallPart.position.set(x, adjustedCenterY, z);
    wallPart.castShadow = true;
    wallPart.receiveShadow = true;
    scene.add(wallPart);
    addProShopCollider(width, adjustedHeight, depth, x, adjustedCenterY, z);
  };
  const buildingWallCenterY = topSurfaceY + wallHeight / 2;
  addBuildingShellPart(
    "full building left perimeter wall",
    buildingWallThickness,
    wallHeight,
    buildingDepth + buildingWallThickness,
    buildingLeftX,
    buildingWallCenterY,
    buildingCenterZ
  );
  addBuildingShellPart(
    "full building right perimeter wall",
    buildingWallThickness,
    wallHeight,
    buildingDepth + buildingWallThickness,
    buildingRightX,
    buildingWallCenterY,
    buildingCenterZ
  );
  const sideDoorWidth = sideWalkwayWidth - 0.18;
  const sideDoorHeight = entranceHeight;
  const sideDoorBaseY = LANE_SURFACE_Y;
  const sideDoorZ = overheadRectangle.position.z + 0.08;
  const walkwayStartZ = sideDoorZ;
  const walkwayEndZ = APPROACH_END_Z;
  const walkwayDepth = walkwayEndZ - walkwayStartZ;
  const walkwayCanvas = document.createElement("canvas");
  walkwayCanvas.width = 512;
  walkwayCanvas.height = 256;
  const walkwayContext = walkwayCanvas.getContext("2d");
  walkwayContext.fillStyle = "#101719";
  walkwayContext.fillRect(0, 0, walkwayCanvas.width, walkwayCanvas.height);
  for (let tuft = 0; tuft < 2600; tuft += 1) {
    const fiberX = (tuft * 97) % walkwayCanvas.width;
    const fiberY = (tuft * 181) % walkwayCanvas.height;
    const fiberTone = tuft % 11 === 0
      ? "rgba(145, 159, 151, 0.16)"
      : tuft % 4 === 0
        ? "rgba(61, 81, 80, 0.34)"
        : "rgba(25, 40, 42, 0.48)";
    walkwayContext.strokeStyle = fiberTone;
    walkwayContext.lineWidth = tuft % 9 === 0 ? 2 : 1;
    walkwayContext.beginPath();
    walkwayContext.moveTo(fiberX, fiberY);
    walkwayContext.lineTo(
      fiberX + 5 + (tuft % 7),
      fiberY + ((tuft % 5) - 2) * 0.65
    );
    walkwayContext.stroke();
  }
  walkwayContext.fillStyle = "rgba(4, 8, 9, 0.28)";
  for (let fleck = 0; fleck < 180; fleck += 1) {
    walkwayContext.fillRect(
      (fleck * 211) % walkwayCanvas.width,
      (fleck * 83) % walkwayCanvas.height,
      1 + (fleck % 3),
      1 + (fleck % 2)
    );
  }
  const walkwayTexture = new THREE.CanvasTexture(walkwayCanvas);
  walkwayTexture.wrapS = THREE.RepeatWrapping;
  walkwayTexture.wrapT = THREE.RepeatWrapping;
  walkwayTexture.repeat.set(1, Math.max(1, walkwayDepth / 2.5));
  walkwayTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  walkwayTexture.colorSpace = THREE.SRGBColorSpace;
  const walkwayBumpCanvas = document.createElement("canvas");
  walkwayBumpCanvas.width = walkwayCanvas.width;
  walkwayBumpCanvas.height = walkwayCanvas.height;
  const walkwayBumpContext = walkwayBumpCanvas.getContext("2d");
  walkwayBumpContext.fillStyle = "#808080";
  walkwayBumpContext.fillRect(0, 0, walkwayBumpCanvas.width, walkwayBumpCanvas.height);
  walkwayBumpContext.strokeStyle = "rgba(220, 220, 220, 0.55)";
  walkwayBumpContext.lineWidth = 1;
  for (let fiber = 0; fiber < 900; fiber += 1) {
    const fiberX = (fiber * 61) % walkwayBumpCanvas.width;
    const fiberY = (fiber * 149) % walkwayBumpCanvas.height;
    walkwayBumpContext.beginPath();
    walkwayBumpContext.moveTo(fiberX, fiberY);
    walkwayBumpContext.lineTo(fiberX + 6 + (fiber % 4), fiberY);
    walkwayBumpContext.stroke();
  }
  const walkwayBumpTexture = new THREE.CanvasTexture(walkwayBumpCanvas);
  walkwayBumpTexture.wrapS = THREE.RepeatWrapping;
  walkwayBumpTexture.wrapT = THREE.RepeatWrapping;
  walkwayBumpTexture.repeat.copy(walkwayTexture.repeat);
  const walkwayMaterial = new THREE.MeshStandardMaterial({
    color: 0x111719,
    map: walkwayTexture,
    roughness: 0.94,
    metalness: 0.02,
    bumpMap: walkwayBumpTexture,
    bumpScale: 0.022,
  });
  for (const [walkwayName, walkwayX] of [
    ["left", (buildingLeftX + laneOneLeftGutterX) / 2],
    ["right", (laneTwentyRightGutterX + buildingRightX) / 2],
  ]) {
    const walkway = new THREE.Mesh(
      new THREE.BoxGeometry(sideWalkwayWidth, 0.04, walkwayDepth),
      walkwayMaterial
    );
    walkway.name = `${walkwayName} full-length side walkway`;
    walkway.position.set(
      walkwayX,
      LANE_SURFACE_Y - 0.02,
      walkwayStartZ + walkwayDepth / 2
    );
    walkway.receiveShadow = true;
    scene.add(walkway);
  }
  const sideDoorMaterial = new THREE.MeshStandardMaterial({
    color: 0x326f73,
    roughness: 0.34,
    metalness: 0.08,
  });
  for (const [sideName, walkwayX] of [
    ["left", (buildingLeftX + laneOneLeftGutterX) / 2],
    ["right", (laneTwentyRightGutterX + buildingRightX) / 2],
  ]) {
    const endWallLeftWidth = sideDoorWidth > 0 ? (sideWalkwayWidth - sideDoorWidth) / 2 : 0;
    addBuildingShellPart(
      `${sideName} walkway end wall left of door`,
      endWallLeftWidth,
      wallHeight,
      buildingWallThickness,
      walkwayX - (sideDoorWidth + endWallLeftWidth) / 2,
      buildingWallCenterY,
      sideDoorZ
    );
    addBuildingShellPart(
      `${sideName} walkway end wall right of door`,
      endWallLeftWidth,
      wallHeight,
      buildingWallThickness,
      walkwayX + (sideDoorWidth + endWallLeftWidth) / 2,
      buildingWallCenterY,
      sideDoorZ
    );
    addBuildingShellPart(
      `${sideName} walkway wall above pinsetter door`,
      sideDoorWidth,
      wallHeight - sideDoorHeight,
      buildingWallThickness,
      walkwayX,
      sideDoorBaseY + sideDoorHeight + (wallHeight - sideDoorHeight) / 2,
      sideDoorZ
    );
    const sideDoor = new THREE.Mesh(
      new THREE.BoxGeometry(sideDoorWidth, sideDoorHeight, 0.06),
      sideDoorMaterial
    );
    sideDoor.name = `${sideName} pinsetter-end entrance door`;
    sideDoor.position.set(walkwayX, sideDoorBaseY + sideDoorHeight / 2, sideDoorZ + 0.11);
    sideDoor.castShadow = true;
    scene.add(sideDoor);
    const sideDoorFrameMaterial = new THREE.MeshStandardMaterial({
      color: 0xc18a55,
      roughness: 0.28,
      metalness: 0.46,
    });
    for (const [frameX, frameY, frameWidth, frameHeight] of [
      [walkwayX - sideDoorWidth / 2 - 0.07, sideDoorBaseY + sideDoorHeight / 2, 0.1, sideDoorHeight + 0.16],
      [walkwayX + sideDoorWidth / 2 + 0.07, sideDoorBaseY + sideDoorHeight / 2, 0.1, sideDoorHeight + 0.16],
      [walkwayX, sideDoorBaseY + sideDoorHeight + 0.07, sideDoorWidth + 0.26, 0.1],
    ]) {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(frameWidth, frameHeight, 0.1),
        sideDoorFrameMaterial
      );
      frame.name = `${sideName} side door architectural frame`;
      frame.position.set(frameX, frameY, sideDoorZ + 0.14);
      frame.castShadow = true;
      scene.add(frame);
    }
    const sideDoorHandle = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 8),
      sideDoorFrameMaterial
    );
    sideDoorHandle.name = `${sideName} side door handle`;
    sideDoorHandle.position.set(
      walkwayX + 0.26,
      sideDoorBaseY + sideDoorHeight / 2,
      sideDoorZ + 0.17
    );
    sideDoorHandle.castShadow = true;
    scene.add(sideDoorHandle);
  }
  addBuildingShellPart(
    "full building rear perimeter wall",
    buildingWidth,
    wallHeight,
    buildingWallThickness,
    buildingCenterX,
    buildingWallCenterY,
    buildingFloorFrontZ
  );
  const buildingBackWallLeftWidth = entranceCenterX - entranceWidth / 2 - buildingLeftX;
  const buildingBackWallRightWidth = buildingRightX - (entranceCenterX + entranceWidth / 2);
  addBuildingShellPart(
    "full building back wall left of entrance",
    buildingBackWallLeftWidth,
    wallHeight,
    buildingWallThickness,
    buildingLeftX + buildingBackWallLeftWidth / 2,
    buildingWallCenterY,
    buildingBackZ
  );
  addBuildingShellPart(
    "full building back wall right of entrance",
    buildingBackWallRightWidth,
    wallHeight,
    buildingWallThickness,
    buildingRightX - buildingBackWallRightWidth / 2,
    buildingWallCenterY,
    buildingBackZ
  );
  addBuildingShellPart(
    "full building back wall above entrance",
    entranceWidth,
    wallHeight - entranceHeight,
    buildingWallThickness,
    entranceCenterX,
    topSurfaceY + entranceHeight + (wallHeight - entranceHeight) / 2,
    buildingBackZ
  );
  const buildingRoof = new THREE.Mesh(
    new THREE.BoxGeometry(
      buildingWidth + buildingWallThickness * 2,
      0.16,
      buildingDepth + buildingWallThickness * 2
    ),
    buildingWallMaterial
  );
  buildingRoof.name = "continuous roof over entire bowling alley building";
  buildingRoof.position.set(
    buildingCenterX,
    topSurfaceY + wallHeight + 0.08,
    buildingCenterZ
  );
  buildingRoof.castShadow = true;
  buildingRoof.receiveShadow = true;
  scene.add(buildingRoof);
}

function createStairGapBoxes() {
  const ramps = [...playerWalkableRamps].sort((left, right) => left.minX - right.minX);
  const barstoolBaseMaterial = spectatorBarstoolBaseMaterial;
  const railingHeight = 1.2;
  const railingThickness = 0.045;
  const railingPostSize = 0.06;
  const railingCornerSize = railingThickness;
  const railingPostHeight = railingHeight + railingThickness / 2;
  let spectatorBatchKey = "stair-gap";
  const roundedBarstoolGeometry = (width, height, depth, radius) => {
    const cornerRadius = Math.min(
      radius,
      width / 2 - 0.001,
      height / 2 - 0.001
    );
    const shape = new THREE.Shape();
    const left = -width / 2;
    const right = width / 2;
    const bottom = -height / 2;
    const top = height / 2;
    shape.moveTo(left + cornerRadius, bottom);
    shape.lineTo(right - cornerRadius, bottom);
    shape.quadraticCurveTo(right, bottom, right, bottom + cornerRadius);
    shape.lineTo(right, top - cornerRadius);
    shape.quadraticCurveTo(right, top, right - cornerRadius, top);
    shape.lineTo(left + cornerRadius, top);
    shape.quadraticCurveTo(left, top, left, top - cornerRadius);
    shape.lineTo(left, bottom + cornerRadius);
    shape.quadraticCurveTo(left, bottom, left + cornerRadius, bottom);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: cornerRadius * 0.35,
      bevelThickness: cornerRadius * 0.3,
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  };

  const concaveRoundSeatGeometry = (radius, height, dip) =>
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, height / 2 - dip),
        new THREE.Vector2(radius * 0.7, height / 2 - dip * 0.3),
        new THREE.Vector2(radius, height / 2),
        new THREE.Vector2(radius, -height / 2),
        new THREE.Vector2(0, -height / 2),
      ],
      24
    );

  const cheeseWheelSeatGeometry = (radius, height, edgeRadius) =>
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, height / 2),
        new THREE.Vector2(radius - edgeRadius, height / 2),
        new THREE.Vector2(
          radius - edgeRadius * 0.35,
          height / 2 - edgeRadius * 0.35
        ),
        new THREE.Vector2(radius, height / 2 - edgeRadius),
        new THREE.Vector2(radius, -height / 2 + edgeRadius),
        new THREE.Vector2(
          radius - edgeRadius * 0.35,
          -height / 2 + edgeRadius * 0.35
        ),
        new THREE.Vector2(radius - edgeRadius, -height / 2),
        new THREE.Vector2(0, -height / 2),
      ],
      32
    );

  const addRailingPart = (width, height, depth, x, y, z) => {
    const railingPart = markSpectatorStatic(new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      railingMaterial
    ), spectatorBatchKey);
    railingPart.position.set(x, y, z);
    railingPart.castShadow = true;
    railingPart.receiveShadow = true;
    scene.add(railingPart);

    const railingBody = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z)
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2),
      railingBody
    );
  };

  const addBarstoolCollider = (width, height, depth, x, y, z) => {
    addPlayerCollisionBox(width, depth, x, z);
    const body = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z)
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2)
        .setFriction(0.7)
        .setRestitution(0),
      body
    );
  };

  for (let rampIndex = 0; rampIndex < ramps.length - 1; rampIndex += 1) {
    spectatorBatchKey = `stair-gap-${rampIndex}`;
    const leftRamp = ramps[rampIndex];
    const rightRamp = ramps[rampIndex + 1];
    const gapWidth = rightRamp.minX - leftRamp.maxX;
    if (gapWidth <= 0) continue;

    const gapHeight = leftRamp.endHeight - leftRamp.startHeight;
    const gapDepth = leftRamp.endZ - leftRamp.startZ;
    const gapCenterX = (leftRamp.maxX + rightRamp.minX) / 2;
    const gapCenterZ = (leftRamp.startZ + leftRamp.endZ) / 2;
    const gapBox = markSpectatorStatic(new THREE.Mesh(
      beveledBoxGeometry(gapWidth, gapHeight, gapDepth, 0.02),
      spectatorPlatformWalnutMaterial
    ), spectatorBatchKey);
    gapBox.position.set(
      gapCenterX,
      leftRamp.baseY + gapHeight / 2,
      gapCenterZ
    );
    gapBox.castShadow = true;
    gapBox.receiveShadow = true;
    scene.add(gapBox);
    const gapLeftX = leftRamp.maxX;
    const gapRightX = rightRamp.minX;
    const panelCount = Math.max(2, Math.round(gapWidth / 0.55));
    const panelWidth = gapWidth / panelCount;
    for (let panelIndex = 0; panelIndex < panelCount; panelIndex += 1) {
      const panel = markSpectatorStatic(new THREE.Mesh(
        beveledBoxGeometry(panelWidth - 0.012, gapHeight - 0.08, 0.014, 0.004),
        panelIndex % 2 === 0
          ? spectatorPlatformPanelMaterial
          : spectatorPlatformWalnutMaterial
      ), spectatorBatchKey);
      panel.name = "vertical walnut platform panel";
      panel.position.set(
        gapLeftX + panelWidth * (panelIndex + 0.5),
        leftRamp.baseY + gapHeight / 2,
        gapCenterZ - gapDepth / 2 - 0.008
      );
      panel.castShadow = true;
      panel.receiveShadow = true;
      scene.add(panel);
    }
    const boxTopY = leftRamp.baseY + gapHeight;
    const platformTrimHeight = 0.035;
    const platformTrimDepth = 0.018;
    const addPlatformTrim = (geometry, x, y, z, material, name) => {
      const trim = markSpectatorStatic(new THREE.Mesh(geometry, material), spectatorBatchKey);
      trim.name = name;
      trim.position.set(x, y, z);
      trim.castShadow = true;
      trim.receiveShadow = true;
      scene.add(trim);
    };
    const platformTrimY = boxTopY - 0.026;
    const platformAccentY = boxTopY - 0.074;
    addPlatformTrim(
      beveledBoxGeometry(gapWidth, platformTrimHeight, platformTrimDepth, 0.004),
      gapCenterX,
      platformTrimY,
      gapCenterZ - gapDepth / 2 - platformTrimDepth / 2,
      spectatorPlatformCreamMaterial,
      "cream trim beneath raised platform edge"
    );
    addPlatformTrim(
      beveledBoxGeometry(gapWidth, platformTrimHeight, platformTrimDepth, 0.004),
      gapCenterX,
      platformAccentY,
      gapCenterZ - gapDepth / 2 - platformTrimDepth / 2,
      spectatorPlatformTurquoiseMaterial,
      "turquoise stripe on raised platform base"
    );
    for (const sideX of [gapLeftX, gapRightX]) {
      addPlatformTrim(
        beveledBoxGeometry(platformTrimDepth, platformTrimHeight, gapDepth, 0.004),
        sideX + (sideX === gapLeftX ? -platformTrimDepth / 2 : platformTrimDepth / 2),
        platformTrimY,
        gapCenterZ,
        spectatorPlatformCreamMaterial,
        "cream side trim beneath raised platform edge"
      );
      addPlatformTrim(
        beveledBoxGeometry(platformTrimDepth, platformTrimHeight, gapDepth, 0.004),
        sideX + (sideX === gapLeftX ? -platformTrimDepth / 2 : platformTrimDepth / 2),
        platformAccentY,
        gapCenterZ,
        spectatorPlatformTurquoiseMaterial,
        "turquoise side stripe on raised platform base"
      );
    }
    playerWalkableRaisedFloors.push({
      minX: leftRamp.maxX,
      maxX: rightRamp.minX,
      startZ: leftRamp.startZ,
      endZ: leftRamp.endZ,
      cameraHeight: leftRamp.endHeight,
    });

    const gapBody = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(
        gapCenterX,
        leftRamp.baseY + gapHeight / 2,
        gapCenterZ
      )
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(gapWidth / 2, gapHeight / 2, gapDepth / 2),
      gapBody
    );

    spectatorRailFloorLayouts.push({
      minX: leftRamp.maxX,
      maxX: rightRamp.minX,
      startZ: leftRamp.startZ,
      endZ: leftRamp.endZ,
      topY: boxTopY,
    });
    const railTopY = boxTopY + railingHeight;
    const leftX = gapCenterX - gapWidth / 2;
    const rightX = gapCenterX + gapWidth / 2;
    const frontZ = gapCenterZ - gapDepth / 2;
    const backZ = gapCenterZ + gapDepth / 2;
    const postLeftX = leftX + railingPostSize / 2;
    const postRightX = rightX - railingPostSize / 2;
    const postFrontZ = frontZ + railingPostSize / 2;
    const postBackZ = backZ - railingPostSize / 2;
    for (const postX of [postLeftX, postRightX]) {
      for (const postZ of [postFrontZ, postBackZ]) {
        addRailingPart(
          railingPostSize,
          railingPostHeight,
          railingPostSize,
          postX,
          boxTopY + railingPostHeight / 2,
          postZ
        );
      }
    }
    for (const railY of [railTopY]) {
      for (const cornerX of [leftX, rightX]) {
        for (const cornerZ of [frontZ, backZ]) {
          addRailingPart(
            railingCornerSize,
            railingCornerSize,
            railingCornerSize,
            cornerX,
            railY,
            cornerZ
          );
        }
      }
      addRailingPart(
        gapWidth,
        railingThickness,
        railingThickness,
        gapCenterX,
        railY,
        frontZ
      );
      for (const railX of [leftX, rightX]) {
        addRailingPart(
          railingThickness,
          railingThickness,
          gapDepth,
          railX,
          railY,
          gapCenterZ
        );
      }
    }

    const addWoodTopRail = (width, depth, x, z) => {
      const topRail = markSpectatorStatic(new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.085, depth),
        barTabletopMaterial
      ), spectatorBatchKey);
      topRail.position.set(x, railTopY + 0.035, z);
      topRail.castShadow = true;
      topRail.receiveShadow = true;
      scene.add(topRail);
    };
    addWoodTopRail(gapWidth + 0.08, 0.11, gapCenterX, frontZ);
    addWoodTopRail(0.11, gapDepth + 0.08, leftX, gapCenterZ);
    addWoodTopRail(0.11, gapDepth + 0.08, rightX, gapCenterZ);

    // Use continuous player barriers on the front and two sides instead of
    // separate blockers for every post, corner, and rung. Leave the rear open
    // so the player can approach the chairs from behind.
    addPlayerCollisionBox(gapWidth, railingThickness, gapCenterX, frontZ);
    addPlayerCollisionBox(railingThickness, gapDepth, leftX, gapCenterZ);
    addPlayerCollisionBox(railingThickness, gapDepth, rightX, gapCenterZ);

    const tabletopThickness = 0.1;
    const tabletopWidth = gapWidth - railingCornerSize;
    const tabletopDepth = gapDepth / 3 - railingCornerSize / 2;
    const tabletopY = railTopY + railingThickness / 2 - tabletopThickness / 2;
    const tabletopZ = frontZ + railingCornerSize / 2 + tabletopDepth / 2;
    const tabletop = markSpectatorStatic(new THREE.Mesh(
      new THREE.BoxGeometry(tabletopWidth, tabletopThickness, tabletopDepth),
      spectatorTurquoiseMaterial
    ), spectatorBatchKey);
    tabletop.position.set(gapCenterX, tabletopY, tabletopZ);
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    scene.add(tabletop);
    const tabletopTop = markSpectatorStatic(new THREE.Mesh(
      new THREE.BoxGeometry(tabletopWidth - 0.08, 0.045, tabletopDepth - 0.08),
      spectatorCreamMaterial
    ), spectatorBatchKey);
    tabletopTop.name = "cream rail-side tabletop surface";
    tabletopTop.position.set(gapCenterX, tabletopY + 0.052, tabletopZ);
    tabletopTop.castShadow = true;
    tabletopTop.receiveShadow = true;
    scene.add(tabletopTop);

    addPlayerCollisionBox(tabletopWidth, tabletopDepth, gapCenterX, tabletopZ);
    const tabletopBody = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(
        gapCenterX,
        tabletopY,
        tabletopZ
      )
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(
        tabletopWidth / 2,
        tabletopThickness / 2,
        tabletopDepth / 2
      ),
      tabletopBody
    );
    const barstoolSeatRadius = 0.32;
    const barstoolSeatThickness = 0.14;
    const barstoolSeatTopY = tabletopY + tabletopThickness / 2 - 0.08;
    const barstoolSeatY = barstoolSeatTopY - barstoolSeatThickness / 2;
    const barstoolPedestalRadius = 0.09;
    const barstoolPedestalTopY = barstoolSeatY - barstoolSeatThickness / 2;
    const barstoolBaseClearance = 0.02;
    const barstoolPedestalHeight =
      barstoolPedestalTopY - (boxTopY + barstoolBaseClearance);
    const barstoolFootrestY =
      boxTopY + barstoolBaseClearance + barstoolPedestalHeight * 0.34;
    const barstoolEdgeInset = railingPostSize / 2 + barstoolSeatRadius;
    const barstoolSpacing =
      (gapWidth - barstoolEdgeInset * 2) / 3;
    const barstoolZ = tabletopZ + tabletopDepth / 2 + 0.38;
    const barstoolBackWidth = 0.45;
    const barstoolBackHeight = 0.58;
    const barstoolBackThickness = 0.11;
    const barstoolBackZ = barstoolZ + 0.4;
    const barstoolBackY = barstoolSeatTopY + barstoolBackHeight / 2;
    const barstoolSeatGeometry = concaveRoundSeatGeometry(
      barstoolSeatRadius,
      barstoolSeatThickness,
      0.018
    );
    const barstoolPedestalGeometry = new THREE.CylinderGeometry(
      barstoolPedestalRadius,
      barstoolPedestalRadius * 1.2,
      barstoolPedestalHeight,
      12
    );
    const barstoolBackGeometry = roundedBarstoolGeometry(
      barstoolBackWidth,
      barstoolBackHeight,
      barstoolBackThickness,
      0.075
    );
    const barstoolSeatCushionGeometry = cheeseWheelSeatGeometry(
      barstoolSeatRadius * 0.74,
      0.09,
      0.025
    );
    const barstoolBackCushionGeometry = roundedBarstoolGeometry(
      0.35,
      0.41,
      0.06,
      0.05
    );
    const barstoolBackSeamGeometry = roundedBarstoolGeometry(
      0.24,
      0.022,
      0.02,
      0.009
    );
    const barstoolFootrestGeometry = new THREE.TorusGeometry(
      barstoolPedestalRadius * 2.15,
      0.025,
      6,
      16
    );
    for (let chairIndex = 0; chairIndex < 4; chairIndex += 1) {
      const chairX =
        leftX + barstoolEdgeInset + chairIndex * barstoolSpacing;
      const cushionMaterial =
        chairIndex % 3 === 0
          ? spectatorTurquoiseMaterial
          : chairIndex % 3 === 1
            ? spectatorCreamMaterial
            : spectatorCoralMaterial;
      const visibleCushionMaterial =
        spectatorBarstoolCushionMaterials[chairIndex % 3];
      const seat = markSpectatorStatic(
        new THREE.Mesh(barstoolSeatGeometry, barstoolBaseMaterial),
        spectatorBatchKey
      );
      seat.name = "barstool seat";
      seat.position.set(chairX, barstoolSeatY, barstoolZ);
      seat.castShadow = true;
      seat.receiveShadow = true;
      scene.add(seat);
      const seatCushion = markSpectatorStatic(
        new THREE.Mesh(barstoolSeatCushionGeometry, visibleCushionMaterial),
        spectatorBatchKey
      );
      seatCushion.name = "upholstered barstool seat cushion";
      seatCushion.position.set(chairX, barstoolSeatTopY - 0.045, barstoolZ);
      seatCushion.castShadow = true;
      seatCushion.receiveShadow = true;
      scene.add(seatCushion);
      addBarstoolCollider(
        barstoolSeatRadius * 2,
        barstoolSeatThickness,
        barstoolSeatRadius * 2,
        chairX,
        barstoolSeatY,
        barstoolZ
      );

      const backSupportStartZ = barstoolZ + barstoolSeatRadius * 0.45;
      const backSupportEndZ = barstoolBackZ - barstoolBackThickness / 2;
      const backSupportLength = backSupportEndZ - backSupportStartZ;
      const backSupport = markSpectatorStatic(new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, backSupportLength, 10),
        railingMaterial
      ), spectatorBatchKey);
      backSupport.name = "thin bar connecting barstool base to backrest";
      backSupport.rotation.x = Math.PI / 2;
      backSupport.position.set(
        chairX,
        barstoolSeatY - barstoolSeatThickness / 2 + 0.015,
        (backSupportStartZ + backSupportEndZ) / 2
      );
      backSupport.castShadow = true;
      backSupport.receiveShadow = true;
      scene.add(backSupport);

      const pedestal = markSpectatorStatic(
        new THREE.Mesh(barstoolPedestalGeometry, railingMaterial),
        spectatorBatchKey
      );
      pedestal.name = "barstool pedestal";
      pedestal.position.set(
        chairX,
        boxTopY + barstoolBaseClearance + barstoolPedestalHeight / 2,
        barstoolZ
      );
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;
      scene.add(pedestal);
      addBarstoolCollider(
        barstoolPedestalRadius * 2,
        barstoolPedestalHeight,
        barstoolPedestalRadius * 2,
        chairX,
        boxTopY + barstoolBaseClearance + barstoolPedestalHeight / 2,
        barstoolZ
      );

      const backrest = markSpectatorStatic(
        new THREE.Mesh(barstoolBackGeometry, railingMaterial),
        spectatorBatchKey
      );
      backrest.name = "barstool backrest";
      backrest.position.set(chairX, barstoolBackY, barstoolBackZ);
      backrest.castShadow = true;
      backrest.receiveShadow = true;
      scene.add(backrest);
      const backCushion = markSpectatorStatic(
        new THREE.Mesh(barstoolBackCushionGeometry, cushionMaterial),
        spectatorBatchKey
      );
      backCushion.name = "upholstered barstool back cushion";
      backCushion.position.set(
        chairX,
        barstoolBackY,
        barstoolBackZ - barstoolBackThickness / 2 - 0.028
      );
      backCushion.castShadow = true;
      backCushion.receiveShadow = true;
      scene.add(backCushion);
      const backSeam = markSpectatorStatic(
        new THREE.Mesh(barstoolBackSeamGeometry, spectatorCoralMaterial),
        spectatorBatchKey
      );
      backSeam.name = "subtle barstool back seam";
      backSeam.position.set(
        chairX,
        barstoolBackY + 0.015,
        barstoolBackZ - barstoolBackThickness / 2 - 0.06
      );
      scene.add(backSeam);
      addBarstoolCollider(
        barstoolBackWidth,
        barstoolBackHeight,
        barstoolBackThickness,
        chairX,
        barstoolBackY,
        barstoolBackZ
      );

      const footrest = markSpectatorStatic(
        new THREE.Mesh(barstoolFootrestGeometry, railingMaterial),
        spectatorBatchKey
      );
      footrest.name = "barstool footrest";
      footrest.rotation.x = Math.PI / 2;
      footrest.position.set(chairX, barstoolFootrestY, barstoolZ);
      footrest.castShadow = true;
      footrest.receiveShadow = true;
      scene.add(footrest);
    }
  }
}

const approachEndDropMaterial = new THREE.MeshStandardMaterial({
  color: 0x151719,
  roughness: 0.72,
  metalness: 0.08,
});

function addApproachEndDrop(centerX = 0, stripWidth = APPROACH_WIDTH_WORLD) {
  const dropHeight = (3.5 / 12) * WORLD_UNITS_PER_FOOT;
  const dropDepth = 0.04;
  const drop = new THREE.Mesh(
    new THREE.BoxGeometry(stripWidth, dropHeight, dropDepth),
    approachEndDropMaterial
  );
  drop.position.set(
    centerX,
    LANE_SURFACE_Y - dropHeight / 2,
    APPROACH_END_Z + dropDepth / 2
  );
  drop.castShadow = true;
  drop.receiveShadow = true;
  scene.add(drop);

  const floorThickness = 0.02;
  const dropFloor = new THREE.Mesh(
    new THREE.BoxGeometry(stripWidth, floorThickness, dropDepth),
    approachEndDropMaterial
  );
  dropFloor.position.set(
    centerX,
    LANE_SURFACE_Y - dropHeight - floorThickness / 2,
    APPROACH_END_Z + dropDepth / 2
  );
  dropFloor.receiveShadow = true;
  scene.add(dropFloor);
}

function boardCenter(boardNumber) {
  return (boardNumber - (BOARD_COUNT + 1) / 2) * BOARD_WIDTH;
}

const oilPattern = LANE_DESIGN.oilPattern;
const oilMaterialColor = new THREE.Color(0xf0b44f);
const maxOilMicroliters = 6500;
const oilBandMaterials = [];
const oilHeatmapGeometry = new THREE.BoxGeometry(
  BOARD_WIDTH * 1.02,
  0.006,
  WORLD_UNITS_PER_FOOT
);

const darkBrownMaterial = new THREE.MeshStandardMaterial({
  color: 0x4b2618,
  roughness: 0.75,
});
const brownSectionLengthFeet = 3;

function addBrownSections(boardNumbers, startFeet, centerX = 0) {
  const sectionCenterZ =
    LANE_FRONT_Z - (startFeet + brownSectionLengthFeet / 2) * WORLD_UNITS_PER_FOOT;

  for (const boardNumber of boardNumbers) {
    addStaticLaneInstance(
      "brown-lane-sections",
      () => new THREE.BoxGeometry(
        BOARD_WIDTH * 0.96,
        0.018,
        brownSectionLengthFeet * WORLD_UNITS_PER_FOOT
      ),
      darkBrownMaterial,
      20 * 200,
      centerX + boardCenter(boardNumber),
      0.12,
      sectionCenterZ,
      "instanced lane brown sections"
    );
  }
}

for (const section of LANE_DESIGN.brownSections) {
  addBrownSections(section.boards, section.startFeet);
}

const targetBoardNumbers = LANE_TEMPLATE.arrows.targetBoardNumbers;
const arrowDistancesFeet = LANE_TEMPLATE.arrows.distanceFeet;
const arrowMaterial = new THREE.MeshStandardMaterial({
  color: 0xf3e5bd,
  roughness: 0.5,
  side: THREE.DoubleSide,
});
const arrowShape = new THREE.Shape();
arrowShape.moveTo(-0.1, -0.16);
arrowShape.lineTo(0.1, -0.16);
arrowShape.lineTo(0, 0.2);
arrowShape.closePath();
const arrowGeometry = new THREE.ShapeGeometry(arrowShape);
const arrows = new THREE.InstancedMesh(
  arrowGeometry,
  arrowMaterial,
  20 * targetBoardNumbers.length
);
arrows.count = 0;
arrows.name = "instanced lane target arrows";
scene.add(arrows);

function addTargetArrow(boardNumber, distanceFeet, centerX = 0) {
  laneInstanceMatrix.makeRotationX(-Math.PI / 2);
  laneInstanceMatrix.setPosition(
    centerX + boardCenter(boardNumber),
    0.12,
    LANE_FRONT_Z - distanceFeet * WORLD_UNITS_PER_FOOT
  );
  arrows.setMatrixAt(arrows.count, laneInstanceMatrix);
  arrows.count += 1;
}
for (let arrowIndex = 0; arrowIndex < targetBoardNumbers.length; arrowIndex += 1) {
  addTargetArrow(targetBoardNumbers[arrowIndex], arrowDistancesFeet[arrowIndex]);
}

const floor = new THREE.Mesh(
  new THREE.BoxGeometry(140, 0.2, 50),
  new THREE.MeshStandardMaterial({ color: 0x202b3c, roughness: 0.8 })
);
floor.position.set(0, -0.2, -8);
floor.receiveShadow = true;
scene.add(floor);

const gutterMaterial = new THREE.MeshStandardMaterial({
  color: 0x050505,
  roughness: 0.2,
  metalness: 0.15,
  side: THREE.DoubleSide,
});
const GUTTER_WIDTH_INCHES = LANE_DESIGN.gutterWidthInches;
const GUTTER_WIDTH_WORLD = (GUTTER_WIDTH_INCHES / 12) * WORLD_UNITS_PER_FOOT;
const GUTTER_START_DROP_INCHES = LANE_DESIGN.gutterStartDropInches;
const GUTTER_MAX_DROP_INCHES = LANE_DESIGN.gutterMaxDropInches;
const GUTTER_RAMP_WIDTH_INCHES = 3;
const GUTTER_RAMP_LENGTH_WORLD =
  (GUTTER_RAMP_WIDTH_INCHES / 12) * WORLD_UNITS_PER_FOOT;
const GUTTER_CAP_WIDTH_WORLD = GUTTER_WIDTH_WORLD * 1.5;
const GUTTER_CAP_GUTTER_OVERLAP = 0.06;
const GUTTER_CAP_RIGHT_EDGE_X =
  LANE_WIDTH / 2 +
  GUTTER_WIDTH_WORLD +
  GUTTER_CAP_WIDTH_WORLD -
  GUTTER_CAP_GUTTER_OVERLAP;
const SECOND_LANE_CENTER_X =
  GUTTER_CAP_RIGHT_EDGE_X + GUTTER_WIDTH_WORLD + LANE_WIDTH / 2;
// Keep the return machine centered with the gutter cap, using one shared X
// position for the housing, rails, and tray.
const BALL_RETURN_CENTER_X = SECOND_LANE_CENTER_X / 2;
// The ball may hook until its center passes the center of board 1 or 39.
const GUTTER_ENTRY_X = LANE_WIDTH / 2 - BOARD_WIDTH / 2;
const GUTTER_TRACK_X = LANE_WIDTH / 2 + GUTTER_WIDTH_WORLD * 0.55;

// Low lane barriers keep pins in the play area and give pin action a visible
// surface to deflect from without narrowing the lane itself.
const WALL_HEIGHT = LANE_TEMPLATE.walls.height;
const WALL_THICKNESS = LANE_TEMPLATE.walls.thickness;
const WALL_TOP_HEIGHT = LANE_TEMPLATE.walls.topHeight;
const WALL_BASE_Y = LANE_TEMPLATE.walls.baseY;
const PIN_DECK_FRONT_Z = PIN_FRONT_Z + PIN_SPACING_WORLD * 0.9;
const PIN_DECK_BACK_Z =
  PIN_FRONT_Z - PIN_SPACING_WORLD * 3 - PIN_SPACING_WORLD * 0.75;
const WALL_START_Z = PIN_DECK_FRONT_Z;
const WALL_END_Z = PIN_DECK_BACK_Z - PIN_SPACING_WORLD * 0.55;
const WALL_LENGTH = WALL_START_Z - WALL_END_Z;
const WALL_OUTER_EDGE_X =
  LANE_WIDTH / 2 + GUTTER_WIDTH_WORLD + WALL_THICKNESS / 2;
const WALL_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x050505,
  roughness: 0.8,
  metalness: 0.1,
});
const WALL_TOP_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x111111,
  roughness: 0.65,
  metalness: 0.15,
});
const CHANNEL_START_Z = lane.position.z - LANE_SURFACE_LENGTH_WORLD / 2 - 0.02;
const CHANNEL_LENGTH = CHANNEL_START_Z - WALL_END_Z;
const CHANNEL_FLOOR_Y = -0.22;
const CHANNEL_FLOOR_HEIGHT = 0.08;
const CHANNEL_SURFACE_Y = CHANNEL_FLOOR_Y + CHANNEL_FLOOR_HEIGHT / 2;
const CHANNEL_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x030303,
  roughness: 0.8,
  metalness: 0.05,
});

function createWall({
  x,
  z,
  width,
  depth,
  friction = 0.35,
  restitution = 0.8,
  physics = true,
}) {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(width, WALL_HEIGHT, depth),
    WALL_MATERIAL
  );
  wall.position.set(x, WALL_BASE_Y + WALL_HEIGHT / 2, z);
  wall.castShadow = true;
  wall.receiveShadow = true;
  scene.add(wall);

  const topCap = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, WALL_TOP_HEIGHT, depth + 0.04),
    WALL_TOP_MATERIAL
  );
  topCap.position.set(x, WALL_BASE_Y + WALL_HEIGHT + WALL_TOP_HEIGHT / 2, z);
  topCap.castShadow = true;
  topCap.receiveShadow = true;
  scene.add(topCap);

  if (physics) {
    const physicsBody = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(
        x,
        WALL_BASE_Y + WALL_HEIGHT / 2,
        z
      )
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, WALL_HEIGHT / 2, depth / 2)
        .setFriction(friction)
        .setRestitution(restitution),
      physicsBody
    );
  }
}

createWall({
  x: -WALL_OUTER_EDGE_X,
  z: (WALL_START_Z + WALL_END_Z) / 2,
  width: WALL_THICKNESS,
  depth: WALL_LENGTH,
});
createWall({
  x: WALL_OUTER_EDGE_X,
  z: (WALL_START_Z + WALL_END_Z) / 2,
  width: WALL_THICKNESS,
  depth: WALL_LENGTH,
});

// Close the front of the pin enclosure by connecting the two side walls.
const FRONT_WALL_DEPTH = WALL_THICKNESS;
createWall({
  x: SECOND_LANE_CENTER_X / 2,
  z: WALL_START_Z,
  width: SECOND_LANE_CENTER_X - 2 * WALL_OUTER_EDGE_X - WALL_THICKNESS,
  depth: FRONT_WALL_DEPTH,
  friction: 0.65,
  restitution: 0,
});

const BACK_WALL_DEPTH = WALL_THICKNESS;
createWall({
  x: 0,
  z: WALL_END_Z - BACK_WALL_DEPTH / 2,
  width: LANE_WIDTH + 2 * (GUTTER_WIDTH_WORLD + WALL_THICKNESS),
  depth: BACK_WALL_DEPTH,
  friction: 0.65,
  restitution: 0,
});

const overheadRectangle = new THREE.Mesh(
  new THREE.BoxGeometry(
    WALL_OUTER_EDGE_X * 2 + WALL_THICKNESS,
    0.42,
    0.16
  ),
  new THREE.MeshBasicMaterial({
    color: 0x000000,
  })
);
overheadRectangle.position.set(
  0,
  LANE_SURFACE_Y + PIN_HEIGHT_WORLD + 0.3,
  WALL_START_Z + 0.04
);
overheadRectangle.castShadow = true;
overheadRectangle.receiveShadow = true;
scene.add(overheadRectangle);

const shotLightMaterials = [
  new THREE.MeshStandardMaterial({
    color: 0x4a0808,
    emissive: 0x180000,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  }),
  new THREE.MeshStandardMaterial({
    color: 0x4a0808,
    emissive: 0x180000,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  }),
];
const shotLights = shotLightMaterials.map((material, lightIndex) => {
  const light = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.018, 24),
    material
  );
  const lightCenterX =
    overheadRectangle.position.x + WALL_OUTER_EDGE_X - 0.42;
  light.position.set(
    lightCenterX + (lightIndex - 0.5) * 0.22,
    overheadRectangle.position.y,
    overheadRectangle.position.z + 0.091
  );
  light.rotation.x = Math.PI / 2;
  light.renderOrder = 3;
  scene.add(light);
  return light;
});

function updateShotLights() {
  const activeLightCount = Math.min(shotsThisFrame + 1, shotLights.length);
  shotLights.forEach((light, lightIndex) => {
    const isLit = lightIndex < activeLightCount;
    light.material.color.setHex(isLit ? 0xff1f1f : 0x4a0808);
    light.material.emissive.setHex(isLit ? 0xff0000 : 0x180000);
    light.material.emissiveIntensity = isLit ? 2.4 : 0.35;
  });
}

let backdropPanelMaterial = null;

function createLaneNumber(laneIndex, centerX = 0) {
  const signX = centerX - WALL_OUTER_EDGE_X + 0.25;
  if (laneIndex % 2 === 0) {
    const originalBackdropWidth =
      SECOND_LANE_CENTER_X + WALL_OUTER_EDGE_X * 2 + WALL_THICKNESS;
    const backdropSeamGap = laneIndex === 0 ? 0 : 0.32;
    const backdropWidth = originalBackdropWidth - backdropSeamGap;
    const backdropStartX =
      centerX - WALL_OUTER_EDGE_X - WALL_THICKNESS / 2 + backdropSeamGap;
    const backdropHeight = originalBackdropWidth * (768 / 1365);
    const backdropBottomY = overheadRectangle.position.y + 0.1;
    const backdropCenterY = backdropBottomY + backdropHeight / 2;
    if (!backdropPanelMaterial) {
      backdropPanelMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.58,
        metalness: 0.12,
        side: THREE.DoubleSide,
      });
    }
    const signPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(
        backdropWidth,
        backdropHeight
      ),
      backdropPanelMaterial
    );
    signPanel.position.set(
      backdropStartX + backdropWidth / 2,
      backdropCenterY,
      overheadRectangle.position.z - 0.091
    );
    signPanel.castShadow = true;
    signPanel.receiveShadow = true;
    signPanel.userData.backgroundSurface = true;
    scene.add(signPanel);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ffffff";
  context.font = "700 88px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(String(laneIndex + 1), canvas.width / 2, canvas.height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const laneNumber = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.58),
    new THREE.MeshBasicMaterial({
      map: texture,
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      toneMapped: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  laneNumber.position.set(
    signX,
    overheadRectangle.position.y,
    overheadRectangle.position.z + 0.081
  );
  laneNumber.renderOrder = 2;
  scene.add(laneNumber);
}

createLaneNumber(0);

const pinsetterCenterZ = PIN_FRONT_Z - PIN_SPACING_WORLD * 1.5;
const pinsetterShape = new THREE.Shape();
const pinsetterTriangleHalfWidth =
  PIN_SPACING_WORLD * LANE_TEMPLATE.pinsetter.triangleHalfWidthSpacingMultiplier;
const pinsetterTriangleFront =
  PIN_SPACING_WORLD * LANE_TEMPLATE.pinsetter.triangleDepthSpacingMultiplier;
const pinsetterTriangleBack = -PIN_SPACING_WORLD * LANE_TEMPLATE.pinsetter.triangleDepthSpacingMultiplier;
pinsetterShape.moveTo(0, pinsetterTriangleFront);
pinsetterShape.lineTo(
  -pinsetterTriangleHalfWidth,
  pinsetterTriangleBack
);
pinsetterShape.lineTo(
  pinsetterTriangleHalfWidth,
  pinsetterTriangleBack
);
pinsetterShape.closePath();

for (let row = 0; row < 4; row += 1) {
  for (let column = 0; column <= row; column += 1) {
    const hole = new THREE.Path();
    const holeX = (column - row / 2) * PIN_SPACING_WORLD;
    const holeZ = PIN_SPACING_WORLD * 1.5 - row * PIN_SPACING_WORLD;
    hole.absarc(
      holeX,
      holeZ,
      PIN_SPACING_WORLD * 0.23,
      0,
      Math.PI * 2,
      false
    );
    pinsetterShape.holes.push(hole);
  }
}

const PINSETTER_THICKNESS = LANE_TEMPLATE.pinsetter.thickness;
const PINSETTER_GAP = LANE_TEMPLATE.pinsetter.gap;
const pinsetterGeometry = new THREE.ExtrudeGeometry(pinsetterShape, {
  depth: PINSETTER_THICKNESS,
  bevelEnabled: true,
  bevelSegments: 2,
  bevelSize: 0.04,
  bevelThickness: 0.04,
  steps: 1,
});
pinsetterGeometry.rotateX(Math.PI / 2);
const pinsetterMaterial = new THREE.MeshStandardMaterial({
  color: 0x0b0d0f,
  roughness: 0.24,
  metalness: 0.92,
});
const pinsetterBaseY =
  LANE_SURFACE_Y + PIN_HEIGHT_WORLD + LANE_TEMPLATE.pinsetter.baseHeightAbovePins;
const pinsetterPieces = [];
for (let pieceIndex = 0; pieceIndex < 2; pieceIndex += 1) {
  const pinsetterPiece = new THREE.Mesh(pinsetterGeometry, pinsetterMaterial);
  pinsetterPiece.position.set(
    0,
    pinsetterBaseY +
      pieceIndex * (PINSETTER_THICKNESS + PINSETTER_GAP) +
      PINSETTER_THICKNESS,
    pinsetterCenterZ
  );
  pinsetterPiece.userData.baseY = pinsetterPiece.position.y;
  pinsetterPiece.castShadow = true;
  pinsetterPiece.receiveShadow = true;
  pinsetterPieces.push(pinsetterPiece);
  scene.add(pinsetterPiece);
}

const SWEEP_HALF_WIDTH =
  LANE_WIDTH / 2 +
  GUTTER_WIDTH_WORLD -
  LANE_TEMPLATE.pinsetter.sweepInset;
const pinSweep = new THREE.Mesh(
  new THREE.BoxGeometry(
    SWEEP_HALF_WIDTH * 2,
    0.14,
    0.12
  ),
  pinsetterMaterial
);
pinSweep.position.set(
  0,
  pinsetterBaseY + PINSETTER_THICKNESS + PINSETTER_GAP / 2,
  WALL_START_Z - 0.12
);
pinSweep.userData.baseY = pinSweep.position.y;
pinSweep.userData.baseZ = pinSweep.position.z;
pinSweep.castShadow = true;
pinSweep.receiveShadow = true;
scene.add(pinSweep);

const sweepArmEndZ = WALL_END_Z - BACK_WALL_DEPTH / 2;
const sweepArmLength = pinSweep.position.z - sweepArmEndZ;
const sweepArmX = SWEEP_HALF_WIDTH;
const sweepArms = [];
for (const side of [-1, 1]) {
  const sweepArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, sweepArmLength),
    pinsetterMaterial
  );
  sweepArm.position.set(
    side * sweepArmX,
    pinSweep.position.y,
    (pinSweep.position.z + sweepArmEndZ) / 2
  );
  sweepArm.castShadow = true;
  sweepArm.receiveShadow = true;
  sweepArm.userData.baseY = sweepArm.position.y;
  sweepArm.userData.baseZ = sweepArm.position.z;
  sweepArm.userData.baseScaleZ = sweepArm.scale.z;
  sweepArms.push(sweepArm);
  scene.add(sweepArm);
}

const visualPinsetterCopies = [];
const visualSweepCopies = [];
const visualPinsetterHousings = [];

const channel = new THREE.Mesh(
  new THREE.BoxGeometry(
    LANE_WIDTH + 2 * GUTTER_WIDTH_WORLD,
    CHANNEL_FLOOR_HEIGHT,
    CHANNEL_LENGTH
  ),
  CHANNEL_MATERIAL
);
channel.position.set(
  0,
  CHANNEL_FLOOR_Y,
  (CHANNEL_START_Z + WALL_END_Z) / 2
);
channel.receiveShadow = true;
scene.add(channel);

const channelPhysicsBody = physicsWorld.createRigidBody(
  RAPIER.RigidBodyDesc.fixed().setTranslation(
    0,
    CHANNEL_FLOOR_Y,
    (CHANNEL_START_Z + WALL_END_Z) / 2
  )
);
physicsWorld.createCollider(
  RAPIER.ColliderDesc.cuboid(
    (LANE_WIDTH + 2 * GUTTER_WIDTH_WORLD) / 2,
    CHANNEL_FLOOR_HEIGHT / 2,
    CHANNEL_LENGTH / 2
  )
    .setFriction(0.65)
    .setRestitution(0.02),
  channelPhysicsBody
);

const gutterCrossSectionSegments = 24;
const gutterLengthSegments = 1;
function createGutter(side, centerX = 0) {
  const gutterPositions = [];
  const gutterIndices = [];
  const gutterInnerEdgeX = centerX + side * (LANE_WIDTH / 2);

  for (let lengthIndex = 0; lengthIndex <= gutterLengthSegments; lengthIndex += 1) {
    const z =
      lane.position.z - LANE_LENGTH_WORLD / 2 +
      (lengthIndex / gutterLengthSegments) * LANE_LENGTH_WORLD;

    for (
      let crossSectionIndex = 0;
      crossSectionIndex <= gutterCrossSectionSegments;
      crossSectionIndex += 1
    ) {
      const across = crossSectionIndex / gutterCrossSectionSegments;
      const depthInches =
        GUTTER_START_DROP_INCHES +
        (GUTTER_MAX_DROP_INCHES - GUTTER_START_DROP_INCHES) *
          Math.sin(Math.PI * across);
      const x = gutterInnerEdgeX + side * across * GUTTER_WIDTH_WORLD;
      const y = LANE_SURFACE_Y - (depthInches / 12) * WORLD_UNITS_PER_FOOT;
      gutterPositions.push(x, y, z);
    }
  }

  for (let lengthIndex = 0; lengthIndex < gutterLengthSegments; lengthIndex += 1) {
    for (
      let crossSectionIndex = 0;
      crossSectionIndex < gutterCrossSectionSegments;
      crossSectionIndex += 1
    ) {
      const current =
        lengthIndex * (gutterCrossSectionSegments + 1) + crossSectionIndex;
      const nextRow = current + gutterCrossSectionSegments + 1;
      gutterIndices.push(current, nextRow, current + 1);
      gutterIndices.push(current + 1, nextRow, nextRow + 1);
    }
  }

  const gutterGeometry = new THREE.BufferGeometry();
  gutterGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(gutterPositions, 3)
  );
  gutterGeometry.setIndex(gutterIndices);
  gutterGeometry.computeVertexNormals();

  const gutter = new THREE.Mesh(gutterGeometry, gutterMaterial);
  gutter.receiveShadow = true;
  scene.add(gutter);
}

const gutterRampMaterial = new THREE.MeshStandardMaterial({
  color: 0x08090b,
  roughness: 0.78,
  metalness: 0,
  side: THREE.DoubleSide,
});
const returnBaseMaterial = new THREE.MeshStandardMaterial({
  color: 0x555a60,
  roughness: 0.72,
  metalness: 0.52,
});
const returnPanelMaterial = new THREE.MeshStandardMaterial({
  color: 0x85898d,
  roughness: 0.62,
  metalness: 0.62,
});
const returnRailMaterial = new THREE.MeshStandardMaterial({
  color: 0x171a1d,
  roughness: 0.44,
  metalness: 0.34,
});
const returnRubberMaterial = new THREE.MeshStandardMaterial({
  color: 0x2c3034,
  roughness: 0.9,
  metalness: 0,
});
const foulSensorBodyMaterial = new THREE.MeshStandardMaterial({
  color: 0x111417,
  roughness: 0.28,
  metalness: 0.58,
});
const foulSensorTopMaterial = new THREE.MeshStandardMaterial({
  color: 0x252a2e,
  roughness: 0.34,
  metalness: 0.5,
});
const foulSensorDetailMaterial = new THREE.MeshStandardMaterial({
  color: 0x080a0c,
  roughness: 0.42,
  metalness: 0.32,
});
const foulSensorRedMaterial = new THREE.MeshStandardMaterial({
  color: 0xdc1d27,
  emissive: 0x5c0006,
  emissiveIntensity: 0.9,
  roughness: 0.3,
  metalness: 0.08,
  transparent: true,
  opacity: 1,
});
const returnBoltMaterial = new THREE.MeshStandardMaterial({
  color: 0xa1a6aa,
  roughness: 0.38,
  metalness: 0.82,
});

function createGutterApproachRamp(side, centerX = 0) {
  const innerX = centerX + side * (LANE_WIDTH / 2);
  const startZ = APPROACH_START_Z - GUTTER_RAMP_LENGTH_WORLD;
  const endZ = APPROACH_START_Z;
  const rampLengthSegments = 6;
  const positions = [];
  const indices = [];
  for (let lengthIndex = 0; lengthIndex <= rampLengthSegments; lengthIndex += 1) {
    const progress = lengthIndex / rampLengthSegments;
    const z = THREE.MathUtils.lerp(endZ, startZ, progress);
    for (
      let crossSectionIndex = 0;
      crossSectionIndex <= gutterCrossSectionSegments;
      crossSectionIndex += 1
    ) {
      const across = crossSectionIndex / gutterCrossSectionSegments;
      const gutterDepthInches =
        GUTTER_START_DROP_INCHES +
        (GUTTER_MAX_DROP_INCHES - GUTTER_START_DROP_INCHES) *
          Math.sin(Math.PI * across);
      const y =
        LANE_SURFACE_Y -
        (gutterDepthInches * progress / 12) * WORLD_UNITS_PER_FOOT +
        0.002;
      const x = innerX + side * across * GUTTER_WIDTH_WORLD;
      positions.push(x, y, z);
    }
  }
  for (let lengthIndex = 0; lengthIndex < rampLengthSegments; lengthIndex += 1) {
    for (
      let crossSectionIndex = 0;
      crossSectionIndex < gutterCrossSectionSegments;
      crossSectionIndex += 1
    ) {
      const current =
        lengthIndex * (gutterCrossSectionSegments + 1) + crossSectionIndex;
      const nextRow = current + gutterCrossSectionSegments + 1;
      indices.push(current, nextRow, current + 1);
      indices.push(current + 1, nextRow, nextRow + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const ramp = new THREE.Mesh(geometry, gutterRampMaterial);
  ramp.receiveShadow = true;
  ramp.castShadow = true;
  scene.add(ramp);
}

function createRightGutterCap(offsetX = 0, collisionEnabled = true) {
  const capStartZ = APPROACH_START_Z;
  // Let the rounded end of the cap tuck slightly beneath the side walls so
  // the lined deck reads as one continuous surface all the way to them.
  const capWallOverlap = 0.18;
  const capEndZ = WALL_START_Z - capWallOverlap;
  const capLength = capStartZ - capEndZ;
  const capCenterX =
    offsetX +
    LANE_WIDTH / 2 +
    GUTTER_WIDTH_WORLD +
    GUTTER_CAP_WIDTH_WORLD / 2 -
    GUTTER_CAP_GUTTER_OVERLAP;
  const capCenterZ = (capStartZ + capEndZ) / 2;
  const assembly = new THREE.Group();
  assembly.name = "gutterCap";

  const createRoundedBoxGeometry = (width, height, depth, radius) => {
    const cornerRadius = Math.min(
      radius,
      width / 2 - 0.001,
      height / 2 - 0.001
    );
    const shape = new THREE.Shape();
    const left = -width / 2;
    const right = width / 2;
    const bottom = -height / 2;
    const top = height / 2;
    shape.moveTo(left + cornerRadius, bottom);
    shape.lineTo(right - cornerRadius, bottom);
    shape.quadraticCurveTo(right, bottom, right, bottom + cornerRadius);
    shape.lineTo(right, top - cornerRadius);
    shape.quadraticCurveTo(right, top, right - cornerRadius, top);
    shape.lineTo(left + cornerRadius, top);
    shape.quadraticCurveTo(left, top, left, top - cornerRadius);
    shape.lineTo(left, bottom + cornerRadius);
    shape.quadraticCurveTo(left, bottom, left + cornerRadius, bottom);

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: cornerRadius * 0.55,
      bevelThickness: cornerRadius * 0.55,
      curveSegments: 4,
      steps: 1,
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  };

  const capMiddleParts = [];
  const addBox = (width, height, depth, material, x, y, z, outerWall = false) => {
    const part = new THREE.Mesh(
      createRoundedBoxGeometry(
        width,
        height,
        depth,
        Math.min(width, height, depth) * 0.3
      ),
      material
    );
    part.position.set(x, y, z);
    part.castShadow = true;
    part.receiveShadow = true;
    assembly.add(part);
    if (!outerWall) capMiddleParts.push(part);
    return part;
  };

  const railWidth = 0.055;
  const centerRubberWidth = GUTTER_CAP_WIDTH_WORLD * 0.58;
  const panelWidth = (GUTTER_CAP_WIDTH_WORLD - centerRubberWidth - railWidth * 2) / 2;
  const capLift = 0.04;
  const baseHeight = 0.1;
  const baseY = LANE_SURFACE_Y + 0.02 + capLift;
  const deckY = LANE_SURFACE_Y + 0.065 + capLift;

  addBox(
    GUTTER_CAP_WIDTH_WORLD,
    baseHeight,
    capLength,
    returnBaseMaterial,
    capCenterX,
    baseY,
    capCenterZ
  );
  const attachmentWidth = 0.08;
  const attachmentHeight = 0.05;
  const attachmentDepth = capLength;
  const rightLaneGutterEdgeX =
    offsetX +
    SECOND_LANE_CENTER_X + LANE_WIDTH / 2 + GUTTER_WIDTH_WORLD;
  const attachmentX = rightLaneGutterEdgeX + attachmentWidth / 2 - 0.01;
  addBox(
    attachmentWidth,
    attachmentHeight,
    attachmentDepth,
    returnPanelMaterial,
    attachmentX,
    deckY,
    capCenterZ,
    true
  );
  if (collisionEnabled) {
    const attachmentBody = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(
        attachmentX,
        deckY,
        capCenterZ
      )
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(
        attachmentWidth / 2,
        attachmentHeight / 2,
        attachmentDepth / 2
      )
        .setFriction(0.65)
        .setRestitution(0),
      attachmentBody
    );
  }
  addBox(
    panelWidth,
    0.018,
    capLength - 0.04,
    returnPanelMaterial,
    capCenterX - centerRubberWidth / 2 - railWidth - panelWidth / 2,
    deckY,
    capCenterZ
  );
  addBox(
    panelWidth,
    0.018,
    capLength - 0.04,
    returnPanelMaterial,
    capCenterX + centerRubberWidth / 2 + railWidth + panelWidth / 2,
    deckY,
    capCenterZ
  );
  addBox(
    centerRubberWidth,
    0.022,
    capLength - 0.04,
    returnRubberMaterial,
    capCenterX,
    deckY + 0.012,
    capCenterZ
  );

  const railY = LANE_SURFACE_Y + 0.105 + capLift;
  for (const railX of [
    capCenterX - GUTTER_CAP_WIDTH_WORLD / 2 + railWidth / 2,
    capCenterX + GUTTER_CAP_WIDTH_WORLD / 2 - railWidth / 2,
  ]) {
    addBox(
      railWidth,
      0.085,
      capLength,
      returnRailMaterial,
      railX,
      railY,
      capCenterZ,
      true
    );
  }

  const seamDepth = 0.018;
  const seamHeight = 0.024;
  const seamStartZ = capEndZ + 0.55;
  const seamSpacing = 0.95;
  for (let seamZ = seamStartZ; seamZ < capStartZ - 0.35; seamZ += seamSpacing) {
    addBox(
      GUTTER_CAP_WIDTH_WORLD - railWidth * 2,
      seamHeight,
      seamDepth,
      returnRailMaterial,
      capCenterX,
      deckY + 0.018,
      seamZ
    );
    for (const boltX of [
      capCenterX - GUTTER_CAP_WIDTH_WORLD / 2 + railWidth * 1.45,
      capCenterX + GUTTER_CAP_WIDTH_WORLD / 2 - railWidth * 1.45,
    ]) {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.008, 8),
        returnBoltMaterial
      );
      bolt.position.set(boltX, deckY + 0.034, seamZ);
      bolt.castShadow = true;
      bolt.receiveShadow = true;
      assembly.add(bolt);
      capMiddleParts.push(bolt);
    }
  }

  // Scale around the lower edge so the cap grows upward without lifting off
  // the lane surface.
  // Add about five inches of height at the game's 0.6 world-units-per-foot scale.
  const capHeightScale = 3.0;
  const oneInchWorld = (1 / 12) * WORLD_UNITS_PER_FOOT;
  const capBaseY = baseY - 0.025;
  assembly.scale.y = capHeightScale;
  assembly.position.y =
    LANE_SURFACE_Y - capBaseY * capHeightScale - 0.2 - oneInchWorld;
  const middleWallClearance = 0.18;
  for (const part of capMiddleParts) {
    part.position.y += middleWallClearance / capHeightScale;
  }
  scene.add(assembly);
}

const ballReturnHousingMaterial = new THREE.MeshStandardMaterial({
  color: 0x151a20,
  roughness: 0.28,
  metalness: 0.42,
  side: THREE.DoubleSide,
});
const ballReturnHousingEdgeMaterial = new THREE.MeshStandardMaterial({
  color: 0x2b333c,
  roughness: 0.25,
  metalness: 0.58,
  side: THREE.DoubleSide,
});
const ballReturnOpeningMaterial = new THREE.MeshStandardMaterial({
  color: 0x030507,
  roughness: 0.5,
  metalness: 0.2,
});
const ballReturnRailMaterial = new THREE.MeshStandardMaterial({
  color: 0x26313b,
  roughness: 0.22,
  metalness: 0.82,
});
const ballReturnGeometryCache = new Map();
function getBallReturnGeometry(key, factory) {
  if (!ballReturnGeometryCache.has(key)) {
    ballReturnGeometryCache.set(key, factory());
  }
  return ballReturnGeometryCache.get(key);
}

function createBallReturnSystem(offsetX = 0, collisionEnabled = true) {
  const system = new THREE.Group();
  system.name = "ball return system";
  system.userData.visualOnly = true;

  const housingMaterial = ballReturnHousingMaterial;
  const housingEdgeMaterial = ballReturnHousingEdgeMaterial;
  const openingMaterial = ballReturnOpeningMaterial;
  const railMaterial = ballReturnRailMaterial;

  const roundedBox = (width, height, depth, radius) => {
    const cornerRadius = Math.min(radius, width / 2 - 0.001, height / 2 - 0.001);
    const shape = new THREE.Shape();
    const left = -width / 2;
    const right = width / 2;
    const bottom = -height / 2;
    const top = height / 2;
    shape.moveTo(left + cornerRadius, bottom);
    shape.lineTo(right - cornerRadius, bottom);
    shape.quadraticCurveTo(right, bottom, right, bottom + cornerRadius);
    shape.lineTo(right, top - cornerRadius);
    shape.quadraticCurveTo(right, top, right - cornerRadius, top);
    shape.lineTo(left + cornerRadius, top);
    shape.quadraticCurveTo(left, top, left, top - cornerRadius);
    shape.lineTo(left, bottom + cornerRadius);
    shape.quadraticCurveTo(left, bottom, left + cornerRadius, bottom);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: cornerRadius * 0.45,
      bevelThickness: cornerRadius * 0.45,
      curveSegments: 8,
    });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  };

  const addBox = (geometry, material, position) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    system.add(mesh);
    return mesh;
  };

  const addStaticInstances = (geometry, material, positions, rotationX, name) => {
    const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
    const matrix = new THREE.Matrix4().makeRotationX(rotationX);
    for (let index = 0; index < positions.length; index += 1) {
      matrix.setPosition(positions[index].x, positions[index].y, positions[index].z);
      mesh.setMatrixAt(index, matrix);
    }
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    system.add(mesh);
    return mesh;
  };

  // The housing sits directly on the room floor, like the full-size return
  // in the reference.  Keep the opening comfortably larger than the ball so
  // it reads as functional instead of decorative.
  const housingWidth = 0.92;
  const housingHeight = 1.6;
  const housingDepth = BALL_RETURN_HOUSING_DEPTH_WORLD;
  // Place the rear of the cover five feet back from the foul line, then let
  // its smooth shell slope four feet toward the lane.
  const housingBaseZ = BALL_RETURN_HOUSING_BASE_Z;
  const housingZ = housingBaseZ + housingDepth / 2;
  const floorTopY = floor.position.y + 0.1;
  const returnHeight = 1.5 * WORLD_UNITS_PER_FOOT;
  const returnDeckY = floorTopY + returnHeight;
  const outletY = returnDeckY + 0.14;
  const housingY = floorTopY + housingHeight / 2;

  const createSlopedHousingGeometry = () => {
    const sectionCount = 8;
    const sectionPoints = 8;
    const positions = [];
    const indices = [];
    // The lane-facing end is the low end; the shell rises back toward its
    // housing base instead of lifting as it approaches the lane.
    const heights = [1.24, 1.29, 1.35, 1.42, 1.49, 1.55, 1.59, 1.6];
    const widthScales = [0.78, 0.9, 0.97, 1, 1, 0.98, 0.94, 0.88];

    for (let sectionIndex = 0; sectionIndex < sectionCount; sectionIndex += 1) {
      const progress = sectionIndex / (sectionCount - 1);
      const height = heights[sectionIndex];
      const halfWidth = (housingWidth / 2) * widthScales[sectionIndex];
      const z = progress * housingDepth;
      const points = [
        [-halfWidth * 0.78, 0],
        [halfWidth * 0.78, 0],
        [halfWidth * 0.98, height * 0.12],
        [halfWidth, height * 0.7],
        [halfWidth * 0.78, height],
        [-halfWidth * 0.78, height],
        [-halfWidth, height * 0.7],
        [-halfWidth * 0.98, height * 0.12],
      ];
      for (const [x, y] of points) positions.push(x, y, z);
    }

    for (let sectionIndex = 0; sectionIndex < sectionCount - 1; sectionIndex += 1) {
      const currentStart = sectionIndex * sectionPoints;
      const nextStart = currentStart + sectionPoints;
      for (let pointIndex = 0; pointIndex < sectionPoints; pointIndex += 1) {
        const nextPoint = (pointIndex + 1) % sectionPoints;
        indices.push(
          currentStart + pointIndex,
          nextStart + pointIndex,
          currentStart + nextPoint,
          currentStart + nextPoint,
          nextStart + pointIndex,
          nextStart + nextPoint
        );
      }
    }

    // Close the rear end. The lane-facing cap is replaced by a recessed
    // outlet ring below so the U-frame can sit flush inside the shell.
    const rearCenter = positions.length / 3;
    positions.push(0, heights[0] * 0.45, 0);
    const backStart = (sectionCount - 1) * sectionPoints;
    const backCenter = positions.length / 3;
    positions.push(0, heights[sectionCount - 1] * 0.45, housingDepth);
    for (let pointIndex = 0; pointIndex < sectionPoints; pointIndex += 1) {
      const nextPoint = (pointIndex + 1) % sectionPoints;
      indices.push(rearCenter, pointIndex, nextPoint);
      indices.push(backCenter, backStart + pointIndex, backStart + nextPoint);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  };

  addBox(
    getBallReturnGeometry("sloped-housing", createSlopedHousingGeometry),
    housingMaterial,
    new THREE.Vector3(BALL_RETURN_CENTER_X, floorTopY, housingBaseZ)
  );

  const frontHalfWidth = (housingWidth / 2) * 0.78;
  const frontHeight = 1.24;
  const frontRingShape = new THREE.Shape();
  frontRingShape.moveTo(-frontHalfWidth * 0.78, 0);
  frontRingShape.lineTo(frontHalfWidth * 0.78, 0);
  frontRingShape.quadraticCurveTo(frontHalfWidth, frontHeight * 0.12, frontHalfWidth, frontHeight * 0.7);
  frontRingShape.quadraticCurveTo(frontHalfWidth * 0.98, frontHeight, frontHalfWidth * 0.78, frontHeight);
  frontRingShape.lineTo(-frontHalfWidth * 0.78, frontHeight);
  frontRingShape.quadraticCurveTo(-frontHalfWidth * 0.98, frontHeight, -frontHalfWidth, frontHeight * 0.7);
  frontRingShape.quadraticCurveTo(-frontHalfWidth, frontHeight * 0.12, -frontHalfWidth * 0.78, 0);
  const outletHole = new THREE.Path();
  const holeHalfWidth = 0.58 / 2;
  const holeBottom = outletY - floorTopY - 0.46 / 2;
  const holeTop = outletY - floorTopY + 0.46 / 2;
  outletHole.moveTo(-holeHalfWidth, holeBottom);
  outletHole.lineTo(holeHalfWidth, holeBottom);
  outletHole.lineTo(holeHalfWidth, holeTop);
  outletHole.lineTo(-holeHalfWidth, holeTop);
  outletHole.closePath();
  frontRingShape.holes.push(outletHole);
  const frontRing = new THREE.Mesh(
    getBallReturnGeometry(
      "front-ring",
      () => new THREE.ShapeGeometry(frontRingShape)
    ),
    housingMaterial
  );
  frontRing.position.set(BALL_RETURN_CENTER_X, floorTopY, housingBaseZ + housingDepth - 0.002);
  frontRing.castShadow = true;
  frontRing.receiveShadow = true;
  system.add(frontRing);

  // Leave the outlet cavity open so the ball has a clear path through the
  // return instead of placing a dark solid panel behind the gray frame.
  const frameWidth = 0.72;
  const frameHeight = 0.55;
  const frameThickness = 0.07;
  const frameBottom = -frameHeight / 2;
  const frameTop = frameHeight / 2;
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-frameWidth / 2, frameBottom);
  frameShape.lineTo(-frameWidth / 2, frameTop);
  frameShape.lineTo(frameWidth / 2, frameTop);
  frameShape.lineTo(frameWidth / 2, frameBottom);
  frameShape.lineTo(frameWidth / 2 - frameThickness, frameBottom);
  frameShape.lineTo(frameWidth / 2 - frameThickness, frameTop - frameThickness);
  frameShape.lineTo(-frameWidth / 2 + frameThickness, frameTop - frameThickness);
  frameShape.lineTo(-frameWidth / 2 + frameThickness, frameBottom);
  frameShape.closePath();
  const frameGeometry = getBallReturnGeometry(
    "outlet-frame",
    () => new THREE.ShapeGeometry(frameShape)
  );
  addBox(
    frameGeometry,
    housingEdgeMaterial,
    new THREE.Vector3(
      BALL_RETURN_CENTER_X,
      outletY + 0.03,
      housingBaseZ + housingDepth + 0.001
    )
  );

  const housingFrontZ = housingBaseZ + housingDepth;
  const railStartZ = housingFrontZ;
  const railLength = BALL_RETURN_RAIL_LENGTH_WORLD;
  const railEndZ = railStartZ + railLength;
  const trayCenterZ = (railStartZ + railEndZ) / 2;
  // Set the rail tops just beneath the bottom edge of the ball outlet.
  const railY = outletY - 0.24;
  const outerRailGuardWidth = 0.08;
  const outerRailClearGap = BALL_DIAMETER_WORLD - 0.01;
  const middleRailWidth = 0.11;
  // Measure from the middle plate's outside edge to the outer guard's inside
  // edge, rather than using the rail center-to-center distance.
  const outerRailOffset =
    middleRailWidth / 2 + outerRailClearGap + outerRailGuardWidth / 2;
  // Keep the outside rails as the ball channel. The middle pair is replaced
  // by one connected rounded rectangle below.
  addStaticInstances(
    getBallReturnGeometry(
      "outer-rail",
      () => new THREE.CylinderGeometry(0.025, 0.032, railLength, 16)
    ),
    railMaterial,
    [-outerRailOffset, outerRailOffset].map(
      (railOffset) =>
        new THREE.Vector3(
          BALL_RETURN_CENTER_X + railOffset,
          railY,
          (railStartZ + railEndZ) / 2
        )
    ),
    Math.PI / 2,
    "ball return outer rails"
  );

  const middleFrameWidth = 0.11;
  const middleFrameDepth = railLength;
  const middleFrameRadius = 0.045;
  const middleFrameThickness = 0.025;
  const middleFrameShape = new THREE.Shape();
  const middleFrameLeft = -middleFrameWidth / 2;
  const middleFrameRight = middleFrameWidth / 2;
  const middleFrameBottom = -middleFrameDepth / 2;
  const middleFrameTop = middleFrameDepth / 2;
  middleFrameShape.moveTo(middleFrameLeft + middleFrameRadius, middleFrameBottom);
  middleFrameShape.lineTo(middleFrameRight - middleFrameRadius, middleFrameBottom);
  middleFrameShape.quadraticCurveTo(middleFrameRight, middleFrameBottom, middleFrameRight, middleFrameBottom + middleFrameRadius);
  middleFrameShape.lineTo(middleFrameRight, middleFrameTop - middleFrameRadius);
  middleFrameShape.quadraticCurveTo(middleFrameRight, middleFrameTop, middleFrameRight - middleFrameRadius, middleFrameTop);
  middleFrameShape.lineTo(middleFrameLeft + middleFrameRadius, middleFrameTop);
  middleFrameShape.quadraticCurveTo(middleFrameLeft, middleFrameTop, middleFrameLeft, middleFrameTop - middleFrameRadius);
  middleFrameShape.lineTo(middleFrameLeft, middleFrameBottom + middleFrameRadius);
  middleFrameShape.quadraticCurveTo(middleFrameLeft, middleFrameBottom, middleFrameLeft + middleFrameRadius, middleFrameBottom);
  const middleFrameHole = new THREE.Path();
  const middleHoleInset = middleFrameThickness;
  const middleHoleRadius = Math.max(0.01, middleFrameRadius - middleHoleInset);
  const middleHoleLeft = middleFrameLeft + middleHoleInset;
  const middleHoleRight = middleFrameRight - middleHoleInset;
  const middleHoleBottom = middleFrameBottom + middleHoleInset;
  const middleHoleTop = middleFrameTop - middleHoleInset;
  middleFrameHole.moveTo(middleHoleLeft + middleHoleRadius, middleHoleBottom);
  middleFrameHole.lineTo(middleHoleRight - middleHoleRadius, middleHoleBottom);
  middleFrameHole.quadraticCurveTo(middleHoleRight, middleHoleBottom, middleHoleRight, middleHoleBottom + middleHoleRadius);
  middleFrameHole.lineTo(middleHoleRight, middleHoleTop - middleHoleRadius);
  middleFrameHole.quadraticCurveTo(middleHoleRight, middleHoleTop, middleHoleRight - middleHoleRadius, middleHoleTop);
  middleFrameHole.lineTo(middleHoleLeft + middleHoleRadius, middleHoleTop);
  middleFrameHole.quadraticCurveTo(middleHoleLeft, middleHoleTop, middleHoleLeft, middleHoleTop - middleHoleRadius);
  middleFrameHole.lineTo(middleHoleLeft, middleHoleBottom + middleHoleRadius);
  middleFrameHole.quadraticCurveTo(middleHoleLeft, middleHoleBottom, middleHoleLeft + middleHoleRadius, middleHoleBottom);
  const roundedFrameGeometry = getBallReturnGeometry(
    "middle-return-frame",
    () => {
      const geometry = new THREE.ExtrudeGeometry(middleFrameShape, {
        depth: middleFrameThickness,
        bevelEnabled: true,
        bevelSegments: 5,
        bevelSize: 0.012,
        bevelThickness: 0.008,
      });
      geometry.rotateX(-Math.PI / 2);
      return geometry;
    }
  );
  const roundedFrame = new THREE.Mesh(roundedFrameGeometry, railMaterial);
  roundedFrame.position.set(
    BALL_RETURN_CENTER_X,
    railY,
    (railStartZ + railEndZ) / 2
  );
  roundedFrame.castShadow = true;
  roundedFrame.receiveShadow = true;
  system.add(roundedFrame);

  const rackWidth = outerRailOffset * 2 + outerRailGuardWidth;
  const addRackCollider = (width, height, depth, x, y, z, rotationZ = 0) => {
    if (!collisionEnabled) return;
    const body = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x + offsetX, y, z)
    );
    body.setRotation(
      {
        x: 0,
        y: 0,
        z: Math.sin(rotationZ / 2),
        w: Math.cos(rotationZ / 2),
      },
      true
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, height / 2, depth / 2)
        .setFriction(BALL_FRICTION)
        .setRestitution(0),
      body
    );
  };

  // Invisible collision surfaces make the open rack physically functional.
  const rackHalfWidth = rackWidth / 2;
  const rackSlope = THREE.MathUtils.degToRad(4);
  for (const side of [-1, 1]) {
    addRackCollider(
      rackHalfWidth,
      0.024,
      railLength,
      BALL_RETURN_CENTER_X + side * rackHalfWidth / 2,
      railY + 0.02,
      (railStartZ + railEndZ) / 2,
      side < 0 ? rackSlope : -rackSlope
    );
  }
  for (const railOffset of [-outerRailOffset, outerRailOffset]) {
    addRackCollider(
      0.064,
      0.064,
      railLength,
      BALL_RETURN_CENTER_X + railOffset,
      railY,
      (railStartZ + railEndZ) / 2
    );
    addRackCollider(
      outerRailGuardWidth,
      0.24,
      railLength,
      BALL_RETURN_CENTER_X + railOffset,
      railY + 0.12,
      (railStartZ + railEndZ) / 2
    );
  }
  addRackCollider(
    0.11,
    middleFrameThickness,
    railLength,
    BALL_RETURN_CENTER_X,
    railY + middleFrameThickness / 2,
    (railStartZ + railEndZ) / 2
  );

  const postTopY = railY - 0.08;
  const postHeight = postTopY - floorTopY;
  const supportZs = [railStartZ + 0.25, railEndZ - 0.2];
  addStaticInstances(
    getBallReturnGeometry(
      "support-crossbar",
      () => new THREE.BoxGeometry(0.11, 0.045, 0.06)
    ),
    railMaterial,
    supportZs.map(
      (supportZ) => new THREE.Vector3(BALL_RETURN_CENTER_X, railY - 0.08, supportZ)
    ),
    0,
    "ball return support crossbars"
  );
  addStaticInstances(
    getBallReturnGeometry(
      "support-post",
      () => new THREE.BoxGeometry(0.06, postHeight, 0.06)
    ),
    railMaterial,
    supportZs.flatMap((supportZ) =>
      [-0.055, 0.055].map(
        (supportOffset) =>
          new THREE.Vector3(
            BALL_RETURN_CENTER_X + supportOffset,
            floorTopY + postHeight / 2,
            supportZ
          )
      )
    ),
    0,
    "ball return support posts"
  );

  // Keep only the raised outside pieces; the solid surface beneath the rails
  // is intentionally open so the return reads as an exposed rail assembly.
  const trayWidth = rackWidth;
  const trayDepth = railLength;
  addPlayerCollisionBox(housingWidth, housingDepth, BALL_RETURN_CENTER_X + offsetX, housingZ);
  addPlayerCollisionBox(trayWidth, trayDepth, BALL_RETURN_CENTER_X + offsetX, trayCenterZ);
  addStaticInstances(
    getBallReturnGeometry(
      "outer-rail-guard",
      () => roundedBox(outerRailGuardWidth, 0.13, trayDepth, 0.018)
    ),
    housingEdgeMaterial,
    [-1, 1].map(
      (side) =>
        new THREE.Vector3(
          BALL_RETURN_CENTER_X + side * outerRailOffset,
          railY,
          trayCenterZ
        )
    ),
    0,
    "ball return outer rail guards"
  );
  addBox(
    getBallReturnGeometry(
      "tray-end-cap",
      () => roundedBox(trayWidth, 0.06, 0.065, 0.018)
    ),
    housingEdgeMaterial,
    new THREE.Vector3(
      BALL_RETURN_CENTER_X,
      railY,
      trayCenterZ + trayDepth / 2 - 0.025
    )
  );

  addStaticInstances(
    getBallReturnGeometry(
      "return-bolt",
      () => new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12)
    ),
    returnBoltMaterial,
    [-1, 1].map(
      (side) =>
        new THREE.Vector3(
          BALL_RETURN_CENTER_X + side * 0.25,
          outletY - 0.11,
          housingZ + housingDepth / 2 + 0.055
        )
    ),
    Math.PI / 2,
    "ball return outlet bolts"
  );

  system.position.x = offsetX;
  scene.add(system);
  return system;
}

function createFoulLineSensorHousing({
  x =
    LANE_WIDTH / 2 +
    GUTTER_WIDTH_WORLD +
    GUTTER_CAP_WIDTH_WORLD / 2 -
    GUTTER_CAP_GUTTER_OVERLAP,
  z = APPROACH_START_Z + 0.3 / 2,
  width = GUTTER_CAP_WIDTH_WORLD,
  depth = 0.225,
} = {}) {
  const housing = new THREE.Group();
  housing.name = "foul line light";
  housing.userData.visualOnly = true;
  housing.position.set(x, LANE_SURFACE_Y, z);
  // Match the taller profile of the adjacent gutter cap while keeping the
  // light's layered proportions intact.
  housing.scale.y = 1.35;

  const createRoundedBoxGeometry = (boxWidth, boxHeight, boxDepth, radius) => {
    const cornerRadius = Math.min(
      radius,
      boxWidth / 2 - 0.001,
      boxHeight / 2 - 0.001
    );
    const shape = new THREE.Shape();
    const left = -boxWidth / 2;
    const right = boxWidth / 2;
    const bottom = -boxHeight / 2;
    const top = boxHeight / 2;
    shape.moveTo(left + cornerRadius, bottom);
    shape.lineTo(right - cornerRadius, bottom);
    shape.quadraticCurveTo(right, bottom, right, bottom + cornerRadius);
    shape.lineTo(right, top - cornerRadius);
    shape.quadraticCurveTo(right, top, right - cornerRadius, top);
    shape.lineTo(left + cornerRadius, top);
    shape.quadraticCurveTo(left, top, left, top - cornerRadius);
    shape.lineTo(left, bottom + cornerRadius);
    shape.quadraticCurveTo(left, bottom, left + cornerRadius, bottom);

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: boxDepth,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: cornerRadius * 0.5,
      bevelThickness: cornerRadius * 0.5,
      curveSegments: 6,
      steps: 1,
    });
    geometry.translate(0, 0, -boxDepth / 2);
    return geometry;
  };

  const addPart = (
    partWidth,
    partHeight,
    partDepth,
    material,
    y,
    partZ,
    cornerRadius = Math.min(partWidth, partHeight, partDepth) * 0.28
  ) => {
    const part = new THREE.Mesh(
      createRoundedBoxGeometry(
        partWidth,
        partHeight,
        partDepth,
        cornerRadius
      ),
      material
    );
    part.position.set(0, y, partZ);
    part.castShadow = true;
    part.receiveShadow = true;
    housing.add(part);
    return part;
  };

  const bodyHeight = 0.142;
  const bodyY = bodyHeight / 2;
  addPart(width, bodyHeight, depth, foulSensorBodyMaterial, bodyY, 0, 0.045);

  const redPanelHeight = bodyHeight / 3;
  const redPanelThickness = 0.02;
  const redPanelDepth = depth * 0.82;
  const redPanelY = redPanelHeight / 2 + 0.008;
  const redPanelX = width / 2 + redPanelThickness / 2 - 0.001;
  for (const panelX of [-redPanelX, redPanelX]) {
    addPart(
      redPanelThickness,
      redPanelHeight,
      redPanelDepth,
      foulSensorRedMaterial,
      redPanelY,
      0,
      0.001
    ).position.x = panelX;
  }

  const raisedWidth = width * 0.38;
  const raisedHeight = 0.006;
  const topY = bodyHeight - raisedHeight / 2;
  addPart(raisedWidth, raisedHeight, depth * 0.58, foulSensorTopMaterial, topY, -0.012);

  const detailY = bodyHeight - 0.001;
  addPart(width * 0.16, 0.006, depth * 0.08, foulSensorDetailMaterial, detailY, -0.04);
  addPart(width * 0.16, 0.006, depth * 0.08, foulSensorDetailMaterial, detailY, 0.04);

  scene.add(housing);
  return housing;
}

createGutter(-1);
createGutter(1);
createGutterApproachRamp(-1);
createGutterApproachRamp(1);
createAdjacentLaneVisual(SECOND_LANE_CENTER_X);
fillBetweenLaneApproaches();
addApproachEndDrop(
  SECOND_LANE_CENTER_X / 2,
  SECOND_LANE_CENTER_X + APPROACH_WIDTH_WORLD
);
createSeatingArea();
addApproachDots(SECOND_LANE_CENTER_X);
for (const section of LANE_DESIGN.brownSections) {
  addBrownSections(section.boards, section.startFeet, SECOND_LANE_CENTER_X);
}
createGutter(-1, SECOND_LANE_CENTER_X);
createGutter(1, SECOND_LANE_CENTER_X);
createGutterApproachRamp(-1, SECOND_LANE_CENTER_X);
createGutterApproachRamp(1, SECOND_LANE_CENTER_X);
createWall({
  x: SECOND_LANE_CENTER_X - WALL_OUTER_EDGE_X,
  z: (WALL_START_Z + WALL_END_Z) / 2,
  width: WALL_THICKNESS,
  depth: WALL_LENGTH,
  physics: false,
});
function createVisualLanePair(pairStartX, firstLaneIndex) {
  const laneCenters = [pairStartX, pairStartX + SECOND_LANE_CENTER_X];
  for (const [laneOffset, centerX] of laneCenters.entries()) {
    createAdjacentLaneVisual(centerX, firstLaneIndex + laneOffset);
    createGutter(-1, centerX);
    createGutter(1, centerX);
    createGutterApproachRamp(-1, centerX);
    createGutterApproachRamp(1, centerX);
  }
}

function createVisualPinEnclosure(pairStartX) {
  const pairCenterX = pairStartX + SECOND_LANE_CENTER_X / 2;
  const pinWallZ = (WALL_START_Z + WALL_END_Z) / 2;

  for (const side of [-1, 1]) {
    createWall({
      x: pairCenterX + side * (SECOND_LANE_CENTER_X / 2 + WALL_OUTER_EDGE_X),
      z: pinWallZ,
      width: WALL_THICKNESS,
      depth: WALL_LENGTH,
      physics: false,
    });
  }

  createWall({
    x: pairCenterX,
    z: pinWallZ,
    width: WALL_THICKNESS,
    depth: WALL_LENGTH,
    physics: false,
  });

  createWall({
    x: pairCenterX,
    z: WALL_START_Z,
    width: SECOND_LANE_CENTER_X - 2 * WALL_OUTER_EDGE_X - WALL_THICKNESS,
    depth: FRONT_WALL_DEPTH,
    physics: false,
  });
  createWall({
    x: pairCenterX,
    z: WALL_END_Z - BACK_WALL_DEPTH / 2,
    width: SECOND_LANE_CENTER_X + 2 * (GUTTER_WIDTH_WORLD + WALL_THICKNESS),
    depth: BACK_WALL_DEPTH,
    physics: false,
  });
}

function connectAdjacentGutters(leftLaneCenterX, rightLaneCenterX) {
  const connectionStartX =
    leftLaneCenterX + LANE_WIDTH / 2 + GUTTER_WIDTH_WORLD;
  const connectionEndX = rightLaneCenterX - LANE_WIDTH / 2;
  const connectionWidth = connectionEndX - connectionStartX;
  if (connectionWidth <= 0) return;

  const gutterConnection = new THREE.Mesh(
    new THREE.BoxGeometry(
      connectionWidth,
      0.04,
      LANE_SURFACE_LENGTH_WORLD
    ),
    gutterMaterial
  );
  gutterConnection.position.set(
    (connectionStartX + connectionEndX) / 2,
    LANE_SURFACE_Y - 0.04,
    lane.position.z
  );
  gutterConnection.receiveShadow = true;
  scene.add(gutterConnection);
}

// Add a second visual lane pair to the right of the current lane pair.
const visualLanePairGap =
  SECOND_LANE_CENTER_X - LANE_WIDTH - GUTTER_WIDTH_WORLD;
const visualLanePairStartX =
  SECOND_LANE_CENTER_X * 2 - visualLanePairGap + GUTTER_WIDTH_WORLD;
// The original pair plus nine visual pairs provides 20 lanes total.
const visualLanePairStarts = Array.from(
  { length: 9 },
  (_, pairIndex) => visualLanePairStartX * (pairIndex + 1)
);
const playableLaneCenters = [
  0,
  SECOND_LANE_CENTER_X,
  ...visualLanePairStarts.flatMap((pairStartX) => [
    pairStartX,
    pairStartX + SECOND_LANE_CENTER_X,
  ]),
];
let activeLaneCenterX = 0;
let laneMode = "single";
let activePairIndex = 0;
let pairShotIndex = 0;
createVisualLanePair(visualLanePairStartX, 2);
createVisualPinEnclosure(visualLanePairStartX);
fillBetweenLaneApproaches(visualLanePairStartX);
addApproachEndDrop(
  visualLanePairStartX + SECOND_LANE_CENTER_X / 2,
  SECOND_LANE_CENTER_X + APPROACH_WIDTH_WORLD
);
addApproachDots(visualLanePairStartX);
addApproachDots(visualLanePairStartX + SECOND_LANE_CENTER_X);
for (const section of LANE_DESIGN.brownSections) {
  addBrownSections(section.boards, section.startFeet, visualLanePairStartX);
  addBrownSections(
    section.boards,
    section.startFeet,
    visualLanePairStartX + SECOND_LANE_CENTER_X
  );
}
createRightGutterCap();
createSeatingArea(visualLanePairStartX);
createRightGutterCap(visualLanePairStartX);

// Add the remaining visual lane pairs using the same spacing and fixtures as
// the existing pair. These lanes are display-only; gameplay remains on lanes 1-2.
for (let pairIndex = 1; pairIndex < visualLanePairStarts.length; pairIndex += 1) {
  const pairStartX = visualLanePairStarts[pairIndex];
  const firstLaneIndex = pairIndex * 2 + 2;
  createVisualLanePair(pairStartX, firstLaneIndex);
  createVisualPinEnclosure(pairStartX);
  fillBetweenLaneApproaches(pairStartX);
  addApproachEndDrop(
    pairStartX + SECOND_LANE_CENTER_X / 2,
    SECOND_LANE_CENTER_X + APPROACH_WIDTH_WORLD
  );
  addApproachDots(pairStartX);
  addApproachDots(pairStartX + SECOND_LANE_CENTER_X);
  for (const section of LANE_DESIGN.brownSections) {
    addBrownSections(section.boards, section.startFeet, pairStartX);
    addBrownSections(
      section.boards,
      section.startFeet,
      pairStartX + SECOND_LANE_CENTER_X
    );
  }
  createSeatingArea(pairStartX);
  createRightGutterCap(pairStartX);
}

// Ball returns sit between each odd/even lane pair.
const lanePairCenters = [
  BALL_RETURN_CENTER_X,
  ...visualLanePairStarts.map((pairStartX) => pairStartX + SECOND_LANE_CENTER_X / 2),
];
for (const pairCenterX of lanePairCenters) {
  createBallReturnSystem(pairCenterX - BALL_RETURN_CENTER_X);
}

// Pinsetters are lane-specific fixtures. Build one visual setter and sweep
// assembly for every lane while keeping the lane centers in their paired layout.
for (const laneCenterX of playableLaneCenters.slice(1)) {
  for (const piece of pinsetterPieces) {
    const clone = piece.clone();
    clone.position.x += laneCenterX;
    scene.add(clone);
    visualPinsetterCopies.push({ clone, laneCenterX });
  }
  for (const part of [pinSweep, ...sweepArms]) {
    const clone = part.clone();
    clone.position.x += laneCenterX;
    scene.add(clone);
    visualSweepCopies.push({ clone, isSweepBar: part === pinSweep, laneCenterX });
  }
}

// Add a substantial cabinet and support frame so every lane has a visible,
// physical-looking pinsetter body behind the pin deck.
for (const laneCenterX of playableLaneCenters) {
  const housing = new THREE.Group();
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(LANE_WIDTH + 2 * GUTTER_WIDTH_WORLD, 0.46, 0.5),
    pinsetterMaterial
  );
  cabinet.position.set(0, pinsetterBaseY + 0.5, PIN_DECK_BACK_Z - 0.12);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  housing.add(cabinet);

  for (const side of [-1, 1]) {
    const support = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.82, 0.24),
      pinsetterMaterial
    );
    support.position.set(
      side * (LANE_WIDTH / 2 + GUTTER_WIDTH_WORLD * 0.72),
      pinsetterBaseY + 0.12,
      PIN_DECK_BACK_Z - 0.08
    );
    support.castShadow = true;
    support.receiveShadow = true;
    housing.add(support);
  }

  housing.position.x = laneCenterX;
  scene.add(housing);
  visualPinsetterHousings.push({ housing, laneCenterX });
}

createConnectedSeatingFloor();
createStairGapBoxes();
createSpectatorLoungeDecor();
createFoulLineSensorHousing();
mergeSpectatorStaticGeometry();

for (const instancedMesh of [lane, approach, foulLine, laneBoardLines, approachBoardLines, arrows, ...staticLaneInstances.values()]) {
  instancedMesh.instanceMatrix.needsUpdate = true;
  instancedMesh.computeBoundingSphere();
}

function createAdditionalLanePhysics(centerX) {
  const laneBody = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(centerX, 0, lane.position.z)
  );
  physicsWorld.createCollider(
    RAPIER.ColliderDesc.cuboid(LANE_WIDTH / 2, 0.1, LANE_SURFACE_LENGTH_WORLD / 2)
      .setFriction(LANE_FRICTION)
      .setRestitution(0.08),
    laneBody
  );

  const approachBody = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(centerX, 0, APPROACH_CENTER_Z)
  );
  physicsWorld.createCollider(
    RAPIER.ColliderDesc.cuboid(
      APPROACH_WIDTH_WORLD / 2,
      0.1,
      APPROACH_LENGTH_WORLD / 2
    )
      .setFriction(LANE_FRICTION)
      .setRestitution(0.04),
    approachBody
  );
}

function createPinDeckPhysics(centerX) {
  const pinDeckCenterZ = (WALL_START_Z + WALL_END_Z) / 2;
  const pinDeckDepth = WALL_START_Z - WALL_END_Z;
  const deckBody = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(centerX, LANE_SURFACE_Y - 0.02, pinDeckCenterZ)
  );
  physicsWorld.createCollider(
    RAPIER.ColliderDesc.cuboid(LANE_WIDTH / 2, 0.08, pinDeckDepth / 2)
      .setFriction(LANE_FRICTION)
      .setRestitution(0.08),
    deckBody
  );

  for (const side of [-1, 1]) {
    const wallBody = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(
        centerX + side * WALL_OUTER_EDGE_X,
        WALL_BASE_Y + WALL_HEIGHT / 2,
        pinDeckCenterZ
      )
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cuboid(WALL_THICKNESS / 2, WALL_HEIGHT / 2, pinDeckDepth / 2)
        .setFriction(0.72)
        .setRestitution(0.32),
      wallBody
    );
  }
}

for (const laneCenterX of playableLaneCenters.slice(1)) {
  createAdditionalLanePhysics(laneCenterX);
}
for (const laneCenterX of playableLaneCenters) {
  createPinDeckPhysics(laneCenterX);
}

const pins = [];

function setPinOpacity(pin, opacity) {
  pin.group.traverse((object) => {
    if (!object.isMesh) return;
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    for (const material of materials) {
      material.transparent = opacity < 1;
      material.opacity = opacity;
      material.depthWrite = opacity >= 1;
    }
  });
}

function createPin(x, z) {
  const pin = new THREE.Group();

  const pinProfile = [
    new THREE.Vector2(0.16, 0),
    new THREE.Vector2(0.2, 0.06),
    new THREE.Vector2(0.23, 0.25),
    new THREE.Vector2(0.24, 0.45),
    new THREE.Vector2(0.21, 0.68),
    new THREE.Vector2(0.16, 0.82),
    new THREE.Vector2(0.12, 0.98),
    new THREE.Vector2(0.13, 1.1),
    new THREE.Vector2(0.18, 1.18),
    new THREE.Vector2(0.19, 1.38),
    new THREE.Vector2(0.17, 1.52),
    new THREE.Vector2(0.1, 1.62),
    new THREE.Vector2(0, 1.66),
  ];

  const body = new THREE.Mesh(
    new THREE.LatheGeometry(pinProfile, 32),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.35 })
  );
  body.castShadow = true;
  pin.add(body);

  const stripeMaterial = new THREE.MeshStandardMaterial({
    color: 0xb51f2a,
    roughness: 0.4,
  });

  for (const stripe of [
    { radius: 0.12, y: 1.0 },
    { radius: 0.13, y: 1.1 },
    { radius: 0.15, y: 1.2 },
  ]) {
    const stripeMesh = new THREE.Mesh(
      new THREE.TorusGeometry(stripe.radius, 0.022, 10, 32),
      stripeMaterial
    );
    stripeMesh.position.y = stripe.y;
    stripeMesh.rotation.x = Math.PI / 2;
    stripeMesh.castShadow = true;
    pin.add(stripeMesh);
  }

  pin.scale.setScalar(PIN_HEIGHT_WORLD / PIN_REFERENCE_HEIGHT);
  pin.position.set(x, LANE_SURFACE_Y, z);
  const pinState = {
    group: pin,
    origin: new THREE.Vector3(x, LANE_SURFACE_Y, z),
    knocked: false,
    centerOfMassHeight: PIN_HEIGHT_WORLD * PIN_CENTER_OF_MASS_RATIO,
    physicsBody: null,
  };

  const pinBody = physicsWorld.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, LANE_SURFACE_Y + pinState.centerOfMassHeight, z)
      .setLinearDamping(0.24)
      .setAngularDamping(0.42)
      .setCanSleep(true)
      .setCcdEnabled(true)
      .setAdditionalSolverIterations(2)
  );
  const pinScale = PIN_HEIGHT_WORLD / PIN_REFERENCE_HEIGHT;
  const pinColliderParts = [
    // Overlapping sections follow the visible LatheGeometry profile from the
    // foot through the head. The unscaled masses sum to PIN_BASE_MASS_KG.
    { halfHeight: 0.1, radius: 0.18, center: 0.12, mass: 0.22 },
    { halfHeight: 0.14, radius: 0.23, center: 0.34, mass: 0.32 },
    { halfHeight: 0.15, radius: 0.24, center: 0.54, mass: 0.28 },
    { halfHeight: 0.14, radius: 0.21, center: 0.74, mass: 0.2 },
    { halfHeight: 0.12, radius: 0.17, center: 0.9, mass: 0.14 },
    { halfHeight: 0.12, radius: 0.145, center: 1.08, mass: 0.12 },
    { halfHeight: 0.11, radius: 0.17, center: 1.26, mass: 0.12 },
    { halfHeight: 0.12, radius: 0.14, center: 1.47, mass: 0.08 },
    { radius: 0.06, center: 1.6, mass: 0.05 },
  ];
  for (const part of pinColliderParts) {
    const collider = part.radius && part.halfHeight
      ? RAPIER.ColliderDesc.cylinder(part.halfHeight * pinScale, part.radius * pinScale)
      : RAPIER.ColliderDesc.ball(part.radius * pinScale);
    physicsWorld.createCollider(
      collider
        .setTranslation(0, part.center * pinScale - pinState.centerOfMassHeight, 0)
        .setMass(part.mass * PIN_MASS_SCALE)
        .setFriction(PIN_FRICTION)
        .setRestitution(PIN_RESTITUTION),
      pinBody
    );
  }
  pinState.physicsBody = pinBody;
  pins.push(pinState);
  scene.add(pin);
}

for (let row = 0; row < 4; row += 1) {
  for (let column = 0; column <= row; column += 1) {
    createPin(
      (column - row / 2) * PIN_SPACING_WORLD,
      PIN_FRONT_Z - row * PIN_SPACING_WORLD
    );
  }
}

// The adjacent lane mirrors the current pin formation visually. Its pins are
// display-only until that lane receives its own ball and physics state.
const visualPinCopies = [];
for (const pin of pins) {
  const adjacentPin = pin.group.clone();
  adjacentPin.position.x += SECOND_LANE_CENTER_X;
  scene.add(adjacentPin);
  visualPinCopies.push({ group: adjacentPin, laneCenterX: SECOND_LANE_CENTER_X });
}

// The added lane pairs are visual-only, matching the existing adjacent lane.
// Duplicate their pin formations onto both lanes without changing gameplay
// physics, which remain owned by the original playable pair.
for (const pairStartX of visualLanePairStarts) {
  for (const laneOffset of [pairStartX, pairStartX + SECOND_LANE_CENTER_X]) {
    for (const pin of pins) {
      const pairPin = pin.group.clone();
      pairPin.position.x += laneOffset;
      scene.add(pairPin);
      visualPinCopies.push({ group: pairPin, laneCenterX: laneOffset });
    }
  }
}

function updateActiveLaneVisualPins() {
  for (const { group, laneCenterX } of visualPinCopies) {
    group.visible = Math.abs(laneCenterX - activeLaneCenterX) > 0.001;
  }
}

function sectionOilDensity(section, distanceFeet, boardNumber) {
  const sectionStart = Math.min(section.startFeet, section.endFeet);
  const sectionEnd = Math.max(section.startFeet, section.endFeet);
  if (distanceFeet < sectionStart || distanceFeet > sectionEnd) return 0;

  const sectionCenter = (section.startBoard + section.endBoard) / 2;
  const sectionHalfWidth = (section.endBoard - section.startBoard + 1) / 2;
  const boardDistance = Math.abs(boardNumber - sectionCenter);
  const boardCoverage = THREE.MathUtils.clamp(
    1 - Math.max(0, boardDistance - sectionHalfWidth) / 2,
    0,
    1
  );
  return (section.oilMicroliters / maxOilMicroliters) * boardCoverage;
}

function getOilDensity(x, distanceFeet) {
  const boardNumber = (BOARD_COUNT + 1) / 2 + x / BOARD_WIDTH;
  const sections = [...oilPattern.forward, ...oilPattern.reverse];
  const totalDensity = sections.reduce(
    (density, section) => density + sectionOilDensity(section, distanceFeet, boardNumber),
    0
  );
  return THREE.MathUtils.clamp(totalDensity, 0, 1);
}

function getVisualOilDensity(boardNumber, distanceFeet) {
  if (distanceFeet > 40) return 0;

  const distanceProgress = THREE.MathUtils.clamp(distanceFeet / 40, 0, 1);
  const centerBoard = (BOARD_COUNT + 1) / 2;
  const boardDistance = Math.abs(boardNumber - centerBoard);
  const outerHalfWidth = THREE.MathUtils.lerp(17.5, 11.5, distanceProgress);

  if (boardDistance > outerHalfWidth) return 0;

  const coreProgress = THREE.MathUtils.clamp(distanceFeet / 31, 0, 1);
  const coreHalfWidth = THREE.MathUtils.lerp(10, 5.5, coreProgress);
  return boardDistance <= coreHalfWidth ? 0.9 : 0.28;
}

function createOilHeatmap() {
  const tilesByDensity = new Map();

  for (let distanceIndex = 0; distanceIndex < oilPattern.distanceFeet; distanceIndex += 1) {
    for (let boardNumber = 1; boardNumber <= BOARD_COUNT; boardNumber += 1) {
      const oilDensity = getVisualOilDensity(boardNumber, distanceIndex + 0.5);
      if (oilDensity === 0) continue;

      const densityKey = oilDensity.toFixed(2);
      let densityTiles = tilesByDensity.get(densityKey);
      if (!densityTiles) {
        densityTiles = { oilDensity, positions: [] };
        tilesByDensity.set(densityKey, densityTiles);
      }
      densityTiles.positions.push({
        x: boardCenter(boardNumber),
        z: LANE_FRONT_Z - (distanceIndex + 0.5) * WORLD_UNITS_PER_FOOT,
      });
    }
  }

  for (const laneCenterX of playableLaneCenters) {
    for (const { oilDensity, positions } of tilesByDensity.values()) {
      const material = new THREE.MeshBasicMaterial({
        color: oilMaterialColor,
        transparent: true,
        opacity: 0.04 + oilDensity * 0.1,
        depthWrite: false,
      });
      const tiles = new THREE.InstancedMesh(
        oilHeatmapGeometry,
        material,
        positions.length
      );
      const tileMatrix = new THREE.Matrix4();
      for (const [index, position] of positions.entries()) {
        tileMatrix.makeTranslation(
          laneCenterX + position.x,
          LANE_SURFACE_Y + 0.014,
          position.z
        );
        tiles.setMatrixAt(index, tileMatrix);
      }
      tiles.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      tiles.instanceMatrix.needsUpdate = true;
      tiles.computeBoundingSphere();
      tiles.renderOrder = 1;
      tiles.visible = false;
      oilBandMaterials.push({ material, oilDensity, laneCenterX, mesh: tiles });
      scene.add(tiles);
    }
  }
}

createOilHeatmap();

const ballMaterial = new THREE.MeshStandardMaterial({
  color: 0x2864d7,
  roughness: 0.25,
  metalness: 0.2,
  emissive: 0x000000,
});
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(BALL_RADIUS_WORLD, 32, 20),
  ballMaterial
);
ball.position.copy(BALL_START_POSITION);
ball.castShadow = true;
scene.add(ball);

const ballPhysicsBody = physicsWorld.createRigidBody(
  RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(BALL_START_POSITION.x, BALL_START_POSITION.y, BALL_START_POSITION.z)
    .setGravityScale(0)
    .setLinearDamping(0)
    .setAngularDamping(0.04)
    .setCcdEnabled(true)
    .setAdditionalSolverIterations(2)
);
physicsWorld.createCollider(
  RAPIER.ColliderDesc.ball(BALL_RADIUS_WORLD)
    .setMass(BALL_MASS_KG)
    .setFriction(BALL_FRICTION)
    .setRestitution(BALL_RESTITUTION),
  ballPhysicsBody
);

const launchGuide = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -7),
  ]),
  new THREE.LineBasicMaterial({ color: 0xf8d477, transparent: true, opacity: 0.85 })
);
launchGuide.visible = false;
scene.add(launchGuide);

const ballHoleMaterial = new THREE.MeshStandardMaterial({
  color: 0x000000,
  roughness: 1,
  metalness: 0,
});

const ballHoleGroup = new THREE.Group();
ball.add(ballHoleGroup);

function addBallHole(normal, radius) {
  const surfaceNormal = normal.normalize();
  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 0.012, 20),
    ballHoleMaterial
  );
  hole.position.copy(surfaceNormal).multiplyScalar(BALL_RADIUS_WORLD * 0.997);
  hole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), surfaceNormal);
  hole.castShadow = true;
  ballHoleGroup.add(hole);
}

// One thumb hole above two close finger holes, roughly 3 inches lower.
// The holes face the player and rotate toward the right side with the
// axis-rotation setting.
addBallHole(new THREE.Vector3(0, 0.98, 0.18), BALL_RADIUS_WORLD * 0.17);
addBallHole(new THREE.Vector3(-0.16, 0.35, 0.92), BALL_RADIUS_WORLD * 0.12);
addBallHole(new THREE.Vector3(0.16, 0.35, 0.92), BALL_RADIUS_WORLD * 0.12);

const aimRaycaster = new THREE.Raycaster();
const screenCenter = new THREE.Vector2(0, 0);
let isBallTargeted = false;
let savedCameraState = null;

function updateBallHighlight() {
  aimRaycaster.setFromCamera(screenCenter, camera);
  isBallTargeted = aimRaycaster.intersectObject(ball, false).length > 0;
  ballMaterial.emissive.setHex(isBallTargeted ? 0x75b8ff : 0x000000);
  ballMaterial.emissiveIntensity = isBallTargeted ? 1.4 : 0;
}

const rollStatus = document.querySelector("#roll-status");
const scorecardFrames = [...document.querySelectorAll(".score-frame")];
const scorecardTotal = document.querySelector("#scorecard-total");
const aimControls = document.querySelector("#aim-controls");
const oilToggle = document.querySelector("#oil-toggle input");
const followBallToggle = document.querySelector("#follow-ball-toggle input");
const patternSelect = document.querySelector("#pattern-select");
const backdropSelect = document.querySelector("#backdrop-select");
const ballSpeedInput = document.querySelector("#ball-speed");
const revRateInput = document.querySelector("#rev-rate");
const axisRotationInput = document.querySelector("#axis-rotation");
const ballSpeedValue = document.querySelector("#ball-speed-value");
const revRateValue = document.querySelector("#rev-rate-value");
const axisRotationValue = document.querySelector("#axis-rotation-value");
const settingsMenu = document.querySelector("#settings-menu");
const ballSettingsPanel = document.querySelector("#ball-settings");
const exitSettingsButton = document.querySelector("#exit-settings");
const startPlayButton = document.querySelector("#start-play");
const startPairButton = document.querySelector("#start-pair");
const startSettingsButton = document.querySelector("#start-settings");
const startTabs = [...document.querySelectorAll("[data-start-tab]")];
const startPanels = [...document.querySelectorAll("[data-start-panel]")];

// Keep ball controls separate from the Backspace settings panel so they can
// stay available as a compact control in the lower-right corner.
document.body.appendChild(ballSettingsPanel);

const ballSettings = {
  speedMph: Number(ballSpeedInput.value),
  revRateRpm: Number(revRateInput.value),
  axisRotationDegrees: Number(axisRotationInput.value),
};

function updateBallHoleRotation() {
  // Positive Y rotation moves the player-facing holes toward the right.
  ballHoleGroup.rotation.y = THREE.MathUtils.degToRad(ballSettings.axisRotationDegrees);
}

function updateBallSettings() {
  ballSettings.speedMph = Number(ballSpeedInput.value);
  ballSettings.revRateRpm = Number(revRateInput.value);
  ballSettings.axisRotationDegrees = Number(axisRotationInput.value);
  updateBallHoleRotation();
  ballSpeedValue.textContent = `${ballSettings.speedMph} MPH`;
  revRateValue.textContent = `${ballSettings.revRateRpm} RPM`;
  axisRotationValue.textContent = `${ballSettings.axisRotationDegrees}°`;
}

for (const input of [ballSpeedInput, revRateInput, axisRotationInput]) {
  input.addEventListener("input", updateBallSettings);
}
updateBallSettings();

function updateOilVisualization() {
  const lightBlue = new THREE.Color(0xb9efff);
  const darkBlue = new THREE.Color(0x075985);
  const activePairStart = activePairIndex * 2;
  const isLaneInPlay = (laneCenterX) => {
    if (laneMode === "pair") {
      return [
        playableLaneCenters[activePairStart],
        playableLaneCenters[activePairStart + 1],
      ].some((pairLaneCenter) => Math.abs(pairLaneCenter - laneCenterX) < 0.001);
    }
    return Math.abs(laneCenterX - activeLaneCenterX) < 0.001;
  };
  for (const { material, oilDensity, laneCenterX, mesh } of oilBandMaterials) {
    mesh.visible = isLaneInPlay(laneCenterX);
    if (oilToggle.checked) {
      material.color.copy(lightBlue).lerp(darkBlue, oilDensity);
      material.opacity = 0.12 + oilDensity * 0.24;
    } else {
      material.color.copy(oilMaterialColor);
      material.opacity = 0.035 + oilDensity * 0.08;
    }
  }
}

oilToggle.addEventListener("change", updateOilVisualization);
updateOilVisualization();

function loadPattern(patternId) {
  if (patternId !== "house-shot") return;
  updateOilVisualization();
  setRollStatus("House Shot loaded");
}

patternSelect.addEventListener("change", () => loadPattern(patternSelect.value));
patternSelect.addEventListener("click", () => loadPattern(patternSelect.value));

function loadBackdrop(backdropId) {
  if (backdropId !== "retro-atomic" || !backdropPanelMaterial) return;
  const texture = new THREE.TextureLoader().load(
    "/retro-atomic-bowling-pattern.png"
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  backdropPanelMaterial.map = texture;
  backdropPanelMaterial.color.set(0xffffff);
  backdropPanelMaterial.needsUpdate = true;
  setRollStatus("Retro Atomic backdrop loaded");
}

backdropSelect.addEventListener("change", () => loadBackdrop(backdropSelect.value));
backdropSelect.addEventListener("click", () => loadBackdrop(backdropSelect.value));
loadBackdrop(backdropSelect.value);
let ballInPlay = false;
let ballInReturnChannel = false;
let ballInGutter = false;
let ballGutterSide = 0;
let ballGutterTransition = 0;
let pinResetAnimation = null;
let shotsThisFrame = 0;
let frameCompleteAfterRoll = false;
let resetPinsAfterRoll = false;
let pinsStandingBeforeRoll = 10;
let currentFrameIndex = 0;
let currentFrameRolls = [];
let scoreFrames = Array.from({ length: 10 }, () => ({ rolls: [] }));
let gameComplete = false;
let resetTimer = 0;
let resetWaitElapsed = 0;
let rollElapsed = 0;
let hookDirection = 0;
let ballSpinRadiansPerSecond = 0;
let launchAngle = 0;
let followBallDuringRoll = false;
let isPinCameraActive = false;
let ballReturnAnimation = null;
const ballVelocity = new THREE.Vector3();
const FOLLOW_RESET_DELAY_SECONDS = LANE_TEMPLATE.animations.followResetDelaySeconds;
const NORMAL_RESET_DELAY_SECONDS = LANE_TEMPLATE.animations.normalResetDelaySeconds;
const PIN_SETTLE_GRACE_SECONDS = LANE_TEMPLATE.animations.pinSettleGraceSeconds;
const BALL_RETURN_RAIL_Y =
  floor.position.y + 0.1 + 1.5 * WORLD_UNITS_PER_FOOT + 0.14 - 0.24;
const BALL_RETURN_RAIL_SURFACE_Y = BALL_RETURN_RAIL_Y + 0.032;
const BALL_RETURN_BALL_Y = BALL_RETURN_RAIL_SURFACE_Y + BALL_RADIUS_WORLD - 0.15;

function formatScoreRoll(value, rollIndex, rolls) {
  if (value === 10) return "X";
  if (value === 0) return "–";
  if (rollIndex === 1 && rolls[0] + value === 10) return "/";
  return String(value);
}

function getScoringRolls() {
  return scoreFrames.flatMap((frame) => frame.rolls);
}

function calculateFrameScores() {
  const allRolls = getScoringRolls();
  const scores = Array(10).fill(null);
  let rollIndex = 0;
  for (let frameIndex = 0; frameIndex < 10; frameIndex += 1) {
    const rolls = scoreFrames[frameIndex].rolls;
    if (frameIndex === 9) {
      const openTenthFrame = rolls.length >= 2 && rolls[0] + rolls[1] < 10;
      if (openTenthFrame || rolls.length >= 3) {
        scores[frameIndex] = rolls.reduce((sum, roll) => sum + roll, 0);
      }
      break;
    }
    if (rolls[0] === 10) {
      if (allRolls.length >= rollIndex + 3) {
        scores[frameIndex] = 10 + allRolls[rollIndex + 1] + allRolls[rollIndex + 2];
      }
      rollIndex += 1;
    } else if (rolls.length >= 2) {
      const framePins = rolls[0] + rolls[1];
      if (framePins === 10) {
        if (allRolls.length > rollIndex + 2) scores[frameIndex] = 10 + allRolls[rollIndex + 2];
      } else {
        scores[frameIndex] = framePins;
      }
      rollIndex += 2;
    } else {
      break;
    }
  }
  return scores;
}

function renderScorecard() {
  const frameScores = calculateFrameScores();
  let runningTotal = 0;
  let completedTotal = 0;
  scorecardFrames.forEach((element, frameIndex) => {
    const rolls = scoreFrames[frameIndex].rolls;
    const rollsElement = element.querySelector(".score-frame-rolls");
    const totalElement = element.querySelector(".score-frame-total");
    rollsElement.textContent = rolls.map((roll, index) => formatScoreRoll(roll, index, rolls)).join(" ");
    if (frameScores[frameIndex] === null) {
      totalElement.textContent = "—";
    } else {
      runningTotal += frameScores[frameIndex];
      completedTotal = runningTotal;
      totalElement.textContent = String(runningTotal);
    }
    element.classList.toggle("active", !gameComplete && frameIndex === currentFrameIndex);
  });
  scorecardTotal.textContent = String(completedTotal);
}

function recordBowlingRoll(knockedDown) {
  currentFrameRolls.push(knockedDown);
  scoreFrames[currentFrameIndex].rolls = [...currentFrameRolls];
  renderScorecard();
}

renderScorecard();

function resetBowlingGameState() {
  shotsThisFrame = 0;
  frameCompleteAfterRoll = false;
  resetPinsAfterRoll = false;
  pinsStandingBeforeRoll = 10;
  currentFrameIndex = 0;
  currentFrameRolls = [];
  scoreFrames = Array.from({ length: 10 }, () => ({ rolls: [] }));
  gameComplete = false;
  renderScorecard();
}

function resetPinsOnActiveLane() {
  pinsStandingBeforeRoll = 10;
  for (const pin of pins) {
    pin.physicsBody.setTranslation(
      { x: pin.origin.x, y: pin.origin.y + pin.centerOfMassHeight, z: pin.origin.z },
      true
    );
    pin.knocked = false;
    pin.group.visible = true;
    setPinOpacity(pin, 1);
    pin.physicsBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    pin.physicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    pin.physicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    pin.physicsBody.setGravityScale(PIN_GRAVITY_SCALE, true);
    pin.physicsBody.wakeUp();
  }
}

function setActiveLane(centerX, resetPins = false) {
  const deltaX = centerX - activeLaneCenterX;
  if (deltaX === 0 && !resetPins) return;
  activeLaneCenterX = centerX;
  updateActiveLaneVisualPins();
  updateOilVisualization();
  const ballTranslation = ballPhysicsBody.translation();
  ballPhysicsBody.setTranslation(
    { x: ballTranslation.x + deltaX, y: ballTranslation.y, z: ballTranslation.z },
    true
  );
  for (const pin of pins) {
    pin.origin.x += deltaX;
    const translation = pin.physicsBody.translation();
    pin.physicsBody.setTranslation(
      { x: translation.x + deltaX, y: translation.y, z: translation.z },
      true
    );
  }
  if (resetPins) resetPinsOnActiveLane();
  syncPhysicsToScene();
}

function selectLaneMode(mode) {
  laneMode = mode;
  pairShotIndex = 0;
  if (mode === "pair") {
    activePairIndex = Math.floor(Math.random() * (playableLaneCenters.length / 2));
    setActiveLane(playableLaneCenters[activePairIndex * 2], true);
  } else {
    const randomLaneIndex = Math.floor(Math.random() * playableLaneCenters.length);
    setActiveLane(playableLaneCenters[randomLaneIndex], true);
  }
  placeBallOnRack();
}

function advancePairLane() {
  if (laneMode !== "pair") return;
  pairShotIndex += 1;
  const nextLaneIndex = activePairIndex * 2 + (pairShotIndex % 2);
  // Keep both shots of a frame on the same lane. Alternate to the other lane
  // only after the frame reset has finished.
  setActiveLane(playableLaneCenters[nextLaneIndex]);
}

function getActiveRackCenterX() {
  const laneIndex = playableLaneCenters.indexOf(activeLaneCenterX);
  return lanePairCenters[Math.floor(laneIndex / 2)] ?? BALL_RETURN_CENTER_X;
}

function placeBallOnRack() {
  const rackPosition = {
    x: getActiveRackCenterX(),
    y: BALL_RETURN_BALL_Y,
    z: BALL_RETURN_RACK_Z,
  };
  ball.visible = true;
  ball.position.set(rackPosition.x, rackPosition.y, rackPosition.z);
  ballPhysicsBody.setTranslation(rackPosition, true);
  ballPhysicsBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  ballPhysicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setGravityScale(0, true);
}

placeBallOnRack();
syncPhysicsToScene();
updateShotLights();
setRollStatus("");

function setRollStatus(message) {
  rollStatus.textContent = message;
}

function isPinOnSpot(pin) {
  const translation = pin.physicsBody.translation();
  const deckHalfWidth = LANE_WIDTH / 2;
  const isOnPinDeck =
    Math.abs(translation.x - activeLaneCenterX) <= deckHalfWidth &&
    translation.z <= WALL_START_Z &&
    translation.z >= WALL_END_Z &&
    translation.y >= LANE_SURFACE_Y + pin.centerOfMassHeight - PIN_HEIGHT_WORLD * 0.25;
  const horizontalOffset = Math.hypot(
    translation.x - pin.origin.x,
    translation.z - pin.origin.z
  );
  const rotation = pin.physicsBody.rotation();
  const upDirection = new THREE.Vector3(0, 1, 0).applyQuaternion(
    new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w)
  );
  return (
    isOnPinDeck &&
    horizontalOffset <= PIN_SPACING_WORLD * 0.45 &&
    upDirection.y >= 0.7
  );
}

function standingPinCount() {
  return pins.reduce((count, pin) => count + (isPinOnSpot(pin) ? 1 : 0), 0);
}

function throwBall() {
  if (
    !isBallView ||
    gameComplete ||
    ballInPlay ||
    resetTimer > 0 ||
    pinResetAnimation ||
    ballReturnAnimation
  ) return;

  const direction = new THREE.Vector3(
    Math.sin(launchAngle),
    0,
    -Math.cos(launchAngle)
  ).normalize();
  const speedWorldUnitsPerSecond = ballSettings.speedMph * 5280 / 3600 * WORLD_UNITS_PER_FOOT;
  ballVelocity.copy(direction).multiplyScalar(speedWorldUnitsPerSecond);
  ballPhysicsBody.setLinvel({ x: ballVelocity.x, y: 0, z: ballVelocity.z }, true);
  const axisRotation = THREE.MathUtils.degToRad(ballSettings.axisRotationDegrees);
  hookDirection = -Math.sin(axisRotation);
  ballSpinRadiansPerSecond = ballSettings.revRateRpm * Math.PI * 2 / 60;
  followBallDuringRoll = followBallToggle.checked;
  isPinCameraActive = false;
  ballInReturnChannel = false;
  ballInGutter = false;
  ballGutterSide = 0;
  ballGutterTransition = 0;
  ballPhysicsBody.setGravityScale(0, true);
  ballInPlay = true;
  rollElapsed = 0;
  launchGuide.visible = false;
  setRollStatus("Rolling…");
}

function enterBallView() {
  savedCameraState = {
    position: camera.position.clone(),
    yaw,
    pitch,
  };
  ball.position.set(activeLaneCenterX, BALL_FOUL_POSITION.y, BALL_FOUL_POSITION.z);
  ball.rotation.set(0, 0, 0);
  ballPhysicsBody.setTranslation(
    { x: activeLaneCenterX, y: BALL_FOUL_POSITION.y, z: BALL_FOUL_POSITION.z },
    true
  );
  ballPhysicsBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  ballPhysicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  ballInReturnChannel = false;
  ballInGutter = false;
  ballGutterSide = 0;
  ballGutterTransition = 0;
  ballPhysicsBody.setGravityScale(0, true);
  launchAngle = 0;
  camera.position.set(activeLaneCenterX, BALL_FOUL_POSITION.y + 1.1, LANE_FRONT_Z + 1.4);
  yaw = 0;
  pitch = -0.16;
  isBallView = true;
  aimControls.classList.add("visible");
  setRollStatus("Ball view • Space to throw • Backspace to exit");
}

function exitBallView() {
  if (!isBallView || !savedCameraState) return;
  camera.position.copy(savedCameraState.position);
  yaw = savedCameraState.yaw;
  pitch = savedCameraState.pitch;
  savedCameraState = null;
  isBallView = false;
  aimControls.classList.remove("visible");
  launchGuide.visible = false;
  setRollStatus(ballInPlay ? "Rolling…" : "");
}

function finishRoll() {
  ballInPlay = false;
  ballPhysicsBody.setGravityScale(0, true);
  aimControls.classList.remove("visible");
  rollElapsed = 0;
  hookDirection = 0;
  ballSpinRadiansPerSecond = 0;
  ballVelocity.set(0, 0, 0);
  ballPhysicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  ball.visible = false;
  const standingPins = standingPinCount();
  const knockedDown = Math.max(0, pinsStandingBeforeRoll - standingPins);
  pinsStandingBeforeRoll = standingPins;
  const frameKnockedDown = pins.length - standingPins;
  const shotNumber = shotsThisFrame + 1;
  shotsThisFrame = shotNumber;
  recordBowlingRoll(knockedDown);
  updateShotLights();
  const isStrike = shotNumber === 1 && knockedDown === pins.length;
  const isTenthFrame = currentFrameIndex === 9;
  const firstRoll = currentFrameRolls[0];
  const isTenthFrameBonus = isTenthFrame && (
    (firstRoll === 10 && currentFrameRolls.length < 3) ||
    (currentFrameRolls.length === 2 && firstRoll + currentFrameRolls[1] === 10)
  );
  frameCompleteAfterRoll = isTenthFrame
    ? (firstRoll === 10 ? currentFrameRolls.length >= 3 : currentFrameRolls.length >= 2 && firstRoll + currentFrameRolls[1] < 10)
    : isStrike || shotNumber >= 2;
  resetPinsAfterRoll = isStrike || frameCompleteAfterRoll || isTenthFrameBonus;
  if (frameCompleteAfterRoll) {
    if (currentFrameIndex === 9) {
      gameComplete = true;
    } else {
      currentFrameIndex += 1;
      currentFrameRolls = [];
    }
  }
  renderScorecard();
  if (followBallDuringRoll && isBallView) {
    // Keep the follow camera on the pins once the ball reaches them. The
    // pinsetter reset owns this view until it finishes.
    isPinCameraActive = true;
    updatePinCamera();
  }
  const result = isStrike
    ? "Strike!"
    : frameKnockedDown === pins.length
      ? "Spare!"
      : `${knockedDown} pin${knockedDown === 1 ? "" : "s"} down`;
  setRollStatus(
    frameCompleteAfterRoll
      ? (gameComplete ? `${result} Game complete` : `${result} Resetting…`)
      : `${result} • ${isTenthFrameBonus ? "Bonus shot" : "Shot 2"} ready…`
  );
  resetTimer = followBallDuringRoll
    ? FOLLOW_RESET_DELAY_SECONDS
    : NORMAL_RESET_DELAY_SECONDS;
  resetWaitElapsed = 0;
}

function setPinsetterOffset(offsetY) {
  for (const piece of pinsetterPieces) {
    piece.position.y = piece.userData.baseY + (Math.abs(activeLaneCenterX) < 0.001 ? offsetY : 0);
  }
  for (const { clone, laneCenterX } of visualPinsetterCopies) {
    const laneOffset = Math.abs(laneCenterX - activeLaneCenterX) < 0.001 ? offsetY : 0;
    clone.position.y = clone.userData.baseY + laneOffset;
  }
  for (const { housing, laneCenterX } of visualPinsetterHousings) {
    housing.position.y = Math.abs(laneCenterX - activeLaneCenterX) < 0.001
      ? offsetY * 0.7
      : 0;
  }
}

function setSweepPose(y, z) {
  const applySweepPose = (bar, arms) => {
    bar.position.y = y;
    bar.position.z = z;
    const armLength = z - sweepArmEndZ;
    for (const arm of arms) {
      arm.scale.z = armLength / sweepArmLength;
      arm.position.y = y;
      arm.position.z = (z + sweepArmEndZ) / 2;
    }
  };
  const restoreSweepPart = (part, isSweepBar) => {
    part.position.y = part.userData.baseY;
    part.position.z = part.userData.baseZ;
    if (!isSweepBar) part.scale.z = part.userData.baseScaleZ;
  };
  if (Math.abs(activeLaneCenterX) < 0.001) {
    applySweepPose(pinSweep, sweepArms);
  } else {
    restoreSweepPart(pinSweep, true);
    for (const arm of sweepArms) restoreSweepPart(arm, false);
  }
  for (const { clone, isSweepBar, laneCenterX } of visualSweepCopies) {
    const isActiveLane = Math.abs(laneCenterX - activeLaneCenterX) < 0.001;
    if (isSweepBar) {
      if (isActiveLane) applySweepPose(clone, []);
      else restoreSweepPart(clone, true);
    } else {
      if (isActiveLane) {
        const armLength = z - sweepArmEndZ;
        clone.scale.z = armLength / sweepArmLength;
        clone.position.y = y;
        clone.position.z = (z + sweepArmEndZ) / 2;
      } else {
        restoreSweepPart(clone, false);
      }
    }
  }
}

function resetBallForNextShot() {
  ballInReturnChannel = false;
  ballInGutter = false;
  ballGutterSide = 0;
  ballGutterTransition = 0;
  ballPhysicsBody.setGravityScale(0, true);
  ballPhysicsBody.setTranslation(
    { x: activeLaneCenterX, y: BALL_FOUL_POSITION.y, z: BALL_FOUL_POSITION.z },
    true
  );
  ballPhysicsBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  ballPhysicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
}

function startBallReturnAnimation(resetPins = false, advanceLane = false) {
  if (advanceLane) advancePairLane();
  ballReturnAnimation = {
    elapsed: 0,
    delay: 1.5,
    hold: 0,
    started: false,
    travelDuration: 1.35,
    startZ: BALL_RETURN_OUTLET_Z,
    endZ: BALL_RETURN_RACK_Z,
    side: Math.random() < 0.5 ? -1 : 1,
  };
  ballInReturnChannel = false;
  ballInGutter = false;
  ballGutterSide = 0;
  ballGutterTransition = 0;
  ballPhysicsBody.setGravityScale(0, true);
  ballPhysicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setTranslation(
    {
      x: getActiveRackCenterX() + ballReturnAnimation.side * 0.008,
      y: BALL_RETURN_BALL_Y,
      z: BALL_RETURN_OUTLET_Z,
    },
    true
  );
  ballPhysicsBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  ball.visible = false;
  setRollStatus("Ball returning…");
}

function updateBallReturnAnimation(deltaSeconds) {
  if (!ballReturnAnimation) return;
  const animation = ballReturnAnimation;
  animation.elapsed += deltaSeconds;
  if (animation.elapsed < animation.delay) return;
  if (!animation.started) {
    animation.started = true;
    ball.visible = true;
    ballPhysicsBody.setGravityScale(0, true);
  }
  const travelProgress = THREE.MathUtils.clamp(
    (animation.elapsed - animation.delay) / animation.travelDuration,
    0,
    1
  );
  ballPhysicsBody.setTranslation(
    {
      x: getActiveRackCenterX() + animation.side * 0.008,
      y: BALL_RETURN_BALL_Y,
      z: THREE.MathUtils.lerp(animation.startZ, animation.endZ, travelProgress),
    },
    true
  );
  ballPhysicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  if (travelProgress < 1) return;
  ballPhysicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
  ballPhysicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);

  animation.hold += deltaSeconds;
  if (animation.hold < 0.35) return;
  ballReturnAnimation = null;
  syncPhysicsToScene();
  setRollStatus("");
}

function startPinResetAnimation(cameraOnPins, replaceRack = false, advanceLane = false) {
  const standingPins = replaceRack ? [] : pins.filter(isPinOnSpot).map((pin) => {
    const translation = pin.physicsBody.translation();
    const rotation = pin.physicsBody.rotation();
    return {
      pin,
      translation: { x: translation.x, y: translation.y, z: translation.z },
      rotation: { x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w },
    };
  });
  const fallenPins = replaceRack ? [...pins] : pins.filter((pin) => !isPinOnSpot(pin));
  for (const pin of pins) {
    pin.physicsBody.setGravityScale(PIN_GRAVITY_SCALE, true);
    pin.physicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    pin.physicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  pinResetAnimation = {
    elapsed: 0,
    standingPins,
    fallenPins,
    replaceRack,
    advanceLane,
    fallenPinsHidden: false,
    cameraOnPins,
    startSweepY: pinSweep.position.y,
    startSweepZ: pinSweep.position.z,
  };
  isPinCameraActive = cameraOnPins;
  if (cameraOnPins) updatePinCamera();
  aimControls.classList.remove("visible");
  setRollStatus("Pinsetter resetting…");
}

function updatePinResetAnimation(deltaSeconds) {
  if (!pinResetAnimation) return;
  const animation = pinResetAnimation;
  animation.elapsed += deltaSeconds;
  const phases = LANE_TEMPLATE.animations.resetPhases;
  let phaseStart = 0;
  let phaseName = phases[phases.length - 1][0];
  let phaseProgress = 1;
  for (const [candidateName, duration] of phases) {
    if (animation.elapsed <= phaseStart + duration) {
      phaseName = candidateName;
      phaseProgress = THREE.MathUtils.clamp(
        (animation.elapsed - phaseStart) / duration,
        0,
        1
      );
      break;
    }
    phaseStart += duration;
  }
  const ease = (value) => value * value * (3 - 2 * value);
  const easedProgress = ease(phaseProgress);
  const setterDownOffset = LANE_TEMPLATE.animations.setterDownOffset;
  const pinLift = PIN_HEIGHT_WORLD * LANE_TEMPLATE.animations.pinLiftRatio;
  let setterOffset = 0;
  let currentPinLift = 0;
  const sweepDownY =
    LANE_SURFACE_Y + LANE_TEMPLATE.animations.sweepDownHeight;
  const sweepBackZ =
    CHANNEL_START_Z - LANE_TEMPLATE.animations.sweepBackOffset;

  if (phaseName === "setterDown") {
    setSweepPose(pinSweep.userData.baseY, animation.startSweepZ);
    setterOffset = THREE.MathUtils.lerp(0, setterDownOffset, easedProgress);
    // Keep the pins at their starting height until the setter has reached
    // its lowest point for the first time.
    currentPinLift = 0;
  } else if (phaseName === "setterUp") {
    setSweepPose(pinSweep.userData.baseY, animation.startSweepZ);
    setterOffset = THREE.MathUtils.lerp(setterDownOffset, 0, easedProgress);
    currentPinLift = THREE.MathUtils.lerp(0, pinLift, easedProgress);
  } else if (phaseName === "sweepDown") {
    setSweepPose(THREE.MathUtils.lerp(animation.startSweepY, sweepDownY, easedProgress), animation.startSweepZ);
    currentPinLift = pinLift;
  } else if (phaseName === "sweepBack") {
    setSweepPose(sweepDownY, THREE.MathUtils.lerp(animation.startSweepZ, sweepBackZ, easedProgress));
    currentPinLift = pinLift;
  } else if (phaseName === "sweepForward") {
    setSweepPose(sweepDownY, THREE.MathUtils.lerp(sweepBackZ, animation.startSweepZ, easedProgress));
    currentPinLift = pinLift;
  } else if (phaseName === "sweepUp") {
    setSweepPose(
      THREE.MathUtils.lerp(sweepDownY, pinSweep.userData.baseY, easedProgress),
      animation.startSweepZ
    );
    currentPinLift = pinLift;
  } else if (phaseName === "setterPlace") {
    setSweepPose(pinSweep.userData.baseY, animation.startSweepZ);
    setterOffset = THREE.MathUtils.lerp(0, setterDownOffset, easedProgress);
    currentPinLift = THREE.MathUtils.lerp(pinLift, 0, easedProgress);
  } else {
    setSweepPose(
      pinSweep.userData.baseY,
      animation.startSweepZ
    );
    setterOffset = THREE.MathUtils.lerp(setterDownOffset, 0, easedProgress);
  }

  if (animation.cameraOnPins) updatePinCamera();
  setPinsetterOffset(setterOffset);
  for (const { pin, translation, rotation } of animation.standingPins) {
    pin.physicsBody.setTranslation(
      { x: translation.x, y: translation.y + currentPinLift, z: translation.z },
      true
    );
    pin.physicsBody.setRotation(rotation, true);
  }
  if (phaseName === "sweepBack" || phaseName === "sweepForward") {
    const channelProgress = phaseName === "sweepForward" ? easedProgress : 0;
    const channelZ = THREE.MathUtils.lerp(
      sweepBackZ,
      sweepBackZ - 0.45,
      channelProgress
    );
    for (const pin of animation.fallenPins) {
      pin.physicsBody.setTranslation(
        {
          x: pin.origin.x,
          y: CHANNEL_SURFACE_Y + pin.centerOfMassHeight,
          z: channelZ,
        },
        true
      );
      setPinOpacity(pin, 1 - channelProgress);
    }
  }
  if (
    (phaseName === "sweepUp" || phaseName === "setterPlace") &&
    !animation.fallenPinsHidden
  ) {
    for (const pin of animation.fallenPins) {
      setPinOpacity(pin, 0);
      pin.group.visible = false;
    }
    animation.fallenPinsHidden = true;
  }

  const totalDuration = phases.reduce((total, [, duration]) => total + duration, 0);
  if (animation.elapsed < totalDuration) return;

  setPinsetterOffset(0);
  setSweepPose(pinSweep.userData.baseY, pinSweep.userData.baseZ);
  for (const { pin, translation, rotation } of animation.standingPins) {
    pin.physicsBody.setTranslation(translation, true);
    pin.physicsBody.setRotation(rotation, true);
    pin.physicsBody.setGravityScale(PIN_GRAVITY_SCALE, true);
    pin.physicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    pin.physicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    pin.physicsBody.wakeUp();
  }
  for (const pin of animation.fallenPins) {
    // Fallen pins are out of play once the sweep reaches the back channel.
    // Lock them to the channel floor so they cannot float or drift back onto
    // the lane while the next shot is being prepared.
    pin.physicsBody.setTranslation(
      {
        x: pin.origin.x,
        y: CHANNEL_SURFACE_Y + pin.centerOfMassHeight,
        z: sweepBackZ,
      },
      true
    );
    pin.physicsBody.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    pin.physicsBody.setGravityScale(PIN_GRAVITY_SCALE, true);
    pin.physicsBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    pin.physicsBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
  if (animation.replaceRack) resetPinsOnActiveLane();
  pinResetAnimation = null;
  syncPhysicsToScene();
  if (isBallView && isPinCameraActive) exitBallView();
  isPinCameraActive = false;
  startBallReturnAnimation(animation.replaceRack, animation.advanceLane);
}

function resetRoll() {
  const completedFrame = frameCompleteAfterRoll;
  const resetPins = frameCompleteAfterRoll || resetPinsAfterRoll;
  const cameraOnPins = followBallDuringRoll && isPinCameraActive;
  if (!frameCompleteAfterRoll && !resetPinsAfterRoll) {
    const cameraOnPins = followBallDuringRoll && isPinCameraActive;
    if (isBallView && (!followBallDuringRoll || !isPinCameraActive)) exitBallView();
    followBallDuringRoll = false;
    startPinResetAnimation(cameraOnPins);
    return;
  }
  const shouldExitFollowView = followBallDuringRoll && isBallView;
  followBallDuringRoll = false;
  isPinCameraActive = false;
  resetWaitElapsed = 0;
  frameCompleteAfterRoll = false;
  resetPinsAfterRoll = false;
  ballInReturnChannel = false;
  ballInGutter = false;
  ballGutterSide = 0;
  ballGutterTransition = 0;
  if (completedFrame) shotsThisFrame = 0;
  syncPhysicsToScene();
  if (shouldExitFollowView && !resetPins) exitBallView();
  if (resetPins) {
    updateShotLights();
    if (isBallView && !cameraOnPins) exitBallView();
    startPinResetAnimation(cameraOnPins, true, completedFrame);
  } else {
    setRollStatus("Shot 2 ready");
  }
}

function updateFollowBallCamera() {
  followCameraDirection.copy(ballVelocity);
  followCameraDirection.y = 0;
  if (followCameraDirection.lengthSq() === 0) return;
  followCameraDirection.normalize();

  camera.position.copy(ball.position).addScaledVector(followCameraDirection, -FOLLOW_CAMERA_DISTANCE);
  camera.position.y = ball.position.y + FOLLOW_CAMERA_HEIGHT;
  followCameraTarget.copy(ball.position).addScaledVector(followCameraDirection, FOLLOW_CAMERA_LOOK_AHEAD);

  const targetOffsetX = followCameraTarget.x - camera.position.x;
  const targetOffsetZ = followCameraTarget.z - camera.position.z;
  const horizontalDistance = Math.hypot(targetOffsetX, targetOffsetZ);
  yaw = Math.atan2(-targetOffsetX, -targetOffsetZ);
  pitch = -Math.atan2(camera.position.y - followCameraTarget.y, horizontalDistance);
}

function updatePinCamera() {
  const targetY = LANE_SURFACE_Y + PIN_HEIGHT_WORLD * 0.65;
  camera.position.set(activeLaneCenterX, PIN_CAMERA_HEIGHT, PIN_FRONT_Z + PIN_CAMERA_DISTANCE);
  yaw = 0;
  pitch = -Math.atan2(camera.position.y - targetY, PIN_CAMERA_DISTANCE);
}

function enterGutter(side) {
  ballInGutter = true;
  ballGutterSide = side;
  ballGutterTransition = 0;
  ballInReturnChannel = false;
  ballPhysicsBody.setGravityScale(0, true);
}

function gutterSurfaceY(x) {
  const across = THREE.MathUtils.clamp(
    (Math.abs(x) - LANE_WIDTH / 2) / GUTTER_WIDTH_WORLD,
    0,
    1
  );
  const depthInches =
    GUTTER_START_DROP_INCHES +
    (GUTTER_MAX_DROP_INCHES - GUTTER_START_DROP_INCHES) * Math.sin(Math.PI * across);
  return LANE_SURFACE_Y - (depthInches / 12) * WORLD_UNITS_PER_FOOT + BALL_RADIUS_WORLD;
}

function arePinsSettled() {
  return pins.every(
    (pin) => {
      if (!pin.knocked) return true;
      if (pin.physicsBody.isSleeping()) return true;

      const linearVelocity = pin.physicsBody.linvel();
      const angularVelocity = pin.physicsBody.angvel();
      return (
        linearVelocity.x ** 2 + linearVelocity.y ** 2 + linearVelocity.z ** 2 < 0.04 &&
        angularVelocity.x ** 2 + angularVelocity.y ** 2 + angularVelocity.z ** 2 < 0.04
      );
    }
  );
}

function syncPhysicsToScene() {
  let ballTranslation = ballPhysicsBody.translation();
  if (ballInPlay && !ballInGutter && !ballInReturnChannel && ballTranslation.z <= CHANNEL_START_Z) {
    ballInReturnChannel = true;
    ballPhysicsBody.setGravityScale(1, true);
  }
  if (ballInReturnChannel && ballTranslation.z > CHANNEL_START_Z - BALL_RADIUS_WORLD) {
    const currentVelocity = ballPhysicsBody.linvel();
    ballPhysicsBody.setTranslation(
      {
        x: ballTranslation.x,
        y: ballTranslation.y,
        z: CHANNEL_START_Z - BALL_RADIUS_WORLD,
      },
      true
    );
    ballPhysicsBody.setLinvel(
      { x: currentVelocity.x, y: currentVelocity.y, z: Math.min(currentVelocity.z, 0) },
      true
    );
    ballTranslation = ballPhysicsBody.translation();
  }
  const ballRotation = ballPhysicsBody.rotation();
  ball.position.set(ballTranslation.x, ballTranslation.y, ballTranslation.z);
  ball.quaternion.set(ballRotation.x, ballRotation.y, ballRotation.z, ballRotation.w);

  const ballVelocityState = ballPhysicsBody.linvel();
  ballVelocity.set(ballVelocityState.x, ballVelocityState.y, ballVelocityState.z);

  for (const pin of pins) {
    const translation = pin.physicsBody.translation();
    const rotation = pin.physicsBody.rotation();
    pin.group.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    const centerOffset = new THREE.Vector3(0, pin.centerOfMassHeight, 0)
      .applyQuaternion(pin.group.quaternion);
    pin.group.position.set(
      translation.x - centerOffset.x,
      translation.y - centerOffset.y,
      translation.z - centerOffset.z
    );

    const linearVelocity = pin.physicsBody.linvel();
    const angularVelocity = pin.physicsBody.angvel();
    if (
      !pin.knocked &&
      (linearVelocity.x ** 2 + linearVelocity.y ** 2 + linearVelocity.z ** 2 > 0.04 ||
        angularVelocity.x ** 2 + angularVelocity.y ** 2 + angularVelocity.z ** 2 > 0.04)
    ) {
      pin.knocked = true;
    }
  }
}

function updateBall(deltaSeconds) {
  if (!ballInPlay) return;

  rollElapsed += deltaSeconds;
  const ballTranslation = ballPhysicsBody.translation();
  if (!ballInGutter && Math.abs(ballTranslation.x - activeLaneCenterX) >= GUTTER_ENTRY_X) {
    enterGutter(ballTranslation.x < activeLaneCenterX ? -1 : 1);
  }
  if (!ballInGutter && !ballInReturnChannel && ballTranslation.z <= CHANNEL_START_Z) {
    ballInReturnChannel = true;
    ballPhysicsBody.setGravityScale(1, true);
  }
  if (ballInGutter) {
    // A gutter entry is permanent for this roll. Move the ball across the
    // visible gutter slope instead of teleporting it to the gutter center.
    ballVelocity.x = 0;
    ballGutterTransition = THREE.MathUtils.clamp(
      ballGutterTransition + deltaSeconds * 5,
      0,
      1
    );
    const transition = THREE.MathUtils.smoothstep(ballGutterTransition, 0, 1);
    const gutterX = THREE.MathUtils.lerp(
      ballTranslation.x,
      activeLaneCenterX + ballGutterSide * GUTTER_TRACK_X,
      transition
    );
    ballPhysicsBody.setTranslation(
      {
        x: gutterX,
        y: gutterSurfaceY(gutterX - activeLaneCenterX),
        z: ballTranslation.z,
      },
      true
    );
  } else {
    const distanceFeet = Math.max(0, (LANE_FRONT_Z - ballTranslation.z) / WORLD_UNITS_PER_FOOT);
    const oilDensity = getOilDensity(ball.position.x - activeLaneCenterX, distanceFeet);
    const dryLaneFactor = 1 - oilDensity;
    const revFactor = THREE.MathUtils.clamp(ballSettings.revRateRpm / 300, 0.33, 2);
    const axisFactor = Math.abs(hookDirection);
    const hookAcceleration =
      dryLaneFactor * revFactor * axisFactor * (0.8 + Math.min(distanceFeet / oilPattern.distanceFeet, 1) * 1.6);
    ballVelocity.x = THREE.MathUtils.clamp(
      ballVelocity.x + hookDirection * hookAcceleration * deltaSeconds,
      -3.5,
      3.5
    );
  }

  const verticalVelocity = ballInGutter
    ? 0
    : ballInReturnChannel
      ? ballPhysicsBody.linvel().y
      : 0;
  ballPhysicsBody.setLinvel(
    { x: ballVelocity.x, y: verticalVelocity, z: ballVelocity.z },
    true
  );
  ballPhysicsBody.setAngvel(
    {
      x: ballVelocity.z / BALL_RADIUS_WORLD,
      y: 0,
      z: ballSpinRadiansPerSecond * 0.08,
    },
    true
  );

  if (ballTranslation.z < WALL_END_Z + 0.12 || rollElapsed > 5) finishRoll();
}

function resolveSweptBallPinContacts(startTranslation, endTranslation) {
  if (!ballInPlay || ballInGutter || ballInReturnChannel) return;

  const segmentX = endTranslation.x - startTranslation.x;
  const segmentZ = endTranslation.z - startTranslation.z;
  const segmentLengthSquared = segmentX ** 2 + segmentZ ** 2;
  const contactRadius = BALL_RADIUS_WORLD + PIN_SPACING_WORLD * 0.22;
  const verticalRadius = BALL_RADIUS_WORLD + PIN_HEIGHT_WORLD * 0.45;
  const ballVelocityNow = ballPhysicsBody.linvel();

  for (const pin of pins) {
    if (pin.knocked) continue;
    const pinTranslation = pin.physicsBody.translation();
    const segmentProgress = segmentLengthSquared > 0
      ? THREE.MathUtils.clamp(
        ((pinTranslation.x - startTranslation.x) * segmentX +
          (pinTranslation.z - startTranslation.z) * segmentZ) /
          segmentLengthSquared,
        0,
        1
      )
      : 0;
    const closestX = startTranslation.x + segmentX * segmentProgress;
    const closestZ = startTranslation.z + segmentZ * segmentProgress;
    const horizontalDistance = Math.hypot(
      pinTranslation.x - closestX,
      pinTranslation.z - closestZ
    );
    const verticalDistance = Math.abs(pinTranslation.y - endTranslation.y);
    if (horizontalDistance > contactRadius || verticalDistance > verticalRadius) continue;

    pin.knocked = true;
    const awayX = pinTranslation.x - endTranslation.x;
    const awayZ = pinTranslation.z - endTranslation.z;
    const awayLength = Math.hypot(awayX, awayZ) || 1;
    pin.physicsBody.setLinvel(
      {
        x: ballVelocityNow.x * 0.45 + (awayX / awayLength) * 1.8,
        y: Math.max(1.1, Math.abs(ballVelocityNow.z) * 0.08),
        z: ballVelocityNow.z * 0.65 + (awayZ / awayLength) * 1.8,
      },
      true
    );
    pin.physicsBody.setAngvel({ x: -2.4, y: 0.5, z: 1.8 }, true);
    pin.physicsBody.wakeUp();
  }
}

function updateBallAim(deltaSeconds) {
  if (
    !isBallView ||
    ballInPlay ||
    resetTimer > 0 ||
    pinResetAnimation ||
    ballReturnAnimation ||
    isPinCameraActive
  ) return;

  let aimInput = 0;
  if (pressedKeys.has("arrowleft")) aimInput -= 1;
  if (pressedKeys.has("arrowright")) aimInput += 1;
  launchAngle += aimInput * 0.25 * deltaSeconds;
  launchAngle = THREE.MathUtils.clamp(launchAngle, -0.8, 0.8);

  let horizontalInput = 0;
  if (pressedKeys.has("a")) horizontalInput -= 1;
  if (pressedKeys.has("d")) horizontalInput += 1;

  const laneEdge = LANE_WIDTH / 2 - BALL_RADIUS_WORLD;
  const ballTranslation = ballPhysicsBody.translation();
  const nextBallX = THREE.MathUtils.clamp(
    ballTranslation.x + horizontalInput * BALL_LATERAL_SPEED * deltaSeconds,
    activeLaneCenterX - laneEdge,
    activeLaneCenterX + laneEdge
  );
  ballPhysicsBody.setTranslation(
    { x: nextBallX, y: ballTranslation.y, z: ballTranslation.z },
    true
  );
  ball.position.x = nextBallX;
  camera.position.x = ball.position.x;

  // Aiming changes only the line angle and POV. Keep the ball and guide
  // anchored together at the ball's current position.
  launchGuide.position.set(ball.position.x, LANE_SURFACE_Y + 0.125, ball.position.z);
  launchGuide.rotation.y = -launchAngle;
  launchGuide.visible = true;

}

let yaw = 0;
let pitch = -0.08;
let isLooking = false;
let isBallView = false;
let startScreenActive = true;
const pressedKeys = new Set();
const movementSpeed = 5;
const runSpeedMultiplier = 1.5;
const playerXLimit = floor.geometry.parameters.width / 2 - 1;

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "backspace") {
    event.preventDefault();
    const settingsOpen = document.body.classList.toggle("settings-open");
    if (settingsOpen) {
      document.exitPointerLock?.();
      settingsMenu.open = false;
      ballSettingsPanel.open = false;
      pressedKeys.clear();
    }
    return;
  }
  if (startScreenActive) return;
  if (document.body.classList.contains("settings-open")) return;
  if (key === " ") {
    event.preventDefault();
    if (isBallView) {
      throwBall();
    } else {
      jumpPlayer();
    }
    return;
  }
  if (key === "arrowleft" || key === "arrowright") {
    event.preventDefault();
    pressedKeys.add(key);
    return;
  }
  if (key === "shift") {
    event.preventDefault();
    pressedKeys.add(key);
    return;
  }
  if (!["w", "a", "s", "d"].includes(key)) return;
  event.preventDefault();
  pressedKeys.add(key);
});

window.addEventListener("keyup", (event) => {
  pressedKeys.delete(event.key.toLowerCase());
});

renderer.domElement.addEventListener("click", () => {
  if (startScreenActive || document.body.classList.contains("settings-open")) return;
  if (isBallTargeted && !ballInPlay && resetTimer === 0 && !ballReturnAnimation) {
    enterBallView();
    return;
  }
  renderer.domElement.requestPointerLock();
});

document.addEventListener("pointerlockchange", () => {
  isLooking = document.pointerLockElement === renderer.domElement;
});

document.addEventListener("mousemove", (event) => {
  if (!isLooking || isBallView) return;
  yaw -= event.movementX * 0.0015;
  pitch -= event.movementY * 0.0015;
  pitch = THREE.MathUtils.clamp(pitch, -0.8, 0.5);
});

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener("resize", resize);

function updateMovement(deltaSeconds) {
  if (startScreenActive || document.body.classList.contains("settings-open") || isBallView || pinResetAnimation) return;

  updatePlayerJump(deltaSeconds);

  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const movement = new THREE.Vector3();

  if (pressedKeys.has("w")) movement.add(forward);
  if (pressedKeys.has("s")) movement.sub(forward);
  if (pressedKeys.has("d")) movement.add(right);
  if (pressedKeys.has("a")) movement.sub(right);

  if (movement.lengthSq() > 0) {
    const speed = pressedKeys.has("shift")
      ? movementSpeed * runSpeedMultiplier
      : movementSpeed;
    movement.normalize().multiplyScalar(speed * deltaSeconds);
    camera.position.add(movement);
  }

  resolvePlayerCollisions();
  updatePlayerRampHeight();

  camera.position.x = THREE.MathUtils.clamp(
    camera.position.x,
    -playerXLimit,
    playerXLimit
  );
  camera.position.z = Math.max(camera.position.z, -27);
}

let lastFrameTime = 0;
let physicsAccumulator = 0;

function animate(currentTime = 0) {
  requestAnimationFrame(animate);
  const deltaSeconds = Math.min((currentTime - lastFrameTime) / 1000, 0.05);
  lastFrameTime = currentTime;
  updateMovement(deltaSeconds);
  if (resetTimer > 0) {
    resetTimer = Math.max(0, resetTimer - deltaSeconds);
    if (resetTimer === 0) {
      resetWaitElapsed += deltaSeconds;
      if (resetWaitElapsed >= PIN_SETTLE_GRACE_SECONDS) {
        resetRoll();
      } else {
        resetTimer = 0.1;
      }
    }
  }
  updateBall(deltaSeconds);
  updateBallReturnAnimation(deltaSeconds);
  updateBallAim(deltaSeconds);
  updatePinResetAnimation(deltaSeconds);
  const ballPositionBeforePhysics = ballPhysicsBody.translation();
  physicsAccumulator = Math.min(physicsAccumulator + deltaSeconds, PHYSICS_TIMESTEP * 5);
  while (physicsAccumulator >= PHYSICS_TIMESTEP) {
    physicsWorld.step();
    physicsAccumulator -= PHYSICS_TIMESTEP;
  }
  resolveSweptBallPinContacts(ballPositionBeforePhysics, ballPhysicsBody.translation());
  syncPhysicsToScene();

  if (followBallDuringRoll && isBallView && ballInPlay) {
    const ballDistanceFeet = Math.max(
      0,
      (LANE_FRONT_Z - ball.position.z) / WORLD_UNITS_PER_FOOT
    );
    if (!isPinCameraActive && ballDistanceFeet >= FOLLOW_PIN_CAMERA_DISTANCE_FEET) {
      isPinCameraActive = true;
      updatePinCamera();
    } else if (!isPinCameraActive) {
      updateFollowBallCamera();
    }
  }

  if (startScreenActive) {
    const orbitPhase = currentTime * 0.00012;
    const menuOrbitCenterX = SECOND_LANE_CENTER_X / 2;
    const menuOrbitCenterZ = APPROACH_END_Z + 1.4;
    const menuOrbitRadius = 1.35;
    const menuCameraY = PLAYER_HEIGHT_WORLD + 1.35;
    camera.position.set(
      menuOrbitCenterX + Math.cos(orbitPhase) * menuOrbitRadius,
      menuCameraY,
      menuOrbitCenterZ + Math.sin(orbitPhase) * menuOrbitRadius
    );
    camera.lookAt(
      menuOrbitCenterX,
      menuCameraY,
      menuOrbitCenterZ
    );
  } else {
    camera.rotation.set(pitch, yaw, 0, "YXZ");
  }
  updateBallHighlight();
  renderer.render(scene, camera);
  performanceMonitor.update(currentTime);
}

function enterGameFromStartScreen(mode = "single") {
  resetBowlingGameState();
  selectLaneMode(mode);
  startScreenActive = false;
  document.body.classList.add("start-screen-dismissed");
  const activeRackCenterX = getActiveRackCenterX();
  camera.position.set(
    activeRackCenterX + 1.35,
    PLAYER_HEIGHT_WORLD,
    BALL_RETURN_RACK_Z + 1.5
  );
  yaw = 0;
  pitch = -0.08;
  camera.rotation.set(pitch, yaw, 0, "YXZ");
}

startTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const panelId = tab.dataset.startTab;
    startTabs.forEach((item) => item.classList.toggle("active", item === tab));
    startPanels.forEach((panel) => {
      panel.hidden = panel.dataset.startPanel !== panelId;
    });
    if (panelId === "play") enterGameFromStartScreen();
  });
});

startPlayButton.addEventListener("click", () => enterGameFromStartScreen("single"));
startPairButton.addEventListener("click", () => enterGameFromStartScreen("pair"));
startSettingsButton.addEventListener("click", () => {
  enterGameFromStartScreen();
  document.body.classList.add("settings-open");
});

exitSettingsButton.addEventListener("click", () => {
  document.exitPointerLock?.();
  document.body.classList.remove("settings-open");
  document.body.classList.remove("start-screen-dismissed");
  startScreenActive = true;
  settingsMenu.open = false;
  ballSettingsPanel.open = false;
  pressedKeys.clear();
  ballInPlay = false;
  resetTimer = 0;
  pinResetAnimation = null;
  ballReturnAnimation = null;
  followBallDuringRoll = false;
  isPinCameraActive = false;
  aimControls.classList.remove("visible");
  launchGuide.visible = false;
  setPinsetterOffset(0);
  setSweepPose(pinSweep.userData.baseY, pinSweep.userData.baseZ);
  resetBowlingGameState();
  resetPinsOnActiveLane();
  placeBallOnRack();
  syncPhysicsToScene();
});

animate();
