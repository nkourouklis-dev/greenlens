import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import MobileNav from "./components/MobileNav";
import { CameraProvider } from "./contexts/CameraContext";
import ErrorBoundary from "./components/ErrorBoundary";
import AnalysisBanner from "./components/AnalysisBanner";
import ScrollToTop from "./components/ScrollToTop";
import { resumePendingAnalyses } from "./services/analysisJobs";

const Home = lazy(() => import("./pages/Home"));
const Scan = lazy(() => import("./pages/Scan"));
const AddProduct = lazy(() => import("./pages/AddProduct"));
const ProductPhoto = lazy(() => import("./pages/ProductPhoto"));
const IngredientsPhoto = lazy(() => import("./pages/IngredientsPhoto"));
const NutritionPhoto = lazy(() => import("./pages/NutritionPhoto"));
const Product = lazy(() => import("./pages/Product"));
const History = lazy(() => import("./pages/History"));
const IngredientsReview = lazy(() => import("./pages/IngredientsReview"));
const AnalysisRun = lazy(() => import("./pages/AnalysisRun"));
const About = lazy(() => import("./pages/About"));
const Privacy = lazy(() => import("./pages/Privacy"));
const AdminCapture = lazy(() => import("./pages/AdminCapture"));
const AdminProducts = lazy(() => import("./pages/AdminProducts"));
const AdminScanFailures = lazy(
  () => import("./pages/AdminScanFailures"),
);
const AdminUsage = lazy(() => import("./pages/AdminUsage"));
const AdminProductDetail = lazy(
  () => import("./pages/AdminProductDetail"),
);

function PageFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas text-ink-muted">
      <p className="text-sm font-semibold">Φόρτωση...</p>
    </main>
  );
}

export default function App() {
  useEffect(() => {
    resumePendingAnalyses();

    // A scan started without signal finishes by itself once it comes back.
    window.addEventListener("online", resumePendingAnalyses);
    return () => window.removeEventListener("online", resumePendingAnalyses);
  }, []);

  return (
    <BrowserRouter>
      {/* Lives above the routed pages so the camera stream survives
          navigation across the scan flow instead of being re-acquired
          (and re-prompted for permission) on every step. */}
      <CameraProvider>
        <ScrollToTop />
        <MobileNav />
        <AnalysisBanner />
        <ErrorBoundary>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/scan" element={<Scan />} />
              <Route path="/add-product" element={<AddProduct />} />
              <Route path="/ingredients-photo" element={<IngredientsPhoto />} />
              <Route path="/nutrition-photo" element={<NutritionPhoto />} />
              <Route path="/ingredients-review/:id" element={<IngredientsReview />} />
              <Route path="/product-photo" element={<ProductPhoto />} />
              <Route path="/product/:id" element={<Product />} />
              <Route path="/product/:id/analysis" element={<AnalysisRun />} />
              <Route path="/history" element={<History />} />
              <Route path="/about" element={<About />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/admin/capture" element={<AdminCapture />} />
              <Route path="/admin" element={<AdminProducts />} />
              <Route
                path="/admin/scan-failures"
                element={<AdminScanFailures />}
              />
              <Route
                path="/admin/usage"
                element={<AdminUsage />}
              />
              <Route
                path="/admin/products"
                element={<AdminProducts />}
              />
              <Route
                path="/admin/products/:barcode"
                element={<AdminProductDetail />}
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </CameraProvider>
    </BrowserRouter>
  );
}