/**
 * Client mirror of the backend's named table layouts.
 *
 * A pdfmake table `layout` may be an object of callbacks, and callbacks cannot
 * travel inside a `ReportDocument`. The document only ever names its layout
 * (`layout: 'reportForm'`), so both renderers have to hold the same definitions
 * for the preview and the download to look alike.
 *
 * Kept identical to `backend-routes/src/reports/report-table-layouts.ts` — a name
 * this file does not know falls back to pdfmake's default black grid, which is
 * exactly the drift this indirection exists to avoid. They cannot share a module
 * because these are separate repositories.
 */

/** Grid colour of the printed form, from the source stylesheet. */
const FORM_BORDER = '#27384a';

const formGrid = {
  hLineWidth: () => 1,
  vLineWidth: () => 1,
  hLineColor: () => FORM_BORDER,
  vLineColor: () => FORM_BORDER,
  paddingLeft: () => 6,
  paddingRight: () => 6,
  paddingTop: () => 4,
  paddingBottom: () => 4,
};

export const REPORT_TABLE_LAYOUTS: Record<string, unknown> = {
  /** Outer grid of a printed form: every line drawn, in the form's border colour. */
  reportForm: formGrid,
  /**
   * The same grid for a table stacked directly under another one. Its top line
   * is skipped so the seam between the two stays a single hairline instead of
   * two borders drawn on top of each other.
   */
  reportFormJoined: {
    ...formGrid,
    hLineWidth: (rowIndex: number) => (rowIndex === 0 ? 0 : 1),
  },
};
