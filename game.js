/* Garvi Bus Simulator 3D - Upgraded Coach & Environment */

const ROUTES = {
  "amd-vad": { name: "Ahmedabad → Vadodara", km: 110, reward: 8000 },
  "amd-raj": { name: "Ahmedabad → Rajkot", km: 215, reward: 15000 },
  "vad-sur": { name: "Vadodara → Surat", km: 155, reward: 11000 },
  "raj-dwk": { name: "Rajkot → Dwarka", km: 225, reward: 18000 }
};

let playerData = {
  money: 50000,
  isEV: false,
  health: 100,
  fuel: 100,
  busName: "Garvi Volvo Coach"
};

let selectedMode = "career";
let running = false;
let speed = 0;
let distanceLeft = 110;
let activeRouteKey = "amd-vad";
let currentTimeMode = "day";
let currentWeather = "clear";

const input = { left: false, right: false, gas: false, brake: false };

const menuOverlay = document.getElementById("menuOverlay");
const hud = document.getElementById("hud");
const controls = document.getElementById("controls");
const roomBox = document.getElementById("roomBox");
const roomIdInput = document.getElementById("roomIdInput");

function updateWalletUI() {
  document.getElementById("moneyText").textContent = "₹" + playerData.money.toLocaleString("en-IN");
  document.getElementById("busNameText").textContent = playerData.isEV ? playerData.busName + " (EV ⚡)" : playerData.busName;
  document.getElementById("fuelLabel").textContent = playerData.isEV ? "⚡ Battery" : "⛽ Fuel";
}
updateWalletUI();

// Mode buttons
document.querySelectorAll(".btn-mode").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".btn-mode").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedMode = btn.dataset.mode;
    roomBox.style.display = selectedMode === "multiplayer" ? "block" : "none";
  });
});

document.getElementById("genRoomBtn").addEventListener("click", () => {
  const num = Math.floor(1000 + Math.random() * 9000);
  roomIdInput.value = `GJ-${num}-${Date.now().toString().slice(-3)}`;
});

document.getElementById("upgradeEvBtn").addEventListener("click", () => {
  if (playerData.isEV) return alert("Aapki bus pehle se hi EV hai! ⚡");
  if (playerData.money < 25000) return alert("EV upgrade ke liye ₹25,000 chahiye.");
  playerData.money -= 25000;
  playerData.isEV = true;
  playerData.fuel = 100;
  applyBusLivery();
  updateWalletUI();
  alert("Bus ab Electric (EV) ho gayi hai! ⚡");
});

document.getElementById("repairBtn").addEventListener("click", () => {
  if (playerData.health >= 100) return alert("Bus bilkul theek hai (100%).");
  if (playerData.money < 2000) return alert("Repair ke liye ₹2,000 chahiye.");
  playerData.money -= 2000;
  playerData.health = 100;
  updateWalletUI();
  alert("Bus repair ho gayi!");
});

// Horn
function playHorn() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o1.type = "sawtooth";
    o2.type = "sawtooth";
    o1.frequency.value = 370;
    o2.frequency.value = 466;
    g.gain.value = 0.07;
    o1.connect(g);
    o2.connect(g);
    g.connect(ctx.destination);
    o1.start();
    o2.start();
    setTimeout(() => { o1.stop(); o2.stop(); ctx.close(); }, 340);
  } catch (_) {}
}

// Procedural Canvas Textures
function createRoadTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#23272e";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 6000; i++) {
    const v = 28 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v + 3})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Edge lines
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(18, 0, 10, 512);
  ctx.fillRect(484, 0, 10, 512);

  // Center divider
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(250, 0, 12, 512);

  // Lane dashes
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(132, y, 7, 68);
    ctx.fillRect(373, y, 7, 68);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 28);
  return tex;
}

function createGrassTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2c4c2b";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "#355c33" : "#213b20";
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(35, 65);
  return tex;
}

// Three.js Setup
const canvas = document.getElementById("gameCanvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 600);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.05);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.6);
dirLight.position.set(35, 65, 25);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
scene.add(dirLight);

// Ground & Highway
const grassTex = createGrassTexture();
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(520, 900),
  new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, 0, -260);
