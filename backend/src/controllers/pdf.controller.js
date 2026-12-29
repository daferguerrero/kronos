import pdfGeneratorService from "../services/pdf-generator.service.js";

export const exportGeneralPdf = async (req, res) => {
  try {
    const schedule = req.body;

    if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
      return res.status(400).json({
        error: "El cronograma es obligatorio.",
      });
    }

    const buffer = await pdfGeneratorService.generateGeneralPdf(schedule);
    const fileName = pdfGeneratorService.buildPdfFileName();

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.send(buffer);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "No fue posible generar el archivo PDF.",
    });
  }
};
