import assert from "node:assert/strict";
import { describe, it } from "node:test";

import app from "../src/app.js";

describe("POST /pdf/export", () => {
  it("rechaza una solicitud sin cronograma", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();

      const response = await fetch(
        `http://127.0.0.1:${address.port}/pdf/export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify([]),
        },
      );

      assert.equal(response.status, 400);
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });

  it("devuelve un PDF válido", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();

      const response = await fetch(
        `http://127.0.0.1:${address.port}/pdf/export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            competencies: [],
            phases: [],
            totalCompetencies: 0,
            totalLearningActivities: 0,
            totalEvidences: 0,
            totalWeeks: 0,
          }),
        },
      );

      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "application/pdf");
      assert.match(
        response.headers.get("content-disposition"),
        /filename="CronogramaGeneral\.pdf"/,
      );

      const buffer = Buffer.from(await response.arrayBuffer());
      assert.equal(buffer.subarray(0, 4).toString("ascii"), "%PDF");
      assert.match(buffer.subarray(-1024).toString("latin1"), /%%EOF/);
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});

describe("POST /pdf/phases/:phaseNumber/export", () => {
  it("exporta la Fase 0 de inducción", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();
      const response = await fetch(
        `http://127.0.0.1:${address.port}/pdf/phases/0/export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phases: [
              {
                phase: "INDUCCIÓN (FASE 0)",
                phaseType: "INDUCTION",
                phaseStartDate: "2026-12-10",
                phaseEndDate: "2026-12-23",
                totalWeeks: 2,
                competencies: [],
              },
              { phase: "ANÁLISIS", competencies: [] },
              { phase: "PLANEACIÓN", competencies: [] },
              { phase: "EJECUCIÓN", competencies: [] },
              { phase: "EVALUACIÓN", competencies: [] },
            ],
          }),
        },
      );

      assert.equal(response.status, 200);
      assert.match(
        response.headers.get("content-disposition"),
        /filename="CronogramaFase0\.pdf"/,
      );
      assert.equal(
        Buffer.from(await response.arrayBuffer())
          .subarray(0, 4)
          .toString("ascii"),
        "%PDF",
      );
    } finally {
      server.closeAllConnections();
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it("genera un PDF únicamente para la fase solicitada", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();

      const response = await fetch(
        `http://127.0.0.1:${address.port}/pdf/phases/2/export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phases: [
              { phase: "ANÁLISIS", competencies: [] },
              {
                phase: "DISEÑO",
                phaseStartDate: "2026-03-02",
                phaseEndDate: "2026-04-01",
                competencies: [
                  {
                    competencyCode: "C2",
                    competencyName: "Competencia fase dos",
                    learningActivities: [],
                  },
                ],
              },
            ],
          }),
        },
      );

      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "application/pdf");
      assert.match(
        response.headers.get("content-disposition"),
        /filename="CronogramaFase2\.pdf"/,
      );

      const buffer = Buffer.from(await response.arrayBuffer());
      assert.equal(buffer.subarray(0, 4).toString("ascii"), "%PDF");
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});

describe("POST /pdf/phases/export", () => {
  it("genera los cuatro PDFs por fase", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();

      const response = await fetch(
        `http://127.0.0.1:${address.port}/pdf/phases/export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phases: [
              { phase: "ANÁLISIS", competencies: [] },
              { phase: "DISEÑO", competencies: [] },
              { phase: "DESARROLLO", competencies: [] },
              { phase: "EVALUACIÓN", competencies: [] },
            ],
          }),
        },
      );

      assert.equal(response.status, 200);
      const body = await response.json();
      assert.deepEqual(
        body.files.map((file) => file.fileName),
        [
          "CronogramaFase1.pdf",
          "CronogramaFase2.pdf",
          "CronogramaFase3.pdf",
          "CronogramaFase4.pdf",
        ],
      );
      assert.ok(body.files.every((file) => file.contentType === "application/pdf"));
      assert.ok(body.files.every((file) => file.base64.length > 0));
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});
