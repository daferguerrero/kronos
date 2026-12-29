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

export const exportPhasePdf = async (req, res) => {
  try {
    const schedule = req.body;
    const phaseNumber = Number(req.params.phaseNumber);

    if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
      return res.status(400).json({
        error: "El cronograma es obligatorio.",
      });
    }

    if (!Number.isInteger(phaseNumber) || phaseNumber < 1) {
      return res.status(400).json({
        error: "El número de fase no es válido.",
      });
    }

    const buffer = await pdfGeneratorService.generatePhasePdf(
      schedule,
      phaseNumber,
    );
    const fileName =
      pdfGeneratorService.buildPhasePdfFileName(phaseNumber);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.send(buffer);
  } catch (error) {
    console.error(error);
    res.status(error.message?.startsWith("La fase") ? 404 : 500).json({
      error: error.message || "No fue posible generar el PDF de la fase.",
    });
  }
};

export const exportAllPhasePdfs = async (req, res) => {
  try {
    const schedule = req.body;

    if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
      return res.status(400).json({
        error: "El cronograma es obligatorio.",
      });
    }

    const files = await pdfGeneratorService.generateAllPhasePdfs(schedule);

    res.status(200).json({
      files: files.map(({ fileName, buffer }) => ({
        fileName,
        contentType: "application/pdf",
        base64: buffer.toString("base64"),
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(400).json({
      error: error.message || "No fue posible generar los PDFs por fase.",
    });
  }
};
