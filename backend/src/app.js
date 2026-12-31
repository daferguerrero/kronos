import express from "express";
import cors from "cors";

import planningRoutes from "./routes/planning.routes.js";
import scheduleConfigRoutes from "./routes/schedule-config.routes.js";
import academicStageRoutes from "./routes/academic-stage.routes.js";
import excelRoutes from "./routes/excel.routes.js";
import pdfRoutes from "./routes/pdf.routes.js";
import zipRoutes from "./routes/zip.routes.js";
import htmlRoutes from "./routes/html.routes.js";
import scheduleGenerationRoutes from "./routes/schedule-generation.routes.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use('/planning', planningRoutes);
app.use('/schedule-config', scheduleConfigRoutes);
app.use("/academic-stage", academicStageRoutes);
app.use("/excel", excelRoutes);
app.use("/pdf", pdfRoutes);
app.use("/zip", zipRoutes);
app.use("/html", htmlRoutes);
app.use("/schedule", scheduleGenerationRoutes);

export default app;