import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';

/**
 * Liquid glass with real refraction.
 *
 * The backdrop behind the element is warped by an SVG feDisplacementMap whose
 * map is generated for the element's exact size and corner radius: pixels near
 * the rim are pulled inward like light through a curved glass edge, while the
 * flat centre stays undistorted. The red, green and blue channels are displaced
 * by slightly different amounts for a subtle chromatic fringe.
 *
 * `backdrop-filter: url(#svg-filter)` only works in Chromium browsers (Chrome,
 * Edge, Opera, Brave). Everywhere else the element falls back to frosted glass
 * (blur + saturation), which still reads as glass.
 */

const supportsSvgBackdrop = (() => {
  if (typeof navigator === 'undefined') return false;
  const brands = navigator.userAgentData?.brands;
  if (brands) return brands.some((b) => /Chromium/.test(b.brand));
  // Older Chromium without userAgentData. Safari and iOS browsers don't send "Chrome/".
  return /Chrome\//.test(navigator.userAgent) && !/Firefox/.test(navigator.userAgent);
})();

// Rim width in px: proportional to the element, within sensible bounds.
const defaultBezel = (width, height) => Math.max(10, Math.min(48, Math.min(width, height) * 0.28));

// Cache maps by size so identical elements (cards in a grid) share one image.
const mapCache = new Map();

/**
 * Build a displacement map for a rounded rectangle.
 * R/G encode the x/y offset (128 = none), always pointing inward along the
 * surface normal so the edge magnifies what is behind it.
 *
 * Profiles:
 *  - 'rim': flat glass. Only a rim of width `bezel` bends, following a convex
 *    profile so the bend is strongest right at the edge.
 *  - 'lens': a magnifier. The offset grows steadily from the centre (uniform
 *    magnification) and rises again near the edge.
 */
function rimMagnitude(depth, bezel) {
  if (depth < 0 || depth >= bezel) return 0;
  const t = 1 - depth / bezel; // 0 at the inner end of the rim, 1 at the edge
  return 1 - Math.sqrt(1 - t * t);
}

function lensMagnitude(depth, inradius) {
  if (depth < 0) return 0;
  const u = Math.max(0, 1 - depth / inradius); // 0 at the centre, 1 at the edge
  const body = 0.23 * Math.min(1, u / 0.6);
  const edge = u > 0.75 ? 0.21 * ((u - 0.75) / 0.25) ** 2 : 0;
  return body + edge;
}

function buildDisplacementMap(width, height, radius, bezel, profile) {
  const key = `${width}x${height}r${radius}b${bezel}${profile}`;
  if (mapCache.has(key)) return mapCache.get(key);

  // Render at reduced resolution; the filter stretches it to full size.
  const scale = Math.min(1, 220 / Math.max(width, height));
  const w = Math.max(8, Math.round(width * scale));
  const h = Math.max(8, Math.round(height * scale));
  const r = Math.min(radius, width / 2, height / 2);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const halfW = width / 2;
  const halfH = height / 2;
  const inradius = Math.min(halfW, halfH);

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      // Pixel centre in element coordinates, relative to the centre.
      const px = ((i + 0.5) / w) * width - halfW;
      const py = ((j + 0.5) / h) * height - halfH;
      const ax = Math.abs(px);
      const ay = Math.abs(py);

      // Signed distance to the rounded-rect edge (negative inside).
      const qx = ax - (halfW - r);
      const qy = ay - (halfH - r);
      let dist;
      let nx;
      let ny;
      if (qx > 0 && qy > 0) {
        const len = Math.hypot(qx, qy) || 1;
        dist = len - r;
        nx = qx / len;
        ny = qy / len;
      } else if (qx > qy) {
        dist = qx - r;
        nx = 1;
        ny = 0;
      } else {
        dist = qy - r;
        nx = 0;
        ny = 1;
      }
      nx *= Math.sign(px) || 1;
      ny *= Math.sign(py) || 1;

      const depth = -dist; // distance inside the edge
      const mag = profile === 'lens' ? lensMagnitude(depth, inradius) : rimMagnitude(depth, bezel);

      const o = (j * w + i) * 4;
      // Sample from further inward (negative normal) to magnify the rim.
      img.data[o] = 128 - nx * mag * 127;
      img.data[o + 1] = 128 - ny * mag * 127;
      img.data[o + 2] = 128;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  mapCache.set(key, url);
  return url;
}

export default function LiquidGlass({
  as: Tag = 'div',
  radius = 28,
  bezel, // width of the refracting rim in px (default: proportional to size)
  strength = 1, // multiplies the displacement
  profile = 'rim', // 'rim' (flat glass, bent edge) or 'lens' (magnifier)
  blur = 1.5,
  tint = 'rgba(255, 255, 255, 0.10)',
  className = '',
  style,
  children,
  ...rest
}) {
  const ref = useRef(null);
  const rawId = useId();
  const filterId = `lg-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [size, setSize] = useState(null);

  useLayoutEffect(() => {
    if (!supportsSvgBackdrop || !ref.current) return undefined;
    const el = ref.current;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      const next = { width: Math.round(width), height: Math.round(height) };
      setSize((prev) => (prev && prev.width === next.width && prev.height === next.height ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rim = size ? Math.round(bezel ?? defaultBezel(size.width, size.height)) : 0;
  const mapUrl = useMemo(
    () => (size && size.width >= 4 && size.height >= 4 ? buildDisplacementMap(size.width, size.height, radius, rim, profile) : null),
    [size, radius, rim, profile],
  );

  const displacement = rim * 1.6 * strength;
  // Chromatic fringe: a few px between the R, G and B passes, never more, so
  // large lenses don't split dark text into coloured blotches.
  const dispersion = Math.min(displacement * 0.06, 3);
  const refracting = supportsSvgBackdrop && mapUrl && size;

  const backdrop = refracting
    ? `url(#${filterId}) blur(${blur}px) saturate(1.5) brightness(1.03)`
    : `blur(14px) saturate(1.6) brightness(1.05)`;

  return (
    <Tag
      ref={ref}
      className={`relative isolate ${className}`}
      style={{
        borderRadius: radius,
        background: tint,
        backdropFilter: backdrop,
        WebkitBackdropFilter: refracting ? undefined : backdrop,
        boxShadow:
          'inset 0 1px 1px rgba(255,255,255,0.75), inset 0 -1px 2px rgba(255,255,255,0.25), inset 0 0 0 1px rgba(255,255,255,0.35), 0 10px 30px -12px rgba(30, 20, 80, 0.25)',
        ...style,
      }}
      {...rest}
    >
      {refracting && (
        <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
          <filter
            id={filterId}
            x="0"
            y="0"
            width={size.width}
            height={size.height}
            filterUnits="userSpaceOnUse"
            primitiveUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage href={mapUrl} x="0" y="0" width={size.width} height={size.height} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={displacement + dispersion} xChannelSelector="R" yChannelSelector="G" result="dr" />
            <feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={displacement} xChannelSelector="R" yChannelSelector="G" result="dg" />
            <feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={displacement - dispersion} xChannelSelector="R" yChannelSelector="G" result="db" />
            <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
            <feBlend in="r" in2="g" mode="screen" result="rg" />
            <feBlend in="rg" in2="b" mode="screen" />
          </filter>
        </svg>
      )}
      {children}
    </Tag>
  );
}
