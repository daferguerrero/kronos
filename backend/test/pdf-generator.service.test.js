import assert from "node:assert/strict";
import { describe, it } from "node:test";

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

  it("genera un nombre de archivo CronogramaGeneral", () => {
    assert.equal(
      pdfGeneratorService.buildPdfFileName(new Date(2026, 1, 1)),
      "CronogramaGeneral-2026-02-01.pdf",
    );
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
});
