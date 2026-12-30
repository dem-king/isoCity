/**
 * Aircraft drawing utilities - airplanes and helicopters
 * Extracted from CanvasIsometricGrid for better modularity
 */

import { Airplane, Helicopter, Seaplane, TILE_WIDTH, TILE_HEIGHT, PlaneType } from './types';
import {
  AIRPLANE_SPRITE_COLS,
  AIRPLANE_SPRITE_ROWS,
  AIRPLANE_SPRITE_SRC,
  AIRPLANE_SPRITE_ALT_SRC,
  PLANE_TYPE_ROWS,
  PLANE_ROW_EDGES,
  PLANE_TOP_ROW_EDGES,
  PLANE_SCALES,
} from './constants';
import { getCachedImage } from './imageLoader';
import { planeScale } from './aircraftGeometry';

const directions = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const;
const lastSector = new WeakMap<Airplane | Seaplane, number>();

// 只给选图加 5° 滞回，机头旋转始终跟随实际航向。跨越 0° 时按最短角差判断。
function planeDirection(plane: Airplane | Seaplane) {
  const sector = (plane.angle / (Math.PI / 4) % 8 + 8) % 8;
  const previous = lastSector.get(plane);
  if (previous !== undefined) {
    const distance = Math.abs(sector - previous);
    if (Math.min(distance, 8 - distance) < 0.5 + 5 / 45) return directions[previous];
  }
  const nearest = Math.round(sector) % 8;
  lastSector.set(plane, nearest);
  return directions[nearest];
}

