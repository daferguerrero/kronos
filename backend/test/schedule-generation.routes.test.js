import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import ExcelJS from "exceljs";

import app from "../src/app.js";

const planningPhaseNames = [
  "ANÁLISIS",
  "PLANEACIÓN",
  "EJECUCIÓN",
  "EVALUACIÓN",
];
const phaseNames = ["INDUCCIÓN (FASE 0)", ...planningPhaseNames];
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

const createPlanningFile = async (
  filePath,
  { directHours = 12, independentHours = 36 } = {},
) => {
  const workbook = new ExcelJS.Workbook();

  planningPhaseNames.forEach((phaseName, index) => {
    const sheet = workbook.addWorksheet(phaseName);
    sheet.addRow(headers);
    sheet.addRow(headers);
    sheet.addRow([
      phaseName,
      `AP${index + 1} - Actividad del proyecto`,
      `22050109${index + 1} - Competencia ${index + 1}`,
      `22050109${index + 1}-01 - Resultado de aprendizaje`,
      `GA${index + 1}-22050109${index + 1}-AA1 - Actividad ${index + 1}`,
      directHours,
      independentHours,
      `GA${index + 1}-22050109${index + 1}-AA1-EV01`,
    ]);
    if (index === 0) {
      sheet.addRow([
        phaseName,
        "AP1 - Actividad transversal del proyecto",
        "240201501 - Competencia transversal",
        "240201501-01 - Resultado de aprendizaje transversal",
        "GA1-240201501-AA1 - Actividad transversal",
        directHours,
        independentHours,
        "GA1-240201501-AA1-EV01",
      ]);
    }
  });

  await workbook.xlsx.writeFile(filePath);
};

