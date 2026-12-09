"use strict";

const { prepare, recognize, drawDigit, clamp } = LectureBalance;
const byId = id => document.getElementById(id);
const elements = Object.fromEntries([
  "viewport", "scene", "source-image", "source-canvas", "source-video", "crop-frame", "guide-canvas", "guides", "reset-frame",
  "view-settings", "rotate-view", "view-angle", "mirror-view", "camera-facing",
  "source-tag", "source-label", "pause", "pause-icon", "example", "example-label", "camera-button", "camera-icon",
  "camera-label", "photo", "save-frame", "save-frame-icon", "save-frame-label", "frame-help-text", "notice", "measure", "reading", "unit", "unit-control", "unit-select", "reading-badge",
  "reading-status", "score-text", "score-meter", "score-fill", "copy", "copy-icon", "announcement", "live-label",
  "crop-description", "zones-description", "result-description", "crop-preview", "zones-preview", "result-preview", "retry-ocr",
  "characters"
].map(id => [id, byId(id)]));
const canvas = elements["source-canvas"];
const video = elements["source-video"];
const frame = elements["crop-frame"];
const crop = document.createElement("canvas");
const cropContext = crop.getContext("2d");
const probe = document.createElement("canvas");
const probeContext = probe.getContext("2d", { willReadFrequently: true });
const examples = [
  { text: "1.248", unit: "kg", darkDigits: false, market: true },
  { text: "0.075", unit: "kg", darkDigits: true },
  { text: "-2.500", unit: "kg", darkDigits: false },
  { text: "48.63", unit: "g", darkDigits: true },
  { text: "0", unit: "g", darkDigits: false }
];
const demoWidth = 1200;
const demoHeight = 600;
const demoFrame = { x: .30, y: .449, w: .399, h: .238 };
const cameraFrame = { x: .20, y: .36, w: .60, h: .28 };
const frameStorageKey = "balance-optique.camera-frame.v1";
const cameraSettingsKey = "balance-optique.camera-view.v1";
const uprightView = { turns: 0, mirrored: false };
const state = {
  source: "demo",
  width: demoWidth,
  height: demoHeight,
  frame: { ...demoFrame },
  view: uprightView,
  example: 0,
  sequence: 0,
  stream: null,
  requesting: false,
  guides: true,
  result: null,
  reading: "",
  stable: false,
  repeat: 0,
  strongReads: 0,
  videoTime: -1,
  savedFrames: loadSavedFrames(),
  cameraSettings: loadCameraSettings()
};
let drag;
let animationId = 0;
let detectedTextKey = "";
let analysisRevision = 0;
let analyzing = false;
let pendingAnalysis = false;
let provisionalResult = null;
let liveTimer = null;
let liveFrameRequest = null;
let lastCapture = 0;
let lastRecognition = null;
let modelReady = false;
let modelFailed = false;
let lastAnnouncement = "";
let copyTimeout;

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function rectangle(ctx, x, y, width, height, radius, fill, outline) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.stroke();
  }
}

function gradient(ctx, x1, y1, x2, y2, colors) {
  const fill = ctx.createLinearGradient(x1, y1, x2, y2);
  colors.forEach(([stop, color]) => fill.addColorStop(stop, color));
  return fill;
}

function drawExtraDisplay(ctx, x, label, value) {
  rectangle(ctx, x, 449, 159, 49, 8, "#142224", "#8290867a");
  ctx.fillStyle = "#b8c5ba";
  ctx.font = "600 9px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 9, 465);
  let position = x + 68;
  for (const char of value) {
    if (char === ".") {
      rectangle(ctx, position, 481, 4, 4, 1, "#a9d8a3");
      position += 9;
    } else {
      drawDigit(ctx, char, position, 461, 14, 24, { color: "#a9d8a3", inactive: "#759a7330" });
      position += 17;
    }
  }
}