ground.receiveShadow = true;
scene.add(ground);

const roadTex = createRoadTexture();
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(16, 900),
  new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.72, metalness: 0.08 })
);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0.03, -260);
road.receiveShadow = true;
scene.add(road);

// Guardrails
const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.35 });
[-8.3, 8.3].forEach(x => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.75, 900), railMat);
  rail.position.set(x, 0.45, -260);
  scene.add(rail);
});

// Build Coach Bus Model
const busGroup = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.25 });
const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.4 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.85 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });

// Main chassis & cabin
const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.35, 10.2), bodyMat);
lowerBody.position.set(0, 1.25, 0);
lowerBody.castShadow = true;
busGroup.add(lowerBody);

const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.24, 10.22), stripeMat);
stripe.position.set(0, 1.72, 0);
busGroup.add(stripe);

const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(2.82, 1.35, 9.9), bodyMat);
upperCabin.position.set(0, 2.5, 0.05);
upperCabin.castShadow = true;
busGroup.add(upperCabin);

// Roof AC Pods
[-2.2, 2.0].forEach(z => {
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 2.1), stripeMat);
  ac.position.set(0, 3.32, z);
  busGroup.add(ac);
});

// Side Windows (facing -Z is front)
[-1.43, 1.43].forEach(x => {
  for (let i = 0; i < 5; i++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 1.45), glassMat);
    win.position.set(x, 2.55, -2.9 + i * 1.82);
    busGroup.add(win);
  }
});

// Windshield
const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.15, 0.1), glassMat);
windshield.position.set(0, 2.52, -4.92);
windshield.rotation.x = -0.08;
busGroup.add(windshield);

// Side Mirrors
[-1.68, 1.68].forEach(x => {
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.72, 0.16), darkMat);
  mirror.position.set(x, 2.48, -4.75);
  busGroup.add(mirror);
});

// Headlights & Glow
const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.5 });
[-0.95, 0.95].forEach(x => {
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.12), headlightMat);
  hl.position.set(x, 1.15, -5.12);
  busGroup.add(hl);
});

const leftSpot = new THREE.SpotLight(0xfffbeb, 0, 65, Math.PI / 5, 0.5, 1.2);
leftSpot.position.set(-0.95, 1.3, -4.8);
leftSpot.target.position.set(-1.5, 0, -45);
busGroup.add(leftSpot, leftSpot.target);

const rightSpot = new THREE.SpotLight(0xfffbeb, 0, 65, Math.PI / 5, 0.5, 1.2);
rightSpot.position.set(0.95, 1.3, -4.8);
rightSpot.target.position.set(1.5, 0, -45);
busGroup.add(rightSpot, rightSpot.target);

// Tail lights
const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9 });
[-1.05, 1.05].forEach(x => {
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.12), tailMat);
  tl.position.set(x, 1.35, 5.12);
  busGroup.add(tl);
});

// 6 Wheels
const wheels = [];
const wheelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.42, 18);
wheelGeo.rotateZ(Math.PI / 2);
const wheelPositions = [
  [-1.42, 0.56, -3.3], [1.42, 0.56, -3.3],
  [-1.42, 0.56, 2.2],  [1.42, 0.56, 2.2],
  [-1.42, 0.56, 3.6],  [1.42, 0.56, 3.6]
];
wheelPositions.forEach(([x, y, z]) => {
  const w = new THREE.Mesh(wheelGeo, darkMat);
  w.position.set(x, y, z);
  busGroup.add(w);
  wheels.push(w);
});

scene.add(busGroup);

function applyBusLivery() {
  if (playerData.isEV) {
    bodyMat.color.setHex(0x0284c7);
    stripeMat.color.setHex(0x38bdf8);
  } else {
    bodyMat.color.setHex(0xd97706);
    stripeMat.color.setHex(0xfffbeb);
  }
}

// Roadside Trees, Streetlights & Hills
const props = [];
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f5c2e, roughness: 0.85 });
const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 });

