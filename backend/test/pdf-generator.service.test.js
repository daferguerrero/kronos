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
