import academicDateService from "./academic-date.service.js";
import weekCycle from "../utils/week-cycle.js";

const calculateRange = (startDate, estimatedWeeks, { weekStartDay } = {}) => {
  const academicDays = estimatedWeeks * 7;

  if (weekStartDay) {
    const firstAcademicDate = academicDateService.moveToNextAcademicDate(
      new Date(startDate),
    );
    const cycleStartDate = weekCycle.alignToWeekStart(
      firstAcademicDate,
      weekStartDay,
    );

    if (!Number.isFinite(academicDays) || academicDays <= 0) {
      return {
        startDate: cycleStartDate,
        endDate: new Date(cycleStartDate),
      };
    }

    const cycleBoundary = academicDateService.addAcademicDays(
      cycleStartDate,
      academicDays,
    );
    const nextAcademicDate =
      academicDateService.moveToNextAcademicDate(cycleBoundary);
    const nextCycleStartDate = weekCycle.alignToWeekStart(
      nextAcademicDate,
      weekStartDay,
    );
    const endDate = new Date(nextCycleStartDate);

    endDate.setDate(endDate.getDate() - 1);

    return {
      startDate: cycleStartDate,
      endDate,
    };
  }

  const endDate = academicDateService.addAcademicDays(startDate, academicDays);

  return {
    startDate: new Date(startDate),

    endDate,
  };
};

export default {
  calculateRange,
};
