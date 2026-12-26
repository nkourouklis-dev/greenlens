import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

const AdminCapture = lazy(() => import("./AdminCapture"));
const AdminProducts = lazy(() => import("./AdminProducts"));
const AdminScanFailures = lazy(() => import("./AdminScanFailures"));
const AdminUsage = lazy(() => import("./AdminUsage"));
const AdminProductDetail = lazy(() => import("./AdminProductDetail"));

export default function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<AdminProducts />} />
      <Route path="capture" element={<AdminCapture />} />
      <Route path="scan-failures" element={<AdminScanFailures />} />
      <Route path="usage" element={<AdminUsage />} />
      <Route path="products" element={<AdminProducts />} />
      <Route path="products/:barcode" element={<AdminProductDetail />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
