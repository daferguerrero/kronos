class ScheduleConfig {
  constructor({
    ficha,
    startProgramDate,
    startTrainingDate,
    endProgramDate,
    weekStartDay,
    scheduleDeadline,
  }) {
    this.ficha = ficha;

    this.startProgramDate = startProgramDate;

    this.startTrainingDate = startTrainingDate;

    this.endProgramDate = endProgramDate;

    this.weekStartDay = weekStartDay;

    this.scheduleDeadline = scheduleDeadline;
  }
}

export default ScheduleConfig;
