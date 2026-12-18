// Full Court · automatic player photo framing.
// Every player photo comes out the same: white background, 4:5, top of the head on the
// same line and the face the same size, so the roster looks like one set of portraits.
// Runs in the browser (MediaPipe, self-hosted): face detection + person cut-out.
import { FilesetResolver, FaceDetector, ImageSegmenter } from "./vendor/mediapipe/vision_bundle.mjs";

export const FRAME = { W: 800, H: 1000, TOP: 0.08, FACE: 0.34 };
const BASE = new URL("../", import.meta.url).href;
let ready = null;

function load() {
  return ready ??= (async () => {
    const fs = await FilesetResolver.forVisionTasks(BASE + "js/vendor/mediapipe/wasm");
    const [face, seg] = await Promise.all([
      FaceDetector.createFromOptions(fs, { baseOptions: { modelAssetPath: BASE + "models/blaze_face_short_range.tflite" }, runningMode: "IMAGE", minDetectionConfidence: 0.4 }),
      ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: BASE + "models/selfie_multiclass_256x256.tflite" }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false }),
    ]);
    return { face, seg };
  })().catch((e) => { ready = null; throw e; });
}

const toCanvas = (img, max = 1600) => {
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
};

async function loadImage(src) {
  if (src instanceof Blob) return await createImageBitmap(src);
  const im = new Image(); im.crossOrigin = "anonymous"; im.src = src; await im.decode(); return im;
}

// Returns { blob, url, face: bool }. Throws only if the image cannot be read.
export async function framePhoto(src, opts = {}) {
  const { W, H, TOP, FACE } = { ...FRAME, ...opts };
  const { face, seg } = await load();
  const c = toCanvas(await loadImage(src));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const w = c.width, h = c.height;
  const px = ctx.getImageData(0, 0, w, h);
  const d = px.data;

  // Person mask: keep an existing cut-out's transparency, else cut the person out.
  let transparent = false;
  for (let i = 3; i < d.length; i += 4 * 97) if (d[i] < 250) { transparent = true; break; }
  const alpha = new Float32Array(w * h);
  if (transparent) { for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3] / 255; }
  else {
    const r = seg.segment(c);
    const bg = r.confidenceMasks[0].getAsFloat32Array();   // mask size = image size
    for (let i = 0; i < w * h; i++) { const a = 1 - bg[i]; alpha[i] = a < 0.15 ? 0 : a > 0.85 ? 1 : (a - 0.15) / 0.7; }
    r.close();
  }

  // Face: the biggest one found.
  const flat = document.createElement("canvas"); flat.width = w; flat.height = h;
  const fx = flat.getContext("2d"); fx.fillStyle = "#fff"; fx.fillRect(0, 0, w, h); fx.drawImage(c, 0, 0);
  const dets = face.detect(flat).detections.map((x) => x.boundingBox).filter(Boolean);
  const f = dets.sort((a, b) => b.width * b.height - a.width * a.height)[0];

  const rowHas = (y, x0, x1) => { for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) if (alpha[y * w + x] > 0.5) return true; return false; };
  let top = 0, bottom = h - 1, cx = w / 2, fw = w * 0.3;
  if (f) {
    cx = f.originX + f.width / 2; fw = f.width;
    const x0 = Math.round(f.originX), x1 = Math.round(f.originX + f.width);
    top = Math.max(0, Math.round(f.originY - f.height));
    while (top < f.originY && !rowHas(top, x0, x1)) top++;
  } else { while (top < h - 1 && !rowHas(top, 0, w)) top++; }
  while (bottom > top && !rowHas(bottom, 0, w)) bottom--;

  // Apply the mask, with a soft fade where the body is cut by the photo's bottom edge.
  const fade = Math.max(1, Math.round((bottom - top) * 0.18));
  // The body is "cut" if it touches the bottom edge, or ends in a wide straight line.
  let rowW = 0;
  for (let y = Math.max(top, bottom - Math.round(h * 0.02)); y <= bottom; y++) {
    let n = 0; for (let x = 0; x < w; x++) if (alpha[y * w + x] > 0.5) n++; rowW = Math.max(rowW, n); }
  const cutAtBottom = bottom >= h - 3 || rowW > w * 0.2;
  for (let y = 0; y < h; y++) {
    const m = cutAtBottom && y > bottom - fade ? Math.max(0, (bottom - y) / fade) : 1;
    for (let x = 0; x < w; x++) { const i = y * w + x; d[i * 4 + 3] = Math.round(255 * alpha[i] * m); }
  }
  ctx.putImageData(px, 0, 0);

  const s = (W * FACE) / fw;
  const out = document.createElement("canvas"); out.width = W; out.height = H;
  const o = out.getContext("2d"); o.fillStyle = "#fff"; o.fillRect(0, 0, W, H);
  o.imageSmoothingQuality = "high";
  o.drawImage(c, Math.round(W / 2 - cx * s), Math.round(H * TOP - top * s), Math.round(w * s), Math.round(h * s));
  const blob = await new Promise((res) => out.toBlob(res, "image/jpeg", 0.9));
  return { blob, url: URL.createObjectURL(blob), face: !!f };
}