describe("POST /schedule/generate", () => {
  it("genera el cronograma completo desde el Excel y los parámetros académicos", async () => {
    const directory = await mkdtemp(join(tmpdir(), "kronos-schedule-"));
    const filePath = join(directory, "planning.xlsx");
    let server;

    try {
      await createPlanningFile(filePath);
      server = app.listen(0);
      await new Promise((resolve) => server.once("listening", resolve));
      const { port } = server.address();
      const formData = new FormData();

      formData.set(
        "planning",
        new Blob([await readFile(filePath)]),
        "planning.xlsx",
      );
      formData.set("ficha", "2834823");
      formData.set("startProgramDate", "2026-01-01");
      formData.set("startTrainingDate", "2026-07-01");
      formData.set("weekStartDay", "MONDAY");

      const response = await fetch(
        `http://127.0.0.1:${port}/schedule/generate`,
        { method: "POST", body: formData },
      );
      const schedule = await response.json();

      assert.equal(
        response.status,
        200,
        JSON.stringify(schedule),
      );

      assert.equal(schedule.ficha, "2834823");
      assert.equal(schedule.programEndDate, "2028-03-31T05:00:00.000Z");
      assert.equal(schedule.lectiveStageEndDate, "2027-09-30T05:00:00.000Z");
      assert.equal(schedule.productiveStageStartDate, "2027-10-01T05:00:00.000Z");
      assert.equal(schedule.totalPhases, 5);
      assert.equal(schedule.totalCompetencies, 5);
      assert.deepEqual(
        schedule.phases.map(({ phase }) => phase),
        phaseNames,
      );
      assert.equal(schedule.phases[0].phaseStartDate, schedule.startTrainingDate);
      assert.equal(schedule.phases[0].phaseEndDate, "2026-07-14T05:00:00.000Z");
      assert.equal(schedule.phases[0].phaseDurationWeeks, 2);
      assert.equal(
        schedule.phases[1].phaseStartDate,
        "2026-07-20T05:00:00.000Z",
      );
      assert.equal(schedule.totalLearningActivities, 5);
      assert.equal(schedule.totalEvidences, 5);
      assert.equal(
        schedule.scheduleStartDate,
        schedule.phases[0].phaseStartDate,
      );
      assert.equal(
        schedule.scheduleEndDate,
        schedule.phases[schedule.phases.length - 1].phaseEndDate,
      );
      assert.equal(
        schedule.phases[1].competencies[0].startDate,
        schedule.phases[1].competencies[1].startDate,
      );

      for (const phase of schedule.phases) {
        assert.ok(phase.phaseStartDate);
        assert.ok(phase.phaseEndDate);
        assert.equal(
          phase.totalCompetencies,
          phase.phase === "INDUCCIÓN (FASE 0)"
            ? 0
            : phase.phase === "ANÁLISIS"
              ? 2
              : 1,
        );
        for (const competency of phase.competencies) {
          for (const activity of competency.learningActivities) {
            assert.equal(new Date(activity.startDate).getUTCDay(), 1);
            assert.ok(
              new Date(activity.endDate) <= new Date(schedule.scheduleDeadline),
            );
          }
        }

      }
    } finally {
      if (server) {
        server.closeAllConnections();
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("rechaza una solicitud sin archivo de planeación", async () => {
    const server = app.listen(0);

    try {
      await new Promise((resolve) => server.once("listening", resolve));
      const { port } = server.address();
      const response = await fetch(
        `http://127.0.0.1:${port}/schedule/generate`,
        { method: "POST" },
      );

      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), {
        error: "El archivo de Planeación Pedagógica es obligatorio.",
      });
    } finally {
      server.closeAllConnections();
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  it("distribuye las duraciones para programar todas las actividades antes del cierre", async () => {
    const directory = await mkdtemp(join(tmpdir(), "kronos-schedule-"));
    const filePath = join(directory, "planning.xlsx");
    let server;

    try {
      await createPlanningFile(filePath, {
        directHours: 48,
        independentHours: 48,
      });
      server = app.listen(0);
      await new Promise((resolve) => server.once("listening", resolve));
      const { port } = server.address();
      const formData = new FormData();

      formData.set(
        "planning",
        new Blob([await readFile(filePath)]),
        "planning.xlsx",
      );
      formData.set("ficha", "2834823");
      formData.set("startProgramDate", "2026-01-01");
      formData.set("startTrainingDate", "2027-08-01");
      formData.set("weekStartDay", "MONDAY");

      const response = await fetch(
        `http://127.0.0.1:${port}/schedule/generate`,
        { method: "POST", body: formData },
      );
      const schedule = await response.json();
      const activities = schedule.phases.flatMap((phase) =>
        phase.competencies.flatMap((competency) => competency.learningActivities),
      );

      assert.equal(response.status, 200, JSON.stringify(schedule));
      assert.equal(schedule.unplannedLearningActivities, 0);
      assert.equal(schedule.scheduleAdjusted, true);
      assert.equal(activities.length, 5);
      assert.ok(
        activities.every(
          (activity) =>
            activity.startDate &&
            activity.endDate &&
            new Date(activity.endDate) <= new Date(schedule.scheduleDeadline) &&
            activity.scheduledWeeks >= 1 &&
            activity.scheduledWeeks <= activity.estimatedWeeks,
        ),
      );
      assert.ok(
        activities.some(
          (activity) => activity.scheduledWeeks < activity.estimatedWeeks,
        ),
      );
    } finally {
      if (server) {
        server.closeAllConnections();
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("calcula 27 meses desde el inicio del programa y rechaza un fin distinto", async () => {
    const directory = await mkdtemp(join(tmpdir(), "kronos-schedule-"));
    const filePath = join(directory, "planning.xlsx");
    let server;

    try {
      await createPlanningFile(filePath);
      server = app.listen(0);
      await new Promise((resolve) => server.once("listening", resolve));
      const { port } = server.address();
      const formData = new FormData();

      formData.set(
        "planning",
        new Blob([await readFile(filePath)]),
        "planning.xlsx",
      );
      formData.set("ficha", "2834823");
      formData.set("startProgramDate", "2027-05-04");
      formData.set("startTrainingDate", "2027-05-18");
      formData.set("weekStartDay", "TUESDAY");

      const response = await fetch(
        `http://127.0.0.1:${port}/schedule/generate`,
        { method: "POST", body: formData },
      );
      const schedule = await response.json();

      assert.equal(response.status, 200, JSON.stringify(schedule));
      assert.equal(schedule.programEndDate, "2029-08-03T05:00:00.000Z");
      assert.equal(schedule.lectiveStageEndDate, "2029-02-03T05:00:00.000Z");
      assert.equal(schedule.productiveStageStartDate, "2029-02-04T05:00:00.000Z");
      assert.equal(schedule.phases[0].phaseStartDate, schedule.startTrainingDate);
      assert.equal(
        schedule.phases[1].competencies[0].learningActivities[0].startDate,
        "2027-06-01T05:00:00.000Z",
      );

      formData.set("endProgramDate", "2029-08-04");
      const invalidResponse = await fetch(
        `http://127.0.0.1:${port}/schedule/generate`,
        { method: "POST", body: formData },
      );

      assert.equal(invalidResponse.status, 400);
      assert.match(
        (await invalidResponse.json()).error,
        /se calcula automáticamente/,
      );
    } finally {
      if (server) {
        server.closeAllConnections();
        await new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
      await rm(directory, { recursive: true, force: true });
    }
  });
});
