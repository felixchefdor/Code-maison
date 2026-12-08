"use strict";

const LectureBalance = (() => {
  // A, B, C, D, E, F, G, dans l’ordre usuel d’un afficheur à sept segments.
  const patterns = [
    "1111110", "0110000", "1101101", "1111001", "0110011",
    "1011011", "1011111", "1110000", "1111111", "1111011"
  ];
  const sampleWidth = 24;
  const sampleHeight = 36;
  const sampleSize = sampleWidth * sampleHeight;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  let templates;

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

  function sample(mask, width, rect) {
    const grid = new Float32Array(sampleSize);
    const stepX = rect.w / sampleWidth;
    const stepY = rect.h / sampleHeight;
    let mass = 0;
    for (let y = 0; y < sampleHeight; y++) {
      const rowA = Math.floor(rect.y + (y + .24) * stepY) * width;
      const rowB = Math.floor(rect.y + (y + .76) * stepY) * width;
      for (let x = 0; x < sampleWidth; x++) {
        const colA = Math.floor(rect.x + (x + .24) * stepX);
        const colB = Math.floor(rect.x + (x + .76) * stepX);
        const coverage = (mask[rowA + colA] + mask[rowA + colB] + mask[rowB + colA] + mask[rowB + colB]) / 4;
        grid[y * sampleWidth + x] = coverage;
        mass += coverage;
      }
    }
    return { grid, mass, aspect: rect.w / rect.h };
  }

  function makeTemplates() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const variants = patterns.map(() => []);
    variants.forEach((list, digit) => {
      for (const stroke of [.09, .125, .17, .205]) {
        for (const slant of [-.08, .04, .135, .23]) {
          for (const gap of [.008, .034]) {
            ctx.clearRect(0, 0, 96, 96);
            drawDigit(ctx, digit, 15, 8, 48, 77, { stroke, slant, gap, color: "#fff" });
            const pixels = ctx.getImageData(0, 0, 96, 96).data;
            const mask = new Uint8Array(96 * 96);
            let minX = 96, minY = 96, maxX = -1, maxY = -1;
            for (let y = 0; y < 96; y++) {
              for (let x = 0; x < 96; x++) {
                const index = y * 96 + x;
                if (pixels[index * 4 + 3] < 128) continue;
                mask[index] = 1;
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
                minY = Math.min(minY, y);
                maxY = Math.max(maxY, y);
              }
            }
            list.push(sample(mask, 96, { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }));
          }
        }
      }
    });
    return variants;
  }

  function compareDigit(mask, width, rect) {
    if (!templates) templates = makeTemplates();
    const observed = sample(mask, width, rect);
    const scores = templates.map((variants, digit) => {
      let best = 0;
      for (const template of variants) {
        const aspectDifference = Math.abs(Math.log(observed.aspect / template.aspect));
        if (aspectDifference > .87) continue;
        let intersection = 0;
        for (let i = 0; i < sampleSize; i++) intersection += Math.min(observed.grid[i], template.grid[i]);
        const overlap = 2 * intersection / (observed.mass + template.mass);
        best = Math.max(best, overlap - Math.max(0, aspectDifference - .15) * .17);
      }
      return { digit: String(digit), score: best };
    }).sort((a, b) => b.score - a.score);
    const best = scores[0];
    const margin = best.score - scores[1].score;
    return {
      char: best.digit,
      score: Math.min(.99, best.score * .91 + .09 * clamp(margin / .13, 0, 1)),
      uncertain: best.score < .64 || margin < .028,
      alternative: scores[1].digit,
      ...rect
    };
  }

  function grayscale(image) {
    const luminance = new Uint8Array(image.width * image.height);
    const histogram = new Uint32Array(256);
    let sum = 0;
    for (let i = 0; i < luminance.length; i++) {
      const offset = i * 4;
      const light = (54 * image.data[offset] + 183 * image.data[offset + 1] + 19 * image.data[offset + 2]) >> 8;
      luminance[i] = light;
      histogram[light]++;
      sum += light;
    }
    return { luminance, histogram, sum };
  }

  function thresholdOtsu(histogram, total, sum) {
    let count = 0;
    let lowerSum = 0;
    let bestVariance = -1;
    let first = 0, last = 0;
    for (let level = 0; level < 255; level++) {
      count += histogram[level];
      if (!count) continue;
      const upperCount = total - count;
      if (!upperCount) break;
      lowerSum += level * histogram[level];
      const difference = lowerSum / count - (sum - lowerSum) / upperCount;
      const variance = count * upperCount * difference * difference;
      if (variance > bestVariance) {
        bestVariance = variance;
        first = last = level;
      } else if (variance === bestVariance) {
        last = level;
      }
    }
    const threshold = Math.round((first + last) / 2);
    let lowerCount = 0, lowerLight = 0;
    for (let level = 0; level <= threshold; level++) {
      lowerCount += histogram[level];
      lowerLight += level * histogram[level];
    }
    const separation = lowerCount && lowerCount < total
      ? (sum - lowerLight) / (total - lowerCount) - lowerLight / lowerCount
      : 0;
    return { threshold, separation };
  }

  function cleanMask(luminance, width, height, threshold, polarity) {
    const working = Uint8Array.from(luminance, light => polarity === "light" ? Number(light > threshold) : Number(light <= threshold));
    const mask = new Uint8Array(working.length);
    const queue = new Int32Array(working.length);
    const minimumArea = Math.max(3, Math.round(height * .02) ** 2);
    const smallComponents = [];
    let clipped = false;
    for (let start = 0; start < working.length; start++) {
      if (!working[start]) continue;
      working[start] = 0;
      queue[0] = start;
      let end = 1;
      let minX = width, minY = height, maxX = -1, maxY = -1;
      for (let current = 0; current < end; current++) {
        const index = queue[current];
        const x = index % width;
        const y = Math.floor(index / width);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        for (let yy = Math.max(0, y - 1); yy <= Math.min(height - 1, y + 1); yy++) {
          const row = yy * width;
          for (let xx = Math.max(0, x - 1); xx <= Math.min(width - 1, x + 1); xx++) {
            const neighbor = row + xx;
            if (!working[neighbor]) continue;
            working[neighbor] = 0;
            queue[end++] = neighbor;
          }
        }
      }
      const componentWidth = maxX - minX + 1;
      const componentHeight = maxY - minY + 1;
      if (end < minimumArea || componentWidth < 2 || componentHeight < 2) continue;
      const atEdge = minX === 0 || maxX === width - 1 || minY === 0 || maxY === height - 1;
      if (atEdge) {
        if (componentWidth < width * .72 && componentHeight < height * .92 && end > minimumArea * 2) clipped = true;
        continue;
      }
      if (componentWidth > width * .97 || componentHeight > height * .96) continue;
      for (let i = 0; i < end; i++) mask[queue[i]] = 1;
      if (componentWidth <= height * .24 && componentHeight <= height * .24) {
        smallComponents.push({
          x: minX, y: minY, w: componentWidth, h: componentHeight, pixels: queue.slice(0, end)
        });
      }
    }
    return { mask, clipped, smallComponents };
  }

  function alignmentAngle(mask, width, height) {
    const activePixels = [];
    for (let i = 0; i < mask.length; i++) if (mask[i]) activePixels.push(i);
    if (activePixels.length < height || activePixels.length > mask.length * .48) return 0;

    // Les barres horizontales des chiffres se superposent dans la projection
    // quand on retrouve l’inclinaison de la ligne.
    const padding = Math.ceil(width * .12);
    const rows = new Uint32Array(height + 2 * padding);
    const offsets = new Int32Array(width);
    function rowEnergy(degrees) {
      const slope = Math.tan(degrees * Math.PI / 180);
      for (let x = 0; x < width; x++) offsets[x] = Math.round(padding - (x - (width - 1) / 2) * slope);
      rows.fill(0);
      for (const index of activePixels) rows[Math.floor(index / width) + offsets[index % width]]++;
      let energy = 0;
      for (const count of rows) energy += count ** 2;
      return energy;
    }

    const base = rowEnergy(0);
    let bestEnergy = base * 1.045;
    let best = 0;
    for (const degrees of [-12, -9, -6, -3, 3, 6, 9, 12]) {
      const energy = rowEnergy(degrees);
      if (energy > bestEnergy) {
        best = degrees;
        bestEnergy = energy;
      }
    }
    return best * Math.PI / 180;
  }

  function rotateLuminance(luminance, width, height, angle, background) {
    const rotated = new Uint8Array(luminance.length).fill(background);
    const centerX = (width - 1) / 2;
    const centerY = (height - 1) / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const originalX = Math.round(centerX + (x - centerX) * cos - (y - centerY) * sin);
        const originalY = Math.round(centerY + (x - centerX) * sin + (y - centerY) * cos);
        if (originalX >= 0 && originalX < width && originalY >= 0 && originalY < height) {
          rotated[y * width + x] = luminance[originalY * width + originalX];
        }
      }
    }
    return rotated;
  }

  function findGroups(mask, width, height) {
    const top = new Int32Array(width).fill(height);
    const bottom = new Int32Array(width).fill(-1);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!mask[y * width + x]) continue;
        top[x] = Math.min(top[x], y);
        bottom[x] = y;
      }
    }
    const groups = [];
    const joiningGap = Math.floor(height * .017);
    let group;
    for (let x = 0; x < width; x++) {
      if (bottom[x] < 0) continue;
      if (!group || x - (group.x + group.w) > joiningGap) {
        group = { x, y: top[x], w: 1, h: bottom[x] - top[x] + 1 };
        groups.push(group);
      } else {
        const limit = Math.max(group.y + group.h, bottom[x] + 1);
        group.y = Math.min(group.y, top[x]);
        group.w = x - group.x + 1;
        group.h = limit - group.y;
      }
    }
    return groups;
  }

  function median(numbers) {
    const sorted = numbers.sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }

  function readGroups(mask, width, height, smallComponents) {
    let groups = findGroups(mask, width, height);
    const tall = groups.filter(group => group.h >= Math.max(8, height * .23) && group.w >= 2 && group.w / group.h <= 1.1);
    if (!tall.length || tall.length > 10) return { characters: [], raw: "", value: "", score: 0 };
    const typicalHeight = median(tall.map(group => group.h));
    const baseline = median(tall.map(group => group.y + group.h));
    const firstDigit = tall[0].x;
    // Un point peut partager les colonnes d’un chiffre incliné tout en restant
    // une composante distincte. L’isoler avant de relire la projection évite de le perdre.
    const dots = smallComponents.filter(({ x, y, w, h, pixels }) =>
      h <= typicalHeight * .24 && w <= typicalHeight * .23 && w / h >= .44 && w / h <= 2.2 &&
      Math.abs(y + h - baseline) <= typicalHeight * .20 && pixels.length >= w * h * .48 &&
      !tall.some(group => x + w / 2 >= group.x && x + w / 2 < group.x + group.w * .60));
    const characters = dots.map(({ x, y, w, h }) => ({ char: ".", score: .96, x, y, w, h }));
    let digitMask = mask;
    if (dots.length) {
      digitMask = mask.slice();
      for (const dot of dots) for (const index of dot.pixels) digitMask[index] = 0;
      groups = findGroups(digitMask, width, height);
    }
    for (const group of groups) {
      const { x, y, w, h } = group;
      const offset = Math.abs(y + h - baseline);
      const aspect = w / h;
      if (h >= typicalHeight * .67 && offset <= typicalHeight * .27 && aspect <= 1.1) {
        characters.push(compareDigit(digitMask, width, group));
        continue;
      }
      if (h <= typicalHeight * .26 && w <= typicalHeight * .30 && offset <= typicalHeight * .21 && aspect >= .44 && aspect <= 2.7) {
        characters.push({ char: ".", score: .96, ...group });
        continue;
      }
      const middle = baseline - typicalHeight * .5;
      if (h <= typicalHeight * .23 && aspect >= 1.55 && w <= typicalHeight * .83 && x < firstDigit && Math.abs(y + h / 2 - middle) < typicalHeight * .23) {
        characters.push({ char: "-", score: .95, ...group });
        continue;
      }
      if (h > typicalHeight * .32 || w > typicalHeight * .4) characters.push({ char: "?", score: 0, uncertain: true, ...group });
    }
    characters.sort((a, b) => a.x - b.x);
    const raw = characters.map(item => item.char).join("");
    const digits = characters.filter(item => /\d/.test(item.char));
    const valid = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw);
    const score = digits.length ? digits.reduce((sum, item) => sum + item.score, 0) / digits.length : 0;
    const confident = characters.every(item => !item.uncertain);
    return { characters, raw, value: valid && confident ? raw : "", score };
  }

  function analyze(image) {
    const { width, height } = image;
    const { luminance, histogram, sum } = grayscale(image);
    const { threshold, separation } = thresholdOtsu(histogram, luminance.length, sum);
    if (separation < 14) {
      return { width, height, threshold, separation, polarity: "", score: 0, value: "", raw: "", characters: [], mask: new Uint8Array(luminance.length) };
    }
    let best;
    let bestRank = -Infinity;
    function consider(features, reading, polarity, level, angle = 0) {
      if (features.clipped) reading.value = "";
      const rank = reading.score + (reading.value ? .42 : 0) + Math.min(reading.characters.length, 8) * .011;
      if (rank > bestRank) {
        bestRank = rank;
        best = { ...reading, width, height, mask: features.mask, polarity, threshold: level, separation, clipped: features.clipped, angle };
      }
    }
    function evaluate(level) {
      for (const polarity of ["light", "dark"]) {
        const features = cleanMask(luminance, width, height, level, polarity);
        const reading = readGroups(features.mask, width, height, features.smallComponents);
        consider(features, reading, polarity, level);
        if (features.clipped || (reading.value && reading.score >= .84)) continue;
        const angle = alignmentAngle(features.mask, width, height);
        if (angle) {
          const background = polarity === "light" ? 0 : 255;
          const leveled = rotateLuminance(luminance, width, height, angle, background);
          const corrected = cleanMask(leveled, width, height, level, polarity);
          const correctedReading = readGroups(corrected.mask, width, height, corrected.smallComponents);
          consider(corrected, correctedReading, polarity, level, angle);
        }
      }
    }
    evaluate(threshold);
    if (!best.value || best.score < .84) {
      const adjustment = Math.round(clamp(separation * .15, 6, 25));
      evaluate(clamp(threshold - adjustment, 1, 254));
      evaluate(clamp(threshold + adjustment, 1, 254));
    }
    return best;
  }

  return { analyze, drawDigit, clamp };
})();