function paintDemo() {
  canvas.width = demoWidth;
  canvas.height = demoHeight;
  const ctx = canvas.getContext("2d");
  const example = examples[state.example];
  ctx.fillStyle = gradient(ctx, 30, 0, 1150, 640, [[0, "#394743"], [.52, "#293734"], [1, "#161f1f"]]);
  ctx.fillRect(0, 0, demoWidth, demoHeight);
  for (let y = 16; y < demoHeight; y += 3) {
    ctx.fillStyle = y % 9 === 1 ? "#c4d4c908" : "#10161610";
    ctx.fillRect(0, y, demoWidth, 1);
  }
  ctx.save();
  ctx.shadowColor = "#080d13b8";
  ctx.shadowBlur = 57;
  ctx.shadowOffsetY = 29;
  rectangle(ctx, 146, 136, 908, 375, 53, "#0b1214");
  ctx.restore();

  const top = gradient(ctx, 0, 111, 0, 265, [[0, "#919d99"], [.15, "#a9b5b0"], [.63, "#6d7f79"], [1, "#485b56"]]);
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(238, 99);
  ctx.lineTo(962, 99);
  ctx.quadraticCurveTo(1000, 99, 1017, 132);
  ctx.lineTo(1052, 214);
  ctx.lineTo(148, 214);
  ctx.lineTo(183, 132);
  ctx.quadraticCurveTo(200, 99, 238, 99);
  ctx.fill();
  for (let y = 105; y < 214; y += 2) {
    const inset = Math.round(Math.max(0, (214 - y) * .44));
    ctx.fillStyle = y % 6 === 1 ? "#e4ece024" : "#1426211b";
    ctx.fillRect(154 + inset, y, 892 - inset * 2, 1);
  }
  rectangle(ctx, 146, 196, 908, 337, 39,
    gradient(ctx, 12, 193, 1040, 530, [[0, "#52625f"], [.20, "#374744"], [.62, "#2c3b39"], [1, "#202e2e"]]),
    "#94a5a36b");
  rectangle(ctx, 159, 210, 882, 308, 30,
    gradient(ctx, 0, 209, 0, 517, [[0, "#465652"], [.3, "#344442"], [1, "#243331"]]),
    "#172726");
  ctx.fillStyle = "#c5d2cd";
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.letterSpacing = "2px";
  ctx.fillText(example.market ? "POIDS" : "BALANCE NUMÉRIQUE", 315, 236);
  ctx.letterSpacing = "0px";
  rectangle(ctx, 303, 246, 594, 188, 21, "#111b1c", "#73817d");
  rectangle(ctx, 314, 257, 572, 163, 13, "#0a1413");
  const screen = example.darkDigits
    ? gradient(ctx, 335, 266, 865, 409, [[0, "#b9d1a2"], [1, "#749674"]])
    : gradient(ctx, 335, 266, 865, 409, [[0, "#203b32"], [.59, "#142d27"], [1, "#15312b"]]);
  rectangle(ctx, 324, 264, 552, 150, 7, screen);
  const digitWidth = 61;
  const height = 100;
  const y = 287;
  const advances = { "-": 52, ".": 22 };
  const totalWidth = [...example.text].reduce((sum, char) => sum + (advances[char] ?? 76), 0);
  let x = 585 - totalWidth / 2;
  const color = example.darkDigits ? "#213631" : "#b9f1aa";
  if (!example.darkDigits) {
    ctx.shadowColor = "#b8fd8b82";
    ctx.shadowBlur = 11;
  }
  for (const char of example.text) {
    if (char === ".") {
      rectangle(ctx, x - 1, y + height - 11, 12, 11, 3, color);
    } else if (char === "-") {
      rectangle(ctx, x, y + height * .48, 41, 12, 3, color);
    } else {
      drawDigit(ctx, char, x, y, digitWidth, height, {
        color, inactive: example.darkDigits ? "#829c7935" : "#91db8824", stroke: .125, slant: .135
      });
    }
    x += advances[char] ?? 76;
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = "500 18px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(example.unit, 861, 390);
  ctx.textAlign = "left";

  if (example.market) {
    drawExtraDisplay(ctx, 324, "PRIX €/kg", "3.20");
    drawExtraDisplay(ctx, 717, "TOTAL €", "3.99");
  } else {
    for (const buttonX of [316, 761]) {
      rectangle(ctx, buttonX, 457, 92, 33, 11, "#121e20", "#74827b76");
      ctx.fillStyle = "#c1cdc6";
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(buttonX < 400 ? "ON / OFF" : "TARE", buttonX + 46, 478);
    }
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#9caea6";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText("MAX 15 kg   /   d = 1 g", 597, 476);
}

function isValidFrame(roi) {
  return roi && ["x", "y", "w", "h"].every(key => Number.isFinite(roi[key])) &&
    roi.x >= 0 && roi.y >= 0 && roi.w >= .079 && roi.h >= .079 &&
    roi.x + roi.w <= 1.001 && roi.y + roi.h <= 1.001;
}

function loadSavedFrames() {
  try {
    const saved = JSON.parse(localStorage.getItem(frameStorageKey));
    return Object.fromEntries(["landscape", "portrait"]
      .filter(orientation => isValidFrame(saved?.[orientation]))
      .map(orientation => [orientation, saved[orientation]]));
  } catch {
    return {};
  }
}

function loadCameraSettings() {
  const settings = { facing: "environment" };
  try {
    const stored = JSON.parse(localStorage.getItem(cameraSettingsKey));
    if (stored?.facing === "user") settings.facing = "user";
    for (const orientation of ["landscape", "portrait"]) {
      const view = stored?.[orientation];
      if (Number.isInteger(view?.turns) && view.turns >= 0 && view.turns < 4 && typeof view.mirrored === "boolean") {
        settings[orientation] = view;
      }
    }
  } catch {
    // Les réglages restent disponibles en mémoire.
  }
  return settings;
}

function isCameraSource() {
  return state.source === "camera" || state.source === "pause";
}

function rememberCameraSettings() {
  try {
    localStorage.setItem(cameraSettingsKey, JSON.stringify(state.cameraSettings));
  } catch {
    // Le navigateur peut restreindre le stockage local.
  }
}

function cameraOrientation() {
  return state.width >= state.height ? "landscape" : "portrait";
}

function cameraView() {
  return state.cameraSettings[cameraOrientation()] ?? uprightView;
}

function mirrorRect({ x, y, w, h }) {
  return { x: Math.max(0, 1 - x - w), y, w, h };
}

function rotateRect({ x, y, w, h }, turns) {
  const oppositeX = Math.max(0, 1 - x - w);
  const oppositeY = Math.max(0, 1 - y - h);
  switch (turns) {
    case 1: return { x: oppositeY, y: x, w: h, h: w };
    case 2: return { x: oppositeX, y: oppositeY, w, h };
    case 3: return { x: y, y: oppositeX, w: h, h: w };
    default: return { x, y, w, h };
  }
}

function rectInView(rawRect, view) {
  const rotated = rotateRect(rawRect, view.turns);
  return view.mirrored ? mirrorRect(rotated) : rotated;
}

function rectInSource(viewRect, view) {
  const unmirrored = view.mirrored ? mirrorRect(viewRect) : viewRect;
  return rotateRect(unmirrored, (4 - view.turns) % 4);
}

function viewDimensions() {
  const { width, height, view } = state;
  return view.turns % 2 ? { width: height, height: width } : { width, height };
}

function savedFrame() {
  return isCameraSource() ? state.savedFrames[cameraOrientation()] : undefined;
}

function sameFrame(a, b) {
  return Object.keys(a).every(key => Math.abs(a[key] - b[key]) < .002);
}

function updateFrameControls() {
  const saved = savedFrame();
  const reset = elements["reset-frame"];
  const resetLabel = saved ? "Revenir au cadre mémorisé" : "Recentrer le cadre";
  reset.hidden = sameFrame(state.frame, defaultFrame());
  reset.title = resetLabel;
  reset.setAttribute("aria-label", resetLabel);
  const save = elements["save-frame"];
  const isSaved = Boolean(saved && sameFrame(state.frame, rectInView(saved, state.view)));
  save.hidden = !isCameraSource();
  save.disabled = isSaved;
  elements["save-frame-icon"].setAttribute("href", isSaved ? "#i-check" : "#i-scan");
  setText(elements["save-frame-label"], isSaved ? "Cadre mémorisé" : "Mémoriser le cadre");
}

function saveCameraFrame() {
  if (!isCameraSource()) return;
  const saved = { ...state.savedFrames, [cameraOrientation()]: rectInSource(state.frame, state.view) };
  try {
    localStorage.setItem(frameStorageKey, JSON.stringify(saved));
  } catch {
    notice("Ce navigateur bloque la mémorisation du cadre.");
    return;
  }
  state.savedFrames = saved;
  notice();
  updateFrameControls();
  setText(elements.announcement, "Cadre mémorisé pour la prochaine ouverture de la caméra dans cette orientation.");
}

function defaultFrame() {
  const sourceFrame = state.source === "demo" ? demoFrame : savedFrame();
  return sourceFrame ? rectInView(sourceFrame, state.view) : cameraFrame;
}

function updateViewControls() {
  setText(elements["view-angle"], `${state.view.turns * 90}°`);
  elements["mirror-view"].setAttribute("aria-pressed", String(state.view.mirrored));
  elements["camera-facing"].value = state.cameraSettings.facing;
  elements["camera-facing"].disabled = state.requesting;
}

function setView(view) {
  const wasDefault = !savedFrame() && state.source !== "demo" && sameFrame(state.frame, defaultFrame());
  const sourceFrame = rectInSource(state.frame, state.view);
  state.view = view;
  state.frame = wasDefault ? { ...defaultFrame() } : rectInView(sourceFrame, view);
  if (isCameraSource()) {
    state.cameraSettings[cameraOrientation()] = view;
    rememberCameraSettings();
  }
  resetReading();
  updateViewControls();
  layoutScene();
  readCurrentImage();
}

function renderFrame() {
  const roi = state.frame;
  frame.style.left = `${roi.x * 100}%`;
  frame.style.top = `${roi.y * 100}%`;
  frame.style.width = `${roi.w * 100}%`;
  frame.style.height = `${roi.h * 100}%`;
  updateFrameControls();
}

function layoutScene() {
  const { width, height } = viewDimensions();
  const { turns, mirrored } = state.view;
  elements.viewport.dataset.portrait = String(height > width);
  const bounds = elements.viewport.getBoundingClientRect();
  const scale = Math.min(bounds.width / width, bounds.height / height);
  elements.scene.style.width = `${width * scale}px`;
  elements.scene.style.height = `${height * scale}px`;
  const source = elements["source-image"];
  source.style.width = `${state.width * scale}px`;
  source.style.height = `${state.height * scale}px`;
  source.style.transform = `translate(-50%, -50%) scaleX(${mirrored ? -1 : 1}) rotate(${turns * 90}deg)`;
  renderFrame();
  drawGuides(state.result);
}

function resetReading() {
  analysisRevision++;
  cancelLiveAnalysis();
  state.result = null;
  provisionalResult = null;
  lastRecognition = null;
  state.reading = "";
  state.stable = false;
  state.repeat = 0;
  state.strongReads = 0;
  state.videoTime = -1;
  renderReading({});
  drawGuides(null);
  renderDetectedText([]);
  for (const id of ["zones-preview", "result-preview"]) {
    const preview = elements[id];
    preview.getContext("2d").clearRect(0, 0, preview.width, preview.height);
  }
  setText(elements["zones-description"], modelReady ? "Recherche des zones de texte" : "Chargement du modèle");
  setText(elements["result-description"], "En attente d’une lecture");
}

function updateSourceControls() {
  const { source, requesting, stream } = state;
  const demo = source === "demo";
  const facing = stream?.getVideoTracks()[0]?.getSettings().facingMode;
  const cameraLabel = facing === "user" ? "Caméra frontale" : facing === "environment" ? "Caméra arrière" : "Caméra en direct";
  const labels = {
    demo: ["Démonstration", "Image test"],
    camera: [cameraLabel, "En direct"],
    pause: ["Image figée", "En pause"],
    photo: ["Photo importée", "Image fixe"]
  };
  const [viewLabel, analysisLabel] = labels[source];
  setText(elements["source-label"], viewLabel);
  const liveLabel = elements["live-label"];
  if (liveLabel.lastChild.textContent.trim() !== analysisLabel) {
    liveLabel.lastChild.textContent = ` ${analysisLabel}`;
  }
  elements["source-tag"].dataset.mode = source;
  video.hidden = source !== "camera";
  canvas.hidden = source === "camera";
  elements.pause.hidden = !stream || requesting || (source !== "camera" && source !== "pause");
  const pauseLabel = source === "pause" ? "Reprendre le direct" : "Figer l’image";
  elements.pause.title = pauseLabel;
  elements.pause.setAttribute("aria-label", pauseLabel);
  elements["pause-icon"].setAttribute("href", source === "pause" ? "#i-play" : "#i-pause");
  elements.example.hidden = requesting || Boolean(stream);
  setText(elements["example-label"], demo ? "Autre exemple" : "Revenir à la démo");
  elements["camera-button"].disabled = requesting;
  setText(elements["camera-label"], requesting ? "Ouverture de la caméra…" : stream ? "Arrêter la caméra" : "Activer la caméra");
  elements["camera-icon"].setAttribute("href", stream && !requesting ? "#i-stop" : "#i-camera");
  elements["unit-control"].hidden = demo;
  setText(elements["frame-help-text"], source === "photo"
    ? "Cliquez ou touchez la ligne du poids pour centrer le cadre, puis ajustez ses coins."
    : "Déplacez le cadre ou tirez ses coins pour isoler les chiffres du poids.");
  updateViewControls();
}

function setSource(name, width, height, { keepFrame = false } = {}) {
  state.source = name;
  state.width = width;
  state.height = height;
  if (!keepFrame) {
    state.view = isCameraSource() ? cameraView() : uprightView;
    state.frame = { ...defaultFrame() };
  }
  resetReading();
  updateSourceControls();
  layoutScene();
  readCurrentImage();
}

function notice(message = "") {
  setText(elements.notice, message);
  elements.notice.hidden = !message;
}

function stopCamera() {
  const stream = state.stream;
  state.stream = null;
  video.srcObject = null;
  if (stream) stream.getTracks().forEach(track => track.stop());
}

function showDemo() {
  notice();
  paintDemo();
  setSource("demo", demoWidth, demoHeight);
}

function cameraError(error) {
  switch (error.name) {
    case "NotAllowedError": return "Autorisez l’accès à la caméra dans les réglages du navigateur.";
    case "NotFoundError": return "Aucune caméra détectée. Vous pouvez importer une photo de la balance.";
    case "NotReadableError": return "La caméra est indisponible. Vérifiez qu’une autre application ne l’utilise pas.";
    default: return "Impossible d’ouvrir la caméra. Vous pouvez importer une photo de la balance.";
  }
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    notice("La caméra nécessite une page ouverte sur localhost ou en HTTPS. Vous pouvez aussi importer une photo.");
    return;
  }
  const sequence = ++state.sequence;
  state.requesting = true;
  notice();
  updateSourceControls();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: state.cameraSettings.facing }, width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    if (sequence !== state.sequence) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    state.stream = stream;
    video.srcObject = stream;
    await video.play();
    if (sequence !== state.sequence) return;
    if (!video.videoWidth || !video.videoHeight) throw new DOMException("Flux sans image", "NotReadableError");
    state.requesting = false;
    stream.getVideoTracks().forEach(track => track.addEventListener("ended", () => {
      if (state.stream !== stream) return;
      stopCamera();
      showDemo();
      notice("La caméra s’est arrêtée. Vous pouvez la réactiver ou importer une photo.");
    }));
    setSource("camera", video.videoWidth, video.videoHeight);
  } catch (error) {
    if (sequence !== state.sequence) return;
    stopCamera();
    notice(cameraError(error));
  } finally {
    if (sequence === state.sequence) {
      state.requesting = false;
      updateSourceControls();
    }
  }
}

