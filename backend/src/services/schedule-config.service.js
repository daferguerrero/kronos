import ScheduleConfig from "../models/schedule-config.model.js";
import academicStageService from "./academic-stage.service.js";

// Crea una instancia de configuración de cronograma con los datos recibidos.
const create = (config) => {
  const { scheduleDeadline } = academicStageService.calculate({
    endProgramDate: config.endProgramDate,
  });

  return new ScheduleConfig({
    ...config,
    scheduleDeadline,
  });
};

export default {
  create,
};
