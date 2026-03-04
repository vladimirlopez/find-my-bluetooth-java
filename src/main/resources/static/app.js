const targetInput = document.getElementById("targetInput");
const trackBtn = document.getElementById("trackBtn");
const clearBtn = document.getElementById("clearBtn");
const showHiddenBtn = document.getElementById("showHiddenBtn");
const clearHiddenBtn = document.getElementById("clearHiddenBtn");
const connectedOnly = document.getElementById("connectedOnly");
const signalOnly = document.getElementById("signalOnly");
const hideUnknown = document.getElementById("hideUnknown");
const radarModeBtn = document.getElementById("radarModeBtn");
const realMapModeBtn = document.getElementById("realMapModeBtn");
const enableLocationBtn = document.getElementById("enableLocationBtn");
const statusLine = document.getElementById("statusLine");
const scanTime = document.getElementById("scanTime");
const mapLabel = document.getElementById("mapLabel");
const mapStatus = document.getElementById("mapStatus");
const mapStage = document.getElementById("mapStage");
const realMapEl = document.getElementById("realMap");
const listEl = document.getElementById("list");
const cardTemplate = document.getElementById("deviceCardTemplate");

let activeTarget = "";
let selectedDeviceAddress = null;
let selectedDeviceName = null;
let selectedDeviceSnapshot = null;
let mapMode = "radar";
let userPosition = null;
let leafMap = null;
let userMarker = null;
let deviceMarker = null;
let estimatedCircle = null;

const hiddenDevices = new Set(JSON.parse(localStorage.getItem("hiddenDevices") || "[]"));

const userDot = document.createElement("div");
userDot.className = "user-dot";
mapStage.appendChild(userDot);

function persistHiddenDevices() {
  localStorage.setItem("hiddenDevices", JSON.stringify(Array.from(hiddenDevices)));
}

function rssiToPercent(rssi) {
  if (rssi === null || rssi === undefined) {
    return 0;
  }
  const clamped = Math.max(-95, Math.min(-35, rssi));
  return Math.round(((clamped + 95) / 60) * 100);
}

function rssiToMapRadius(rssi) {
  if (rssi === null || rssi === undefined) {
    return 90;
  }
  const clamped = Math.max(-95, Math.min(-35, rssi));
  const percent = (clamped + 95) / 60;
  return 28 + Math.round((1 - percent) * 92);
}

function rssiToEstimatedMeters(rssi) {
  if (rssi === null || rssi === undefined) {
    return 45;
  }
  const clamped = Math.max(-95, Math.min(-35, rssi));
  const ratio = (clamped + 95) / 60;
  return 6 + Math.round((1 - ratio) * 120);
}

function stableAngle(seedText) {
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash << 5) - hash + seedText.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash % 360);
}

function fmtTime(epochMs) {
  const d = new Date(epochMs);
  return d.toLocaleTimeString();
}

function updateHiddenListText() {
  const existing = document.getElementById("hiddenList");
  if (existing) {
    existing.remove();
  }

  if (!hiddenDevices.size) {
    return;
  }

  const line = document.createElement("div");
  line.id = "hiddenList";
  line.className = "hidden-list";
  line.textContent = `Hidden (${hiddenDevices.size}): ${Array.from(hiddenDevices).join(", ")}`;
  statusLine.insertAdjacentElement("afterend", line);
}

function applyVisibilityFilters(devices) {
  return devices.filter((device) => {
    if (hiddenDevices.has(device.address || device.name)) {
      return false;
    }
    if (connectedOnly.checked && !device.connected) {
      return false;
    }
    if (signalOnly.checked && (device.rssi === null || device.rssi === undefined)) {
      return false;
    }
    if (hideUnknown.checked && (!device.type || device.type.toLowerCase().includes("unknown"))) {
      return false;
    }
    return true;
  });
}

function clearMapDeviceDot() {
  const existing = mapStage.querySelector(".device-dot");
  if (existing) {
    existing.remove();
  }
}

function drawRadarDevice(device) {
  clearMapDeviceDot();
  const dot = document.createElement("div");
  dot.className = "device-dot";

  const radius = rssiToMapRadius(device.rssi);
  const angle = stableAngle(device.address || device.name || "device") * (Math.PI / 180);
  const centerX = mapStage.clientWidth / 2;
  const centerY = mapStage.clientHeight / 2;

  dot.style.left = `${centerX + Math.cos(angle) * radius}px`;
  dot.style.top = `${centerY + Math.sin(angle) * radius}px`;
  mapStage.appendChild(dot);
}

