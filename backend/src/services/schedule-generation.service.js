import generalScheduleService from "./general-schedule.service.js";
import phaseScheduleService from "./phase-schedule.service.js";
import planningParser from "./planning-parser.service.js";
import programSchedulerService from "./program-scheduler.service.js";
import academicStageService from "./academic-stage.service.js";
import scheduleConfigService from "./schedule-config.service.js";
import scheduleConfigValidator from "./schedule-config-validator.service.js";

export class ScheduleGenerationInputError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "ScheduleGenerationInputError";
  }
}

const parseDate = (value, fieldName) => {
  if (typeof value !== "string") {
    throw new ScheduleGenerationInputError(
      `${fieldName} debe tener formato YYYY-MM-DD.`,
    );
  }

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    throw new ScheduleGenerationInputError(
      `${fieldName} debe tener formato YYYY-MM-DD.`,
    );
  }

  const [, yearValue, monthValue, dayValue] = match;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new ScheduleGenerationInputError(`${fieldName} no es una fecha válida.`);
  }

  return date;
};

const advanceOneDay = (date) => {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + 1);
  return nextDate;
};

const addCalendarDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const calculateProgramEndDate = (programStartDate) => {
  const targetMonth = programStartDate.getMonth() + 27;
  const targetYear =
    programStartDate.getFullYear() + Math.floor(targetMonth / 12);
  const month = targetMonth % 12;
  const lastDayOfTargetMonth = new Date(targetYear, month + 1, 0).getDate();
  const endDate = new Date(
    targetYear,
    month,
    Math.min(programStartDate.getDate(), lastDayOfTargetMonth),
  );

  endDate.setDate(endDate.getDate() - 1);
  return endDate;
};

const getInductionPhase = (startDate) => {
  const endDate = addCalendarDays(startDate, 13);
  const phase = phaseScheduleService.buildPhaseSchedule({
    phase: "INDUCCIÓN (FASE 0)",
  });

  return {
    ...phase,
    phaseType: "INDUCTION",
    totalWeeks: 2,
    phaseStartDate: new Date(startDate),
    phaseEndDate: endDate,
    phaseDurationDays: 14,
    phaseDurationWeeks: 2,
    scheduleAdjusted: false,
    unplannedLearningActivities: 0,
    sourceRecordCount: 0,
    summary: {
      ...phase.summary,
      totalWeeks: 2,
      phaseDurationDays: 14,
      phaseDurationWeeks: 2,
    },
  };
};

const allocateActivityWeeks = (competencies, factor) => {
  const allocations = new Map();

  for (const type of ["TECHNICAL", "TRANSVERSAL"]) {
    const activities = competencies
      .filter((competency) => competency.competencyType === type)
      .flatMap((competency) => competency.learningActivities);
    const totalExtraWeeks = activities.reduce(
      (total, activity) =>
        total + Math.max(0, activity.estimatedWeeks - 1),
      0,
    );
    const targetExtraWeeks = Math.floor(totalExtraWeeks * factor);
    const scaledExtraWeeks = activities.map((activity, index) => {
      const extraWeeks = Math.max(0, activity.estimatedWeeks - 1);
      const scaledWeeks = extraWeeks * factor;

      return {
        activity,
        index,
        weeks: Math.floor(scaledWeeks),
        fractionalWeek: scaledWeeks - Math.floor(scaledWeeks),
      };
    });
    let remainingWeeks =
      targetExtraWeeks -
      scaledExtraWeeks.reduce((total, activity) => total + activity.weeks, 0);

    for (const activity of [...scaledExtraWeeks].sort(
      (first, second) =>
        second.fractionalWeek - first.fractionalWeek ||
        first.index - second.index,
    )) {
      if (remainingWeeks === 0) break;
      if (activity.weeks < activity.activity.estimatedWeeks - 1) {
        activity.weeks++;
        remainingWeeks--;
      }
    }

    for (const { activity, weeks } of scaledExtraWeeks) {
      allocations.set(
        activity,
        activity.estimatedWeeks > 0 ? weeks + 1 : activity.estimatedWeeks,
      );
    }
  }

  return competencies.map((competency) => ({
    ...competency,
    learningActivities: competency.learningActivities.map((activity) => ({
      ...activity,
      scheduledWeeks: allocations.get(activity) ?? activity.estimatedWeeks,
    })),
  }));
};

const allocatePlanningWeeks = (phaseDetails, factor) =>
  phaseDetails.map((phase) => ({
    ...phase,
    competencies: allocateActivityWeeks(phase.competencies, factor),
  }));

const schedulePhases = (phaseDetails, startTrainingDate, config) => {
  const phases = [];
  let phaseStartDate = startTrainingDate;

  for (const phaseInput of phaseDetails) {
    const competencyGroups = programSchedulerService.groupCompetenciesByType(
      phaseInput.competencies,
    );
    const scheduledGroups = [
      programSchedulerService.schedule(
        competencyGroups.technical,
        phaseStartDate,
        config,
      ),
      programSchedulerService.schedule(
        competencyGroups.transversal,
        phaseStartDate,
        config,
      ),
    ];
    const scheduledCompetencies = scheduledGroups
      .flatMap(({ competencies }) => competencies)
      .sort((first, second) => {
        if (!first.startDate) return second.startDate ? 1 : 0;
        if (!second.startDate) return -1;
        return first.startDate - second.startDate;
      });
    const phase = phaseScheduleService.buildPhaseSchedule({
      phase: phaseInput.name,
      competencies: scheduledCompetencies,
    });

    phases.push({
      ...phase,
      scheduleAdjusted: scheduledGroups.some(
        (scheduled) => scheduled.scheduleAdjusted,
      ),
      unplannedLearningActivities: scheduledGroups.reduce(
        (total, scheduled) =>
          total + scheduled.unplannedLearningActivities,
        0,
      ),
      sourceRecordCount: phaseInput.totalRecords,
    });

    if (phase.phaseEndDate) {
      phaseStartDate = advanceOneDay(phase.phaseEndDate);
    }
  }

  return phases;
};