for (let i = 0; i < 42; i++) {
  const z = 30 - i * 16;
  [-1, 1].forEach(side => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 7.5, 8), poleMat);
    pole.position.set(side * 9.3, 3.75, 0);
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), poleMat);
    arm.position.set(side * 8.65, 7.4, 0);
    g.add(arm);

    const treeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 3.5, 7), trunkMat);
    treeTrunk.position.set(side * (14 + (i % 3) * 4), 1.75, -6);
    g.add(treeTrunk);

    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), leafMat);
    crown.position.set(side * (14 + (i % 3) * 4), 4.8, -6);
    g.add(crown);

    g.position.z = z;
    scene.add(g);
    props.push(g);
  });
}

// AI Traffic Vehicles
const traffic = [];
const carColors = [0xef4444, 0xe2e8f0, 0x3b82f6, 0x10b981, 0xf59e0b, 0x64748b];
const carGeo = new THREE.BoxGeometry(2.0, 1.45, 4.3);

for (let i = 0; i < 7; i++) {
  const mat = new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], roughness: 0.35, metalness: 0.3 });
  const car = new THREE.Mesh(carGeo, mat);
  car.castShadow = true;
  const lane = i % 2 === 0 ? -3.4 : 3.4;
  car.position.set(lane, 0.9, -45 - i * 48);
  car.userData = { lane, speed: 34 + (i % 3) * 10 };
  scene.add(car);
  traffic.push(car);
}

// Camera initial chase position
camera.position.set(0, 5.2, 13.5);
camera.lookAt(0, 2.2, -5);

function applyEnvironment(timeVal, weatherVal) {
  currentTimeMode = timeVal;
  currentWeather = weatherVal;

  let skyColor = 0x7cc4fa;
  let lightInt = 1.65;
  let spotInt = 0;

  if (timeVal === "sunset") {
    skyColor = 0xea580c;
    lightInt = 0.85;
    spotInt = 12;
  } else if (timeVal === "night") {
    skyColor = 0x070c18;
    lightInt = 0.22;
    spotInt = 35;
  }

  scene.background = new THREE.Color(skyColor);
  dirLight.intensity = lightInt;
  leftSpot.intensity = spotInt;
  rightSpot.intensity = spotInt;

  if (weatherVal === "fog") scene.fog = new THREE.FogExp2(skyColor, 0.022);
  else if (weatherVal === "rain") scene.fog = new THREE.FogExp2(0x1e293b, 0.013);
  else scene.fog = new THREE.FogExp2(skyColor, 0.0028);
}

// Start / Exit
document.getElementById("startBtn").addEventListener("click", () => {
  activeRouteKey = document.getElementById("routeSelect").value;
  const route = ROUTES[activeRouteKey];
  distanceLeft = route.km;
  speed = 0;
  busGroup.position.set(0, 0, 0);
  applyBusLivery();

  applyEnvironment(
    document.getElementById("timeSelect").value,
    document.getElementById("weatherSelect").value
  );

  document.getElementById("hudRoute").textContent = route.name;
  document.getElementById("hudMode").textContent = selectedMode.toUpperCase();
  document.getElementById("hudRoom").textContent =
    selectedMode === "multiplayer" && roomIdInput.value ? `(${roomIdInput.value})` : "";

  menuOverlay.style.display = "none";
  hud.style.display = "flex";
  controls.style.display = "flex";
  running = true;
});

document.getElementById("exitMenuBtn").addEventListener("click", () => {
  running = false;
  hud.style.display = "none";
  controls.style.display = "none";
  menuOverlay.style.display = "flex";
  updateWalletUI();
});

// Controls
window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (k === "arrowleft" || k === "a") input.left = true;
  if (k === "arrowright" || k === "d") input.right = true;
  if (k === "arrowup" || k === "w") input.gas = true;
  if (k === "arrowdown" || k === "s") input.brake = true;
  if (k === "h") playHorn();
});
window.addEventListener("keyup", e => {
  const k = e.key.toLowerCase();
  if (k === "arrowleft" || k === "a") input.left = false;
  if (k === "arrowright" || k === "d") input.right = false;
  if (k === "arrowup" || k === "w") input.gas = false;
  if (k === "arrowdown" || k === "s") input.brake = false;
});

