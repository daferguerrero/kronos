import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import ExcelJS from "exceljs";

import planningParser from "../src/services/planning-parser.service.js";

const headers = [
  "FASE DE PROYECTO",
  "ACTIVIDAD DE PROYECTO",
  "COMPETENCIA",
  "RESULTADOS DE APRENDIZAJE",
  "ACTIVIDADES DE APRENDIZAJE A DESARROLLAR",
  "HORAS TRABAJO DIRECTO",
  "HORAS TRABAJO INDEPENDIENTE",
  "DESCRIPCIÓN DE LA EVIDENCIA DE APRENDIZAJE",
];

const addRecord = (sheet, competencyNumber, activityCode, activityName, row) => {
  const competencyCode = `22050109${competencyNumber}`;

  sheet.addRow([
    "ANÁLISIS",
    `AP${competencyNumber} - Actividad de proyecto`,
    `${competencyCode} - Competencia ${competencyNumber}`,
    `${competencyCode}-01 - Resultado de aprendizaje`,
    `${activityCode}${activityName}`,
    1,
    2,
    `GA11-${competencyCode}-AA1-EV${row}`,
  ]);
};

const createWorkbook = async (filePath) => {
  const workbook = new ExcelJS.Workbook();
  const phase = workbook.addWorksheet("ANÁLISIS");

  phase.addRow(headers);
  phase.addRow(headers);

  for (let row = 1; row <= 4; row += 1) {
    addRecord(
      phase,
      2,
      "GA11-220501092-AA1- ",
      "Aplicar los instrumentos de calidad",
      row,
    );
  }

  addRecord(phase, 3, "GA1-220501093-AA1 - ", "Diseñar una solución", 1);
  addRecord(phase, 4, "GA1-220501094-AA1 - ", "Validar requisitos", 1);
  phase.mergeCells("C3:C4");
  phase.mergeCells("C5:C6");
  workbook.addWorksheet("INSTRUCTIVO");

  await workbook.xlsx.writeFile(filePath);
};

describe("PlanningParserService", () => {
  it("devuelve todas las competencias y registros y separa códigos de actividades", async () => {
    const filePath = join(tmpdir(), `kronos-planning-${randomUUID()}.xlsx`);

    try {
      await createWorkbook(filePath);
      const result = await planningParser.parse(filePath);
      const phase = result.phaseDetails[0];
      const activities = phase.competencies
        .slice(0, 2)
        .map(({ learningActivities }) => learningActivities[0]);

      assert.deepEqual(result.sheets, ["ANÁLISIS", "INSTRUCTIVO"]);
      assert.deepEqual(result.phases, ["ANÁLISIS"]);
      assert.equal(phase.totalRecords, 6);
      assert.equal(phase.totalCompetencies, 4);
      assert.equal(phase.competencies.length, 4);
      assert.deepEqual(
        phase.competencies.slice(0, 2).map(({ competencyCode }) => competencyCode),
        ["220501092", "220501092"],
      );
      assert.equal(activities[0].learningActivityCode, "GA11-220501092-AA1");
      assert.equal(
        activities[0].learningActivityName,
        "Aplicar los instrumentos de calidad",
      );
      assert.deepEqual(
        activities.map(({ totalRecords, records }) => ({
          totalRecords,
          recordCount: records.length,
        })),
        [
          { totalRecords: 2, recordCount: 2 },
          { totalRecords: 2, recordCount: 2 },
        ],
      );
      assert.deepEqual(activities.map(({ evidences }) => evidences), [
        ["GA11-220501092-AA1-EV1", "GA11-220501092-AA1-EV2"],
        ["GA11-220501092-AA1-EV3", "GA11-220501092-AA1-EV4"],
      ]);
      assert.equal(
        Object.hasOwn(activities[0].records[0], "competencyGroupId"),
        false,
      );
    } finally {
      await rm(filePath, { force: true });
    }
  });
});
