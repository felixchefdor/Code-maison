"use strict";

const { analyze, drawDigit, clamp } = LectureBalance;
const byId = id => document.getElementById(id);
const elements = Object.fromEntries([
  "viewport", "scene", "source-image", "source-canvas", "source-video", "crop-frame", "guide-canvas", "guides", "reset-frame",
  "view-settings", "rotate-view", "view-angle", "mirror-view", "camera-facing",
  "source-tag", "source-label", "pause", "pause-icon", "example", "example-label", "camera-button", "camera-icon",
  "camera-label", "photo", "save-frame", "save-frame-icon", "save-frame-label", "frame-help-text", "notice", "measure", "reading", "unit", "unit-control", "unit-select", "reading-badge",
  "reading-status", "score-text", "score-meter", "score-fill", "copy", "copy-icon", "announcement", "live-label",
  "crop-description", "mask-description", "result-description", "crop-preview", "mask-preview", "result-preview",
  "characters"
].map(id => [id, byId(id)]));
const canvas = elements["source-canvas"];
const video = elements["source-video"];
const frame = elements["crop-frame"];
const crop = document.createElement("canvas");
const cropContext = crop.getContext("2d", { willReadFrequently: true });
const maskCanvas = document.createElement("canvas");
const maskContext = maskCanvas.getContext("2d");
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
  videoTime: -1,
  savedFrames: loadSavedFrames(),
  cameraSettings: loadCameraSettings()
};
let drag;
let animationId = 0;
let charactersKey = "";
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
  state.result = null;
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
  state.reading = "";
  state.stable = false;
  state.repeat = 0;
  state.videoTime = -1;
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
  state.result = null;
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