function putSourceOnCanvas(source, width, height) {
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(source, 0, 0, width, height);
}

async function importPhoto(file) {
  if (!file) return;
  const sequence = ++state.sequence;
  const pendingCamera = state.requesting;
  state.requesting = false;
  if (pendingCamera) stopCamera();
  updateSourceControls();
  notice();
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    if (sequence !== state.sequence) return;
    const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.round(scale * image.naturalWidth);
    const height = Math.round(scale * image.naturalHeight);
    if (width < 16 || height < 16) throw new Error("Image trop petite");
    stopCamera();
    putSourceOnCanvas(image, width, height);
    setSource("photo", width, height);
  } catch {
    if (sequence === state.sequence) notice("Cette image ne peut pas être lue. Essayez une photo JPEG, PNG ou WebP.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function captureCrop(target = crop, context = cropContext, maxWidth = 780, maxHeight = 340) {
  const { turns, mirrored } = state.view;
  const { x, y, w, h } = mirrored ? mirrorRect(state.frame) : state.frame;
  const dimensions = viewDimensions();
  const sourceWidth = dimensions.width * w;
  const sourceHeight = dimensions.height * h;
  const scale = Math.min(2, maxWidth / sourceWidth, maxHeight / sourceHeight);
  const width = Math.max(2, Math.round(sourceWidth * scale));
  const height = Math.max(2, Math.round(sourceHeight * scale));
  if (target.width !== width || target.height !== height) {
    target.width = width;
    target.height = height;
  }
  context.resetTransform();
  context.fillStyle = "#273934";
  context.fillRect(0, 0, width, height);
  const scaleX = width / sourceWidth;
  const scaleY = height / sourceHeight;
  context.setTransform(scaleX, 0, 0, scaleY, -x * dimensions.width * scaleX, -y * dimensions.height * scaleY);
  switch (turns) {
    case 1:
      context.transform(0, 1, -1, 0, state.height, 0);
      break;
    case 2:
      context.transform(-1, 0, 0, -1, state.width, state.height);
      break;
    case 3:
      context.transform(0, -1, 1, 0, 0, state.width);
      break;
  }
  context.drawImage(state.source === "camera" ? video : canvas, 0, 0, state.width, state.height);
}

function frameChanged(before, after) {
  if (!before || before.width !== after.width || before.height !== after.height) return true;
  const original = before.data;
  const current = after.data;
  const stride = after.width * 4;
  const difference = i => Math.max(
    Math.abs(current[i] - original[i]),
    Math.abs(current[i + 1] - original[i + 1]),
    Math.abs(current[i + 2] - original[i + 2])
  );
  // Keep the test local to adjacent pixels so a small decimal point is not
  // diluted by a large area of unchanged background.
  for (let i = 0; i < current.length; i += 4) {
    const change = difference(i);
    if (change >= 22) return true;
    if (change < 10) continue;
    if ((i + 4) % stride !== 0 && difference(i + 4) >= 10) return true;
    if (i + stride < current.length && difference(i + stride) >= 10) return true;
  }
  return false;
}

function fitPreview(target, source) {
  const ctx = target.getContext("2d");
  const scale = Math.min((target.width - 6) / source.width, (target.height - 6) / source.height);
  const w = source.width * scale;
  const h = source.height * scale;
  const x = (target.width - w) / 2;
  const y = (target.height - h) / 2;
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.drawImage(source, x, y, w, h);
  return { ctx, scale, x, y };
}

function tracePolygon(ctx, poly, mapX, mapY) {
  ctx.beginPath();
  poly.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(mapX(x), mapY(y));
    else ctx.lineTo(mapX(x), mapY(y));
  });
  ctx.closePath();
  ctx.stroke();
}