function setMapMode(nextMode) {
  mapMode = nextMode;
  const radarActive = nextMode === "radar";

  mapStage.classList.toggle("hidden-map", !radarActive);
  realMapEl.classList.toggle("hidden-map", radarActive);
  radarModeBtn.classList.toggle("mode-active", radarActive);
  realMapModeBtn.classList.toggle("mode-active", !radarActive);

  if (radarActive) {
    mapStatus.textContent = "Radar mode active.";
    if (selectedDeviceSnapshot) {
      drawRadarDevice(selectedDeviceSnapshot);
    }
    return;
  }

  mapStatus.textContent = "Real map mode active. Location permission required.";
  if (selectedDeviceSnapshot) {
    updateRealMap(selectedDeviceSnapshot);
  }
}

function getEstimatedDeviceLatLng(userLat, userLng, device) {
  const angleDeg = stableAngle(device.address || device.name || "device");
  const bearing = angleDeg * (Math.PI / 180);
  const distance = rssiToEstimatedMeters(device.rssi);

  const latOffset = (distance * Math.cos(bearing)) / 111_111;
  const lngScale = Math.max(Math.cos(userLat * (Math.PI / 180)), 0.2);
  const lngOffset = (distance * Math.sin(bearing)) / (111_111 * lngScale);

  return {
    lat: userLat + latOffset,
    lng: userLng + lngOffset,
    distance
  };
}

function ensureLeafletMap() {
  if (leafMap) {
    return true;
  }
  if (!window.L) {
    mapStatus.textContent = "Map library not loaded. Check internet access.";
    return false;
  }

  leafMap = L.map(realMapEl, { zoomControl: true, attributionControl: true }).setView([0, 0], 18);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(leafMap);

  return true;
}

function ensureUserPosition() {
  if (userPosition) {
    return Promise.resolve(userPosition);
  }
  return requestUserLocation();
}

function requestUserLocation() {
  if (!navigator.geolocation) {
    mapStatus.textContent = "Geolocation not available in this browser.";
    return Promise.reject(new Error("Geolocation unavailable"));
  }

  mapStatus.textContent = "Requesting your location...";

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        userPosition = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy
        };
        mapStatus.textContent = `Location ready (±${Math.round(pos.coords.accuracy)}m).`;
        resolve(userPosition);
      },
      (err) => {
        mapStatus.textContent = `Location error: ${err.message}`;
        reject(err);
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 }
    );
  });
}

function updateRealMap(device) {
  if (!ensureLeafletMap()) {
    return;
  }

  ensureUserPosition()
    .then((pos) => {
      const est = getEstimatedDeviceLatLng(pos.lat, pos.lng, device);

      if (!userMarker) {
        userMarker = L.marker([pos.lat, pos.lng], {
          icon: L.divIcon({ className: "user-marker", iconSize: [14, 14] })
        }).addTo(leafMap);
      } else {
        userMarker.setLatLng([pos.lat, pos.lng]);
      }

      if (!deviceMarker) {
        deviceMarker = L.marker([est.lat, est.lng], {
          icon: L.divIcon({ className: "device-marker", iconSize: [14, 14] })
        }).addTo(leafMap);
      } else {
        deviceMarker.setLatLng([est.lat, est.lng]);
      }

      if (!estimatedCircle) {
        estimatedCircle = L.circle([est.lat, est.lng], {
          radius: Math.max(est.distance * 0.7, 8),
          color: "#d8b767",
          fillColor: "#c8a24a",
          fillOpacity: 0.18,
          weight: 1.4
        }).addTo(leafMap);
      } else {
        estimatedCircle.setLatLng([est.lat, est.lng]);
        estimatedCircle.setRadius(Math.max(est.distance * 0.7, 8));
      }

      const bounds = L.latLngBounds([
        [pos.lat, pos.lng],
        [est.lat, est.lng]
      ]);
      leafMap.fitBounds(bounds.pad(0.8), { maxZoom: 19 });
      mapStatus.textContent = `Estimated device offset: ~${est.distance}m from your location.`;
    })
    .catch(() => {
      // User denied or unavailable; status already set.
    });
}

