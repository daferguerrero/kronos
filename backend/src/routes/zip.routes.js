import { Router } from "express";
import { exportZipPackage } from "../controllers/zip.controller.js";

const router = Router();

router.post("/export", exportZipPackage);
router.post("/download", exportZipPackage);

export default router;