function drawDiagnostics(result) {
  const { ctx, scale, x, y } = fitPreview(elements["zones-preview"], crop);
  ctx.strokeStyle = "#94ffc1";
  ctx.lineWidth = 1.4;
  for (const item of result.boxes) {
    tracePolygon(ctx, item.poly, value => x + value * scale, value => y + value * scale);
  }

  const preview = elements["result-preview"];
  const output = preview.getContext("2d");
  output.clearRect(0, 0, preview.width, preview.height);
  const detected = result.value ? result.value.replace(".", ",") : result.items[0]?.text;
  if (detected) {
    output.fillStyle = result.value ? "#adf3bf" : "#f5d385";
    output.font = "600 26px ui-monospace, monospace";
    output.textAlign = "center";
    output.textBaseline = "middle";
    output.fillText(detected, preview.width / 2, preview.height / 2, preview.width - 12);
  }
  const count = result.boxes.length;
  const zoneLabel = `${count} zone${count > 1 ? "s" : ""} de texte`;
  setText(elements["zones-description"], result.framedLine ? "Lecture du cadre entier" : zoneLabel);
  const detail = result.multipleRows ? "Plusieurs nombres dans le cadre" :
    result.decimalUncertain ? "Séparateur décimal incertain" :
    result.value ? `PaddleOCR · ${Math.round(result.elapsed)} ms` :
    result.items.length ? "Valeur numérique incertaine" : "Aucun texte détecté";
  setText(elements["result-description"], detail);
}

