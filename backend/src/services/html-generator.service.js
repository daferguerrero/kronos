import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import Handlebars from "handlebars";

import { buildScheduleExportData } from "./schedule-export-data.service.js";

const buildGeneralHtml = async (schedule) => {
  const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
  const templatePath = path.resolve(
    currentDirectory,
    "../templates/general-html-template.hbs",
  );
  const source = await readFile(templatePath, "utf8");
  const template = Handlebars.compile(source);
  return template(buildScheduleExportData(schedule));
};

const buildHtmlFileName = () => "CronogramaGeneral.html";

const generateGeneralHtml = async (schedule) => {
  const html = await buildGeneralHtml(schedule);
  return Buffer.from(html, "utf8");
};

export default {
  buildGeneralHtml,
  buildHtmlFileName,
  generateGeneralHtml,
};
