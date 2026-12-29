import { Router } from "express";
import {
  exportGeneralPdf,
  exportAllPhasePdfs,
  exportPhasePdf,
} from "../controllers/pdf.controller.js";

const router = Router();

router.post("/export", exportGeneralPdf);
router.post("/phases/export", exportAllPhasePdfs);
router.post("/phases/:phaseNumber/export", exportPhasePdf);

export default router;