function drawGuides(result) {
  const guide = elements["guide-canvas"];
  const width = frame.clientWidth;
  const height = frame.clientHeight;
  if (!width || !height) return;
  const density = Math.min(window.devicePixelRatio || 1, 2);
  if (guide.width !== Math.round(width * density) || guide.height !== Math.round(height * density)) {
    guide.width = Math.round(width * density);
    guide.height = Math.round(height * density);
  }
  const ctx = guide.getContext("2d");
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (!state.guides || !result) return;

  const sx = width / result.width;
  const sy = height / result.height;
  const mapX = value => state.view.mirrored ? width - value * sx : value * sx;
  const mapY = value => value * sy;
  ctx.lineWidth = 1.25;
  ctx.font = "600 10px ui-monospace, monospace";
  for (const item of result.items) {
    const selected = item === result.selected;
    const color = selected ? "#aaffc8" : "#ffda84";
    ctx.strokeStyle = color;
    ctx.setLineDash([3, 3]);
    tracePolygon(ctx, item.poly, mapX, mapY);
    ctx.setLineDash([]);

    const tag = item.value ? item.value.replace(".", ",") : item.text.slice(0, 16);
    const tagWidth = Math.min(ctx.measureText(tag).width + 8, width);
    const left = Math.min(...item.poly.map(([x]) => mapX(x)));
    const top = Math.min(...item.poly.map(([, y]) => mapY(y)));
    const x = clamp(left, 0, width - tagWidth);
    const y = clamp(top - 14, 0, Math.max(0, height - 13));
    ctx.fillStyle = "#152e26";
    ctx.fillRect(x, y, tagWidth, 13);
    ctx.fillStyle = color;
    ctx.fillText(tag, x + 4, y + 9.5, Math.max(1, tagWidth - 8));
  }
}

