import htmlGeneratorService from "../services/html-generator.service.js";

export const exportGeneralHtml = async (req, res) => {
  const schedule = req.body;

  if (!schedule || typeof schedule !== "object" || Array.isArray(schedule)) {
    return res.status(400).json({
      error: "El cronograma es obligatorio.",
    });
  }

  try {
    const buffer = await htmlGeneratorService.generateGeneralHtml(schedule);
    const fileName = htmlGeneratorService.buildHtmlFileName();

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(buffer);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "No fue posible generar el archivo HTML del cronograma.",
    });
  }
};
