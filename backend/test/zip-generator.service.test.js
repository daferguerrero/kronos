import assert from "node:assert/strict";
import { describe, it } from "node:test";

import yauzl from "yauzl";

import zipGeneratorService from "../src/services/zip-generator.service.js";

const readZipEntries = (buffer) =>
  new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (error, zipFile) => {
      if (error) {
        reject(error);
        return;
      }

      const entries = [];

      zipFile.on("entry", (entry) => {
        entries.push(entry.fileName);
        zipFile.readEntry();
      });
      zipFile.on("end", () => resolve(entries));
      zipFile.on("error", reject);
      zipFile.readEntry();
    });
  });

describe("ZipGeneratorService", () => {
  it("construye un nombre que identifica la ficha", () => {
    assert.equal(
      zipGeneratorService.buildZipFileName({
        fichaCode: "Ficha 2834823",
      }),
      "Cronogramas-Ficha-2834823.zip",
    );
  });

  it("genera un ZIP con los documentos disponibles", async () => {
    const buffer = await zipGeneratorService.generateZipBuffer({
      fichaCode: "2834823",
      competencies: [],
      phases: [
        {
          phase: "INDUCCIÓN (FASE 0)",
          phaseType: "INDUCTION",
          phaseStartDate: "2026-01-01",
          phaseEndDate: "2026-01-14",
          totalWeeks: 2,
          competencies: [],
        },
        { phase: "ANÁLISIS", competencies: [] },
        { phase: "DISEÑO", competencies: [] },
        { phase: "DESARROLLO", competencies: [] },
        { phase: "EVALUACIÓN", competencies: [] },
      ],
    });

    assert.equal(buffer.subarray(0, 4).toString("hex"), "504b0304");

    const entries = await readZipEntries(buffer);

    assert.deepEqual(entries, [
      "CronogramaGeneral.xlsx",
      "CronogramaGeneral.pdf",
      "CronogramaGeneral.html",
      "CronogramaFase0.xlsx",
      "CronogramaFase0.pdf",
      "CronogramaFase1.xlsx",
      "CronogramaFase1.pdf",
      "CronogramaFase2.xlsx",
      "CronogramaFase2.pdf",
      "CronogramaFase3.xlsx",
      "CronogramaFase3.pdf",
      "CronogramaFase4.xlsx",
      "CronogramaFase4.pdf",
    ]);
  });

  it("genera e incluye el HTML general en el ZIP", async () => {
    const files = await zipGeneratorService.collectPackageFiles({
      fichaCode: "2834823",
      competencies: [],
      phases: [
        { phase: "ANÁLISIS", competencies: [] },
        { phase: "DISEÑO", competencies: [] },
        { phase: "DESARROLLO", competencies: [] },
        { phase: "EVALUACIÓN", competencies: [] },
      ],
    });

    const htmlFile = files.find(
      (file) => file.fileName === "CronogramaGeneral.html",
    );

    assert.ok(htmlFile);
    assert.match(htmlFile.buffer.toString("utf8"), /<!doctype html>/i);
  });
});
