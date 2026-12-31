import archiver from "archiver";

import excelScheduleService from "./excel-schedule.service.js";
import pdfGeneratorService from "./pdf-generator.service.js";
import htmlGeneratorService from "./html-generator.service.js";
import {
  getNumberedPhases,
  getPhaseByNumber,
  hasValidPhaseStructure,
} from "../utils/schedule-phases.js";

const normalizeFileNamePart = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }

  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

const buildZipFileName = (schedule) =>
  `Cronogramas-${normalizeFileNamePart(
    schedule?.fichaCode ??
      schedule?.ficha ??
      schedule?.programCode ??
      schedule?.programName,
  ) || "Programa"}.zip`;

const generateGeneralExcelBuffer = async (schedule) => {
  const definition = excelScheduleService.buildWorkbookDefinition(schedule);
  if (!excelScheduleService.validateWorkbookDefinition(definition)) {
    throw new Error("No fue posible validar el cronograma general para Excel.");
  }

  const workbook = excelScheduleService.generateExcelWorkbook(definition);
  return excelScheduleService.generateExcelBuffer(workbook);
};

const generatePhaseExcelBuffer = async (schedule, phaseNumber) => {
  const phase = getPhaseByNumber(schedule, phaseNumber);
  if (!phase) {
    throw new Error(`La fase ${phaseNumber} no existe.`);
  }

  const phaseSchedule = {
    ...schedule,
    workbookName: `Cronograma Fase ${phaseNumber}`,
    competencies: phase.competencies ?? [],
    phases: [phase],
  };

  const definition =
    excelScheduleService.buildWorkbookDefinition(phaseSchedule);

  if (!excelScheduleService.validateWorkbookDefinition(definition)) {
    throw new Error(`No fue posible validar el Excel de la fase ${phaseNumber}.`);
  }

  const workbook = excelScheduleService.generateExcelWorkbook(definition);
  return excelScheduleService.generateExcelBuffer(workbook);
};

const collectPackageFiles = async (schedule) => {
  if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
    throw new Error("El cronograma es obligatorio.");
  }

  if (!hasValidPhaseStructure(schedule)) {
    throw new Error(
      "El cronograma debe contener cuatro fases académicas y como máximo una Fase 0.",
    );
  }

  const pdfPackage = await pdfGeneratorService.generatePdfPackage(schedule);
  const phasePdfs = new Map(
    pdfPackage.phases.map((phase) => [phase.phaseNumber, phase.buffer]),
  );
  const files = [
    {
      fileName: "CronogramaGeneral.xlsx",
      buffer: await generateGeneralExcelBuffer(schedule),
    },
    {
      fileName: "CronogramaGeneral.pdf",
      buffer: pdfPackage.general,
    },
    {
      fileName: htmlGeneratorService.buildHtmlFileName(),
      buffer: await htmlGeneratorService.generateGeneralHtml(schedule),
    },
  ];

  for (const { number: phaseNumber } of getNumberedPhases(schedule)) {
    files.push(
      {
        fileName: `CronogramaFase${phaseNumber}.xlsx`,
        buffer: await generatePhaseExcelBuffer(schedule, phaseNumber),
      },
      {
        fileName: `CronogramaFase${phaseNumber}.pdf`,
        buffer: phasePdfs.get(phaseNumber),
      },
    );
  }

  return files;
};

const generateZipBuffer = async (schedule) => {
  const files = await collectPackageFiles(schedule);

  return new Promise((resolve, reject) => {
    const archive = archiver("zip", { zlib: { level: 9 } });
    const chunks = [];

    archive.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    archive.on("warning", (error) => {
      if (error.code !== "ENOENT") {
        reject(error);
      }
    });
    archive.on("error", reject);
    archive.on("end", () => resolve(Buffer.concat(chunks)));

    for (const file of files) {
      archive.append(file.buffer, { name: file.fileName });
    }

    archive.finalize();
  });
};

export default {
  buildZipFileName,
  collectPackageFiles,
  generateZipBuffer,
};
