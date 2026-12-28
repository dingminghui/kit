# @kit/preview

多格式纯前端文件预览组件库（单包 + 多子路径按需导出）。

## 子路径入口

- `@kit/preview`：统一 `<FilePreview />` 外壳与类型定义
- `@kit/preview/pdf`：PDF 预览适配器
- `@kit/preview/docx`：Word (`.docx`) 预览适配器
- `@kit/preview/excel`：Excel (`.xlsx` / `.csv`) 预览适配器
- `@kit/preview/pptx`：PPTX 预览适配器
- `@kit/preview/image`：图片预览适配器

## 本地预览

```bash
pnpm --filter @kit/preview dev
```
