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

export default {
  buildPdfTemplateData,
  buildGeneralHtml,
  buildPdfFileName,
  validatePdfBuffer,
  generateGeneralPdf,
};
