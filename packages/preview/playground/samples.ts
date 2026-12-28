export interface PlaygroundSample {
  id: string;
  adapterId: "pdf" | "docx" | "excel" | "pptx" | "image";
  label: string;
  description: string;
  url: string;
}

export const PLAYGROUND_SAMPLES: readonly PlaygroundSample[] = [
  // PDF
  {
    id: "pdf-tracemonkey",
    adapterId: "pdf",
    label: "TraceMonkey 学术论文",
    description: "14 页双栏排版、目录书签与图表",
    url: "/samples/pdf/tracemonkey-paper.pdf",
  },
  {
    id: "pdf-free-culture",
    adapterId: "pdf",
    label: "Free Culture 电子书",
    description: "长文档分页滚动与完整章节大纲",
    url: "/samples/pdf/free-culture-book.pdf",
  },
  {
    id: "pdf-images",
    adapterId: "pdf",
    label: "多图复杂排版文档",
    description: "高分辨率图文混排与缩放验证",
    url: "/samples/pdf/images-layout.pdf",
  },
  // Word (.docx)
  {
    id: "docx-powerbi-spec",
    adapterId: "docx",
    label: "Power BI 导出规范文档",
    description: "多级标题大纲、表格与复杂段落",
    url: "/samples/docx/powerbi-spec.docx",
  },
  {
    id: "docx-images-layout",
    adapterId: "docx",
    label: "图文混排测试文档",
    description: "包含嵌入图片与多种页面元素",
    url: "/samples/docx/images-and-layout.docx",
  },
  {
    id: "docx-header-footer",
    adapterId: "docx",
    label: "页眉页脚与多样式文档",
    description: "验证页眉、页脚与样式隔离",
    url: "/samples/docx/header-footer-styles.docx",
  },
  // Excel (.xlsx / .csv)
  {
    id: "excel-supplier-quality",
    adapterId: "excel",
    label: "供应链质量分析报表",
    description: "多工作表大数据量 .xlsx",
    url: "/samples/excel/supplier-quality.xlsx",
  },
  {
    id: "excel-league-table",
    adapterId: "excel",
    label: "联赛积分公式表",
    description: "含复杂公式与多区域样式 .xlsx",
    url: "/samples/excel/league-table-formulas.xlsx",
  },
  {
    id: "excel-dataset-csv",
    adapterId: "excel",
    label: "100KB 标准 CSV 数据集",
    description: "多行多列纯文本表格 .csv",
    url: "/samples/excel/dataset-100kb.csv",
  },
  // PPTX
  {
    id: "pptx-charts",
    adapterId: "pptx",
    label: "多图表展示文稿",
    description: "包含柱状图、折线图与饼图",
    url: "/samples/pptx/charts-showcase.pptx",
  },
  {
    id: "pptx-theme-accent",
    adapterId: "pptx",
    label: "多主题配色幻灯片",
    description: "主题色板与图文版式测试",
    url: "/samples/pptx/theme-accent-color.pptx",
  },
  {
    id: "pptx-shapes-fills",
    adapterId: "pptx",
    label: "图形与渐变填充文稿",
    description: "矢量形状、渐变与图片填充",
    url: "/samples/pptx/shapes-and-fills.pptx",
  },
  // Image
  {
    id: "image-landscape",
    adapterId: "image",
    label: "高清风景摄影 (JPG)",
    description: "1920×1280 大图缩放与拖拽",
    url: "/samples/image/landscape-photo.jpg",
  },
  {
    id: "image-transparent",
    adapterId: "image",
    label: "透明通道图形 (PNG)",
    description: "600×600 Alpha 透明背景验证",
    url: "/samples/image/transparent-graphic.png",
  },
  {
    id: "image-vector",
    adapterId: "image",
    label: "矢量图形 (SVG)",
    description: "无损缩放矢量图渲染验证",
    url: "/samples/image/vector-graphic.svg",
  },
];