function renderDetectedText(items) {
  const key = JSON.stringify(items.map(item => [item.text, Math.round(item.score * 100), item.value]));
  if (key === detectedTextKey) return;
  detectedTextKey = key;
  const cards = items.map(item => {
    const card = document.createElement("div");
    const text = document.createElement("strong");
    const score = document.createElement("small");
    card.className = "character";
    if (!item.value) card.dataset.uncertain = "true";
    text.textContent = item.text;
    score.textContent = `${Math.round(item.score * 100)} %`;
    card.append(text, score);
    return card;
  });
  if (!cards.length) {
    const placeholder = document.createElement("p");
    placeholder.textContent = "Les lignes lues par le modèle apparaîtront ici.";
    cards.push(placeholder);
  }
  elements.characters.replaceChildren(...cards);
}

function unit() {
  return state.source === "demo" ? examples[state.example].unit : elements["unit-select"].value;
}

function renderReading(result) {
  const value = result.value ?? "";
  const display = value ? value.replace(".", ",") : "—";
  const isLive = state.source === "camera";
  if (!result.provisional) {
    if (value !== state.reading) {
      state.repeat = 0;
      state.strongReads = 0;
    }
    if (isLive && value && result.videoTime !== state.videoTime) {
      state.repeat += 1;
      state.strongReads = result.score >= .90 ? state.strongReads + 1 : 0;
      state.videoTime = result.videoTime;
    }
    state.reading = value;
    state.stable = Boolean(value && (!isLive || state.repeat >= 3 || state.strongReads >= 2));
  }

  const confirmed = state.stable && !result.provisional;
  const suffix = unit();
  setText(elements.reading, display);
  elements.measure.style.setProperty("--reading-size", `min(65px, ${Math.round(330 / Math.max(5, display.length))}px)`);
  setText(elements.unit, result.value ? suffix : "");
  const score = result.score ? Math.round(result.score * 100) : 0;
  setText(elements["score-text"], score ? `${score} %` : "—");
  elements["score-meter"].setAttribute("aria-valuenow", score);
  elements["score-fill"].style.width = `${score}%`;
  let signal = "search";
  let label = modelReady ? "En recherche" : "Chargement du modèle…";
  if (modelFailed) {
    signal = "uncertain";
    label = "Modèle indisponible";
  } else if (confirmed) {
    signal = "confirmed";
    label = isLive ? "Lecture stabilisée" : "Lecture reconnue";
  } else if (result.refreshing) {
    signal = "uncertain";
    label = "Actualisation…";
  } else if (value) {
    signal = "uncertain";
    label = "Lecture à confirmer";
  } else if (result.multipleRows) {
    signal = "uncertain";
    label = "Isolez un seul nombre";
  } else if (result.decimalUncertain) {
    signal = "uncertain";
    label = "Virgule à vérifier";
  } else if (result.items?.length) {
    signal = "uncertain";
    label = "Lecture incertaine";
  }
  elements["reading-badge"].dataset.state = signal;
  setText(elements["reading-status"], label);
  elements.copy.disabled = !confirmed;
  const nextAnnouncement = confirmed ? `${label} : ${display} ${suffix}`.trim() : "";
  if (nextAnnouncement !== lastAnnouncement) {
    lastAnnouncement = nextAnnouncement;
    setText(elements.announcement, nextAnnouncement);
  }
}

function cancelLiveAnalysis() {
  clearTimeout(liveTimer);
  liveTimer = null;
  if (liveFrameRequest !== null) video.cancelVideoFrameCallback(liveFrameRequest);
  liveFrameRequest = null;
}

