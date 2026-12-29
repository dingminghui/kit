import type { ImageFitMode, ImageRotation, ImageViewerHandle } from "@kit/image";
import { ImageViewer } from "@kit/image";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FlipHorizontal, FlipVertical, ImageIcon, RotateCcw, RotateCw, Upload } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Zoom } from "../../components/Controls.js";
import { DownloadButton, Heading, SamplePicker, useLoading } from "../../components/Workbench.js";
import { ToolbarButton } from "../../components/ui/ToolbarButton.js";

const files = [
  "微信图片_20251208092614_86_31.jpg",
  "3efea1f6a54a43d894120f2aa47d38d8.png",
  "landscape-photo.jpg",
  "transparent-graphic.png",
  "vector-graphic.svg",
];

function ImageWorkbench() {
  const [source, setSource] = useState<string | File>(files[0]);
  const [id, setId] = useState(0);
  function open(value: string | File) {
    setSource(value);
    setId((i) => i + 1);
  }
  return <Photo key={id} source={source} open={open} />;
}

function Photo({ source, open }: { source: string | File; open: (source: string | File) => void }) {
  const viewer = useRef<ImageViewerHandle>(null);
  const upload = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [image, setImage] = useState({ naturalWidth: 0, naturalHeight: 0 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [angle, setAngle] = useState<ImageRotation>(0);
  const [fit, setFit] = useState<ImageFitMode>("contain");
  const [scale, setScale] = useState(1);
  const [horizontal, setHorizontal] = useState(false);
  const [vertical, setVertical] = useState(false);
  const loading = useLoading();
  const name = typeof source === "string" ? source : source.name;
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const { naturalWidth: w, naturalHeight: h } = image;
  let zoom = 1;
  if (fit === "custom") zoom = scale;
  if (fit === "contain" && w && h)
    zoom = Math.max(
      0.01,
      Math.min(10, size.width / (angle % 180 ? h : w), size.height / (angle % 180 ? w : h)),
    );
  return (
    <main className="studio">
      <Heading title="图片查看器" icon={ImageIcon}>
        <SamplePicker
          files={files}
          file={typeof source === "string" ? source : "本地 · " + name}
          change={open}
        />
        <input
          hidden
          ref={upload}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) open(file);
          }}
        />
        <ToolbarButton icon={Upload} label="上传图片" onClick={() => upload.current?.click()}>
          上传图片
        </ToolbarButton>
        <DownloadButton download={() => viewer.current?.download(name)} />
      </Heading>
      <div className="bar justify-center">
        <select
          className="field"
          aria-label="适配模式"
          value={fit}
          onChange={(e) => {
            setPan({ x: 0, y: 0 });
            setFit(e.target.value as ImageFitMode);
          }}
        >
          <option value="contain">适应窗口</option>
          <option value="actual">原始尺寸</option>
          <option value="custom">自定义</option>
        </select>
        <Zoom
          scale={zoom}
          min={0.01}
          max={10}
          change={(value) => {
            setFit("custom");
            setScale(value);
          }}
        />
        <ToolbarButton
          icon={RotateCw}
          label="顺时针旋转"
          onClick={() => viewer.current?.rotate()}
        />
        <ToolbarButton
          icon={FlipHorizontal}
          label="水平翻转"
          aria-pressed={horizontal}
          onClick={() => setHorizontal(!horizontal)}
        />
        <ToolbarButton
          icon={FlipVertical}
          label="垂直翻转"
          aria-pressed={vertical}
          onClick={() => setVertical(!vertical)}
        />
        <ToolbarButton
          icon={RotateCcw}
          label="重置视图"
          onClick={() => viewer.current?.resetView()}
        >
          重置
        </ToolbarButton>
      </div>
      <div className="stage m-6" ref={frame}>
        <ImageViewer
          viewerRef={viewer}
          source={
            typeof source === "string" ? `/samples/image/${encodeURIComponent(source)}` : source
          }
          alt={name}
          wheelZoom
          pan={pan}
          onPanChange={setPan}
          rotation={angle}
          onRotationChange={setAngle}
          scale={scale}
          onScaleChange={setScale}
          fitMode={fit}
          onFitModeChange={setFit}
          flipH={horizontal}
          flipV={vertical}
          onFlipChange={(x, y) => {
            setHorizontal(x);
            setVertical(y);
          }}
          {...loading.events}
          onLoadSuccess={setImage}
        />
        {loading.overlay}
      </div>
      <footer className="strip">
        <span>{loading.label}</span>
        {w} × {h} px <span>{angle}°</span>
        <span className="ml-auto">滚轮缩放 · 拖动平移</span>
        <span>
          X {Math.round(pan.x)} Y {Math.round(pan.y)}
        </span>
      </footer>
    </main>
  );
}
export default { title: "Packages/Image", tags: ["autodocs"] } satisfies Meta;
export const ControlledWorkbench: StoryObj = {
  name: "受控图片工作台",
  render: () => <ImageWorkbench />,
};
