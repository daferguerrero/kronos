const formatDate = (value) => {
  if (!value) return "";

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) {
    return value.substring(0, 10);
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const normalizeText = (value, fallback = "") =>
  value === null || value === undefined ? fallback : String(value);

const buildScheduleExportData = (schedule) => {
  const competencies = (schedule?.competencies ?? []).map((competency) => ({
    ...competency,
    competencyCode: normalizeText(competency.competencyCode),
    competencyName: normalizeText(competency.competencyName, "Sin nombre"),
    competencyType: normalizeText(competency.competencyType),
    totalWeeks: competency.totalWeeks ?? 0,
    totalLearningActivities:
      competency.totalLearningActivities ??
      competency.learningActivities?.length ??
      0,
    totalEvidences: competency.totalEvidences ?? 0,
    learningActivities: (competency.learningActivities ?? []).map((activity) => ({
      ...activity,
      learningActivityCode: normalizeText(activity.learningActivityCode),
      learningActivityName: normalizeText(
        activity.learningActivityName,
        "Sin nombre",
      ),
      evidences: Array.isArray(activity.evidences)
        ? activity.evidences.map((evidence) => normalizeText(evidence)).join(", ")
        : "",
    })),
  }));

  const phases = (schedule?.phases ?? []).map((phase) => ({
    ...phase,
    phase: normalizeText(phase.phase, "Sin fase"),
    phaseStartDate: formatDate(phase.phaseStartDate),
    phaseEndDate: formatDate(phase.phaseEndDate),
    phaseDurationWeeks: phase.phaseDurationWeeks ?? 0,
    phaseType: normalizeText(phase.phaseType),
  }));

  return {
    startDate: formatDate(
      schedule?.scheduleStartDate ?? schedule?.programStartDate,
    ),
    endDate: formatDate(schedule?.scheduleEndDate ?? schedule?.programEndDate),
    programStartDate: formatDate(schedule?.programStartDate),
    programEndDate: formatDate(schedule?.programEndDate),
    inductionStartDate: formatDate(schedule?.startTrainingDate),
    inductionEndDate: formatDate(schedule?.inductionEndDate),
    lectiveStageEndDate: formatDate(schedule?.lectiveStageEndDate),
    productiveStageStartDate: formatDate(schedule?.productiveStageStartDate),
    productiveStageEndDate: formatDate(schedule?.productiveStageEndDate),
    scheduleDeadline: formatDate(schedule?.scheduleDeadline),
    totalCompetencies: schedule?.totalCompetencies ?? competencies.length,
    totalPhases: schedule?.totalPhases ?? phases.length,
    totalLearningActivities: schedule?.totalLearningActivities ?? 0,
    totalEvidences: schedule?.totalEvidences ?? 0,
    totalWeeks: schedule?.totalWeeks ?? 0,
    competencies,
    phases,
  };
};

export { buildScheduleExportData, formatDate, normalizeText };
