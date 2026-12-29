import assert from "node:assert/strict";
import { describe, it } from "node:test";

import app from "../src/app.js";

describe("POST /zip/export", () => {
  it("rechaza una solicitud sin cronograma", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();

      const response = await fetch(
        `http://127.0.0.1:${address.port}/zip/export`,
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

  it("descarga un archivo ZIP válido", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();

      const response = await fetch(
        `http://127.0.0.1:${address.port}/zip/export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fichaCode: "2834823",
            competencies: [],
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
      assert.equal(response.headers.get("content-type"), "application/zip");
      assert.match(
        response.headers.get("content-disposition"),
        /filename="Cronogramas-2834823\.zip"/,
      );

      const buffer = Buffer.from(await response.arrayBuffer());
      assert.equal(buffer.subarray(0, 4).toString("hex"), "504b0304");
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});
