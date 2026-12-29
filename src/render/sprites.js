export const ORRERY_BODIES = Object.freeze([
  Object.freeze({
    id: "mercury",
    spriteId: "planet_mercury",
    orbitRadius: 96,
    diameter: 22,
    speedRadPerSec: 0.72,
    startAngleRad: 0.4,
    fallbackColor: "#b8afa2"
  }),
  Object.freeze({
    id: "venus",
    spriteId: "planet_venus",
    orbitRadius: 152,
    diameter: 30,
    speedRadPerSec: 0.48,
    startAngleRad: 2.1,
    fallbackColor: "#d8a866"
  }),
  Object.freeze({
    id: "earth",
    spriteId: "planet_earth",
    orbitRadius: 214,
    diameter: 34,
    speedRadPerSec: 0.34,
    startAngleRad: 4.0,
    fallbackColor: "#5da6c9"
  }),
  Object.freeze({
    id: "mars",
    spriteId: "planet_mars",
    orbitRadius: 278,
    diameter: 26,
    speedRadPerSec: 0.24,
    startAngleRad: 5.2,
    fallbackColor: "#c77d56"
  })
]);

export function drawSpriteCentered(ctx, image, x, y, width, height, rotationRad = 0) {
  if (!image) return false;

  if (rotationRad === 0) {
    ctx.drawImage(image, x - width * 0.5, y - height * 0.5, width, height);
    return true;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotationRad);
  ctx.drawImage(image, -width * 0.5, -height * 0.5, width, height);
  ctx.restore();
  return true;
}

export function drawFallbackBody(ctx, x, y, diameter, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, diameter * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawSextantIndexArm(ctx, cx, cy, angleRad, radius, brassColor, accentColor) {
  const endX = cx + Math.cos(angleRad) * radius;
  const endY = cy + Math.sin(angleRad) * radius;

  ctx.save();
  ctx.strokeStyle = brassColor;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.arc(endX, endY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
