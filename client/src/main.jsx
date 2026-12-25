import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { Toaster } from "react-hot-toast";
import "./lib/i18n.js";
import { store } from "./store/index.js";
import AuthProvider from "./context/AuthProvider.jsx";
import BusinessProvider from "./context/BusinessProvider.jsx";
import { ConfirmHost } from "./components/ui/Confirm.jsx";
import LeaveGuard from "./components/ui/LeaveGuard.jsx";
import App from "./App.jsx";
import "./index.css";

// A data router, so leaving a page with unsaved changes can be stopped
const router = createBrowserRouter([{
  path: "*",
  element: (
    <AuthProvider>
      <BusinessProvider>
        <App />
        <LeaveGuard />
        <ConfirmHost />
        <Toaster position="bottom-center" toastOptions={{ className: "text-sm", style: { background: "#1c1917", color: "#fafaf9", borderRadius: "8px", padding: "10px 14px" } }} />
      </BusinessProvider>
    </AuthProvider>
  ),
}]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </StrictMode>
);
