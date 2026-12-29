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

  it("incluye el HTML si ya fue generado", async () => {
    const files = await zipGeneratorService.collectPackageFiles({
      fichaCode: "2834823",
      generalHtml: "<html><body>Cronograma</body></html>",
      competencies: [],
      phases: [
        { phase: "ANÁLISIS", competencies: [] },
        { phase: "DISEÑO", competencies: [] },
        { phase: "DESARROLLO", competencies: [] },
        { phase: "EVALUACIÓN", competencies: [] },
      ],
    });

    assert.ok(files.some((file) => file.fileName === "CronogramaGeneral.html"));
  });
});
