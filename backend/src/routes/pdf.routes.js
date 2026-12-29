import { Router } from "express";
import { exportGeneralPdf } from "../controllers/pdf.controller.js";

const router = Router();

router.post("/export", exportGeneralPdf);

export default router;
