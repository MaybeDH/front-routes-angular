import { PathKind, SchemaPath, SchemaPathRules, validate } from '@angular/forms/signals';

/**
 * Attaches cross-field validation to a start/end time pair (format "HH:mm"),
 * mirroring the backend rule: both values must be set together (or both left
 * empty), and start must be strictly before end. Call once per schema and
 * reuse across every form that edits a time window instead of duplicating
 * the check inline.
 */
export function validateTimeWindow<TPathKind extends PathKind = PathKind.Root>(
  startPath: SchemaPath<string, SchemaPathRules.Supported, TPathKind>,
  endPath: SchemaPath<string, SchemaPathRules.Supported, TPathKind>,
): void {
  validate(startPath, ({ value, valueOf }) => {
    const start = value();
    const end = valueOf(endPath);
    if (!start && end) {
      return [{ kind: 'required', message: 'Debe indicar la hora de inicio' }];
    }
    if (start && end && start >= end) {
      return [
        {
          kind: 'timeWindowOrder',
          message: 'La hora de inicio debe ser anterior a la hora de fin',
        },
      ];
    }
    return [];
  });

  validate(endPath, ({ value, valueOf }) => {
    const end = value();
    const start = valueOf(startPath);
    if (!end && start) {
      return [{ kind: 'required', message: 'Debe indicar la hora de fin' }];
    }
    return [];
  });
}
