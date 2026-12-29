import assert from "node:assert/strict";
import { describe, it } from "node:test";

import app from "../src/app.js";

describe("POST /excel/export", () => {
  it("rechaza una solicitud sin cronograma", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));

      const address = server.address();
      const response = await fetch(
        `http://127.0.0.1:${address.port}/excel/export`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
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

  it("devuelve un archivo xlsx", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));

      const address = server.address();
      const response = await fetch(
        `http://127.0.0.1:${address.port}/excel/export`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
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
      assert.equal(
        response.headers.get("content-type"),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      assert.match(
        response.headers.get("content-disposition"),
        /filename="cronograma-academico-\d{4}-\d{2}-\d{2}\.xlsx"/,
      );

      const buffer = Buffer.from(await response.arrayBuffer());
      assert.equal(buffer.subarray(0, 2).toString("hex"), "504b");
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});
