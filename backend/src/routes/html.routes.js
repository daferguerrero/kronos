import { Router } from "express";
import { exportGeneralHtml } from "../controllers/html.controller.js";

const router = Router();

router.post("/export", exportGeneralHtml);

export default router;
