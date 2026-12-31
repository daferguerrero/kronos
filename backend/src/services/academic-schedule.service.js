import academicDateService from "./academic-date.service.js";
import { isHolidayPeriod } from "../utils/academic-calendar.js";
import weekCycle from "../utils/week-cycle.js";

const splitRangeByInstitutionalRecess = (startDate, endDate) => {
  if (!startDate || !endDate || startDate > endDate) {
    return [];
  }

  const periods = [];
  let periodStart;
  let previousDate;

  for (
    let currentDate = new Date(startDate);
    currentDate <= endDate;
    currentDate.setDate(currentDate.getDate() + 1)
  ) {
    if (isHolidayPeriod(currentDate)) {
      if (periodStart) {
        periods.push({ startDate: periodStart, endDate: previousDate });
        periodStart = undefined;
      }
    } else if (!periodStart) {
      periodStart = new Date(currentDate);
    }

    previousDate = new Date(currentDate);
  }

  if (periodStart) {
    periods.push({ startDate: periodStart, endDate: new Date(endDate) });
  }

  return periods;
};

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
      rangeEndDate = academicDateService.addAcademicDays(
        rangeStartDate,
        academicDays - 1,
      );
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
  splitRangeByInstitutionalRecess,
};
