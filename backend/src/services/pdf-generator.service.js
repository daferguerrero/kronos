import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import Handlebars from "handlebars";
import puppeteer from "puppeteer";
import { PDFParse } from "pdf-parse";
import {
  buildScheduleExportData,
  formatDate,
  normalizeText,
} from "./schedule-export-data.service.js";
import {
  getNumberedPhases,
  getPhaseByNumber,
  hasValidPhaseStructure,
} from "../utils/schedule-phases.js";

const buildPdfTemplateData = buildScheduleExportData;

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
  if (!Number.isInteger(number) || number < 0) {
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
  const number = Number(phaseNumber);

  if (!Number.isInteger(number) || number < 0) {
    throw new Error("El número de fase no es válido.");
  }

  return getPhaseByNumber(schedule, number);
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
    totalCompetencies: phase.totalCompetencies ?? competencies.length,
    totalLearningActivities:
      phase.totalLearningActivities ??
      competencies.reduce(
        (total, competency) =>
          total + (competency.totalLearningActivities ?? 0),
        0,
      ),
    totalEvidences:
      phase.totalEvidences ??
      competencies.reduce(
        (total, competency) => total + (competency.totalEvidences ?? 0),
        0,
      ),
    totalWeeks:
      phase.totalWeeks ??
      competencies.reduce(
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
        generalPhase.phase === phaseData.phaseName &&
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

const launchPdfBrowser = () =>
  puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

const withPdfBrowser = async (operation) => {
  const browser = await launchPdfBrowser();

  try {
    return await operation(browser);
  } finally {
    await browser.close();
  }
};

const renderPdf = async (html, browser) => {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });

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
    await page.close();
  }
};

const generateGeneralPdf = async (schedule) => {
  const html = await buildGeneralHtml(schedule);
  return withPdfBrowser((browser) => renderPdf(html, browser));
};

const generatePhasePdf = async (schedule, phaseNumber) => {
  if (!validatePhaseMatchesGeneralSchedule(schedule, phaseNumber)) {
    throw new Error(
      `La información de la fase ${phaseNumber} no coincide con el cronograma general.`,
    );
  }

  const html = await buildPhaseHtml(schedule, phaseNumber);
  return withPdfBrowser((browser) => renderPdf(html, browser));
};

const buildNumberedPhaseHtml = async (schedule) => {
  if (!hasValidPhaseStructure(schedule)) {
    throw new Error(
      "El cronograma debe contener cuatro fases académicas y como máximo una Fase 0.",
    );
  }

  return Promise.all(
    getNumberedPhases(schedule).map(async ({ number, phase }) => ({
      number,
      phase,
      html: await buildPhaseHtml(schedule, number),
    })),
  );
};

const generateAllPhasePdfs = async (schedule) => {
  const phases = await buildNumberedPhaseHtml(schedule);
  return withPdfBrowser(async (browser) => {
    const files = [];
    for (const { number, html } of phases) {
      files.push({
        fileName: buildPhasePdfFileName(number),
        buffer: await renderPdf(html, browser),
      });
    }
    return files;
  });
};

const generatePdfPackage = async (schedule) => {
  const generalHtml = await buildGeneralHtml(schedule);
  const phases = await buildNumberedPhaseHtml(schedule);

  return withPdfBrowser(async (browser) => {
    const general = await renderPdf(generalHtml, browser);
    const phaseFiles = [];

    for (const { number, html } of phases) {
      phaseFiles.push({
        phaseNumber: number,
        fileName: buildPhasePdfFileName(number),
        buffer: await renderPdf(html, browser),
      });
    }

    return {
      general,
      phases: phaseFiles,
    };
  });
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
  generatePdfPackage,
};