function scheduleLiveAnalysis() {
  if (state.source !== "camera" || document.hidden || analyzing || modelFailed) return;
  if (liveTimer !== null || liveFrameRequest !== null) return;
  const interval = state.stable ? 220 : 85;
  const delay = Math.max(0, lastCapture + interval - performance.now());
  liveTimer = setTimeout(() => {
    liveTimer = null;
    if (state.source !== "camera" || document.hidden || analyzing) return;
    if (typeof video.requestVideoFrameCallback === "function") {
      liveFrameRequest = video.requestVideoFrameCallback((_, metadata) => {
        liveFrameRequest = null;
        readCurrentImage(false, metadata.mediaTime);
      });
    } else {
      readCurrentImage(false);
    }
  }, Math.max(delay, 30));
}

async function readCurrentImage(force = true, mediaTime) {
  if (modelFailed) return;
  const isLive = state.source === "camera";
  if (isLive && (document.hidden || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA)) {
    scheduleLiveAnalysis();
    return;
  }
  if (analyzing) {
    pendingAnalysis ||= force;
    return;
  }
  if (!force && isLive && state.result?.videoTime === (mediaTime ?? video.currentTime)) {
    scheduleLiveAnalysis();
    return;
  }

  cancelLiveAnalysis();
  analyzing = true;
  const revision = analysisRevision;
  try {
    await prepare();
    modelReady = true;
    if (revision !== analysisRevision) return;
    const capturedTime = isLive ? mediaTime ?? video.currentTime : -1;
    lastCapture = performance.now();
    let snapshot = null;
    if (isLive) {
      captureCrop(probe, probeContext, 320, 132);
      snapshot = probeContext.getImageData(0, 0, probe.width, probe.height);
      if (state.stable && lastRecognition && !force) {
        const changed = frameChanged(lastRecognition.snapshot, snapshot);
        if (!changed && state.result.score >= .90 && lastCapture - lastRecognition.at < 2800) return;
        if (changed) {
          provisionalResult = { ...state.result, provisional: true, refreshing: true };
          renderReading(provisionalResult);
        }
      }
    }
    captureCrop();
    fitPreview(elements["crop-preview"], crop);
    setText(elements["crop-description"], `${crop.width} × ${crop.height} px`);
    const result = await recognize(crop, isLive ? candidate => {
      if (revision !== analysisRevision || candidate.value === state.reading) return;
      if (state.stable && candidate.value === state.reading.replace(".", "")) return;
      provisionalResult = { ...candidate, provisional: true };
      renderReading(provisionalResult);
    } : undefined);
    if (revision !== analysisRevision) return;
    provisionalResult = null;
    lastRecognition = snapshot ? { snapshot, at: performance.now() } : null;
    state.result = { ...result, videoTime: capturedTime };
    renderReading(state.result);
    drawDiagnostics(result);
    drawGuides(result);
    renderDetectedText(result.items);
  } catch (error) {
    modelFailed = true;
    modelReady = false;
    provisionalResult = null;
    elements["retry-ocr"].hidden = false;
    setText(elements["zones-description"], "Impossible de charger PaddleOCR");
    setText(elements["result-description"], "Relancez le chargement");
    setText(elements.announcement, "Le modèle est indisponible. Réessayez son chargement.");
    renderReading({});
    console.error("Erreur PaddleOCR", error);
  } finally {
    analyzing = false;
    if (pendingAnalysis) {
      pendingAnalysis = false;
      readCurrentImage();
    } else {
      scheduleLiveAnalysis();
    }
  }
}

function refreshFrame() {
  renderFrame();
  resetReading();
  if (!animationId) {
    animationId = requestAnimationFrame(() => {
      animationId = 0;
      readCurrentImage();
    });
  }
}

function moveFrame(roi, dx, dy) {
  return { ...roi, x: clamp(roi.x + dx, 0, 1 - roi.w), y: clamp(roi.y + dy, 0, 1 - roi.h) };
}

function resizeFrame(roi, dx, dy, corner) {
  const left = corner.includes("w") ? clamp(roi.x + dx, 0, roi.x + roi.w - .08) : roi.x;
  const top = corner.includes("n") ? clamp(roi.y + dy, 0, roi.y + roi.h - .09) : roi.y;
  const right = corner.includes("e") ? clamp(roi.x + roi.w + dx, roi.x + .08, 1) : roi.x + roi.w;
  const bottom = corner.includes("s") ? clamp(roi.y + roi.h + dy, roi.y + .09, 1) : roi.y + roi.h;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

frame.addEventListener("pointerdown", event => {
  if (event.button !== 0 || drag) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, corner: event.target.dataset.corner, roi: { ...state.frame } };
  frame.setPointerCapture(event.pointerId);
});

frame.addEventListener("pointermove", event => {
  if (!drag || drag.id !== event.pointerId) return;
  const bounds = elements.scene.getBoundingClientRect();
  const dx = (event.clientX - drag.x) / bounds.width;
  const dy = (event.clientY - drag.y) / bounds.height;
  state.frame = drag.corner ? resizeFrame(drag.roi, dx, dy, drag.corner) : moveFrame(drag.roi, dx, dy);
  refreshFrame();
});

