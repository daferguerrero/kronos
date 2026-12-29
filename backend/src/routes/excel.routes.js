import { Router } from "express";
import { exportSchedule } from "../controllers/excel.controller.js";

const router = Router();

router.post("/export", exportSchedule);

export default router;
