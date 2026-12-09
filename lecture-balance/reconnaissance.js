"use strict";

const LectureBalance = (() => {
  // A, B, C, D, E, F, G, dans l’ordre usuel d’un afficheur à sept segments.
  const patterns = [
    "1111110", "0110000", "1101101", "1111001", "0110011",
    "1011011", "1011111", "1110000", "1111111", "1111011"
  ];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const assets = new URL("ocr/", document.currentScript.src);
  let engine;
  const mobileDevice = navigator.userAgentData?.mobile === true ||
    /Android|iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
    (matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches);
  let preferGpu = !mobileDevice;

  function segmentShapes(stroke, gap) {
    const horizontalThickness = stroke * 1.48;
    const inset = horizontalThickness * .47;
    const bevel = stroke * .45;
    const horizontal = y => [
      [inset, y + stroke / 2], [inset + bevel, y], [1 - inset - bevel, y],
      [1 - inset, y + stroke / 2], [1 - inset - bevel, y + stroke], [inset + bevel, y + stroke]
    ];
    const vertical = (x, y) => {
      const top = y + stroke * .53 + gap;
      const bottom = y + .5 + stroke * .47 - gap;
      return [
        [x, top + bevel], [x + horizontalThickness / 2, top], [x + horizontalThickness, top + bevel],
        [x + horizontalThickness, bottom - bevel], [x + horizontalThickness / 2, bottom], [x, bottom - bevel]
      ];
    };
    return [
      horizontal(0), vertical(1 - horizontalThickness, 0), vertical(1 - horizontalThickness, .5 - stroke),
      horizontal(1 - stroke), vertical(0, .5 - stroke), vertical(0, 0), horizontal(.5 - stroke / 2)
    ];
  }

  function drawDigit(ctx, digit, x, y, width, height, options = {}) {
    const { color = "#c8ffd5", inactive = "", stroke = .125, slant = .11, gap = .015 } = options;
    const pattern = patterns[digit];
    if (!pattern) return;
    segmentShapes(stroke, gap).forEach((shape, index) => {
      const fill = pattern[index] === "1" ? color : inactive;
      if (!fill) return;
      ctx.fillStyle = fill;
      ctx.beginPath();
      shape.forEach(([px, py], pointIndex) => {
        const drawX = x + (px + (1 - py) * slant) * width;
        const drawY = y + py * height;
        if (pointIndex === 0) ctx.moveTo(drawX, drawY);
        else ctx.lineTo(drawX, drawY);
      });
      ctx.closePath();
      ctx.fill();
    });
  }

  function startEngine() {
    const worker = new Worker(new URL("paddleocr-worker.mjs?v=6", assets), { type: "module" });
    let sequence = 0;
    function request(type, payload, transfer = []) {
      return new Promise((resolve, reject) => {
        const requestId = ++sequence;
        const timeout = setTimeout(() => fail(new Error("Le modèle ne répond plus.")), type === "init" ? 180000 : 15000);
        function cleanup() {
          clearTimeout(timeout);
          worker.removeEventListener("message", receive);
          worker.removeEventListener("error", fail);
          worker.removeEventListener("messageerror", fail);
        }
        function receive({ data }) {
          if (data.kind !== "worker-transport-response" || data.requestId !== requestId) return;
          cleanup();
          if (data.status === "success") resolve(data.payload);
          else reject(new Error(data.error.message));
        }
        function fail(error) {
          cleanup();
          reject(error);
        }
        worker.addEventListener("message", receive);
        worker.addEventListener("error", fail);
        worker.addEventListener("messageerror", fail);
        try {
          worker.postMessage({ kind: "worker-transport-request", type, requestId, payload }, transfer);
        } catch (error) {
          fail(error);
        }
      });
    }
    const ready = request("init", {
      options: {
        pipelineConfig: {
          modelSelection: {
            textDetectionModelName: "PP-OCRv6_small_det",
            textRecognitionModelName: "PP-OCRv6_medium_rec"
          },
          assets: {
            det: { url: new URL("detection.tar", assets).href },
            rec: { url: new URL("recognition.tar", assets).href }
          },
          warnings: [],
          textDetectionBatchSize: 1,
          textRecognitionBatchSize: 1,
          pipelineBatchSize: 1,
          runtimeDefaults: {
            text_det_limit_side_len: 640,
            text_det_limit_type: "max",
            text_det_thresh: .22,
            text_det_box_thresh: .32,
            text_det_unclip_ratio: 1.55,
            text_rec_score_thresh: 0
          }
        },
        ortOptions: {
          backend: preferGpu ? "auto" : "wasm",
          wasmPaths: assets.href,
          numThreads: 1,
          disableWasmProxy: true
        }
      }
    });
    return { worker, request, ready };
  }

  function discardEngine() {
    engine?.worker.terminate();
    engine = undefined;
  }

  async function prepare() {
    if (!engine) engine = startEngine();
    try {
      await engine.ready;
    } catch (error) {
      discardEngine();
      throw error;
    }
  }

  function parseNumber(text) {
    const normalized = text.normalize("NFKC").trim()
      .replace(/[−–]/g, "-")
      .replace(/^([+-])\s+/u, "$1");
    const number = normalized.match(/^([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))(?:\s*(?:kg|g|lb|oz))?$/iu);
    return number ? number[1].replace(",", ".") : "";
  }

  async function predict(canvas, framedLine = false) {
    const imageBitmap = await createImageBitmap(canvas);
    const [result] = await engine.request("predict", {
      sources: [{ kind: "imageBitmap", imageBitmap }],
      params: { framedLine }
    }, [imageBitmap]);
    return result;
  }

  function numericItems(result) {
    return result.items.map(item => ({ ...item, value: parseNumber(item.text) }));
  }

  function boxWidth(poly) {
    const xs = poly.map(point => point[0]);
    return Math.max(...xs) - Math.min(...xs);
  }

  function selectReading(items) {
    const plausible = items.filter(item => item.value && item.score >= .62);
    return plausible.length === 1 ? plausible[0] : null;
  }

  function prepareLine(canvas, contrast = false) {
    const margin = Math.max(4, Math.round(canvas.height * .11));
    const padded = document.createElement("canvas");
    padded.width = canvas.width + 2 * margin;
    padded.height = canvas.height + 2 * margin;
    const ctx = padded.getContext("2d", { willReadFrequently: true });

    ctx.drawImage(canvas, margin, margin);
    const image = ctx.getImageData(margin, margin, canvas.width, canvas.height);
    const data = image.data;
    if (contrast) {
      const histogram = new Uint32Array(256);
      const tones = new Uint8Array(data.length / 4);
      for (let i = 0; i < tones.length; i++) {
        const n = i * 4;
        const tone = (54 * data[n] + 183 * data[n + 1] + 19 * data[n + 2]) >> 8;
        histogram[tone]++;
        tones[i] = tone;
      }
      let low = 0, high = 255, darkCount = histogram[0], lightCount = histogram[255];
      while (low < 255 && darkCount < tones.length * .10) darkCount += histogram[++low];
      while (high > 0 && lightCount < tones.length * .08) lightCount += histogram[--high];
      const range = high - low;
      if (range >= 22) {
        for (let i = 0; i < tones.length; i++) {
          const n = i * 4;
          const value = (tones[i] - low) * 255 / range;
          data[n] = data[n + 1] = data[n + 2] = value;
        }
      }
    }

    const corners = [0, (canvas.width - 1) * 4, (canvas.height - 1) * canvas.width * 4, data.length - 4];
    const fill = [0, 1, 2].map(channel => Math.round(corners.reduce((sum, i) => sum + data[i + channel], 0) / 4));
    ctx.fillStyle = `rgb(${fill.join(",")})`;
    ctx.fillRect(0, 0, padded.width, padded.height);
    ctx.putImageData(image, margin, margin);
    return { padded, margin };
  }

  async function checkLine(canvas, contrast) {
    const { padded, margin } = prepareLine(canvas, contrast);
    const result = await predict(padded);
    const items = numericItems(result).map(item => ({
      ...item,
      poly: item.poly.map(([x, y]) => [clamp(x - margin, 0, canvas.width), clamp(y - margin, 0, canvas.height)])
    }));
    return { items, reading: selectReading(items), elapsed: result.metrics.totalMs };
  }

  async function recognize(canvas, onCandidate) {
    try {
      await prepare();
      const detected = await predict(canvas);
      const items = numericItems(detected);
      const plausible = items.filter(item => item.value && item.score >= .62);
      const primary = selectReading(items);
      let reading = primary;
      let displayItems = items;
      let framedLine = false;
      let decimalUncertain = false;
      let elapsed = detected.metrics.totalMs;
      const multiple = plausible.length > 1;

      // The detector can isolate just the middle digit on a segmented display.
      // Compare it with the same trained recognizer reading the selected line.
      const narrow = primary && boxWidth(primary.poly) < canvas.width * .45;
      if (primary?.score >= .86 && !narrow) onCandidate?.(primary);
      if (!multiple && canvas.width >= canvas.height * 1.05 && (!primary || narrow)) {
        const direct = await predict(canvas, true);
        elapsed += direct.metrics.totalMs;
        const candidate = selectReading(numericItems(direct));
        const fillsLine = candidate && candidate.score >= .79;
        const completes = primary && candidate && candidate.value.length > primary.value.length &&
          candidate.value.includes(primary.value) && candidate.score >= primary.score - .06;
        if (fillsLine && ((!primary && items.filter(item => item.score >= .62).length <= 1) || completes)) {
          reading = candidate;
          displayItems = [candidate];
          framedLine = true;
          if (candidate.score >= .86) onCandidate?.(candidate);
        } else if (narrow && primary.score < .84) {
          reading = null;
        }
      }

      // Check for a small decimal point lost by the first crop. Two alternate
      // readings must agree before changing the numeric value.
      if (!multiple && /^[-+]?[0-9]{2,}$/.test(reading?.value ?? "") && canvas.width > canvas.height) {
        const enhanced = await checkLine(canvas, true);
        elapsed += enhanced.elapsed;
        const candidate = enhanced.reading;
        if (candidate?.score >= .82 && candidate.value.includes(".") && candidate.value.replace(".", "") === reading.value) {
          const padded = await checkLine(canvas, false);
          elapsed += padded.elapsed;
          decimalUncertain = padded.reading?.value !== candidate.value;
          reading = decimalUncertain ? null : candidate;
          displayItems = enhanced.items;
          framedLine = false;
        }
      }

      const text = reading ?? primary ?? items.reduce((best, item) => !best || item.score > best.score ? item : best, null);
      return {
        width: canvas.width,
        height: canvas.height,
        value: reading?.value ?? "",
        score: text?.score ?? 0,
        items: displayItems,
        boxes: framedLine ? items : displayItems,
        selected: reading,
        multipleRows: multiple,
        decimalUncertain,
        framedLine,
        elapsed,
        runtime: detected.runtime
      };
    } catch (error) {
      const initialization = await engine?.ready.catch(() => null);
      const providers = initialization?.summary;
      const retryWithCpu = preferGpu && (providers?.detProvider === "webgpu" || providers?.recProvider === "webgpu");
      discardEngine();
      if (retryWithCpu) {
        preferGpu = false;
        return recognize(canvas, onCandidate);
      }
      throw error;
    }
  }

  return { prepare, recognize, drawDigit, clamp };
})();
