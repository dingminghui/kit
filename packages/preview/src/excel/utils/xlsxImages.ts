import type { IAnchor, ImagePosition, Worksheet } from "exceljs";
import type { SheetImage } from "../types.js";

type SheetPicture = ReturnType<Worksheet["getImages"]>[number];

export function measureImageBounds(pictures: SheetPicture[]) {
  let bottom = 0;
  let right = 0;
  for (const { range } of pictures) {
    const last = range.br ?? range.tl;
    if (last.nativeRow > 1048576 || last.nativeCol > 16384) {
      throw new Error("图片锚点超出工作表范围");
    }
    bottom = Math.max(bottom, last.nativeRow + Number(!range.br || last.nativeRowOff > 0));
    right = Math.max(right, last.nativeCol + Number(!range.br || last.nativeColOff > 0));
  }
  return { bottom, right };
}

export function extractSheetImages(
  sheet: Worksheet,
  pictures: SheetPicture[],
  rowIndex: number[],
  colIndex: number[],
  urls: Map<number, string>,
): SheetImage[] {
  function anchor(point: IAnchor) {
    // OOXML 锚点偏移使用 EMU，按 96 DPI 换算为像素。
    return {
      row: rowIndex[point.nativeRow],
      col: colIndex[point.nativeCol],
      x: point.nativeColOff / 9525,
      y: point.nativeRowOff / 9525,
    };
  }

  const images: SheetImage[] = [];
  for (const { imageId, range } of pictures) {
    const id = Number(imageId);
    let url = urls.get(id);
    if (!url) {
      const media = sheet.workbook.getImage(id);
      if (!media?.buffer || !["png", "jpeg", "jpg", "gif", "webp"].includes(media.extension)) {
        continue;
      }
      const type = "image/" + media.extension.replace(/^jpg$/, "jpeg");
      url = URL.createObjectURL(new Blob([new Uint8Array(media.buffer)], { type }));
      urls.set(id, url);
    }
    const size = (range as typeof range & Partial<ImagePosition>).ext;
    images.push({
      url,
      start: anchor(range.tl),
      end: range.br ? anchor(range.br) : undefined,
      size,
    });
  }
  return images;
}
