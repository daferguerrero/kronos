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