function bindTouch(id, key) {
  const el = document.getElementById(id);
  const on = e => { e.preventDefault(); input[key] = true; };
  const off = e => { e.preventDefault(); input[key] = false; };
  el.addEventListener("touchstart", on, { passive: false });
  el.addEventListener("touchend", off, { passive: false });
  el.addEventListener("mousedown", on);
  window.addEventListener("mouseup", off);
}
bindTouch("btnLeft", "left");
bindTouch("btnRight", "right");
bindTouch("btnGas", "gas");
bindTouch("btnBrake", "brake");
document.getElementById("btnHorn").addEventListener("click", playHorn);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Loop
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (running) {
    const maxSpeed = currentWeather === "rain" ? 82 : 112;
    if (input.gas && playerData.fuel > 0) speed = Math.min(speed + 28 * dt, maxSpeed);
    else if (input.brake) speed = Math.max(speed - 52 * dt, 0);
    else speed = Math.max(speed - 11 * dt, 0);

    let steer = 0;
    if (input.left) { busGroup.position.x = Math.max(busGroup.position.x - 6.8 * dt, -5.6); steer = 0.07; }
    if (input.right) { busGroup.position.x = Math.min(busGroup.position.x + 6.8 * dt, 5.6); steer = -0.07; }

    busGroup.rotation.y += (steer - busGroup.rotation.y) * 8 * dt;
    busGroup.rotation.z += (steer * 0.45 - busGroup.rotation.z) * 6 * dt;

    // Spin wheels
    const wheelSpin = speed * 0.25 * dt;
    wheels.forEach(w => { w.rotation.x -= wheelSpin; });

    // Scroll textures & props
    const worldSpeed = speed * 0.55;
    roadTex.offset.y -= worldSpeed * 0.045 * dt;
    grassTex.offset.y -= worldSpeed * 0.025 * dt;

    props.forEach(p => {
      p.position.z += worldSpeed * dt;
      if (p.position.z > 35) p.position.z -= 672;
    });

    // AI traffic & simple collision
    traffic.forEach(car => {
      const relSpeed = (speed - car.userData.speed) * 0.42;
      car.position.z += relSpeed * dt;
      if (car.position.z > 28) car.position.z = -240 - Math.random() * 90;
      if (car.position.z < -290) car.position.z = -40;

      const dx = Math.abs(car.position.x - busGroup.position.x);
      const dz = Math.abs(car.position.z - busGroup.position.z);
      if (dx < 2.2 && dz < 6.4) {
        speed *= 0.45;
        playerData.health = Math.max(0, playerData.health - 12 * dt);
        car.position.z = -220;
      }
    });

    if (speed > 0) {
      distanceLeft = Math.max(0, distanceLeft - (speed / 3600) * 65 * dt);
      const drain = playerData.isEV ? 0.22 : 0.42;
      playerData.fuel = Math.max(0, playerData.fuel - drain * dt);
    }

    // Smooth Chase Camera
    const targetCamX = busGroup.position.x * 0.72;
    camera.position.x += (targetCamX - camera.position.x) * 5 * dt;
    camera.position.y = 5.1;
    camera.position.z = 13.2;
    camera.lookAt(busGroup.position.x * 0.45, 2.1, -6);

    document.getElementById("hudSpeed").textContent = Math.round(speed) + " km/h";
    document.getElementById("hudDist").textContent = distanceLeft.toFixed(1) + " km";
    document.getElementById("hudFuel").textContent = Math.round(playerData.fuel) + "%";
    document.getElementById("hudHealth").textContent = Math.round(playerData.health) + "%";

    if (distanceLeft <= 0) {
      running = false;
      const r = ROUTES[activeRouteKey];
      const bonus = selectedMode === "courier" ? 3000 : 0;
      playerData.money += r.reward + bonus;
      alert(`🎉 Route Complete! ${r.name}\nReward: ₹${(r.reward + bonus).toLocaleString("en-IN")}`);
      hud.style.display = "none";
      controls.style.display = "none";
      menuOverlay.style.display = "flex";
      updateWalletUI();
    }
  }

  renderer.render(scene, camera);
}
animate(performance.now());
