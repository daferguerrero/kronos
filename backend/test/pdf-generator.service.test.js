import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PDFParse } from "pdf-parse";

import pdfGeneratorService from "../src/services/pdf-generator.service.js";

describe("PdfGeneratorService", () => {
  it("construye los datos de la plantilla general", () => {
    const data = pdfGeneratorService.buildPdfTemplateData({
      competencies: [
        {
          competencyCode: "220501046",
          competencyName: "Analizar requisitos",
          competencyType: "TECHNICAL",
          totalWeeks: 4,
          totalEvidences: 2,
          learningActivities: [
            {
              learningActivityCode: "AA1",
              learningActivityName: "Identificar requisitos",
              evidences: ["EV1", "EV2"],
            },
          ],
        },
      ],
      phases: [
        {
          phase: "Fase 1",
          phaseStartDate: "2026-02-02",
          phaseEndDate: "2026-03-01",
          phaseDurationWeeks: 4,
          phaseType: "TECHNICAL",
        },
      ],
      totalCompetencies: 1,
      totalPhases: 1,
      totalLearningActivities: 1,
      totalEvidences: 2,
      totalWeeks: 4,
    });

    assert.equal(data.competencies[0].learningActivities[0].evidences, "EV1, EV2");
    assert.equal(data.phases[0].phaseStartDate, "2026-02-02");
  });

  it("genera el nombre exacto CronogramaGeneral.pdf", () => {
    assert.equal(
      pdfGeneratorService.buildPdfFileName(),
      "CronogramaGeneral.pdf",
    );
  });

  it("incluye todas las fases y sus fechas en el formato HTML", async () => {
    const html = await pdfGeneratorService.buildGeneralHtml({
      competencies: [
        {
          competencyCode: "220501046",
          competencyName: "Analizar requisitos",
          competencyType: "TECHNICAL",
          learningActivities: [
            {
              learningActivityCode: "AA1",
              learningActivityName: "Identificar requisitos",
              evidences: ["EV1"],
            },
          ],
        },
      ],
      phases: [
        { phase: "Fase 1", phaseStartDate: "2026-01-05", phaseEndDate: "2026-02-01", phaseDurationWeeks: 4, phaseType: "TECHNICAL" },
        { phase: "Fase 2", phaseStartDate: "2026-02-02", phaseEndDate: "2026-03-01", phaseDurationWeeks: 4, phaseType: "MIXED" },
        { phase: "Fase 3", phaseStartDate: "2026-03-02", phaseEndDate: "2026-04-01", phaseDurationWeeks: 4, phaseType: "TRANSVERSAL" },
        { phase: "Fase 4", phaseStartDate: "2026-04-02", phaseEndDate: "2026-05-01", phaseDurationWeeks: 4, phaseType: "TECHNICAL" },
      ],
    });

    assert.match(html, /Fase 1/);
    assert.match(html, /Fase 2/);
    assert.match(html, /Fase 3/);
    assert.match(html, /Fase 4/);
    assert.match(html, /Analizar requisitos/);
    assert.match(html, /EV1/);
    assert.match(html, /body \{ font-family: Arial/);
  });

  it("genera un PDF válido", async () => {
    const buffer = await pdfGeneratorService.generateGeneralPdf({
      competencies: [],
      phases: [],
      totalCompetencies: 0,
      totalLearningActivities: 0,
      totalEvidences: 0,
      totalWeeks: 0,
    });

    assert.equal(buffer.subarray(0, 4).toString("ascii"), "%PDF");
  });

  it("valida la estructura compatible con lectores PDF", async () => {
    const buffer = await pdfGeneratorService.generateGeneralPdf({
      competencies: [],
      phases: [],
      totalCompetencies: 0,
      totalLearningActivities: 0,
      totalEvidences: 0,
      totalWeeks: 0,
    });

    assert.equal(await pdfGeneratorService.validatePdfBuffer(buffer), true);
    assert.equal(await pdfGeneratorService.validatePdfBuffer(Buffer.from("not-a-pdf")), false);
  });

  it("genera los nombres exactos de las cuatro fases", () => {
    assert.equal(pdfGeneratorService.buildPhasePdfFileName(1), "CronogramaFase1.pdf");
    assert.equal(pdfGeneratorService.buildPhasePdfFileName(2), "CronogramaFase2.pdf");
    assert.equal(pdfGeneratorService.buildPhasePdfFileName(3), "CronogramaFase3.pdf");
    assert.equal(pdfGeneratorService.buildPhasePdfFileName(4), "CronogramaFase4.pdf");
  });

  it("incluye únicamente las competencias asignadas a la fase", () => {
    const data = pdfGeneratorService.buildPhasePdfTemplateData({
      phases: [
        { phase: "ANÁLISIS" },
        { phase: "DISEÑO" },
      ],
      competencies: [
        {
          competencyCode: "C1",
          competencyName: "Competencia uno",
          phaseNumber: 1,
          learningActivities: [],
        },
        {
          competencyCode: "C2",
          competencyName: "Competencia dos",
          phaseNumber: 2,
          learningActivities: [],
        },
      ],
    }, 1);

    assert.equal(data.competencies.length, 1);
    assert.equal(data.competencies[0].competencyCode, "C1");
  });

  it("no mezcla competencias entre fases en el contenido generado", async () => {
    const schedule = {
      phases: [
        {
          phase: "ANÁLISIS",
          phaseStartDate: "2026-02-02",
          phaseEndDate: "2026-03-01",
          competencies: [
            {
              competencyCode: "C1",
              competencyName: "Competencia de análisis",
              totalEvidences: 1,
              learningActivities: [
                {
                  learningActivityCode: "AA1",
                  learningActivityName: "Actividad de análisis",
                  evidences: ["EV1"],
                },
              ],
            },
          ],
        },
        {
          phase: "DISEÑO",
          phaseStartDate: "2026-03-02",
          phaseEndDate: "2026-04-01",
          competencies: [
            {
              competencyCode: "C2",
              competencyName: "Competencia de diseño",
              totalEvidences: 1,
              learningActivities: [
                {
                  learningActivityCode: "AA2",
                  learningActivityName: "Actividad de diseño",
                  evidences: ["EV2"],
                },
              ],
            },
          ],
        },
      ],
    };

    const phaseOneHtml = await pdfGeneratorService.buildPhaseHtml(schedule, 1);
    const phaseTwoHtml = await pdfGeneratorService.buildPhaseHtml(schedule, 2);

    assert.match(phaseOneHtml, /C1/);
    assert.match(phaseOneHtml, /Competencia de análisis/);
    assert.doesNotMatch(phaseOneHtml, /C2|Competencia de diseño|EV2/);

    assert.match(phaseTwoHtml, /C2/);
    assert.match(phaseTwoHtml, /Competencia de diseño/);
    assert.doesNotMatch(phaseTwoHtml, /C1|Competencia de análisis|EV1/);
  });

  it("mantiene consistencia con la información del cronograma general", () => {
    const schedule = {
      competencies: [
        {
          competencyCode: "C1",
          competencyName: "Competencia de análisis",
          competencyType: "TECHNICAL",
          learningActivities: [
            {
              learningActivityCode: "AA1",
              learningActivityName: "Actividad de análisis",
              evidences: ["EV1"],
            },
          ],
        },
      ],
      phases: [
        {
          phase: "ANÁLISIS",
          phaseStartDate: "2026-02-02",
          phaseEndDate: "2026-03-01",
          competencies: [
            {
              competencyCode: "C1",
              competencyName: "Competencia de análisis",
              competencyType: "TECHNICAL",
              learningActivities: [
                {
                  learningActivityCode: "AA1",
                  learningActivityName: "Actividad de análisis",
                  evidences: ["EV1"],
                },
              ],
            },
          ],
        },
      ],
    };

    const generalData = pdfGeneratorService.buildPdfTemplateData(schedule);
    const phaseData = pdfGeneratorService.buildPhasePdfTemplateData(schedule, 1);

    assert.equal(
      pdfGeneratorService.validatePhaseMatchesGeneralSchedule(schedule, 1),
      true,
    );
    assert.equal(
      generalData.phases[0].phaseStartDate,
      phaseData.startDate,
    );
    assert.equal(
      generalData.phases[0].phaseEndDate,
      phaseData.endDate,
    );
    assert.equal(
      generalData.competencies[0].competencyCode,
      phaseData.competencies[0].competencyCode,
    );
  });

  it("mantiene una presentación profesional y legible", async () => {
    const html = await pdfGeneratorService.buildPhaseHtml({
      phases: [
        {
          phase: "ANÁLISIS",
          phaseStartDate: "2026-02-02",
          phaseEndDate: "2026-03-01",
          competencies: [
            {
              competencyCode: "C1",
              competencyName: "Competencia de análisis",
              competencyType: "TECHNICAL",
              totalWeeks: 4,
              totalEvidences: 1,
              learningActivities: [
                {
                  learningActivityCode: "AA1",
                  learningActivityName: "Identificar requisitos",
                  evidences: ["EV1"],
                },
              ],
            },
          ],
        },
      ],
    }, 1);

    assert.match(html, /font-family: Arial/);
    assert.match(html, /border-bottom: 3px solid/);
    assert.match(html, /grid-template-columns/);
    assert.match(html, /break-inside: avoid/);
    assert.match(html, /@media print/);
    assert.match(html, /CronogramaFase1/);
    assert.match(html, /Resumen de la fase/);
  });

  it("genera un PDF válido para una fase", async () => {
    const buffer = await pdfGeneratorService.generatePhasePdf({
      phases: [
        {
          phase: "ANÁLISIS",
          phaseStartDate: "2026-02-02",
          phaseEndDate: "2026-03-01",
          competencies: [],
        },
      ],
    }, 1);

    assert.equal(buffer.subarray(0, 4).toString("ascii"), "%PDF");
  });

  it("incluye fechas, competencias y evidencias dentro del contenido del PDF", async () => {
    const buffer = await pdfGeneratorService.generateGeneralPdf({
      programStartDate: "2026-02-02",
      programEndDate: "2026-05-30",
      competencies: [
        {
          competencyCode: "220501046",
          competencyName: "Analizar requisitos",
          competencyType: "TECHNICAL",
          totalWeeks: 4,
          totalEvidences: 2,
          learningActivities: [
            {
              learningActivityCode: "AA1",
              learningActivityName: "Identificar requisitos",
              evidences: ["EV1", "EV2"],
            },
          ],
        },
      ],
      phases: [
        {
          phase: "Fase 1",
          phaseStartDate: "2026-02-02",
          phaseEndDate: "2026-03-01",
          phaseDurationWeeks: 4,
          phaseType: "TECHNICAL",
        },
      ],
      totalCompetencies: 1,
      totalLearningActivities: 1,
      totalEvidences: 2,
      totalWeeks: 4,
    });

    const parser = new PDFParse({ data: buffer });

    try {
      const result = await parser.getText();
      const text = result.text;

      assert.match(text, /2026-02-02/);
      assert.match(text, /2026-03-01/);
      assert.match(text, /220501046/);
      assert.match(text, /Analizar requisitos/);
      assert.match(text, /EV1/);
      assert.match(text, /EV2/);
    } finally {
      await parser.destroy();
    }
  });
});
