import { Router } from "express";
import multer from "multer";

import { generate } from "../controllers/schedule-generation.controller.js";

const router = Router();
const upload = multer({ dest: "uploads/" });

router.post("/generate", upload.single("planning"), generate);

export default router;
