import assert from "node:assert/strict";
import { describe, it } from "node:test";

import app from "../src/app.js";

describe("POST /schedule-config", () => {
  it("guarda el día de inicio de semana seleccionado", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();
      const response = await fetch(
        `http://127.0.0.1:${address.port}/schedule-config`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ficha: "123456",
            startProgramDate: "2026-01-05",
            startTrainingDate: "2026-01-12",
            endProgramDate: "2027-06-30",
            weekStartDay: "SUNDAY",
          }),
        },
      );

      assert.equal(response.status, 201);
      const config = await response.json();
      assert.equal(config.weekStartDay, "SUNDAY");
      assert.equal(config.scheduleDeadline.substring(0, 10), "2026-12-07");
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });

  it("requiere un día de inicio de semana", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const address = server.address();
      const response = await fetch(
        `http://127.0.0.1:${address.port}/schedule-config`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ficha: "123456",
            startProgramDate: "2026-01-05",
            startTrainingDate: "2026-01-12",
            endProgramDate: "2026-06-30",
          }),
        },
      );

      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), {
        errors: ["El día de inicio de semana es obligatorio."],
      });
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  });
});
