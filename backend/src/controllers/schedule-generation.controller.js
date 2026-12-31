import { unlink } from "node:fs/promises";

import scheduleGenerationService, {
  ScheduleGenerationInputError,
} from "../services/schedule-generation.service.js";

export const generate = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      error: "El archivo de Planeación Pedagógica es obligatorio.",
    });
  }

  try {
    const schedule = await scheduleGenerationService.generate({
      filePath: req.file.path,
      config: req.body,
    });

    return res.status(200).json(schedule);
  } catch (error) {
    console.error(error);
    const status =
      error instanceof ScheduleGenerationInputError ? 400 : 500;

    return res.status(status).json({
      error: error.message || "No fue posible generar el cronograma.",
    });
  } finally {
    try {
      await unlink(req.file.path);
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error("No fue posible eliminar el archivo temporal.", error);
      }
    }
  }
};
