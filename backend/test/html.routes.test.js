import assert from "node:assert/strict";
import { describe, it } from "node:test";

import app from "../src/app.js";

describe("POST /html/export", () => {
  it("rechaza una solicitud sin cronograma", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();
      const response = await fetch(
        `http://127.0.0.1:${address.port}/html/export`,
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

  it("descarga CronogramaGeneral.html", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();
      const response = await fetch(
        `http://127.0.0.1:${address.port}/html/export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            programStartDate: "2026-02-02",
            programEndDate: "2026-03-01",
            competencies: [],
            phases: [
              {
                phase: "ANÁLISIS",
                phaseStartDate: "2026-02-02",
                phaseEndDate: "2026-03-01",
              },
            ],
          }),
        },
      );

      assert.equal(response.status, 200);
      assert.equal(
        response.headers.get("content-type"),
        "text/html; charset=utf-8",
      );
      assert.match(
        response.headers.get("content-disposition"),
        /filename="CronogramaGeneral\.html"/,
      );

      const html = await response.text();
      assert.match(html, /<!doctype html>/i);
      assert.match(html, /ANÁLISIS/);
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});
