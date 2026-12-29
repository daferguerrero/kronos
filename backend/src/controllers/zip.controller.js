import zipGeneratorService from "../services/zip-generator.service.js";

export const exportZipPackage = async (req, res) => {
  try {
    const schedule = req.body;
    const buffer = await zipGeneratorService.generateZipBuffer(schedule);
    const fileName = zipGeneratorService.buildZipFileName(schedule);

    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.send(buffer);
  } catch (error) {
    console.error(error);
    res.status(400).json({
      error: error.message || "No fue posible generar el paquete ZIP.",
    });
  }
};
