export type Box = { x: number; y: number; width: number; height: number };
export type Crop = { sx: number; sy: number; sw: number; sh: number };

export const FRAME_W = 400;
export const FRAME_H = 462;
export const FRAME_ASPECT = FRAME_W / FRAME_H;

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function coverCrop(imgW: number, imgH: number, aspect = FRAME_ASPECT): Crop {
  if (imgW <= 0 || imgH <= 0) return { sx: 0, sy: 0, sw: 1, sh: 1 / aspect };
  const imgAspect = imgW / imgH;
  if (imgAspect > aspect) {
    const sh = imgH;
    const sw = sh * aspect;
    return { sx: (imgW - sw) / 2, sy: 0, sw, sh };
  }
  const sw = imgW;
  const sh = sw / aspect;
  return { sx: 0, sy: Math.max(0, (imgH - sh) / 2), sw, sh };
}

export function faceCrop(imgW: number, imgH: number, face: Box, aspect = FRAME_ASPECT): Crop {
  const hair = 0.42;
  let sh = Math.min(3.4 * face.height, imgH);
  let sw = sh * aspect;
  if (sw > imgW) {
    sw = imgW;
    sh = sw / aspect;
  }
  if (sh > imgH) {
    sh = imgH;
    sw = Math.min(imgW, sh * aspect);
    sh = sw / aspect;
  }
  const sx = clamp(face.x + face.width / 2 - sw / 2, 0, Math.max(0, imgW - sw));
  const sy = clamp(face.y - hair * face.height - 0.1 * sh, 0, Math.max(0, imgH - sh));
  return { sx, sy, sw, sh };
}

export function alreadyPortrait(imgW: number, imgH: number, aspect = FRAME_ASPECT) {
  if (imgW <= 0 || imgH <= 0) return false;
  return Math.abs(imgW / imgH - aspect) / aspect < 0.03;
}

export function chooseCrop(imgW: number, imgH: number, face: Box | null): Crop {
  if (!face || alreadyPortrait(imgW, imgH)) return coverCrop(imgW, imgH);
  return faceCrop(imgW, imgH, face);
}

export function panCrop(crop: Crop, imgW: number, imgH: number, dxSrc: number, dySrc: number): Crop {
  return {
    ...crop,
    sx: clamp(crop.sx + dxSrc, 0, Math.max(0, imgW - crop.sw)),
    sy: clamp(crop.sy + dySrc, 0, Math.max(0, imgH - crop.sh)),
  };
}

export function zoomCrop(crop: Crop, imgW: number, imgH: number, nextSw: number, aspect = FRAME_ASPECT): Crop {
  const cover = coverCrop(imgW, imgH, aspect);
  const sw = clamp(nextSw, cover.sw / 4, cover.sw);
  const sh = sw / aspect;
  const cx = crop.sx + crop.sw / 2;
  const cy = crop.sy + crop.sh / 2;
  return {
    sx: clamp(cx - sw / 2, 0, Math.max(0, imgW - sw)),
    sy: clamp(cy - sh / 2, 0, Math.max(0, imgH - sh)),
    sw,
    sh,
  };
}
