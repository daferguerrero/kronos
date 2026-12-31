import academicScheduleService from "./academic-schedule.service.js";

// Programa las actividades secuencialmente y calcula sus fechas y duración total.
const schedule = (learningActivities, startDate, options = {}) => {
  const scheduled = [];

  let currentDate = new Date(startDate);

  for (const activity of learningActivities) {
    const scheduledWeeks = activity.scheduledWeeks ?? activity.estimatedWeeks;
    const range = academicScheduleService.calculateRange(
      currentDate,
      scheduledWeeks,
      options,
    );

    if (range.scheduleStatus === "UNSCHEDULED") {
      scheduled.push({
        ...activity,
        scheduledWeeks,
        startDate: null,
        endDate: null,
        scheduleStatus: range.scheduleStatus,
      });
      continue;
    }

    const totalDays = scheduledWeeks * 7;

    scheduled.push({
      ...activity,
      scheduledWeeks,
      startDate: range.startDate,
      endDate: range.endDate,
      schedulePeriods: academicScheduleService.splitRangeByInstitutionalRecess(
        range.startDate,
        range.endDate,
      ),
      totalDays,
      ...(range.scheduleAdjusted || scheduledWeeks < activity.estimatedWeeks
        ? { scheduleAdjusted: true }
        : {}),
    });

    currentDate = new Date(range.endDate);
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return scheduled;
};

export default {
  schedule,
};
