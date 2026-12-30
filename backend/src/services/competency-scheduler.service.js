import learningActivitySchedulerService from "./learning-activity-scheduler.service.js";

// Programa las actividades de la competencia y establece sus fechas de inicio y fin.
const schedule = (competency, startDate, options = {}) => {
  const scheduledActivities = learningActivitySchedulerService.schedule(
    competency.learningActivities,
    startDate,
    options,
  );

  const activitiesWithDates = scheduledActivities.filter(
    (activity) => activity.scheduleStatus !== "UNSCHEDULED",
  );
  const totalLearningActivities = scheduledActivities.length;

  const totalWeeks = scheduledActivities.reduce(
    (total, activity) => total + activity.estimatedWeeks,
    0,
  );

  return {
    ...competency,
    startDate: activitiesWithDates[0]?.startDate,
    endDate: activitiesWithDates[activitiesWithDates.length - 1]?.endDate,
    totalLearningActivities,
    totalWeeks,
    scheduleAdjusted: scheduledActivities.some(
      (activity) => activity.scheduleAdjusted,
    ),
    unplannedLearningActivities: scheduledActivities.filter(
      (activity) => activity.scheduleStatus === "UNSCHEDULED",
    ).length,
    learningActivities: scheduledActivities,
  };
};

export default {
  schedule,
};
