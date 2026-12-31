# generador-cronogramas
Generación automática de cronogramas para el desarrollo de programas de formación virtual en SENA a partir de la Planeación Pedagógica

## Generar un cronograma

El endpoint `POST /schedule/generate` recibe una solicitud `multipart/form-data` con:

- `planning`: archivo XLSX de la Planeación Pedagógica.
- `ficha`: identificador de la ficha.
- `startProgramDate`: fecha de inicio del programa (`YYYY-MM-DD`).
- `startTrainingDate`: fecha de inicio de la inducción (Fase 0; `YYYY-MM-DD`).
- `weekStartDay`: día de inicio del ciclo semanal (`MONDAY`, `TUESDAY`, `WEDNESDAY`, `THURSDAY`, `FRIDAY`, `SATURDAY` o `SUNDAY`).

El fin del programa se calcula automáticamente a 27 meses de `startProgramDate` (menos un día). `endProgramDate` puede omitirse; si se envía, debe coincidir con ese cálculo. La Fase 0 de inducción dura dos semanas calendario desde `startTrainingDate` y aparece en el cronograma. Las actividades de la planeación comienzan después de la inducción, alineadas al siguiente inicio semanal seleccionado. La respuesta incluye las fechas calculadas de fin de etapa lectiva e inicio y fin de etapa productiva.

La respuesta incluye la Fase 0 y las cuatro fases de la planeación pedagógica, con sus competencias, actividades y evidencias. Cada actividad contiene `schedulePeriods`; cuando su rango atraviesa el receso institucional, esos periodos separan los días académicos anteriores y posteriores al receso. La respuesta también indica `scheduleDeadline` y las actividades que quedaron sin programar.

Si las duraciones estimadas no caben antes de `scheduleDeadline`, el sistema las redistribuye proporcionalmente, conservando al menos una semana por actividad. `estimatedWeeks` conserva la estimación original; `scheduledWeeks` indica la duración usada para las fechas. `scheduleAdjusted` señala que hubo un ajuste.

Las exportaciones generales incluyen la Fase 0, las cuatro fases pedagógicas y las fechas de las etapas. El paquete `POST /zip/export` añade archivos Excel y PDF individuales para la Fase 0 y para cada fase pedagógica.