function captureCrop() {
  const { turns, mirrored } = state.view;
  const { x, y, w, h } = mirrored ? mirrorRect(state.frame) : state.frame;
  const dimensions = viewDimensions();
  const sourceWidth = dimensions.width * w;
  const sourceHeight = dimensions.height * h;
  const scale = Math.min(1, 435 / sourceWidth, 168 / sourceHeight);
  const width = Math.max(2, Math.round(sourceWidth * scale));
  const height = Math.max(2, Math.round(sourceHeight * scale));
  if (crop.width !== width || crop.height !== height) {
    crop.width = width;
    crop.height = height;
  }
  cropContext.resetTransform();
  cropContext.fillStyle = "#273934";
  cropContext.fillRect(0, 0, width, height);
  const scaleX = width / sourceWidth;
  const scaleY = height / sourceHeight;
  cropContext.setTransform(scaleX, 0, 0, scaleY, -x * dimensions.width * scaleX, -y * dimensions.height * scaleY);
  switch (turns) {
    case 1:
      cropContext.transform(0, 1, -1, 0, state.height, 0);
      break;
    case 2:
      cropContext.transform(-1, 0, 0, -1, state.width, state.height);
      break;
    case 3:
      cropContext.transform(0, -1, 1, 0, 0, state.width);
      break;
  }
  cropContext.drawImage(state.source === "camera" ? video : canvas, 0, 0, state.width, state.height);
  return cropContext.getImageData(0, 0, width, height);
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

function drawDiagnostics(result) {
  if (maskCanvas.width !== result.width || maskCanvas.height !== result.height) {
    maskCanvas.width = result.width;
    maskCanvas.height = result.height;
  }
  const pixels = maskContext.createImageData(result.width, result.height);
  for (let i = 0; i < result.mask.length; i++) {
    const offset = i * 4;
    const active = result.mask[i];
    pixels.data[offset] = active ? 231 : 20;
    pixels.data[offset + 1] = active ? 241 : 35;
    pixels.data[offset + 2] = active ? 231 : 31;
    pixels.data[offset + 3] = 255;
  }
  maskContext.putImageData(pixels, 0, 0);
  fitPreview(elements["crop-preview"], crop);
  fitPreview(elements["mask-preview"], maskCanvas);
  const detection = fitPreview(elements["result-preview"], maskCanvas);
  detection.ctx.lineWidth = 1.2;
  for (const item of result.characters) {
    detection.ctx.strokeStyle = item.uncertain ? "#f5bd68" : "#77eca4";
    detection.ctx.strokeRect(detection.x + item.x * detection.scale - 1, detection.y + item.y * detection.scale - 1,
      item.w * detection.scale + 2, item.h * detection.scale + 2);
  }
  const region = result.line ? " · ligne isolée" : "";
  setText(elements["crop-description"], `${result.width} × ${result.height} px${region}`);
  let contrastLabel = "Contraste insuffisant";
  if (result.channel === "red") contrastLabel = `Canal rouge · seuil ${result.threshold}`;
  else if (result.polarity) contrastLabel = `Chiffres ${result.polarity === "light" ? "clairs" : "sombres"} · seuil ${result.threshold}`;
  setText(elements["mask-description"], contrastLabel);
  const digitCount = result.characters.filter(item => /\d/.test(item.char)).length;
  const detected = `${digitCount} chiffre${digitCount > 1 ? "s" : ""} ${result.value ? "lu" : "repéré"}${digitCount > 1 ? "s" : ""}`;
  const correction = result.angle ? ` · ${Math.round(Math.abs(result.angle) * 180 / Math.PI)}° corrigés` : "";
  let detail = digitCount ? detected + correction : "Aucun chiffre reconnu";
  if (result.multipleRows) detail = "Plusieurs lignes détectées";
  else if (result.decimalUncertain) detail = "Séparateur décimal incertain";
  else if (result.clipped) detail = "Caractère possiblement coupé";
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
  if (state.view.mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  if (result.angle) {
    const cos = Math.cos(result.angle);
    const sin = Math.sin(result.angle);
    const pivotY = result.pivotY == null ? height / 2 : result.pivotY * sy;
    ctx.translate(width / 2, pivotY);
    ctx.transform(cos, sin * sy / sx, -sin * sx / sy, cos, 0, 0);
    ctx.translate(-width / 2, -pivotY);
  }
  ctx.lineWidth = 1;
  ctx.font = "600 9px ui-monospace, monospace";
  for (const item of result.characters) {
    const left = item.x * sx;
    const top = item.y * sy;
    const tag = item.char === "." ? "," : item.char;
    const topLabel = clamp(top - 14, 0, height - 13);
    const color = item.uncertain ? "#ffda84" : "#aaffc8";
    ctx.strokeStyle = color;
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(left - 2, top - 2, item.w * sx + 4, item.h * sy + 4);
    ctx.setLineDash([]);
    const labelX = Math.max(0, left - 2);
    ctx.fillStyle = "#152e26";
    ctx.fillRect(labelX, topLabel, 13, 11);
    ctx.fillStyle = color;
    ctx.save();
    ctx.translate(labelX + (state.view.mirrored ? 13 : 0), 0);
    if (state.view.mirrored) ctx.scale(-1, 1);
    ctx.fillText(tag, 4, topLabel + 8.5);
    ctx.restore();
  }
}

function renderCharacters(characters) {
  const key = characters.map(item => `${item.char}:${Math.round(item.score * 100)}:${item.uncertain ? item.alternative : ""}`).join("|");
  if (key === charactersKey) return;
  charactersKey = key;
  const items = characters.map(item => {
    const card = document.createElement("div");
    const shape = document.createElement("canvas");
    const label = document.createElement("strong");
    const score = document.createElement("small");
    const char = item.char === "." ? "," : item.char;
    card.className = "character";
    if (item.uncertain) card.dataset.uncertain = "true";
    card.title = item.uncertain && item.alternative ? `Ambiguïté entre ${char} et ${item.alternative}` : `Caractère ${char}`;
    shape.width = 38;
    shape.height = 54;
    shape.setAttribute("aria-hidden", "true");
    const ctx = shape.getContext("2d");
    const color = item.uncertain ? "#96621e" : "#387858";
    if (/\d/.test(char)) drawDigit(ctx, char, 5, 6, 25, 42, { color, inactive: "#dce8dd", slant: .04 });
    if (char === ",") rectangle(ctx, 15, 41, 7, 7, 2, color);
    if (char === "-") rectangle(ctx, 8, 24, 21, 6, 2, color);
    label.textContent = char;
    score.textContent = item.score ? `${Math.round(item.score * 100)} %` : "—";
    card.append(shape, label, score);
    return card;
  });
  if (!items.length) {
    const p = document.createElement("p");
    p.textContent = "Les caractères reconnus apparaîtront ici.";
    items.push(p);
  }
  elements.characters.replaceChildren(...items);
}

function unit() {
  return state.source === "demo" ? examples[state.example].unit : elements["unit-select"].value;
}

function renderReading(result) {
  const display = result.value ? result.value.replace(".", ",") : "—";
  const isLive = state.source === "camera";
  if (result.value !== state.reading) state.repeat = 0;
  if (isLive && state.videoTime !== video.currentTime) {
    state.repeat += 1;
    state.videoTime = video.currentTime;
  }
  state.reading = result.value;
  state.stable = Boolean(result.value && (!isLive || state.repeat >= 3));

  const suffix = unit();
  setText(elements.reading, display);
  elements.measure.style.setProperty("--reading-size", `min(65px, ${Math.round(330 / Math.max(5, display.length))}px)`);
  setText(elements.unit, result.value ? suffix : "");
  const score = result.score ? Math.round(result.score * 100) : 0;
  setText(elements["score-text"], score ? `${score} %` : "—");
  elements["score-meter"].setAttribute("aria-valuenow", score);
  elements["score-fill"].style.width = `${score}%`;
  let signal = "search";
  let label = "En recherche";
  if (state.stable) {
    signal = "confirmed";
    label = isLive ? "Lecture stabilisée" : "Lecture reconnue";
  } else if (state.reading) {
    signal = "uncertain";
    label = "Lecture à confirmer";
  } else if (result.multipleRows) {
    signal = "uncertain";
    label = "Isolez une seule ligne";
  } else if (result.decimalUncertain) {
    signal = "uncertain";
    label = "Virgule incertaine";
  } else if (result.clipped) {
    signal = "uncertain";
    label = "Ajustez le cadre";
  } else if (result.characters.length) {
    signal = "uncertain";
    label = "Lecture incertaine";
  }
  elements["reading-badge"].dataset.state = signal;
  setText(elements["reading-status"], label);
  elements.copy.disabled = !state.stable;
  const nextAnnouncement = state.stable ? `${label} : ${display} ${suffix}`.trim() : "";
  if (nextAnnouncement !== lastAnnouncement) {
    lastAnnouncement = nextAnnouncement;
    setText(elements.announcement, nextAnnouncement);
  }
}

function readCurrentImage() {
  if (state.source === "camera" && video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
  const result = analyze(captureCrop());
  state.result = result;
  renderReading(result);
  drawDiagnostics(result);
  drawGuides(result);
  renderCharacters(result.characters);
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
  if (state.result) renderReading(state.result);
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
    state.result = null;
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
showDemo();
setInterval(() => {
  if (state.source === "camera" && !document.hidden) readCurrentImage();
}, 230);
