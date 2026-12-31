import assert from "node:assert/strict";
import { describe, it } from "node:test";

import learningActivitySchedulerService from "../src/services/learning-activity-scheduler.service.js";

const dateOnly = (date) => date.toISOString().substring(0, 10);

describe("learning-activity-scheduler", () =>{
  it("programa actividades de aprendizaje secuencialmente", () => {
    const activities = [
      {
        learningActivityCode: "GA1-220501092-AA1",
        estimatedWeeks: 1,
      },

      {
        learningActivityCode: "GA1-220501092-AA2",
        estimatedWeeks: 2,
      },
    ];

    const result = learningActivitySchedulerService.schedule(
      activities,
      new Date(2026, 1, 2),
    );

    assert.equal(result.length, 2);
  });

  it("encadena actividades sin solapamientos", () => {
    const activities = [
      {
        learningActivityCode: "GA1-220501092-AA1",
        estimatedWeeks: 1,
      },

      {
        learningActivityCode: "GA1-220501092-AA2",
        estimatedWeeks: 2,
      },
    ];

    const result = learningActivitySchedulerService.schedule(
      activities,
      new Date(2026, 1, 2),
    );

    const firstEnd = result[0].endDate;
    const secondStart = result[1].startDate;
    const expectedStart = new Date(firstEnd);

    expectedStart.setDate(expectedStart.getDate() + 1);

    assert.equal(
      secondStart.toISOString().substring(0, 10),
      expectedStart.toISOString().substring(0, 10),
    );
  });

  it("respeta el receso institucional", () => {
    const activities = [
      {
        learningActivityCode: "GA1-220501092-AA1",
        estimatedWeeks: 4,
      },
    ];

    const result = learningActivitySchedulerService.schedule(
      activities,
      new Date(2026, 11, 10),
    );

    assert.equal(result[0].endDate.getFullYear(), 2027);
    assert.equal(result[0].endDate.getMonth(), 1);
  });

  it("calcula la duración total en días", () => {
    const activities = [
      {
        learningActivityCode: "GA1-220501092-AA1",
        estimatedWeeks: 2,
      },
    ];

    const result = learningActivitySchedulerService.schedule(
      activities,
      new Date(2026, 1, 2),
    );

    assert.equal(result[0].totalDays, 14);
  });

  it("conserva las evidencias de la actividad programada", () => {
    const activities = [
      {
        learningActivityCode: "GA1-220501092-AA1",
        estimatedWeeks: 1,
        totalEvidences: 3,
        evidences: [
          "GA1-220501092-AA1-EV01",
          "GA1-220501092-AA1-EV02",
          "GA1-220501092-AA1-EV03",
        ],
      },
    ];

    const result = learningActivitySchedulerService.schedule(
      activities,
      new Date(2026, 1, 2),
    );

    assert.equal(result[0].totalEvidences, 3);
    assert.equal(result[0].evidences.length, 3);
  });

  it("alinea las actividades y sus evidencias al ciclo seleccionado", () => {
    const activities = [
      {
        learningActivityCode: "GA1-220501092-AA1",
        estimatedWeeks: 1,
        evidences: ["GA1-220501092-AA1-EV01"],
      },
      {
        learningActivityCode: "GA1-220501092-AA2",
        estimatedWeeks: 1,
        evidences: ["GA1-220501092-AA2-EV01"],
      },
    ];

    const result = learningActivitySchedulerService.schedule(
      activities,
      new Date(2026, 1, 3),
      { weekStartDay: "MONDAY" },
    );

    assert.equal(result[0].startDate.getDay(), 1);
    assert.equal(result[0].endDate.getDay(), 0);
    assert.equal(result[1].startDate.getDay(), 1);
    assert.equal(
      result[1].startDate.getTime(),
      result[0].endDate.getTime() + 86400000,
    );
    assert.deepEqual(result.map((activity) => activity.evidences), [
      ["GA1-220501092-AA1-EV01"],
      ["GA1-220501092-AA2-EV01"],
    ]);
  });

  it("divide una actividad cruzada por el receso y conserva su duración", () => {
    const [activity] = learningActivitySchedulerService.schedule(
      [
        {
          learningActivityCode: "GA1-220501092-AA1",
          estimatedWeeks: 1,
        },
      ],
      new Date(2026, 11, 8),
      { weekStartDay: "MONDAY" },
    );

    assert.equal(activity.totalDays, 7);
    assert.equal(dateOnly(activity.startDate), "2026-12-14");
    assert.equal(dateOnly(activity.endDate), "2027-02-06");
    assert.deepEqual(
      activity.schedulePeriods.map(({ startDate, endDate }) => [
        dateOnly(startDate),
        dateOnly(endDate),
      ]),
      [
        ["2026-12-14", "2026-12-14"],
        ["2027-02-01", "2027-02-06"],
      ],
    );
  });

  it("ajusta la última actividad al cierre y deja las posteriores sin programar", () => {
    const activities = [
      {
        learningActivityCode: "GA1-220501092-AA1",
        estimatedWeeks: 1,
        evidences: ["EV01"],
      },
      {
        learningActivityCode: "GA1-220501092-AA2",
        estimatedWeeks: 1,
        evidences: ["EV02"],
      },
      {
        learningActivityCode: "GA1-220501092-AA3",
        estimatedWeeks: 1,
        evidences: ["EV03"],
      },
    ];

    const result = learningActivitySchedulerService.schedule(
      activities,
      new Date(2026, 5, 1),
      {
        weekStartDay: "MONDAY",
        scheduleDeadline: new Date(2026, 5, 10),
      },
    );

    assert.equal(result[1].endDate.toISOString().substring(0, 10), "2026-06-10");
    assert.equal(result[1].scheduleAdjusted, true);
    assert.equal(result[2].startDate, null);
    assert.equal(result[2].endDate, null);
    assert.equal(result[2].scheduleStatus, "UNSCHEDULED");
    assert.deepEqual(result[2].evidences, ["EV03"]);
  });
})
