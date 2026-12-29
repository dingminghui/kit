import type { Preview } from "@storybook/react-vite";
import "../src/styles.css";

export default {
  parameters: {
    layout: "fullscreen",
    options: {
      storySort: {
        order: [
          "Packages",
          [
            "Image (@kit/image)",
            "PDF (@kit/pdf)",
            "Docx (@kit/docx)",
            "Excel (@kit/excel)",
            "PPTX (@kit/pptx)",
          ],
        ],
      },
    },
    docs: { story: { inline: false, height: "680px" } },
  },
} satisfies Preview;
