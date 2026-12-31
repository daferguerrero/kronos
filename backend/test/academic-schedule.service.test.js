import assert from "node:assert/strict";
import { it, describe } from "node:test";

import academicScheduleService from "../src/services/academic-schedule.service.js";

const dateOnly = (date) => date.toISOString().substring(0, 10);

describe ("academicScheduleService", () => {
  it("calcula el rango para una AA sin atravesar receso", () => {
    const result = academicScheduleService.calculateRange(
      new Date(2026, 9, 1),
      4,
    );

    assert.equal(dateOnly(result.endDate), "2026-10-29");
  });

  it("omite el receso al calcular la fecha final", () => {
    const result = academicScheduleService.calculateRange(
      new Date(2026, 11, 10),
      4,
    );

    assert.equal(dateOnly(result.endDate), "2027-02-24");
  });

  it("no modifica la fecha inicial", () => {
    const startDate = new Date(2026, 11, 10);

    academicScheduleService.calculateRange(startDate, 4);

    assert.equal(dateOnly(startDate), "2026-12-10");
  });

  it("alinea el rango a ciclos completos desde el día seleccionado", () => {
    const result = academicScheduleService.calculateRange(
      new Date(2026, 1, 3),
      2,
      { weekStartDay: "MONDAY" },
    );

    assert.equal(dateOnly(result.startDate), "2026-02-09");
    assert.equal(dateOnly(result.endDate), "2026-02-22");
  });

  it("admite el domingo como inicio del ciclo semanal", () => {
    const result = academicScheduleService.calculateRange(
      new Date(2026, 1, 3),
      1,
      { weekStartDay: "SUNDAY" },
    );

    assert.equal(dateOnly(result.startDate), "2026-02-08");
    assert.equal(dateOnly(result.endDate), "2026-02-14");
  });

  it("mantiene los ciclos semanales al cruzar el receso institucional", () => {
    const result = academicScheduleService.calculateRange(
      new Date(2026, 11, 8),
      1,
      { weekStartDay: "MONDAY" },
    );

    assert.equal(dateOnly(result.startDate), "2026-12-14");
    assert.equal(dateOnly(result.endDate), "2027-02-06");
  });

  it("limita el rango a la fecha de cierre programable y lo marca ajustado", () => {
    const result = academicScheduleService.calculateRange(
      new Date(2026, 5, 1),
      2,
      {
        weekStartDay: "MONDAY",
        scheduleDeadline: new Date(2026, 5, 10),
      },
    );

    assert.equal(dateOnly(result.startDate), "2026-06-01");
    assert.equal(dateOnly(result.endDate), "2026-06-10");
    assert.equal(result.scheduleAdjusted, true);
  });

  it("no programa rangos que comienzan después de la fecha límite", () => {
    const result = academicScheduleService.calculateRange(
      new Date(2026, 5, 11),
      1,
      { scheduleDeadline: new Date(2026, 5, 10) },
    );

    assert.equal(result.startDate, null);
    assert.equal(result.endDate, null);
    assert.equal(result.scheduleStatus, "UNSCHEDULED");
  });

  it("rechaza una fecha límite inválida", () => {
    assert.throws(
      () =>
        academicScheduleService.calculateRange(new Date(2026, 5, 1), 1, {
          scheduleDeadline: "invalid",
        }),
      {
        name: "RangeError",
        message: "La fecha límite programable no es válida.",
      },
    );
  });

  it("divide los rangos en periodos antes y después del receso", () => {
    const periods = academicScheduleService.splitRangeByInstitutionalRecess(
      new Date(2026, 11, 14),
      new Date(2027, 1, 6),
    );

    assert.deepEqual(
      periods.map(({ startDate, endDate }) => [
        dateOnly(startDate),
        dateOnly(endDate),
      ]),
      [
        ["2026-12-14", "2026-12-14"],
        ["2027-02-01", "2027-02-06"],
      ],
    );
  });
})
