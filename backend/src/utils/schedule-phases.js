const isInductionPhase = (phase) => phase?.phaseType === "INDUCTION";

const getNumberedPhases = (schedule) => {
  const phases = Array.isArray(schedule?.phases) ? schedule.phases : [];
  const inductionPhase = phases.find(isInductionPhase);
  const learningPhases = phases.filter((phase) => !isInductionPhase(phase));

  return [
    ...(inductionPhase ? [{ number: 0, phase: inductionPhase }] : []),
    ...learningPhases.map((phase, index) => ({
      number: index + 1,
      phase,
    })),
  ];
};

const getPhaseByNumber = (schedule, phaseNumber) =>
  getNumberedPhases(schedule).find(({ number }) => number === phaseNumber)
    ?.phase ?? null;

const hasValidPhaseStructure = (schedule) => {
  const phases = Array.isArray(schedule?.phases) ? schedule.phases : [];
  const inductions = phases.filter(isInductionPhase);
  const learningPhases = phases.filter((phase) => !isInductionPhase(phase));

  return (
    learningPhases.length === 4 &&
    inductions.length <= 1 &&
    (inductions.length === 0 || isInductionPhase(phases[0]))
  );
};

export {
  getNumberedPhases,
  getPhaseByNumber,
  hasValidPhaseStructure,
  isInductionPhase,
};
