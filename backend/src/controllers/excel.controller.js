import excelScheduleService from "../services/excel-schedule.service.js";

export const exportSchedule = async (req, res) => {
  try {
    const schedule = req.body;

    if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
      return res.status(400).json({
        error: "El cronograma es obligatorio.",
      });
    }

    const workbookDefinition =
      excelScheduleService.buildWorkbookDefinition(schedule);

    if (!excelScheduleService.validateWorkbookDefinition(workbookDefinition)) {
      return res.status(400).json({
        error: "El cronograma no contiene una definición válida.",
      });
    }

    const workbook =
      excelScheduleService.generateExcelWorkbook(workbookDefinition);

    const buffer = await excelScheduleService.generateExcelBuffer(workbook);

    const fileName =
      excelScheduleService.buildExcelExportFileName(
        workbookDefinition.workbookName,
      );

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${fileName}"`,
    );
    res.send(buffer);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "No fue posible generar el archivo Excel.",
    });
  }
};
