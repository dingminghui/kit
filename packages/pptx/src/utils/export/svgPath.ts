import type PptxGenJS from "pptxgenjs";
import type { Shape } from "pptxtojson";
import { pxToIn } from "./styles.js";

type ShapePoint = NonNullable<PptxGenJS.ShapeProps["points"]>[number];

const TOKEN_RE = /([MmLlHhVvCcSsQqTtAaZz])|([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|[^\s,]/g;
const ARG_COUNT: Record<string, number> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};

interface PathCommand {
  cmd: string;
  rel: boolean;
  args: number[];
}

function tokenizeSvgPath(d: string): PathCommand[] | null {
  const result: PathCommand[] = [];
  let current: PathCommand | undefined;
  for (const [, letter, num] of d.matchAll(TOKEN_RE)) {
    if (letter) {
      current = { cmd: letter.toUpperCase(), rel: letter === letter.toLowerCase(), args: [] };
      result.push(current);
      continue;
    }
    const value = Number(num);
    if (!current || current.cmd === "Z" || !Number.isFinite(value)) return null;
    if (current.args.length === ARG_COUNT[current.cmd]) {
      // M 后续的坐标对是隐式的 L，其他命令按原类型重复。
      const cmd = current.cmd === "M" ? "L" : current.cmd;
      current = { cmd, rel: current.rel, args: [] };
      result.push(current);
    }
    current.args.push(value);
  }
  if (result[0]?.cmd !== "M") return null;
  if (result.some(({ cmd, args }) => args.length !== ARG_COUNT[cmd])) return null;
  return result;
}

interface Point {
  x: number;
  y: number;
}

type PathMapper = (point: Point) => Point;

interface PathCursor {
  current: Point;
  start: Point;
  cubic?: Point;
  quadratic?: Point;
}

interface PathSegment {
  cursor: PathCursor;
  points: ShapePoint[];
}

function resolveCoord(value: number, current: number, rel: boolean) {
  return rel ? current + value : value;
}

function resolvePoint({ args, rel }: PathCommand, current: Point, index: number): Point {
  return {
    x: resolveCoord(args[index], current.x, rel),
    y: resolveCoord(args[index + 1], current.y, rel),
  };
}

function reflect(current: Point, control?: Point): Point {
  if (!control) return current;
  return { x: 2 * current.x - control.x, y: 2 * current.y - control.y };
}

function moveOrLine(command: PathCommand, cursor: PathCursor, map: PathMapper): PathSegment {
  const { cmd, args, rel } = command;
  const { current, start } = cursor;
  let end: Point;
  if (cmd === "H") {
    end = { x: resolveCoord(args[0], current.x, rel), y: current.y };
  } else if (cmd === "V") {
    end = { x: current.x, y: resolveCoord(args[0], current.y, rel) };
  } else {
    end = resolvePoint(command, current, 0);
  }
  if (cmd === "M") {
    return { cursor: { current: end, start: end }, points: [{ ...map(end), moveTo: true }] };
  }
  return { cursor: { current: end, start }, points: [map(end)] };
}

function cubic(command: PathCommand, cursor: PathCursor, map: PathMapper): PathSegment {
  const { current, start } = cursor;
  const smooth = command.cmd === "S";
  const first = smooth ? reflect(current, cursor.cubic) : resolvePoint(command, current, 0);
  const second = resolvePoint(command, current, command.args.length - 4);
  const end = resolvePoint(command, current, command.args.length - 2);
  const { x: x1, y: y1 } = map(first);
  const { x: x2, y: y2 } = map(second);
  return {
    cursor: { current: end, start, cubic: second },
    points: [{ ...map(end), curve: { type: "cubic", x1, y1, x2, y2 } }],
  };
}

function quadratic(command: PathCommand, cursor: PathCursor, map: PathMapper): PathSegment {
  const { current, start } = cursor;
  const smooth = command.cmd === "T";
  const control = smooth ? reflect(current, cursor.quadratic) : resolvePoint(command, current, 0);
  const end = resolvePoint(command, current, command.args.length - 2);
  const { x: x1, y: y1 } = map(control);
  return {
    cursor: { current: end, start, quadratic: control },
    points: [{ ...map(end), curve: { type: "quadratic", x1, y1 } }],
  };
}

function angleBetween(ux: number, uy: number, vx: number, vy: number) {
  const dot = ux * vx + uy * vy;
  const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  const ratio = len > 0 ? Math.max(-1, Math.min(1, dot / len)) : 1;
  const sign = ux * vy - uy * vx < 0 ? -1 : 1;
  return sign * Math.acos(ratio);
}

function arcToSegments(
  x1: number,
  y1: number,
  rxInput: number,
  ryInput: number,
  angleDeg: number,
  largeArc: number,
  sweep: number,
  x2: number,
  y2: number,
): [number, number][] {
  let rx = Math.abs(rxInput);
  let ry = Math.abs(ryInput);
  if (rx < 1e-6 || ry < 1e-6 || (Math.abs(x1 - x2) < 1e-6 && Math.abs(y1 - y2) < 1e-6)) {
    return [[x2, y2]];
  }
  const phi = (angleDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx2 = (x1 - x2) / 2;
  const dy2 = (y1 - y2) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  const rxSq = rx * rx;
  const rySq = ry * ry;
  const x1pSq = x1p * x1p;
  const y1pSq = y1p * y1p;

  // 半径过小时等比放大，确保椭圆能经过两个端点。
  const lambda = x1pSq / rxSq + y1pSq / rySq;
  if (lambda > 1) {
    const scale = Math.sqrt(lambda);
    rx *= scale;
    ry *= scale;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const num = Math.max(0, rx2 * ry2 - rx2 * y1pSq - ry2 * x1pSq);
  const den = rx2 * y1pSq + ry2 * x1pSq;
  const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(den > 0 ? num / den : 0);
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  const theta1 = angleBetween(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let deltaTheta = angleBetween(
    (x1p - cxp) / rx,
    (y1p - cyp) / ry,
    (-x1p - cxp) / rx,
    (-y1p - cyp) / ry,
  );
  if (!sweep && deltaTheta > 0) deltaTheta -= 2 * Math.PI;
  if (sweep && deltaTheta < 0) deltaTheta += 2 * Math.PI;

  const steps = Math.max(4, Math.ceil((Math.abs(deltaTheta) / (Math.PI / 2)) * 6));
  const points: [number, number][] = [];
  for (let i = 1; i <= steps; i++) {
    const t = theta1 + (deltaTheta * i) / steps;
    const px = rx * Math.cos(t);
    const py = ry * Math.sin(t);
    points.push([cosPhi * px - sinPhi * py + cx, sinPhi * px + cosPhi * py + cy]);
  }
  return points;
}

function arc(command: PathCommand, cursor: PathCursor, map: PathMapper): PathSegment | null {
  const { current, start } = cursor;
  const [rx, ry, rot, largeArc, sweep] = command.args;
  if (![0, 1].includes(largeArc) || ![0, 1].includes(sweep)) return null;
  const end = resolvePoint(command, current, 5);
  const segments = arcToSegments(current.x, current.y, rx, ry, rot, largeArc, sweep, end.x, end.y);
  return { cursor: { current: end, start }, points: segments.map(([x, y]) => map({ x, y })) };
}

function pathSegment(
  command: PathCommand,
  cursor: PathCursor,
  map: PathMapper,
): PathSegment | null {
  switch (command.cmd) {
    case "C":
    case "S":
      return cubic(command, cursor, map);
    case "Q":
    case "T":
      return quadratic(command, cursor, map);
    case "A":
      return arc(command, cursor, map);
    case "Z":
      return { cursor: { current: cursor.start, start: cursor.start }, points: [{ close: true }] };
    default:
      return moveOrLine(command, cursor, map);
  }
}

export function svgPathToShapePoints(
  d: string,
  widthPx: number,
  heightPx: number,
  viewBox?: { x: number; y: number; width: number; height: number },
): ShapePoint[] | null {
  if (!d || !Number.isFinite(widthPx) || !Number.isFinite(heightPx)) return null;
  const commands = tokenizeSvgPath(d);
  if (!commands) return null;

  const vbX = viewBox?.x ?? 0;
  const vbY = viewBox?.y ?? 0;
  const vbW = viewBox && viewBox.width > 0 ? viewBox.width : widthPx;
  const vbH = viewBox && viewBox.height > 0 ? viewBox.height : heightPx;
  if (vbW <= 0 || vbH <= 0 || ![vbX, vbY, vbW, vbH].every(Number.isFinite)) return null;

  const sx = widthPx / vbW;
  const sy = heightPx / vbH;
  const map: PathMapper = ({ x, y }) => ({ x: pxToIn((x - vbX) * sx), y: pxToIn((y - vbY) * sy) });
  const points: ShapePoint[] = [];
  const origin = { x: 0, y: 0 };
  let cursor: PathCursor = { current: origin, start: origin };
  for (const command of commands) {
    const segment = pathSegment(command, cursor, map);
    if (!segment) return null;
    points.push(...segment.points);
    cursor = segment.cursor;
  }
  return points.length >= 2 ? points : null;
}

export function extractRoundRectRadiusIn(shape: Shape): number | undefined {
  if (shape.shapType !== "roundRect" || !shape.path) return undefined;
  const match = /\bA\s*([+-]?\d*\.?\d+)[\s,]+([+-]?\d*\.?\d+)/i.exec(shape.path);
  if (!match) return undefined;
  const rx = Number.parseFloat(match[1]);
  const ry = Number.parseFloat(match[2]);
  if (!Number.isFinite(rx) || !Number.isFinite(ry) || rx <= 0 || ry <= 0) return undefined;
  const vb = shape.pathViewBox;
  const sx = vb && vb.width > 0 ? shape.width / vb.width : 1;
  const sy = vb && vb.height > 0 ? shape.height / vb.height : 1;
  const radiusPx = Math.min(rx * sx, ry * sy, Math.min(shape.width, shape.height) / 2);
  return radiusPx > 0 ? pxToIn(radiusPx) : undefined;
}
