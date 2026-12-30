import assert from "node:assert/strict";
import { describe, it } from "node:test";

import puppeteer from "puppeteer";

import excelScheduleService from "../src/services/excel-schedule.service.js";
import htmlGeneratorService from "../src/services/html-generator.service.js";
import pdfGeneratorService from "../src/services/pdf-generator.service.js";
import { buildScheduleExportData } from "../src/services/schedule-export-data.service.js";

const sampleSchedule = {
  programStartDate: "2026-02-02",
  programEndDate: "2026-05-30",
  totalCompetencies: 1,
  totalPhases: 4,
  totalLearningActivities: 2,
  totalEvidences: 3,
  totalWeeks: 12,
  competencies: [
    {
      competencyCode: "220501092",
      competencyName: "Analizar requisitos",
      competencyType: "TECHNICAL",
      totalWeeks: 4,
      totalLearningActivities: 2,
      totalEvidences: 3,
      learningActivities: [
        {
          learningActivityCode: "AA1",
          learningActivityName: "Identificar requisitos",
          evidences: ["EV1", "EV2"],
        },
        {
          learningActivityCode: "AA2",
          learningActivityName: "Documentar requisitos",
          evidences: ["EV3"],
        },
      ],
    },
  ],
  phases: [
    {
      phase: "ANÁLISIS",
      phaseStartDate: "2026-02-02",
      phaseEndDate: "2026-03-01",
      phaseDurationWeeks: 4,
      phaseType: "TECHNICAL",
    },
    {
      phase: "DISEÑO",
      phaseStartDate: "2026-03-02",
      phaseEndDate: "2026-03-29",
      phaseDurationWeeks: 4,
      phaseType: "MIXED",
    },
    {
      phase: "DESARROLLO",
      phaseStartDate: "2026-03-30",
      phaseEndDate: "2026-04-26",
      phaseDurationWeeks: 4,
      phaseType: "TECHNICAL",
    },
    {
      phase: "EVALUACIÓN",
      phaseStartDate: "2026-04-27",
      phaseEndDate: "2026-05-30",
      phaseDurationWeeks: 5,
      phaseType: "TRANSVERSAL",
    },
  ],
};

describe("HtmlGeneratorService", () => {
  it("genera el archivo con el nombre esperado", () => {
    assert.equal(htmlGeneratorService.buildHtmlFileName(), "CronogramaGeneral.html");
  });

  it("incluye fases, competencias, actividades, evidencias y fechas", async () => {
    const html = await htmlGeneratorService.buildGeneralHtml(sampleSchedule);

    for (const phase of sampleSchedule.phases) {
      assert.ok(html.includes(phase.phase));
      assert.ok(html.includes(phase.phaseStartDate));
      assert.ok(html.includes(phase.phaseEndDate));
    }

    assert.ok(html.includes("220501092"));
    assert.ok(html.includes("Analizar requisitos"));
    assert.ok(html.includes("Identificar requisitos"));
    assert.ok(html.includes("Documentar requisitos"));
    assert.ok(html.includes("EV1, EV2"));
    assert.ok(html.includes("EV3"));
  });

  it("mantiene los mismos datos normalizados del cronograma PDF y Excel", async () => {
    const exportData = buildScheduleExportData(sampleSchedule);
    const pdfData = pdfGeneratorService.buildPdfTemplateData(sampleSchedule);
    const excelDefinition =
      excelScheduleService.buildWorkbookDefinition(sampleSchedule);
    const summaryRows = excelDefinition.sheets.find(
      (sheet) => sheet.name === "Resumen",
    ).rows;

    assert.deepEqual(exportData, pdfData);
    assert.equal(exportData.startDate, "2026-02-02");
    assert.equal(exportData.endDate, "2026-05-30");
    assert.deepEqual(
      summaryRows.map(({ value }) => value),
      [
        exportData.totalCompetencies,
        exportData.totalLearningActivities,
        exportData.totalEvidences,
        exportData.totalWeeks,
      ],
    );
  });

  it("genera HTML seguro, autocontenido y apto para insertar en Moodle", async () => {
    const html = await htmlGeneratorService.buildGeneralHtml({
      competencies: [
        {
          competencyName: "<script>alert(1)</script>",
          learningActivities: [],
        },
      ],
      phases: [],
    });

    assert.match(html, /<!doctype html>/i);
    assert.match(html, /<html lang="es">/);
    assert.match(html, /<meta charset="utf-8">/);
    assert.match(html, /<style>/);
    assert.doesNotMatch(html, /<script\b/i);
    assert.doesNotMatch(html, /<link\b/i);
    assert.doesNotMatch(html, /\b(src|href)=["']https?:/i);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(html, /<table class="data"/);
  });

  it("se renderiza correctamente en Chromium", async () => {
    const html = await htmlGeneratorService.buildGeneralHtml(sampleSchedule);
    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "networkidle0" });

      const rendered = await page.evaluate(() => ({
        title: document.title,
        phaseRows: document.querySelectorAll(".data tbody tr").length,
        competencyHeadings: document.querySelectorAll("section h3").length,
        hasInlineStyles: Boolean(document.querySelector("style")),
        bodyWidth: document.body.scrollWidth,
      }));

      assert.equal(rendered.title, "Cronograma General");
      assert.equal(rendered.phaseRows, 4);
      assert.equal(rendered.competencyHeadings, 1);
      assert.equal(rendered.hasInlineStyles, true);
      assert.ok(rendered.bodyWidth > 0);
    } finally {
      await browser.close();
    }
  });

  it("devuelve el documento en UTF-8", async () => {
    const buffer =
      await htmlGeneratorService.generateGeneralHtml(sampleSchedule);

    assert.ok(Buffer.isBuffer(buffer));
    assert.ok(buffer.toString("utf8").includes("ANÁLISIS"));
  });
});
