import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import Handlebars from "handlebars";
import puppeteer from "puppeteer";
import { PDFParse } from "pdf-parse";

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

const buildPdfTemplateData = (schedule) => {
  const competencies = (schedule?.competencies ?? []).map((competency) => ({
    ...competency,
    competencyCode: normalizeText(competency.competencyCode),
    competencyName: normalizeText(competency.competencyName, "Sin nombre"),
    competencyType: normalizeText(competency.competencyType),
    totalWeeks: competency.totalWeeks ?? 0,
    totalEvidences: competency.totalEvidences ?? 0,
    learningActivities: (competency.learningActivities ?? []).map((activity) => ({
      ...activity,
      learningActivityCode: normalizeText(activity.learningActivityCode),
      learningActivityName: normalizeText(activity.learningActivityName, "Sin nombre"),
      evidences: Array.isArray(activity.evidences)
        ? activity.evidences.join(", ")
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
    startDate: formatDate(schedule?.scheduleStartDate ?? schedule?.programStartDate),
    endDate: formatDate(schedule?.scheduleEndDate ?? schedule?.programEndDate),
    totalCompetencies: schedule?.totalCompetencies ?? competencies.length,
    totalPhases: schedule?.totalPhases ?? phases.length,
    totalLearningActivities: schedule?.totalLearningActivities ?? 0,
    totalEvidences: schedule?.totalEvidences ?? 0,
    totalWeeks: schedule?.totalWeeks ?? 0,
    competencies,
    phases,
  };
};

const buildGeneralHtml = async (schedule) => {
  const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
  const templatePath = path.resolve(
    currentDirectory,
    "../templates/general-template.hbs",
  );
  const source = await readFile(templatePath, "utf8");
  const template = Handlebars.compile(source);
  return template(buildPdfTemplateData(schedule));
};

const buildPdfFileName = () => "CronogramaGeneral.pdf";

const buildPhasePdfFileName = (phaseNumber) => {
  const number = Number(phaseNumber);
  if (!Number.isInteger(number) || number < 1) {
    throw new Error("El número de fase no es válido.");
  }

  return `CronogramaFase${number}.pdf`;
};

const normalizeCompetenciesForPdf = (competencies = []) =>
  competencies.map((competency) => ({
    ...competency,
    competencyCode: normalizeText(competency.competencyCode),
    competencyName: normalizeText(competency.competencyName, "Sin nombre"),
    competencyType: normalizeText(competency.competencyType),
    totalWeeks: competency.totalWeeks ?? 0,
    totalEvidences: competency.totalEvidences ?? 0,
    learningActivities: (competency.learningActivities ?? []).map((activity) => ({
      ...activity,
      learningActivityCode: normalizeText(activity.learningActivityCode),
      learningActivityName: normalizeText(activity.learningActivityName, "Sin nombre"),
      evidences: Array.isArray(activity.evidences)
        ? activity.evidences.join(", ")
        : "",
    })),
  }));

const getPhaseForPdf = (schedule, phaseNumber) => {
  const phases = Array.isArray(schedule?.phases) ? schedule.phases : [];
  const number = Number(phaseNumber);

  if (!Number.isInteger(number) || number < 1) {
    throw new Error("El número de fase no es válido.");
  }

  return phases[number - 1] ?? null;
};

const getPhaseCompetencies = (schedule, phase, phaseNumber) => {
  if (Array.isArray(phase?.competencies)) {
    return phase.competencies;
  }

  const competencies = Array.isArray(schedule?.competencies)
    ? schedule.competencies
    : [];

  const directlyAssigned = competencies.filter((competency) => {
    if (competency.phaseNumber !== undefined) {
      return Number(competency.phaseNumber) === Number(phaseNumber);
    }

    if (competency.phaseName && phase?.phase) {
      return competency.phaseName === phase.phase;
    }

    return false;
  });

  return directlyAssigned;
};

const buildPhasePdfTemplateData = (schedule, phaseNumber) => {
  const phase = getPhaseForPdf(schedule, phaseNumber);
  if (!phase) {
    throw new Error(`La fase ${phaseNumber} no existe.`);
  }

  const competencies = normalizeCompetenciesForPdf(
    getPhaseCompetencies(schedule, phase, phaseNumber),
  );

  return {
    fileTitle: `CronogramaFase${phaseNumber}.pdf`.replace(/\.pdf$/, ""),
    phaseName: normalizeText(phase.phase, `Fase ${phaseNumber}`),
    startDate: formatDate(
      phase.phaseStartDate ?? phase.startDate ?? phase.calculatedStartDate,
    ),
    endDate: formatDate(
      phase.phaseEndDate ?? phase.endDate ?? phase.calculatedEndDate,
    ),
    totalCompetencies: competencies.length,
    totalLearningActivities: competencies.reduce(
      (total, competency) =>
        total + (competency.totalLearningActivities ?? 0),
      0,
    ),
    totalEvidences: competencies.reduce(
      (total, competency) => total + (competency.totalEvidences ?? 0),
      0,
    ),
    totalWeeks: competencies.reduce(
      (total, competency) => total + (competency.totalWeeks ?? 0),
      0,
    ),
    competencies,
  };
};

const buildPhaseHtml = async (schedule, phaseNumber) => {
  const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
  const templatePath = path.resolve(
    currentDirectory,
    "../templates/phase-template.hbs",
  );
  const source = await readFile(templatePath, "utf8");
  const template = Handlebars.compile(source);
  return template(buildPhasePdfTemplateData(schedule, phaseNumber));
};

const validatePhaseMatchesGeneralSchedule = (schedule, phaseNumber) => {
  const generalData = buildPdfTemplateData(schedule);
  const phaseData = buildPhasePdfTemplateData(schedule, phaseNumber);
  const generalCompetencies = generalData.competencies;

  const phaseMatchesGeneral =
    generalCompetencies.length === 0 ||
    phaseData.competencies.length === 0 ||
    phaseData.competencies.every((phaseCompetency) =>
      generalCompetencies.some(
        (generalCompetency) =>
          generalCompetency.competencyCode ===
            phaseCompetency.competencyCode &&
          generalCompetency.competencyName ===
            phaseCompetency.competencyName &&
          generalCompetency.competencyType ===
            phaseCompetency.competencyType,
      ),
    );

  const phaseDatesMatchGeneral =
    generalData.phases.length === 0 ||
    !phaseData.startDate ||
    generalData.phases.some(
      (generalPhase, index) =>
        index === Number(phaseNumber) - 1 &&
        generalPhase.phaseStartDate === phaseData.startDate &&
        generalPhase.phaseEndDate === phaseData.endDate,
    );

  return phaseMatchesGeneral && phaseDatesMatchGeneral;
};

const validatePdfBuffer = async (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.subarray(0, 4).toString("ascii") !== "%PDF") {
    return false;
  }

  const tail = buffer.subarray(-1024).toString("latin1");
  if (!tail.includes("%%EOF")) {
    return false;
  }

  const parser = new PDFParse({ data: buffer });

  try {
    const info = await parser.getInfo();
    return Number(info.total) > 0;
  } catch {
    return false;
  } finally {
    await parser.destroy();
  }
};

const generateGeneralPdf = async (schedule) => {
  const html = await buildGeneralHtml(schedule);

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });

    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "12mm",
        right: "12mm",
        bottom: "12mm",
        left: "12mm",
      },
    });

    const buffer = Buffer.from(pdf);

    if (!(await validatePdfBuffer(buffer))) {
      throw new Error("El documento PDF generado no es válido.");
    }

    return buffer;
  } finally {
    await browser.close();
  }
};

