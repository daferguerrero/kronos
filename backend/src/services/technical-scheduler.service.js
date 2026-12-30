import academicScheduleService from "./academic-schedule.service.js";

// Programa las competencias secuencialmente y calcula sus fechas y duración total.
const schedule = (competencies, startDate, options = {}) => {
  const scheduled = [];

  let currentDate = new Date(startDate);

  for (const competency of competencies) {
    const range = academicScheduleService.calculateRange(
      currentDate,
      competency.estimatedWeeks,
      options,
    );

    if (range.scheduleStatus === "UNSCHEDULED") {
      scheduled.push({
        ...competency,
        startDate: null,
        endDate: null,
        scheduleStatus: range.scheduleStatus,
      });
      continue;
    }

    const totalDays = Math.ceil(competency.estimatedWeeks * 7);

    scheduled.push({
      ...competency,

      startDate: range.startDate,

      endDate: range.endDate,
      totalDays,
      ...(range.scheduleAdjusted ? { scheduleAdjusted: true } : {}),
    });

    currentDate = new Date(range.endDate);

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return scheduled;
};

export default {
  schedule,
};
