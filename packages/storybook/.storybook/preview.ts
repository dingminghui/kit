import type { Preview } from "@storybook/react-vite";
import "../src/styles.css";

export default {
  parameters: {
    layout: "fullscreen",
    options: {
      storySort: {
        order: ["Packages", ["PDF", "Docx", "Excel", "PPTX", "Error States"]],
      },
    },
    docs: { story: { inline: false, height: "680px" } },
  },
} satisfies Preview;