const generatePhasePdf = async (schedule, phaseNumber) => {
  if (!validatePhaseMatchesGeneralSchedule(schedule, phaseNumber)) {
    throw new Error(
      `La información de la fase ${phaseNumber} no coincide con el cronograma general.`,
    );
  }

  const html = await buildPhaseHtml(schedule, phaseNumber);

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });

    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "12mm",
        right: "12mm",
        bottom: "12mm",
        left: "12mm",
      },
    });

    const buffer = Buffer.from(pdf);

    if (!(await validatePdfBuffer(buffer))) {
      throw new Error("El documento PDF generado no es válido.");
    }

    return buffer;
  } finally {
    await browser.close();
  }
};

const generateAllPhasePdfs = async (schedule) => {
  const phases = Array.isArray(schedule?.phases) ? schedule.phases : [];
  if (phases.length !== 4) {
    throw new Error("El cronograma debe contener exactamente cuatro fases.");
  }

  const files = [];

  for (let phaseNumber = 1; phaseNumber <= 4; phaseNumber += 1) {
    files.push({
      fileName: buildPhasePdfFileName(phaseNumber),
      buffer: await generatePhasePdf(schedule, phaseNumber),
    });
  }

  return files;
};

export default {
  buildPdfTemplateData,
  buildGeneralHtml,
  buildPdfFileName,
  buildPhasePdfFileName,
  buildPhasePdfTemplateData,
  buildPhaseHtml,
  validatePhaseMatchesGeneralSchedule,
  validatePdfBuffer,
  generateGeneralPdf,
  generatePhasePdf,
  generateAllPhasePdfs,
};
