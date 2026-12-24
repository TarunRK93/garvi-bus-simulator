/* Garvi Bus Simulator 3D - Step 2 Core Engine */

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
  busName: "GSRTC Classic"
};

let selectedMode = "career";
let running = false;
let speed = 0;
let distanceLeft = 110;
let activeRouteKey = "amd-vad";

const input = { left: false, right: false, gas: false, brake: false };

// UI Elements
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

// Mode selection
document.querySelectorAll(".btn-mode").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".btn-mode").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedMode = btn.dataset.mode;
    roomBox.style.display = selectedMode === "multiplayer" ? "block" : "none";
  });
});

// Generate unique room ID
document.getElementById("genRoomBtn").addEventListener("click", () => {
  const num = Math.floor(1000 + Math.random() * 9000);
  roomIdInput.value = `GJ-${num}-${Date.now().toString().slice(-3)}`;
});

// Upgrade EV
document.getElementById("upgradeEvBtn").addEventListener("click", () => {
  if (playerData.isEV) return alert("Aapki bus pehle se hi EV hai! ⚡");
  if (playerData.money < 25000) return alert("EV upgrade ke liye ₹25,000 chahiye.");
  playerData.money -= 25000;
  playerData.isEV = true;
  playerData.fuel = 100;
  updateWalletUI();
  alert("Bus ab Electric (EV) ho gayi hai! ⚡");
});

// Repair
document.getElementById("repairBtn").addEventListener("click", () => {
  if (playerData.health >= 100) return alert("Bus bilkul theek hai (100%).");
  if (playerData.money < 2000) return alert("Repair ke liye ₹2,000 chahiye.");
  playerData.money -= 2000;
  playerData.health = 100;
  updateWalletUI();
  alert("Bus repair ho gayi!");
});

// Horn Sound (Web Audio API - no external file needed)
function playHorn() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  osc1.type = "sawtooth";
  osc2.type = "sawtooth";
  osc1.frequency.value = 390;
  osc2.frequency.value = 490;
  gain.gain.value = 0.08;
  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(ctx.destination);
  osc1.start();
  osc2.start();
  setTimeout(() => { osc1.stop(); osc2.stop(); ctx.close(); }, 350);
}

// Three.js Setup
const canvas = document.getElementById("gameCanvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 500);

// Lights
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 1.0);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(30, 50, 20);
scene.add(dirLight);

// Ground & Highway
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 600),
  new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.z = -150;
scene.add(ground);

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 600),
  new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.85 })
);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.02;
road.position.z = -150;
scene.add(road);

// Lane dashes
const dashes = [];
const dashGeo = new THREE.PlaneGeometry(0.25, 4);
const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
for (let i = 0; i < 40; i++) {
  const d = new THREE.Mesh(dashGeo, dashMat);
  d.rotation.x = -Math.PI / 2;
  d.position.set(0, 0.04, 20 - i * 10);
  scene.add(d);
  dashes.push(d);
}

// Player Bus
const busGroup = new THREE.Group();
const bodyMesh = new THREE.Mesh(
  new THREE.BoxGeometry(2.6, 2.8, 8.5),
  new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.2 })
);
bodyMesh.position.y = 1.9;
busGroup.add(bodyMesh);

const glassMesh = new THREE.Mesh(
  new THREE.BoxGeometry(2.4, 1.0, 0.2),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.6 })
);
glassMesh.position.set(0, 2.35, -4.22);
busGroup.add(glassMesh);

scene.add(busGroup);
camera.position.set(0, 5.5, 11);
camera.lookAt(0, 2, -6);

function applyEnvironment(timeVal, weatherVal) {
  let skyColor = 0x87ceeb;
  let lightInt = 1.2;
  if (timeVal === "sunset") { skyColor = 0xf97316; lightInt = 0.8; }
  if (timeVal === "night") { skyColor = 0x0b1020; lightInt = 0.25; }
  scene.background = new THREE.Color(skyColor);
  dirLight.intensity = lightInt;

  if (weatherVal === "fog") scene.fog = new THREE.FogExp2(skyColor, 0.028);
  else if (weatherVal === "rain") scene.fog = new THREE.FogExp2(0x334155, 0.016);
  else scene.fog = new THREE.FogExp2(skyColor, 0.004);
}

// Start Game
document.getElementById("startBtn").addEventListener("click", () => {
  activeRouteKey = document.getElementById("routeSelect").value;
  const route = ROUTES[activeRouteKey];
  distanceLeft = route.km;
  speed = 0;
  busGroup.position.set(0, 0, 0);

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

// Keyboard + Touch Controls
window.addEventListener("keydown", e => {
  if (e.key === "ArrowLeft" || e.key === "a") input.left = true;
  if (e.key === "ArrowRight" || e.key === "d") input.right = true;
  if (e.key === "ArrowUp" || e.key === "w") input.gas = true;
  if (e.key === "ArrowDown" || e.key === "s") input.brake = true;
  if (e.key === "h") playHorn();
});
window.addEventListener("keyup", e => {
  if (e.key === "ArrowLeft" || e.key === "a") input.left = false;
  if (e.key === "ArrowRight" || e.key === "d") input.right = false;
  if (e.key === "ArrowUp" || e.key === "w") input.gas = false;
  if (e.key === "ArrowDown" || e.key === "s") input.brake = false;
});

function bindTouch(id, key) {
  const el = document.getElementById(id);
  el.addEventListener("touchstart", e => { e.preventDefault(); input[key] = true; });
  el.addEventListener("touchend", e => { e.preventDefault(); input[key] = false; });
  el.addEventListener("mousedown", () => { input[key] = true; });
  el.addEventListener("mouseup", () => { input[key] = false; });
  el.addEventListener("mouseleave", () => { input[key] = false; });
}
bindTouch("btnLeft", "left");
bindTouch("btnRight", "right");
bindTouch("btnGas", "gas");
bindTouch("btnBrake", "brake");
document.getElementById("btnHorn").addEventListener("click", playHorn);

// Resize
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Game Loop
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (running) {
    if (input.gas && playerData.fuel > 0) speed = Math.min(speed + 26 * dt, 100);
    else if (input.brake) speed = Math.max(speed - 45 * dt, 0);
    else speed = Math.max(speed - 10 * dt, 0);

    if (input.left) busGroup.position.x = Math.max(busGroup.position.x - 6 * dt, -4.8);
    if (input.right) busGroup.position.x = Math.min(busGroup.position.x + 6 * dt, 4.8);

    // Move road dashes
    const moveZ = speed * 0.45 * dt;
    dashes.forEach(d => {
      d.position.z += moveZ;
      if (d.position.z > 20) d.position.z -= 400;
    });

    // Fuel / Battery & Distance
    if (speed > 0) {
      const kmStep = (speed / 3600) * 60 * dt;
      distanceLeft = Math.max(0, distanceLeft - kmStep);
      const drain = playerData.isEV ? 0.25 : 0.45;
      playerData.fuel = Math.max(0, playerData.fuel - drain * dt);
    }

    // Camera follow
    camera.position.x += (busGroup.position.x * 0.7 - camera.position.x) * 4 * dt;
    camera.lookAt(busGroup.position.x * 0.5, 2, -8);

    // HUD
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