function showDeviceOnMap(device) {
  selectedDeviceAddress = device.address || device.name;
  selectedDeviceName = device.name || "Device";
  selectedDeviceSnapshot = device;
  mapLabel.textContent = `${selectedDeviceName} • ${device.proximity || "Unknown"}`;

  if (mapMode === "radar") {
    drawRadarDevice(device);
  } else {
    updateRealMap(device);
  }
}

function renderDevices(devices) {
  listEl.textContent = "";
  if (!devices.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No matching devices found in this scan.";
    listEl.appendChild(empty);
    return;
  }

  for (const device of devices) {
    const node = cardTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector(".name").textContent = device.name ?? "Unnamed device";

    const badge = node.querySelector(".state");
    badge.textContent = device.connected ? "Connected" : "Disconnected";
    if (!device.connected) {
      badge.classList.add("disconnected");
    }

    node.querySelector(".address").textContent = device.address ?? "Unknown MAC";
    node.querySelector(".type").textContent = device.type ?? "Unknown type";

    const signal = rssiToPercent(device.rssi);
    node.querySelector(".meter-fill").style.width = `${signal}%`;
    node.querySelector(".rssi").textContent =
      device.rssi !== null && device.rssi !== undefined
        ? `RSSI ${device.rssi} dBm`
        : "RSSI unavailable";

    node.querySelector(".proximity").textContent = device.proximity ?? "Unknown";
    node.querySelector(".battery").textContent =
      device.batteryPercent !== null && device.batteryPercent !== undefined
        ? `Battery ${device.batteryPercent}%`
        : "Battery n/a";

    node.querySelector(".show-map-btn").addEventListener("click", () => {
      showDeviceOnMap(device);
    });

    node.querySelector(".hide-device-btn").addEventListener("click", () => {
      hiddenDevices.add(device.address || device.name);
      persistHiddenDevices();
      updateHiddenListText();
      scan();
    });

    listEl.appendChild(node);
  }
}

async function scan() {
  const q = activeTarget.trim();
  const url = q ? `/api/bluetooth/scan?target=${encodeURIComponent(q)}` : "/api/bluetooth/scan";

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const allDevices = data.devices || [];
    const visibleDevices = applyVisibilityFilters(allDevices);

    renderDevices(visibleDevices);

    const connectedCount = visibleDevices.filter((d) => d.connected).length;
    statusLine.textContent = `${visibleDevices.length} visible / ${allDevices.length} total, ${connectedCount} connected.`;
    scanTime.textContent = `Last scan: ${fmtTime(data.scannedAtEpochMs || Date.now())}`;

    if (selectedDeviceAddress) {
      const selected = allDevices.find((d) => (d.address || d.name) === selectedDeviceAddress);
      if (selected) {
        showDeviceOnMap(selected);
      } else {
        clearMapDeviceDot();
        mapLabel.textContent = `${selectedDeviceName || "Selected device"} is not in current scan`;
      }
    }
  } catch (err) {
    statusLine.textContent = `Scan failed: ${err.message}`;
  }
}

trackBtn.addEventListener("click", () => {
  activeTarget = targetInput.value;
  scan();
});

clearBtn.addEventListener("click", () => {
  targetInput.value = "";
  activeTarget = "";
  scan();
});

showHiddenBtn.addEventListener("click", () => {
  updateHiddenListText();
});

clearHiddenBtn.addEventListener("click", () => {
  hiddenDevices.clear();
  persistHiddenDevices();
  updateHiddenListText();
  scan();
});

for (const filterEl of [connectedOnly, signalOnly, hideUnknown]) {
  filterEl.addEventListener("change", () => scan());
}

radarModeBtn.addEventListener("click", () => {
  setMapMode("radar");
});

realMapModeBtn.addEventListener("click", () => {
  setMapMode("real");
});

enableLocationBtn.addEventListener("click", () => {
  requestUserLocation().then(() => {
    if (mapMode === "real" && selectedDeviceSnapshot) {
      updateRealMap(selectedDeviceSnapshot);
    }
  }).catch(() => {
    // Status already shown.
  });
});

targetInput.addEventListener("keydown", (evt) => {
  if (evt.key === "Enter") {
    activeTarget = targetInput.value;
    scan();
  }
});

setMapMode("radar");
updateHiddenListText();
scan();
setInterval(scan, 3000);
