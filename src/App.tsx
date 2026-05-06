import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./shared/ui/AppLayout";
import { HomePage } from "./routes/HomePage";
import { StudioPage } from "./routes/StudioPage";

const PdfStudioPage = lazy(() =>
  import("./features/pdf/PdfStudioPage").then((m) => ({ default: m.PdfStudioPage }))
);
const ImageStudioPage = lazy(() =>
  import("./features/images/ImageStudioPage").then((m) => ({ default: m.ImageStudioPage }))
);
const VideoStudioPage = lazy(() =>
  import("./features/video/VideoStudioPage").then((m) => ({ default: m.VideoStudioPage }))
);
const CalculatorPage = lazy(() =>
  import("./features/calculator/CalculatorPage").then((m) => ({ default: m.CalculatorPage }))
);

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="studio" element={<StudioPage />} />
        <Route path="studio/pdf" element={<PdfStudioPage />} />
        <Route path="studio/images" element={<ImageStudioPage />} />
        <Route path="studio/video" element={<VideoStudioPage />} />
        <Route path="calculator" element={<CalculatorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
