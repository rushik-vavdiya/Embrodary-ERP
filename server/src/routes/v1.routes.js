import { Router } from "express";
import { protect } from "../middlewares/auth.middleware.js";
import { business } from "../core/context.js";
import { idempotent } from "../core/idempotency.js";
import authRoutes from "../modules/auth/auth.routes.js";
import userRoutes from "../modules/user/user.routes.js";
import adminRoutes from "../modules/admin/admin.routes.js";
import businessRoutes from "../modules/business/business.routes.js";
import staffRoutes from "../modules/staff/staff.routes.js";
import libraryRoutes from "../modules/library/library.routes.js";
import partyRoutes from "../modules/party/party.routes.js";
import fileRoutes from "../modules/file/file.routes.js";
import machineRoutes, { maintenanceRoutes } from "../modules/machine/machine.routes.js";
import orderRoutes, { quotationRoutes } from "../modules/order/order.routes.js";
import productionRoutes, { planningRoutes } from "../modules/production/production.routes.js";
import qualityRoutes from "../modules/quality/quality.routes.js";
import challanRoutes, { fabricRoutes } from "../modules/challan/challan.routes.js";
import subcontractRoutes from "../modules/subcontract/subcontract.routes.js";
import designRoutes, { publicDesignRoutes } from "../modules/design/design.routes.js";
import costingRoutes from "../modules/costing/costing.routes.js";
import inventoryRoutes, { purchaseRoutes } from "../modules/inventory/inventory.routes.js";
import { accountRoutes, expenseRoutes, invoiceRoutes, loanRoutes, paymentRoutes } from "../modules/finance/finance.routes.js";
import hrRoutes from "../modules/hr/hr.routes.js";
import dashboardRoutes from "../modules/dashboard/dashboard.routes.js";
import reportRoutes from "../modules/report/report.routes.js";
import notificationRoutes from "../modules/notification/notification.routes.js";
import documentRoutes from "../modules/document/document.routes.js";
import systemRoutes from "../modules/system/system.routes.js";
import apiKeyRoutes, { ingestRoutes } from "../modules/ingest/ingest.routes.js";
// new-module: imports (npm run new-module adds lines above this)

const router = Router();

router.get("/health", (req, res) => res.json({ success: true, message: "OK" }));

// No business needed
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/admin", adminRoutes);
router.use("/public/designs", publicDesignRoutes);
router.use("/ingest/v1", ingestRoutes);

// Everything below: logged in, working for one business, safe against double submits
router.use(protect, business, idempotent);
router.use("/business", businessRoutes);
router.use("/staff", staffRoutes);
router.use("/library", libraryRoutes);
router.use("/parties", partyRoutes);
router.use("/files", fileRoutes);
router.use("/machines", machineRoutes);
router.use("/maintenance", maintenanceRoutes);
router.use("/quotations", quotationRoutes);
router.use("/orders", orderRoutes);
router.use("/planning", planningRoutes);
router.use("/production", productionRoutes);
router.use("/quality", qualityRoutes);
router.use("/challans", challanRoutes);
router.use("/fabric", fabricRoutes);
router.use("/subcontract", subcontractRoutes);
router.use("/designs", designRoutes);
router.use("/costing", costingRoutes);
router.use("/inventory", inventoryRoutes);
router.use("/purchases", purchaseRoutes);
router.use("/invoices", invoiceRoutes);
router.use("/payments", paymentRoutes);
router.use("/expenses", expenseRoutes);
router.use("/loans", loanRoutes);
router.use("/accounts", accountRoutes);
router.use("/hr", hrRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/reports", reportRoutes);
router.use("/notifications", notificationRoutes);
router.use("/documents", documentRoutes);
router.use("/system", systemRoutes);
router.use("/api-keys", apiKeyRoutes);
// new-module: routes (npm run new-module adds lines above this)

export default router;
