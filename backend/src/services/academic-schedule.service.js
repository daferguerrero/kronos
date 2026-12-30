import academicDateService from "./academic-date.service.js";
import weekCycle from "../utils/week-cycle.js";

const applyScheduleDeadline = ({ startDate, endDate }, scheduleDeadline) => {
  if (!scheduleDeadline) {
    return { startDate, endDate };
  }

  const deadline = new Date(scheduleDeadline);

  if (Number.isNaN(deadline.getTime())) {
    throw new RangeError("La fecha límite programable no es válida.");
  }

  if (startDate > deadline) {
    return {
      startDate: null,
      endDate: null,
      scheduleStatus: "UNSCHEDULED",
    };
  }

  if (endDate > deadline) {
    return {
      startDate,
      endDate: deadline,
      scheduleAdjusted: true,
    };
  }

  return { startDate, endDate };
};

const calculateRange = (
  startDate,
  estimatedWeeks,
  { weekStartDay, scheduleDeadline } = {},
) => {
  const academicDays = estimatedWeeks * 7;
  let rangeStartDate = new Date(startDate);
  let rangeEndDate;

  if (weekStartDay) {
    const firstAcademicDate = academicDateService.moveToNextAcademicDate(
      rangeStartDate,
    );
    rangeStartDate = weekCycle.alignToWeekStart(
      firstAcademicDate,
      weekStartDay,
    );

    if (!Number.isFinite(academicDays) || academicDays <= 0) {
      rangeEndDate = new Date(rangeStartDate);
    } else {
      const cycleBoundary = academicDateService.addAcademicDays(
        rangeStartDate,
        academicDays,
      );
      const nextAcademicDate =
        academicDateService.moveToNextAcademicDate(cycleBoundary);
      const nextCycleStartDate = weekCycle.alignToWeekStart(
        nextAcademicDate,
        weekStartDay,
      );

      rangeEndDate = new Date(nextCycleStartDate);
      rangeEndDate.setDate(rangeEndDate.getDate() - 1);
    }
  } else {
    rangeEndDate = academicDateService.addAcademicDays(
      rangeStartDate,
      academicDays,
    );
  }

  return applyScheduleDeadline(
    { startDate: rangeStartDate, endDate: rangeEndDate },
    scheduleDeadline,
  );
};

export default {
  calculateRange,
};