const fitsDeadline = (phases, deadline) =>
  phases.every(
    (phase) =>
      phase.unplannedLearningActivities === 0 &&
      phase.phaseEndDate &&
      phase.phaseEndDate <= deadline,
  );

const fitScheduleToDeadline = (phaseDetails, startTrainingDate, config) => {
  const withoutDeadline = { ...config, scheduleDeadline: undefined };
  let lowerFactor = 0;
  let upperFactor = 1;
  const minimumPhases = schedulePhases(
    allocatePlanningWeeks(phaseDetails, lowerFactor),
    startTrainingDate,
    withoutDeadline,
  );

  if (!fitsDeadline(minimumPhases, config.scheduleDeadline)) {
    throw new ScheduleGenerationInputError(
      "No es posible programar todas las actividades antes de la fecha límite, incluso asignando una semana a cada actividad.",
    );
  }

  for (let attempt = 0; attempt < 32; attempt++) {
    const factor = (lowerFactor + upperFactor) / 2;
    const candidatePhases = schedulePhases(
      allocatePlanningWeeks(phaseDetails, factor),
      startTrainingDate,
      withoutDeadline,
    );

    if (fitsDeadline(candidatePhases, config.scheduleDeadline)) {
      lowerFactor = factor;
    } else {
      upperFactor = factor;
    }
  }

  return schedulePhases(
    allocatePlanningWeeks(phaseDetails, lowerFactor),
    startTrainingDate,
    config,
  );
};

const generate = async ({ filePath, config: configInput }) => {
  const configErrors = scheduleConfigValidator.validate(configInput, {
    requireEndProgramDate: false,
  });
  if (configErrors.length > 0) {
    throw new ScheduleGenerationInputError(configErrors.join(" "));
  }

  const programStartDate = parseDate(
    configInput.startProgramDate,
    "La fecha de inicio del programa",
  );
  const startTrainingDate = parseDate(
    configInput.startTrainingDate,
    "La fecha de inicio de inducción",
  );
  const programEndDate = calculateProgramEndDate(programStartDate);

  if (configInput.endProgramDate) {
    const providedEndDate = parseDate(
      configInput.endProgramDate,
      "La fecha final del programa",
    );

    if (providedEndDate.getTime() !== programEndDate.getTime()) {
      throw new ScheduleGenerationInputError(
        "La fecha final del programa se calcula automáticamente a 27 meses del inicio del programa.",
      );
    }
  }

  const normalizedConfigInput = {
    ...configInput,
    endProgramDate: programEndDate,
  };
  const normalizedConfigErrors =
    scheduleConfigValidator.validate(normalizedConfigInput);
  if (normalizedConfigErrors.length > 0) {
    throw new ScheduleGenerationInputError(normalizedConfigErrors.join(" "));
  }

  let planning;
  try {
    planning = await planningParser.parse(filePath);
  } catch (cause) {
    throw new ScheduleGenerationInputError(
      "No fue posible leer el archivo de Planeación Pedagógica.",
      { cause },
    );
  }

  if (
    planning.phaseDetails.length !== 4 ||
    planning.phaseDetails.some(
      (phase) => phase.totalRecords === 0 || phase.competencies.length === 0,
    )
  ) {
    throw new ScheduleGenerationInputError(
      "El archivo debe contener las cuatro fases con competencias y actividades.",
    );
  }

  const config = scheduleConfigService.create(normalizedConfigInput);
  const academicStages = academicStageService.calculate({
    endProgramDate: programEndDate,
  });
  const planningStartDate = addCalendarDays(startTrainingDate, 14);
  let phases = schedulePhases(
    planning.phaseDetails,
    planningStartDate,
    config,
  );

  if (
    phases.some((phase) => phase.unplannedLearningActivities > 0) ||
    !fitsDeadline(phases, config.scheduleDeadline)
  ) {
    phases = fitScheduleToDeadline(
      planning.phaseDetails,
      planningStartDate,
      config,
    );
  }

  const competencies = phases.flatMap((phase) => phase.competencies);
  const scheduledPhases = [getInductionPhase(startTrainingDate), ...phases];
  const generalSchedule = generalScheduleService.buildGeneralSchedule({
    programStartDate,
    programEndDate,
    competencies,
    phases: scheduledPhases,
  });

  return {
    ...generalSchedule,
    ficha: config.ficha,
    startTrainingDate,
    inductionEndDate: scheduledPhases[0].phaseEndDate,
    lectiveStageEndDate: academicStages.lectiveStageEndDate,
    productiveStageStartDate: academicStages.productiveStageStartDate,
    productiveStageEndDate: academicStages.productiveStageEndDate,
    weekStartDay: config.weekStartDay,
    scheduleDeadline: config.scheduleDeadline,
    scheduleAdjusted: phases.some((phase) => phase.scheduleAdjusted),
    unplannedLearningActivities: phases.reduce(
      (total, phase) => total + phase.unplannedLearningActivities,
      0,
    ),
  };
};

export default {
  generate,
};
