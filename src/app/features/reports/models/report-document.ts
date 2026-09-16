/**
 * Client mirror of the backend report contract.
 *
 * The backend sends a report as plain data instead of a rendered PDF, so the
 * browser can re-render it instantly whenever the user toggles a section or
 * flips the orientation. `hydrate()` is intentionally identical to the server's
 * copy in `backend-routes/src/reports/report-document.ts`: both repositories
 * render through the same steps, which is what keeps the preview and the
 * downloaded file byte-for-byte comparable. Keep the two in sync when either
 * changes — they cannot share a module because these are separate repositories.
 */

export type ReportOrientation = 'portrait' | 'landscape';

export const PAGE_TOKEN = {
  current: '{{currentPage}}',
  total: '{{pageCount}}',
} as const;

export interface ReportSection {
  key: string;
  label: string;
  content: unknown[];
}

export interface ReportDocument {
  reportId: string;
  title: string;
  subtitle: string;
  filename: string;
  generatedAt: string;
  pageOrientation: ReportOrientation;
  pageMargins: [number, number, number, number];
  styles: Record<string, unknown>;
  header: unknown;
  footer: unknown;
  sections: ReportSection[];
  hasData: boolean;
}

export type ReportFilterKey =
  'startDate' | 'endDate' | 'collaboratorId' | 'templateId' | 'waypointId' | 'executionId';

export interface ReportFilterSpec {
  key: ReportFilterKey;
  label: string;
  type: 'date' | 'select';
  optionsSource?: 'collaborators' | 'templates' | 'waypoints' | 'executions';
}

export interface ReportCatalogEntry {
  id: string;
  name: string;
  description: string;
  icon: string;
  defaultOrientation: ReportOrientation;
  filters: ReportFilterSpec[];
  sections: { key: string; label: string }[];
  /**
   * Widest date range the report accepts. The backend owns this rule and
   * publishes it here so the client can clamp the pickers instead of letting
   * the user discover the limit through a 400.
   */
  maxRangeDays?: number;
  /**
   * Locks the page to `defaultOrientation`. Set on reports whose layout is a
   * fixed form rather than a flowing table: turning one sideways splits every
   * page in two instead of widening it, so the preview hides the switch.
   */
  fixedOrientation?: boolean;
}

export interface HydrateOptions {
  includeSections?: string[];
  orientation?: ReportOrientation;
}

/** Replaces page placeholders inside a cloned footer subtree. */
const replacePageTokens = (node: unknown, currentPage: number, pageCount: number): unknown => {
  if (typeof node === 'string') {
    return node
      .split(PAGE_TOKEN.current)
      .join(String(currentPage))
      .split(PAGE_TOKEN.total)
      .join(String(pageCount));
  }
  if (Array.isArray(node)) {
    return node.map((item) => replacePageTokens(item, currentPage, pageCount));
  }
  if (node && typeof node === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
      result[key] = replacePageTokens(value, currentPage, pageCount);
    }
    return result;
  }
  return node;
};

/** Turns the transport-safe document into a pdfmake definition. */
export const hydrate = (
  document: ReportDocument,
  options: HydrateOptions = {},
): Record<string, unknown> => {
  const included = options.includeSections;
  const sections = included
    ? document.sections.filter((section) => included.includes(section.key))
    : document.sections;

  return {
    pageOrientation: options.orientation ?? document.pageOrientation,
    pageMargins: document.pageMargins,
    styles: document.styles,
    header: document.header,
    footer: (currentPage: number, pageCount: number) =>
      replacePageTokens(document.footer, currentPage, pageCount),
    content: sections.flatMap((section) => section.content),
  };
};
