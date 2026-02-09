/**
 * Returns the HTML/JS that runs inside a WebView to perform auto-crop detection.
 *
 * Algorithm overview:
 * 1. Background Sampling: Sample corners to determine background color
 * 2. Color Distance Mask: Mark pixels far from background as foreground
 * 3. Sobel Edge Detection: Catch transparent/glass objects
 * 4. Shadow Filtering: Remove low-saturation near-background pixels
 * 5. Morphological Cleanup: Dilate then erode to clean the mask
 * 6. Bounding Box Extraction: Find minimal rectangle around foreground
 *
 * Communication:
 * - RN → WebView: injectJavaScript with processImage(base64, settings)
 * - WebView → RN: postMessage with JSON { cropBounds, success, error }
 */
export default function getCropAlgorithmHtml() {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { margin: 0; padding: 0; background: #000; }
    canvas { display: none; }
  </style>
</head>
<body>
  <canvas id="canvas"></canvas>
  <canvas id="maskCanvas"></canvas>
  <script>
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const maskCanvas = document.getElementById('maskCanvas');
    const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });

    /**
     * Main entry point - called from React Native via injectJavaScript
     */
    function processImage(base64Data, settings) {
      const img = new Image();
      img.onload = function() {
        try {
          const result = analyzeImage(img, settings);
          window.ReactNativeWebView.postMessage(JSON.stringify({
            success: true,
            cropBounds: result.cropBounds,
            originalWidth: img.width,
            originalHeight: img.height,
            analysisWidth: result.analysisWidth,
            analysisHeight: result.analysisHeight,
          }));
        } catch (e) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            success: false,
            error: e.message,
          }));
        }
      };
      img.onerror = function() {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          success: false,
          error: 'Failed to load image',
        }));
      };
      img.src = base64Data;
    }

    /**
     * Core analysis pipeline
     */
    function analyzeImage(img, settings) {
      // Downsample for performance
      const maxSize = settings.maxAnalysisSize || 800;
      let w = img.width;
      let h = img.height;
      const scale = Math.min(maxSize / Math.max(w, h), 1);
      w = Math.round(w * scale);
      h = Math.round(h * scale);

      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);

      const imageData = ctx.getImageData(0, 0, w, h);
      const pixels = imageData.data;

      // Step 1: Sample background color from corners
      const bgColor = sampleBackground(pixels, w, h, settings.cornerSampleSize || 10);

      // Step 2: Create foreground mask using color distance
      const colorMask = createColorDistanceMask(pixels, w, h, bgColor, settings.colorDistanceThreshold || 35);

      // Step 3: Edge detection (Sobel) to catch glass/transparent objects
      const edgeMask = sobelEdgeDetection(pixels, w, h, settings.edgeThreshold || 30);

      // Step 4: Combine masks (union)
      const combinedMask = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) {
        combinedMask[i] = (colorMask[i] || edgeMask[i]) ? 1 : 0;
      }

      // Step 5: Shadow filtering - remove shadow pixels from combined mask
      filterShadows(combinedMask, pixels, w, h, bgColor, edgeMask, settings);

      // Step 6: Morphological cleanup
      let cleanMask = combinedMask;
      const kernelSize = settings.morphKernelSize || 3;
      for (let i = 0; i < (settings.dilateIterations || 4); i++) {
        cleanMask = dilate(cleanMask, w, h, kernelSize);
      }
      for (let i = 0; i < (settings.erodeIterations || 2); i++) {
        cleanMask = erode(cleanMask, w, h, kernelSize);
      }

      // Step 7: Find bounding box
      const bounds = findBoundingBox(cleanMask, w, h);

      if (!bounds) {
        // Fallback: return full image
        return {
          cropBounds: { x: 0, y: 0, width: img.width, height: img.height },
          analysisWidth: w,
          analysisHeight: h,
        };
      }

      // Step 8: Add padding and convert to original image coordinates
      const padX = Math.round(w * (settings.paddingPercent || 0.02));
      const padY = Math.round(h * (settings.paddingPercent || 0.02));

      const cropX = Math.max(0, bounds.left - padX);
      const cropY = Math.max(0, bounds.top - padY);
      const cropRight = Math.min(w, bounds.right + padX);
      const cropBottom = Math.min(h, bounds.bottom + padY);

      // Validate minimum region size
      const regionW = cropRight - cropX;
      const regionH = cropBottom - cropY;
      const minPercent = settings.minRegionPercent || 0.05;
      if (regionW < w * minPercent || regionH < h * minPercent) {
        return {
          cropBounds: { x: 0, y: 0, width: img.width, height: img.height },
          analysisWidth: w,
          analysisHeight: h,
        };
      }

      // Scale back to original image coordinates
      const scaleBack = 1 / scale;
      const cropBounds = {
        x: Math.round(cropX * scaleBack),
        y: Math.round(cropY * scaleBack),
        width: Math.round(regionW * scaleBack),
        height: Math.round(regionH * scaleBack),
      };

      // Clamp to image bounds
      cropBounds.x = Math.max(0, cropBounds.x);
      cropBounds.y = Math.max(0, cropBounds.y);
      cropBounds.width = Math.min(img.width - cropBounds.x, cropBounds.width);
      cropBounds.height = Math.min(img.height - cropBounds.y, cropBounds.height);

      return {
        cropBounds,
        analysisWidth: w,
        analysisHeight: h,
      };
    }

    /**
     * Sample background color from image corners.
     * Takes the median color from corner patches.
     */
    function sampleBackground(pixels, w, h, sampleSize) {
      const samples = [];

      // Four corners
      const corners = [
        { x: 0, y: 0 },
        { x: w - sampleSize, y: 0 },
        { x: 0, y: h - sampleSize },
        { x: w - sampleSize, y: h - sampleSize },
      ];

      for (const corner of corners) {
        for (let dy = 0; dy < sampleSize && corner.y + dy < h; dy++) {
          for (let dx = 0; dx < sampleSize && corner.x + dx < w; dx++) {
            const idx = ((corner.y + dy) * w + (corner.x + dx)) * 4;
            samples.push({
              r: pixels[idx],
              g: pixels[idx + 1],
              b: pixels[idx + 2],
            });
          }
        }
      }

      // Use median for robustness
      samples.sort((a, b) => (a.r + a.g + a.b) - (b.r + b.g + b.b));
      const mid = Math.floor(samples.length / 2);
      return samples[mid];
    }

    /**
     * Create a binary mask based on color distance from background.
     * Euclidean distance in RGB space.
     */
    function createColorDistanceMask(pixels, w, h, bgColor, threshold) {
      const mask = new Uint8Array(w * h);
      const threshSq = threshold * threshold;

      for (let i = 0; i < w * h; i++) {
        const idx = i * 4;
        const dr = pixels[idx] - bgColor.r;
        const dg = pixels[idx + 1] - bgColor.g;
        const db = pixels[idx + 2] - bgColor.b;
        const distSq = dr * dr + dg * dg + db * db;
        mask[i] = distSq > threshSq ? 1 : 0;
      }

      return mask;
    }

    /**
     * Sobel edge detection.
     * Returns a binary mask of strong edges.
     */
    function sobelEdgeDetection(pixels, w, h, threshold) {
      // Convert to grayscale
      const gray = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const idx = i * 4;
        gray[i] = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
      }

      const mask = new Uint8Array(w * h);

      // Sobel kernels
      // Gx: [[-1,0,1],[-2,0,2],[-1,0,1]]
      // Gy: [[-1,-2,-1],[0,0,0],[1,2,1]]

      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const tl = gray[(y - 1) * w + (x - 1)];
          const tc = gray[(y - 1) * w + x];
          const tr = gray[(y - 1) * w + (x + 1)];
          const ml = gray[y * w + (x - 1)];
          const mr = gray[y * w + (x + 1)];
          const bl = gray[(y + 1) * w + (x - 1)];
          const bc = gray[(y + 1) * w + x];
          const br = gray[(y + 1) * w + (x + 1)];

          const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const magnitude = Math.sqrt(gx * gx + gy * gy);

          mask[y * w + x] = magnitude > threshold ? 1 : 0;
        }
      }

      return mask;
    }

    /**
     * Filter out shadow pixels from the mask.
     * Shadows are low-saturation, slightly darker than background.
     */
    function filterShadows(mask, pixels, w, h, bgColor, edgeMask, settings) {
      const maxSat = settings.shadowMaxSaturation || 40;
      const minBrightnessRatio = settings.shadowMinBrightnessRatio || 0.65;
      const bgBrightness = (bgColor.r + bgColor.g + bgColor.b) / 3;

      for (let i = 0; i < w * h; i++) {
        // Only filter pixels that were detected by color distance, not by edges
        if (mask[i] && !edgeMask[i]) {
          const idx = i * 4;
          const r = pixels[idx];
          const g = pixels[idx + 1];
          const b = pixels[idx + 2];

          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const saturation = maxC === 0 ? 0 : ((maxC - minC) / maxC) * 255;
          const brightness = (r + g + b) / 3;

          // If low saturation and brightness is between shadow range and background
          if (saturation < maxSat &&
              brightness > bgBrightness * minBrightnessRatio &&
              brightness < bgBrightness * 1.05) {
            mask[i] = 0; // Reclassify as background
          }
        }
      }
    }

    /**
     * Morphological dilation - expand foreground regions
     */
    function dilate(mask, w, h, kernelSize) {
      const result = new Uint8Array(w * h);
      const half = Math.floor(kernelSize / 2);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let found = false;
          for (let ky = -half; ky <= half && !found; ky++) {
            for (let kx = -half; kx <= half && !found; kx++) {
              const ny = y + ky;
              const nx = x + kx;
              if (ny >= 0 && ny < h && nx >= 0 && nx < w) {
                if (mask[ny * w + nx]) {
                  found = true;
                }
              }
            }
          }
          result[y * w + x] = found ? 1 : 0;
        }
      }

      return result;
    }

    /**
     * Morphological erosion - shrink foreground regions (removes noise)
     */
    function erode(mask, w, h, kernelSize) {
      const result = new Uint8Array(w * h);
      const half = Math.floor(kernelSize / 2);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let allSet = true;
          for (let ky = -half; ky <= half && allSet; ky++) {
            for (let kx = -half; kx <= half && allSet; kx++) {
              const ny = y + ky;
              const nx = x + kx;
              if (ny >= 0 && ny < h && nx >= 0 && nx < w) {
                if (!mask[ny * w + nx]) {
                  allSet = false;
                }
              } else {
                allSet = false;
              }
            }
          }
          result[y * w + x] = allSet ? 1 : 0;
        }
      }

      return result;
    }

    /**
     * Find bounding box of foreground pixels in mask
     */
    function findBoundingBox(mask, w, h) {
      let top = h, bottom = 0, left = w, right = 0;
      let found = false;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (mask[y * w + x]) {
            found = true;
            if (y < top) top = y;
            if (y > bottom) bottom = y;
            if (x < left) left = x;
            if (x > right) right = x;
          }
        }
      }

      if (!found) return null;

      return { top, bottom: bottom + 1, left, right: right + 1 };
    }

    // Signal to React Native that the WebView is ready
    window.ReactNativeWebView.postMessage(JSON.stringify({ ready: true }));
  </script>
</body>
</html>
`;
}