function drawPlaneSprite(
  ctx: CanvasRenderingContext2D,
  plane: Airplane | Seaplane,
  image: HTMLImageElement,
  scale: number,
  alternate = false,
) {
  const type: PlaneType = 'planeType' in plane ? plane.planeType : 'seaplane';
  const row = PLANE_TYPE_ROWS[type];
  const direction = planeDirection(plane);

  // 以素材中机头的真实朝向为基准。没有对应斜视图时，用朝北的俯视图旋转。
  let col = 3;
  let noseAngle = -Math.PI / 2;
  let mirrorX = false;
  if (direction === 'e' || direction === 'w') {
    col = 2;
    noseAngle = Math.PI;
    mirrorX = direction === 'e';
  } else if (direction === 'sw' || direction === 'se') {
    col = alternate ? 1 : 0;
    noseAngle = (alternate ? 152 : 150) * Math.PI / 180;
    mirrorX = direction === 'se';
  } else if ((direction === 'ne' || direction === 'nw') && !alternate && row < 3) {
    // 仅主图的 737、777、747 在第 1 列有东北向机头。
    col = 1;
    noseAngle = -29 * Math.PI / 180;
    mirrorX = direction === 'nw';
  }

  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const edges = col === 3 ? PLANE_TOP_ROW_EDGES : PLANE_ROW_EDGES;
  const sy = height * (alternate ? row / AIRPLANE_SPRITE_ROWS : edges[row] / 2048);
  const bottom = height * (alternate ? (row + 1) / AIRPLANE_SPRITE_ROWS : edges[row + 1] / 2048);
  const sw = width / AIRPLANE_SPRITE_COLS;
  const sh = bottom - sy;

  ctx.save();
  ctx.translate(plane.x, plane.y);
  ctx.rotate(plane.angle - (mirrorX ? Math.PI - noseAngle : noseAngle));
  ctx.scale(mirrorX ? -scale : scale, scale);
  ctx.drawImage(image, col * sw, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  ctx.restore();
}

/**
 * Draw airplanes with contrails using sprite sheet
 */
export function drawAirplanes(
  ctx: CanvasRenderingContext2D,
  airplanes: Airplane[],
  viewBounds: { viewLeft: number; viewTop: number; viewRight: number; viewBottom: number },
  hour: number,
  navLightFlashTimer: number,
  isMobile: boolean = false
): void {
  if (airplanes.length === 0) return;

  // Try to get the cached planes sprite sheets (primary + alternate livery)
  const planeSprite = getCachedImage(AIRPLANE_SPRITE_SRC);
  const planeSpriteAlt = getCachedImage(AIRPLANE_SPRITE_ALT_SRC);

  for (const plane of airplanes) {
    // Draw contrails first (behind plane)
    if (plane.contrail.length > 0) {
      ctx.save();
      for (const particle of plane.contrail) {
        // Skip if outside viewport
        if (
          particle.x < viewBounds.viewLeft ||
          particle.x > viewBounds.viewRight ||
          particle.y < viewBounds.viewTop ||
          particle.y > viewBounds.viewBottom
        ) {
          continue;
        }

        const size = 3 + particle.age * 8; // Contrails expand over time
        const opacity = particle.opacity * 0.4 * plane.altitude; // Fade with altitude

        ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Skip plane rendering if outside viewport
    if (
      plane.x < viewBounds.viewLeft - 80 ||
      plane.x > viewBounds.viewRight + 80 ||
      plane.y < viewBounds.viewTop - 80 ||
      plane.y > viewBounds.viewBottom + 80
    ) {
      continue;
    }

    // Draw shadow (when low altitude)
    if (plane.altitude < 0.8) {
      const shadowOffset = (1 - plane.altitude) * 18;
      const shadowOpacity = 0.25 * (1 - plane.altitude);
      const baseScale = PLANE_SCALES[plane.planeType] || 0.6;
      const shadowScale = (0.55 + plane.altitude * 0.35) * baseScale;

      ctx.save();
      ctx.translate(plane.x + shadowOffset, plane.y + shadowOffset * 0.5);
      ctx.scale(shadowScale, shadowScale * 0.5);
      ctx.fillStyle = `rgba(0, 0, 0, ${shadowOpacity})`;
      
      // Simple ellipse shadow
      ctx.beginPath();
      ctx.ellipse(0, 0, 50, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    }

    // 备用图未加载时沿用主图和主图的裁剪规则。
    const sprite = plane.id % 2 === 1 && planeSpriteAlt ? planeSpriteAlt : planeSprite;
    if (!sprite || PLANE_TYPE_ROWS[plane.planeType] === undefined) {
      drawFallbackAirplane(ctx, plane, hour, navLightFlashTimer, isMobile);
      continue;
    }

    const scale = planeScale(plane);
    drawPlaneSprite(ctx, plane, sprite, scale, sprite === planeSpriteAlt);
    if (hour >= 20 || hour < 6) {
      drawNavigationLights(ctx, plane, navLightFlashTimer, isMobile, scale);
    }
  }
}

/**
 * Draw navigation lights on top of the plane sprite
 * Draws in world space using the plane's actual flight angle
 * Only shows lights that would be visible based on plane orientation
 */
function drawNavigationLights(
  ctx: CanvasRenderingContext2D,
  plane: Airplane,
  navLightFlashTimer: number,
  isMobile: boolean,
  scale: number
): void {
  const strobeOn = Math.sin(navLightFlashTimer * 8) > 0.85;
  const beaconOn = Math.sin(navLightFlashTimer * 4) > 0.7;
  
  // Light sizes in world space
  const lightSize = isMobile ? 1.25 : 1;
  const glowSize = lightSize * 1.8;
  
  // Offsets scaled by plane size
  const wingOffset = 36 * scale;
  const tailOffset = 15 * scale;
  const forwardOffset = 12 * scale;
  
  // Calculate positions based on plane's flight angle
  const perpAngle = plane.angle - Math.PI / 2;
  
  // Forward position (both lights start from same forward point)
  const forwardX = plane.x + Math.cos(plane.angle) * forwardOffset;
  const forwardY = plane.y + Math.sin(plane.angle) * forwardOffset;
  
  // Wing positions (perpendicular from the forward point)
  const leftWingX = forwardX + Math.cos(perpAngle) * wingOffset;
  const leftWingY = forwardY + Math.sin(perpAngle) * wingOffset;
  const rightWingX = forwardX - Math.cos(perpAngle) * wingOffset;
  const rightWingY = forwardY - Math.sin(perpAngle) * wingOffset;
  
  // Tail position (behind plane)
  const tailX = plane.x - Math.cos(plane.angle) * tailOffset;
  const tailY = plane.y - Math.sin(plane.angle) * tailOffset;
  
  // Normalize angle to 0-2PI
  let normalizedAngle = plane.angle % (Math.PI * 2);
  if (normalizedAngle < 0) normalizedAngle += Math.PI * 2;
  const degrees = (normalizedAngle * 180) / Math.PI;
  
  // Determine which lights are visible based on flight direction
  // In isometric view, camera looks from bottom-right toward top-left
  // Red (port/left) light visible when plane's left side faces camera
  // Green (starboard/right) light visible when plane's right side faces camera
  // Tail light visible when plane flies toward camera (south-ish)
  
  // Show red light when flying: E, SE, S, SW (right side of plane away from camera)
  const showRedLight = degrees >= 315 || degrees < 135;
  // Show green light when flying: W, NW, N, NE (left side of plane away from camera)  
  const showGreenLight = degrees >= 135 && degrees < 315;
  // Show tail light when flying north-ish (away from camera): NW, N, NE
  const showTailLight = degrees >= 180 && degrees < 360;
  
  ctx.save();
  
  // Red (port/left) nav light - left wingtip
  if (showRedLight) {
    ctx.fillStyle = '#ff3333';
    if (!isMobile) {
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    ctx.arc(leftWingX, leftWingY, lightSize, 0, Math.PI * 2);
    ctx.fill();
    
    // Strobe on red wing
    if (strobeOn) {
      ctx.fillStyle = '#ffffff';
      if (!isMobile) {
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 25;
      }
      ctx.beginPath();
      ctx.arc(leftWingX, leftWingY, glowSize, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Green (starboard/right) nav light - right wingtip
  if (showGreenLight) {
    ctx.fillStyle = '#33ff33';
    if (!isMobile) {
      ctx.shadowColor = '#00ff00';
      ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    ctx.arc(rightWingX, rightWingY, lightSize, 0, Math.PI * 2);
    ctx.fill();
    
    // Strobe on green wing
    if (strobeOn) {
      ctx.fillStyle = '#ffffff';
      if (!isMobile) {
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 25;
      }
      ctx.beginPath();
      ctx.arc(rightWingX, rightWingY, glowSize, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // White tail light - visible when flying away
  if (showTailLight) {
    ctx.fillStyle = '#ffffff';
    if (!isMobile) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.arc(tailX, tailY, lightSize * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red beacon (flashing) - always visible on fuselage
  if (beaconOn) {
    ctx.fillStyle = '#ff4444';
    if (!isMobile) {
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 15;
    }
    ctx.beginPath();
    ctx.arc(plane.x, plane.y, lightSize, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
  ctx.restore();
}

/**
 * Fallback airplane drawing when sprite is not available
 */
function drawFallbackAirplane(
  ctx: CanvasRenderingContext2D,
  plane: Airplane,
  hour: number,
  navLightFlashTimer: number,
  isMobile: boolean
): void {
  ctx.save();
  ctx.translate(plane.x, plane.y);
  ctx.rotate(plane.angle);

  // Scale based on altitude
  const altitudeScale = 0.7 + plane.altitude * 0.5;
  ctx.scale(altitudeScale, altitudeScale);

  // Simple airplane shape
  ctx.fillStyle = plane.color;
  
  // Fuselage
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  
  // Wings
  ctx.beginPath();
  ctx.moveTo(5, -3);
  ctx.lineTo(-5, -20);
  ctx.lineTo(-10, -18);
  ctx.lineTo(-5, -3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(5, 3);
  ctx.lineTo(-5, 20);
  ctx.lineTo(-10, 18);
  ctx.lineTo(-5, 3);
  ctx.closePath();
  ctx.fill();
  
  // Tail
  ctx.beginPath();
  ctx.moveTo(-15, 0);
  ctx.lineTo(-18, 5);
  ctx.lineTo(-20, 4);
  ctx.lineTo(-18, 0);
  ctx.closePath();
  ctx.fill();

  // Navigation lights at night
  const isNight = hour >= 20 || hour < 6;
  if (isNight) {
    const strobeOn = Math.sin(navLightFlashTimer * 8) > 0.85;
    
    // Red port light
    ctx.fillStyle = '#ff3333';
    if (!isMobile) {
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 15;
    }
    ctx.beginPath();
    ctx.arc(-7, -18, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Green starboard light
    ctx.fillStyle = '#33ff33';
    if (!isMobile) {
      ctx.shadowColor = '#00ff00';
      ctx.shadowBlur = 15;
    }
    ctx.beginPath();
    ctx.arc(-7, 18, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // White tail light
    ctx.fillStyle = '#ffffff';
    if (!isMobile) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(-20, 0, 1, 0, Math.PI * 2);
    ctx.fill();

    // Strobe lights
    if (strobeOn) {
      ctx.fillStyle = '#ffffff';
      if (!isMobile) {
        ctx.shadowBlur = 30;
      }
      ctx.beginPath();
      ctx.arc(-9, -17, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-9, 17, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

// Helper function to shade a hex color
function shadeColor(color: string, percent: number): string {
  const num = parseInt(color.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.min(255, Math.max(0, (num >> 16) + amt));
  const G = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const B = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
  return `#${((1 << 24) + (R << 16) + (G << 8) + B).toString(16).slice(1)}`;
}

/**
 * Draw helicopters with rotor wash and searchlights at night
 */
export function drawHelicopters(
  ctx: CanvasRenderingContext2D,
  helicopters: Helicopter[],
  viewBounds: { viewLeft: number; viewTop: number; viewRight: number; viewBottom: number },
  hour: number,
  navLightFlashTimer: number,
  isMobile: boolean = false,
  zoom: number = 1
): void {
  if (helicopters.length === 0) return;

  const isNight = hour >= 20 || hour < 6;
  
  // PERF: Skip searchlights when very zoomed out (hard to see anyway)
  const showSearchlights = zoom >= 0.5;

  // First pass: draw all searchlight ground spots (so they appear behind everything)
  // PERF: Skip searchlights on mobile - gradient creation is expensive
  if (isNight && !isMobile && showSearchlights) {
    for (const heli of helicopters) {
      // Only draw searchlight when flying at sufficient altitude
      if (heli.altitude < 0.3 || heli.state === 'landing') continue;

      // Calculate searchlight ground position
      // The light sweeps in a sinusoidal pattern perpendicular to flight direction
      const sweepOffset = Math.sin(heli.searchlightAngle) * heli.searchlightSweepRange;
      const lightAngle = heli.searchlightBaseAngle + sweepOffset;
      
      // Distance from helicopter to ground spot (based on altitude)
      const spotDistance = 40 + heli.altitude * 60;
      
      // Ground spot position
      const spotX = heli.x + Math.cos(lightAngle) * spotDistance;
      const spotY = heli.y + Math.sin(lightAngle) * spotDistance * 0.6; // Flatten for isometric

      // Skip if spot is outside viewport (with margin for the spot size)
      if (
        spotX < viewBounds.viewLeft - 80 ||
        spotX > viewBounds.viewRight + 80 ||
        spotY < viewBounds.viewTop - 80 ||
        spotY > viewBounds.viewBottom + 80
      ) {
        continue;
      }

      // Draw the ground illumination spot (elliptical for isometric perspective)
      const spotRadiusX = 25 + heli.altitude * 20;
      
      // Create radial gradient for soft-edged spotlight
      const gradient = ctx.createRadialGradient(
        spotX, spotY, 0,
        spotX, spotY, spotRadiusX
      );
      
      // Warm yellowish spotlight color
      const intensity = 0.25 + Math.sin(heli.searchlightAngle * 0.3) * 0.05; // Subtle flicker
      gradient.addColorStop(0, `rgba(255, 250, 220, ${intensity})`);
      gradient.addColorStop(0.3, `rgba(255, 245, 200, ${intensity * 0.7})`);
      gradient.addColorStop(0.7, `rgba(255, 240, 180, ${intensity * 0.3})`);
      gradient.addColorStop(1, 'rgba(255, 235, 160, 0)');

      ctx.save();
      ctx.translate(spotX, spotY);
      // Rotate slightly based on light angle for more dynamic look
      ctx.rotate(lightAngle * 0.1);
      ctx.scale(1, 0.5); // Flatten for isometric
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, spotRadiusX, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    }
  }

  for (const heli of helicopters) {
    // Draw rotor wash/exhaust particles first (behind helicopter)
    if (heli.rotorWash.length > 0) {
      ctx.save();
      for (const particle of heli.rotorWash) {
        // Skip if outside viewport
        if (
          particle.x < viewBounds.viewLeft ||
          particle.x > viewBounds.viewRight ||
          particle.y < viewBounds.viewTop ||
          particle.y > viewBounds.viewBottom
        ) {
          continue;
        }

        const size = 1.5 + particle.age * 4; // Smaller than plane contrails
        const opacity = particle.opacity * 0.25 * heli.altitude;

        ctx.fillStyle = `rgba(200, 200, 200, ${opacity})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Skip helicopter rendering if outside viewport
    if (
      heli.x < viewBounds.viewLeft - 30 ||
      heli.x > viewBounds.viewRight + 30 ||
      heli.y < viewBounds.viewTop - 30 ||
      heli.y > viewBounds.viewBottom + 30
    ) {
      continue;
    }

    // Draw shadow (always visible since helicopters fly lower)
    const shadowOffset = (0.5 - heli.altitude) * 10 + 3;
    const shadowScale = 0.5 + heli.altitude * 0.3;
    const shadowOpacity = 0.25 * (0.6 - heli.altitude * 0.3);

    ctx.save();
    ctx.translate(heli.x + shadowOffset, heli.y + shadowOffset * 0.5);
    ctx.rotate(heli.angle);
    ctx.scale(shadowScale, shadowScale * 0.5);
    ctx.fillStyle = `rgba(0, 0, 0, ${shadowOpacity})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw helicopter body
    ctx.save();
    ctx.translate(heli.x, heli.y);
    ctx.rotate(heli.angle);

    // Scale based on altitude (smaller than planes)
    const altitudeScale = 0.5 + heli.altitude * 0.3;
    ctx.scale(altitudeScale, altitudeScale);

    // Main body - oval/teardrop shape
    ctx.fillStyle = heli.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cockpit bubble (front)
    ctx.fillStyle = '#87ceeb'; // Light blue glass
    ctx.beginPath();
    ctx.ellipse(5, 0, 3, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tail boom
    ctx.fillStyle = heli.color;
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.lineTo(-16, -0.5);
    ctx.lineTo(-16, 0.5);
    ctx.lineTo(-6, 1);
    ctx.closePath();
    ctx.fill();

    // Tail rotor (vertical)
    ctx.fillStyle = '#374151';
    ctx.beginPath();
    ctx.ellipse(-15, 0, 1, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Landing skids
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    // Left skid
    ctx.moveTo(-4, 3.5);
    ctx.lineTo(4, 3.5);
    ctx.moveTo(-2, 4);
    ctx.lineTo(-2, 6);
    ctx.lineTo(2, 6);
    ctx.lineTo(2, 4);
    // Right skid
    ctx.moveTo(-4, -3.5);
    ctx.lineTo(4, -3.5);
    ctx.moveTo(-2, -4);
    ctx.lineTo(-2, -6);
    ctx.lineTo(2, -6);
    ctx.lineTo(2, -4);
    ctx.stroke();

    // Navigation lights at night (hour >= 20 || hour < 6)
    const isNightLocal = hour >= 20 || hour < 6;
    if (isNightLocal) {
      const strobeOn = Math.sin(navLightFlashTimer * 8) > 0.82; // Sharp, brief flash

      // Red nav light on port (left) side
      ctx.fillStyle = '#ff3333';
      // PERF: Skip shadowBlur on mobile - very expensive
      if (!isMobile) {
        ctx.shadowColor = '#ff0000';
        ctx.shadowBlur = 10;
      }
      ctx.beginPath();
      ctx.arc(0, 5, isMobile ? 1.2 : 0.8, 0, Math.PI * 2);
      ctx.fill();

      // Green nav light on starboard (right) side
      ctx.fillStyle = '#33ff33';
      if (!isMobile) {
        ctx.shadowColor = '#00ff00';
        ctx.shadowBlur = 10;
      }
      ctx.beginPath();
      ctx.arc(0, -5, isMobile ? 1.2 : 0.8, 0, Math.PI * 2);
      ctx.fill();

      // Red anti-collision beacon on tail (flashing) - BRIGHT
      if (strobeOn) {
        // Draw multiple layers for intense brightness
        ctx.fillStyle = '#ff4444';
        if (!isMobile) {
          ctx.shadowColor = '#ff0000';
          ctx.shadowBlur = 25;
        }
        ctx.beginPath();
        ctx.arc(-14, 0, isMobile ? 2.5 : 2, 0, Math.PI * 2);
        ctx.fill();
        // Inner bright core
        if (!isMobile) {
          ctx.shadowBlur = 12;
        }
        ctx.beginPath();
        ctx.arc(-14, 0, isMobile ? 1.5 : 1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.shadowBlur = 0;
    }

    ctx.restore();

    // Draw main rotor (drawn separately so it's always on top)
    ctx.save();
    ctx.translate(heli.x, heli.y);

    // Rotor hub
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(0, 0, 2 * altitudeScale, 0, Math.PI * 2);
    ctx.fill();

    // Rotor blades (spinning effect - draw as blurred disc)
    const rotorRadius = 12 * altitudeScale;
    ctx.strokeStyle = `rgba(100, 100, 100, ${0.4 + Math.sin(heli.rotorAngle * 4) * 0.1})`;
    ctx.lineWidth = 1.5 * altitudeScale;
    ctx.beginPath();
    ctx.arc(0, 0, rotorRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Draw rotor blade lines (2 blades, rotating)
    ctx.strokeStyle = 'rgba(50, 50, 50, 0.6)';
    ctx.lineWidth = 1.5 * altitudeScale;
    ctx.beginPath();
    ctx.moveTo(
      Math.cos(heli.rotorAngle) * rotorRadius,
      Math.sin(heli.rotorAngle) * rotorRadius
    );
    ctx.lineTo(
      Math.cos(heli.rotorAngle + Math.PI) * rotorRadius,
      Math.sin(heli.rotorAngle + Math.PI) * rotorRadius
    );
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(
      Math.cos(heli.rotorAngle + Math.PI / 2) * rotorRadius,
      Math.sin(heli.rotorAngle + Math.PI / 2) * rotorRadius
    );
    ctx.lineTo(
      Math.cos(heli.rotorAngle + Math.PI * 1.5) * rotorRadius,
      Math.sin(heli.rotorAngle + Math.PI * 1.5) * rotorRadius
    );
    ctx.stroke();

    ctx.restore();

    // Draw searchlight beam at night (when flying)
    // PERF: Skip searchlight beam on mobile or when very zoomed out - gradients and shadowBlur are expensive
    if (isNight && !isMobile && showSearchlights && heli.altitude > 0.3 && heli.state !== 'landing') {
      // Calculate the same spot position as in the first pass
      const sweepOffset = Math.sin(heli.searchlightAngle) * heli.searchlightSweepRange;
      const lightAngle = heli.searchlightBaseAngle + sweepOffset;
      const spotDistance = 40 + heli.altitude * 60;
      const spotX = heli.x + Math.cos(lightAngle) * spotDistance;
      const spotY = heli.y + Math.sin(lightAngle) * spotDistance * 0.6;

      // Draw the beam from helicopter to ground spot
      ctx.save();
      
      // Create a gradient for the beam (brighter at helicopter, fades toward ground)
      const beamGradient = ctx.createLinearGradient(heli.x, heli.y, spotX, spotY);
      beamGradient.addColorStop(0, 'rgba(255, 250, 220, 0.4)');
      beamGradient.addColorStop(0.3, 'rgba(255, 250, 220, 0.15)');
      beamGradient.addColorStop(1, 'rgba(255, 250, 220, 0.02)');

      // Draw beam as a cone (triangle from helicopter to spread at ground)
      const perpAngle1 = lightAngle + Math.PI / 2;
      const perpAngle2 = lightAngle - Math.PI / 2;
      const spotRadiusX = 25 + heli.altitude * 20;
      
      // Calculate spread points at the ground
      const spreadX1 = spotX + Math.cos(perpAngle1) * spotRadiusX * 0.6;
      const spreadY1 = spotY + Math.sin(perpAngle1) * spotRadiusX * 0.3;
      const spreadX2 = spotX + Math.cos(perpAngle2) * spotRadiusX * 0.6;
      const spreadY2 = spotY + Math.sin(perpAngle2) * spotRadiusX * 0.3;

      ctx.fillStyle = beamGradient;
      ctx.beginPath();
      ctx.moveTo(heli.x, heli.y);
      ctx.lineTo(spreadX1, spreadY1);
      ctx.lineTo(spreadX2, spreadY2);
      ctx.closePath();
      ctx.fill();

      // Add a bright point at the helicopter (searchlight source)
      const lightAltitudeScale = 0.5 + heli.altitude * 0.3;
      ctx.fillStyle = 'rgba(255, 255, 240, 0.9)';
      ctx.shadowColor = '#ffffcc';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(heli.x, heli.y + 3 * lightAltitudeScale, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      
      ctx.restore();
    }
  }
}

/**
 * Draw seaplanes with wakes (on water) and contrails (in air) using sprite sheet
 */
export function drawSeaplanes(
  ctx: CanvasRenderingContext2D,
  seaplanes: Seaplane[],
  viewBounds: { viewLeft: number; viewTop: number; viewRight: number; viewBottom: number },
  hour: number,
  navLightFlashTimer: number,
  isMobile: boolean = false
): void {
  if (seaplanes.length === 0) return;

  // Try to get the cached planes sprite sheet (seaplane is row 4)
  const planeSprite = getCachedImage(AIRPLANE_SPRITE_SRC);

  for (const seaplane of seaplanes) {
    // Draw wake particles first (when on water)
    if (seaplane.wake.length > 0) {
      ctx.save();
      for (const particle of seaplane.wake) {
        // Skip if outside viewport
        if (
          particle.x < viewBounds.viewLeft ||
          particle.x > viewBounds.viewRight ||
          particle.y < viewBounds.viewTop ||
          particle.y > viewBounds.viewBottom
        ) {
          continue;
        }

        // Wake particles expand and fade over time
        const size = 1.5 + particle.age * 3;
        const opacity = particle.opacity * 0.5;

        ctx.fillStyle = `rgba(200, 220, 255, ${opacity})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw contrails (when flying at altitude) - smaller than regular planes
    if (seaplane.contrail.length > 0 && seaplane.altitude > 0.5) {
      ctx.save();
      for (const particle of seaplane.contrail) {
        // Skip if outside viewport
        if (
          particle.x < viewBounds.viewLeft ||
          particle.x > viewBounds.viewRight ||
          particle.y < viewBounds.viewTop ||
          particle.y > viewBounds.viewBottom
        ) {
          continue;
        }

        const size = 2 + particle.age * 5; // Smaller contrails for seaplanes
        const opacity = particle.opacity * 0.35 * seaplane.altitude;

        ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Skip seaplane rendering if outside viewport
    if (
      seaplane.x < viewBounds.viewLeft - 80 ||
      seaplane.x > viewBounds.viewRight + 80 ||
      seaplane.y < viewBounds.viewTop - 80 ||
      seaplane.y > viewBounds.viewBottom + 80
    ) {
      continue;
    }

    // Draw shadow (when flying at altitude)
    if (seaplane.altitude > 0.1 && seaplane.altitude < 0.8) {
      const shadowOffset = (1 - seaplane.altitude) * 18;
      const shadowOpacity = 0.25 * (1 - seaplane.altitude);
      const baseScale = PLANE_SCALES['seaplane'] || 0.16;
      const shadowScale = (0.55 + seaplane.altitude * 0.35) * baseScale;

      ctx.save();
      ctx.translate(seaplane.x + shadowOffset, seaplane.y + shadowOffset * 0.5);
      ctx.scale(shadowScale, shadowScale * 0.5);
      ctx.fillStyle = `rgba(0, 0, 0, ${shadowOpacity})`;
      
      // Simple ellipse shadow
      ctx.beginPath();
      ctx.ellipse(0, 0, 50, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    }

    // Draw water splash/spray when taking off or landing on water
    if ((seaplane.state === 'taking_off' || seaplane.state === 'splashdown') && seaplane.altitude < 0.3 && seaplane.speed > 15) {
      const sprayOpacity = Math.min(0.6, seaplane.speed / 80);
      ctx.save();
      ctx.translate(seaplane.x, seaplane.y);
      ctx.rotate(seaplane.angle);
      
      // Draw spray on both sides
      ctx.fillStyle = `rgba(200, 220, 255, ${sprayOpacity})`;
      const sprayLength = 8 + seaplane.speed * 0.2;
      const sprayWidth = 4 + seaplane.speed * 0.1;
      
      // Left spray
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.quadraticCurveTo(-sprayLength, 10, -sprayLength * 1.5, sprayWidth + 5);
      ctx.quadraticCurveTo(-sprayLength * 0.8, 5, -8, 6);
      ctx.fill();
      
      // Right spray
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.quadraticCurveTo(-sprayLength, -10, -sprayLength * 1.5, -sprayWidth - 5);
      ctx.quadraticCurveTo(-sprayLength * 0.8, -5, -8, -6);
      ctx.fill();
      
      ctx.restore();
    }

    if (!planeSprite) {
      drawFallbackSeaplane(ctx, seaplane, hour, navLightFlashTimer, isMobile);
      continue;
    }

    const scale = planeScale(seaplane);
    drawPlaneSprite(ctx, seaplane, planeSprite, scale);
    if (hour >= 20 || hour < 6) {
      drawSeaplaneNavigationLights(ctx, seaplane, navLightFlashTimer, isMobile, scale);
    }
  }
}

/**
 * Draw navigation lights for seaplanes
 */
function drawSeaplaneNavigationLights(
  ctx: CanvasRenderingContext2D,
  seaplane: Seaplane,
  navLightFlashTimer: number,
  isMobile: boolean,
  scale: number
): void {
  const strobeOn = Math.sin(navLightFlashTimer * 8) > 0.85;
  const beaconOn = Math.sin(navLightFlashTimer * 4) > 0.7;
  
  // Light sizes in world space
  const lightSize = isMobile ? 1.25 : 1;
  const glowSize = lightSize * 1.8;
  
  // Offsets scaled by plane size
  const wingOffset = 30 * scale;
  const tailOffset = 12 * scale;
  const forwardOffset = 10 * scale;
  
  // Calculate positions based on seaplane's angle
  const perpAngle = seaplane.angle - Math.PI / 2;
  
  // Forward position
  const forwardX = seaplane.x + Math.cos(seaplane.angle) * forwardOffset;
  const forwardY = seaplane.y + Math.sin(seaplane.angle) * forwardOffset;
  
  // Wing positions
  const leftWingX = forwardX + Math.cos(perpAngle) * wingOffset;
  const leftWingY = forwardY + Math.sin(perpAngle) * wingOffset;
  const rightWingX = forwardX - Math.cos(perpAngle) * wingOffset;
  const rightWingY = forwardY - Math.sin(perpAngle) * wingOffset;
  
  // Tail position
  const tailX = seaplane.x - Math.cos(seaplane.angle) * tailOffset;
  const tailY = seaplane.y - Math.sin(seaplane.angle) * tailOffset;
  
  // Normalize angle
  let normalizedAngle = seaplane.angle % (Math.PI * 2);
  if (normalizedAngle < 0) normalizedAngle += Math.PI * 2;
  const degrees = (normalizedAngle * 180) / Math.PI;
  
  // Determine visible lights based on direction
  const showRedLight = degrees >= 315 || degrees < 135;
  const showGreenLight = degrees >= 135 && degrees < 315;
  const showTailLight = degrees >= 180 && degrees < 360;
  
  ctx.save();
  
  // Red (port/left) nav light
  if (showRedLight) {
    ctx.fillStyle = '#ff3333';
    if (!isMobile) {
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    ctx.arc(leftWingX, leftWingY, lightSize, 0, Math.PI * 2);
    ctx.fill();
    
    if (strobeOn) {
      ctx.fillStyle = '#ffffff';
      if (!isMobile) {
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 25;
      }
      ctx.beginPath();
      ctx.arc(leftWingX, leftWingY, glowSize, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Green (starboard/right) nav light
  if (showGreenLight) {
    ctx.fillStyle = '#33ff33';
    if (!isMobile) {
      ctx.shadowColor = '#00ff00';
      ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    ctx.arc(rightWingX, rightWingY, lightSize, 0, Math.PI * 2);
    ctx.fill();
    
    if (strobeOn) {
      ctx.fillStyle = '#ffffff';
      if (!isMobile) {
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 25;
      }
      ctx.beginPath();
      ctx.arc(rightWingX, rightWingY, glowSize, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // White tail light
  if (showTailLight) {
    ctx.fillStyle = '#ffffff';
    if (!isMobile) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.arc(tailX, tailY, lightSize * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red beacon
  if (beaconOn) {
    ctx.fillStyle = '#ff4444';
    if (!isMobile) {
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 15;
    }
    ctx.beginPath();
    ctx.arc(seaplane.x, seaplane.y, lightSize, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
  ctx.restore();
}

/**
 * Fallback seaplane drawing when sprite is not available
 */
function drawFallbackSeaplane(
  ctx: CanvasRenderingContext2D,
  seaplane: Seaplane,
  hour: number,
  navLightFlashTimer: number,
  isMobile: boolean
): void {
  ctx.save();
  ctx.translate(seaplane.x, seaplane.y);
  ctx.rotate(seaplane.angle);

  // Scale based on altitude
  const altitudeScale = seaplane.altitude > 0.1 ? 0.7 + seaplane.altitude * 0.5 : 0.85;
  ctx.scale(altitudeScale, altitudeScale);

  // Seaplane body color
  ctx.fillStyle = seaplane.color;
  
  // Pontoons (floats)
  ctx.fillStyle = '#4a5568';
  ctx.beginPath();
  ctx.ellipse(-2, 8, 12, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-2, -8, 12, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  
  // Fuselage
  ctx.fillStyle = seaplane.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  
  // Wings (high-wing design typical of seaplanes)
  ctx.beginPath();
  ctx.moveTo(2, -3);
  ctx.lineTo(-6, -18);
  ctx.lineTo(-10, -16);
  ctx.lineTo(-6, -3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(2, 3);
  ctx.lineTo(-6, 18);
  ctx.lineTo(-10, 16);
  ctx.lineTo(-6, 3);
  ctx.closePath();
  ctx.fill();
  
  // Tail
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(-16, 4);
  ctx.lineTo(-18, 3);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.fill();

  // Navigation lights at night
  const isNight = hour >= 20 || hour < 6;
  if (isNight) {
    const strobeOn = Math.sin(navLightFlashTimer * 8) > 0.85;
    
    // Red port light
    ctx.fillStyle = '#ff3333';
    if (!isMobile) {
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 15;
    }
    ctx.beginPath();
    ctx.arc(-8, -16, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Green starboard light
    ctx.fillStyle = '#33ff33';
    if (!isMobile) {
      ctx.shadowColor = '#00ff00';
      ctx.shadowBlur = 15;
    }
    ctx.beginPath();
    ctx.arc(-8, 16, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // White tail light
    ctx.fillStyle = '#ffffff';
    if (!isMobile) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(-18, 0, 1, 0, Math.PI * 2);
    ctx.fill();

    // Strobe lights
    if (strobeOn) {
      ctx.fillStyle = '#ffffff';
      if (!isMobile) {
        ctx.shadowBlur = 30;
      }
      ctx.beginPath();
      ctx.arc(-9, -15, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-9, 15, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
  }

  ctx.restore();
}