frame.addEventListener("lostpointercapture", () => { drag = null; });
elements.scene.addEventListener("click", event => {
  if (state.source !== "photo" || !elements["source-image"].contains(event.target)) return;
  const bounds = elements.scene.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  const roi = state.frame;
  state.frame = moveFrame(roi, x - roi.x - roi.w / 2, y - roi.y - roi.h / 2);
  refreshFrame();
});
frame.addEventListener("keydown", event => {
  const offsets = { ArrowLeft: [-.01, 0], ArrowRight: [.01, 0], ArrowUp: [0, -.01], ArrowDown: [0, .01] };
  const offset = offsets[event.key];
  if (!offset) return;
  event.preventDefault();
  state.frame = event.shiftKey ? resizeFrame(state.frame, ...offset, "se") : moveFrame(state.frame, ...offset);
  refreshFrame();
});

elements["reset-frame"].addEventListener("click", () => {
  state.frame = { ...defaultFrame() };
  refreshFrame();
  frame.focus();
});
elements["save-frame"].addEventListener("click", saveCameraFrame);
elements["retry-ocr"].addEventListener("click", () => {
  modelFailed = false;
  elements["retry-ocr"].hidden = true;
  resetReading();
  readCurrentImage();
});
elements.guides.addEventListener("click", () => {
  state.guides = !state.guides;
  elements.guides.setAttribute("aria-pressed", String(state.guides));
  drawGuides(state.result);
});
elements["rotate-view"].addEventListener("click", () => {
  setView({ ...state.view, turns: (state.view.turns + 1) % 4 });
});
elements["mirror-view"].addEventListener("click", () => {
  setView({ ...state.view, mirrored: !state.view.mirrored });
});
elements["camera-facing"].addEventListener("change", () => {
  state.cameraSettings.facing = elements["camera-facing"].value;
  rememberCameraSettings();
  if (isCameraSource()) {
    stopCamera();
    showDemo();
    startCamera();
  }
});
document.addEventListener("pointerdown", event => {
  const settings = elements["view-settings"];
  if (settings.open && !settings.contains(event.target)) settings.open = false;
});
elements["view-settings"].addEventListener("keydown", event => {
  if (event.key !== "Escape" || !elements["view-settings"].open) return;
  event.preventDefault();
  elements["view-settings"].open = false;
  elements["view-settings"].querySelector("summary").focus();
});
elements.example.addEventListener("click", () => {
  if (state.source === "demo") state.example = (state.example + 1) % examples.length;
  showDemo();
});
elements["camera-button"].addEventListener("click", () => {
  if (state.stream) {
    stopCamera();
    showDemo();
  } else {
    startCamera();
  }
});
elements.pause.addEventListener("click", () => {
  if (state.source === "camera" && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    putSourceOnCanvas(video, video.videoWidth, video.videoHeight);
    setSource("pause", canvas.width, canvas.height, { keepFrame: true });
  } else if (state.source === "pause" && video.videoWidth) {
    const keepFrame = (video.videoWidth >= video.videoHeight) === (state.width >= state.height);
    setSource("camera", video.videoWidth, video.videoHeight, { keepFrame });
  }
});
elements.photo.addEventListener("change", () => {
  const file = elements.photo.files[0];
  elements.photo.value = "";
  importPhoto(file);
});
elements["unit-select"].addEventListener("change", () => {
  const result = provisionalResult ?? state.result;
  if (result) renderReading(result);
});
elements.copy.addEventListener("click", async () => {
  if (!state.stable) return;
  const value = `${state.reading.replace(".", ",")} ${unit()}`.trim();
  try {
    if (!navigator.clipboard) throw new Error("Presse-papiers indisponible");
    await navigator.clipboard.writeText(value);
    elements["copy-icon"].setAttribute("href", "#i-check");
    setText(elements.announcement, `Mesure copiée : ${value}`);
    clearTimeout(copyTimeout);
    copyTimeout = setTimeout(() => elements["copy-icon"].setAttribute("href", "#i-copy"), 1200);
  } catch {
    notice("Le navigateur n’a pas autorisé la copie. Vous pouvez sélectionner la mesure à l’écran.");
  }
});

video.addEventListener("resize", () => {
  if (state.source !== "camera" || !video.videoWidth || !video.videoHeight) return;
  const oldOrientation = cameraOrientation();
  state.width = video.videoWidth;
  state.height = video.videoHeight;
  if (oldOrientation !== cameraOrientation()) {
    state.view = cameraView();
    state.frame = { ...defaultFrame() };
    resetReading();
    updateViewControls();
  }
  layoutScene();
  readCurrentImage();
});
window.addEventListener("pagehide", () => {
  if (!state.stream && !state.requesting) return;
  state.sequence++;
  state.requesting = false;
  stopCamera();
  showDemo();
});

if (window.ResizeObserver) new ResizeObserver(layoutScene).observe(elements.viewport);
else window.addEventListener("resize", layoutScene);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelLiveAnalysis();
  else if (state.source === "camera") readCurrentImage();
});
showDemo();
