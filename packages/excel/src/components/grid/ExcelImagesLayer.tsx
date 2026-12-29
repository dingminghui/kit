import type { SheetImage } from "../../types.js";

interface ImagesProps {
  images: SheetImage[];
  x: number[];
  y: number[];
  scale: number;
}
export function ExcelImagesLayer({ images, x, y, scale }: ImagesProps) {
  return images.map(({ url, start, end, size }, index) => {
    const top = y[start.row] + start.y * scale;
    const left = x[start.col] + start.x * scale;
    const width = end ? x[end.col] + end.x * scale - left : (size?.width ?? 0) * scale;
    const height = end ? y[end.row] + end.y * scale - top : (size?.height ?? 0) * scale;
    if (width <= 0 || height <= 0) return null;
    return (
      <img
        key={index}
        data-sheet-image=""
        alt={`工作表图片 ${index + 1}`}
        src={url}
        style={{
          position: "absolute",
          pointerEvents: "none",
          maxWidth: "none",
          zIndex: 10,
          top,
          left,
          width,
          height,
        }}
      />
    );
  });
}
