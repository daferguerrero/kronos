import { WEEK_DAYS } from "./week-days.js";

const getDayIndex = (weekStartDay) => {
  const index = WEEK_DAYS.indexOf(weekStartDay);

  if (index < 0) {
    throw new RangeError("El día de inicio de semana no es válido.");
  }

  return index === 6 ? 0 : index + 1;
};

const alignToWeekStart = (date, weekStartDay) => {
  const alignedDate = new Date(date);
  const dayOffset = (getDayIndex(weekStartDay) - alignedDate.getDay() + 7) % 7;

  alignedDate.setDate(alignedDate.getDate() + dayOffset);

  return alignedDate;
};

export default {
  alignToWeekStart,
};
