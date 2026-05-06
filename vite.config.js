import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
    plugins: [react()],
    worker: {
        format: "es",
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes("node_modules")) {
                        if (id.includes("pdfjs-dist"))
                            return "pdfjs";
                        if (id.includes("pdf-lib"))
                            return "pdf-lib";
                        if (id.includes("mathjs"))
                            return "mathjs";
                        if (id.includes("function-plot"))
                            return "function-plot";
                        if (id.includes("konva") || id.includes("react-konva"))
                            return "konva";
                    }
                },
            },
        },
        chunkSizeWarningLimit: 900,
    },
    optimizeDeps: {
        include: ["pdfjs-dist"],
    },
});
