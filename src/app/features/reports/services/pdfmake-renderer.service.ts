import { Injectable } from '@angular/core';
import {
  hydrate,
  HydrateOptions,
  ReportDocument,
} from '../models/report-document';
import { REPORT_TABLE_LAYOUTS } from '../models/report-table-layouts';

/**
 * Minimal shape of the pdfmake browser build (0.2.x).
 *
 * The 0.2 line is callback-based; the promise API and `addVirtualFileSystem`
 * only exist from 0.3 onwards. The version is pinned to match the backend
 * exactly, because a version drift between the two makes the previewed PDF and
 * the server-rendered one lay out differently.
 */
interface PdfMakeStatic {
  vfs: Record<string, string>;
  fonts: Record<
    string,
    { normal: string; bold: string; italics: string; bolditalics: string }
  >;
  createPdf(
    documentDefinition: unknown,
    tableLayouts?: Record<string, unknown>,
  ): {
    getBlob(cb: (blob: Blob) => void): void;
    download(defaultFileName: string, cb?: () => void): void;
  };
}

/** Mirrors the backend font mapping so both renderers pick the same faces. */
const ROBOTO = {
  normal: 'Roboto-Regular.ttf',
  bold: 'Roboto-Medium.ttf',
  italics: 'Roboto-Italic.ttf',
  bolditalics: 'Roboto-MediumItalic.ttf',
};

/** Unwraps a CommonJS module that may arrive under `default` after interop. */
const unwrap = <T>(module: unknown): T => {
  const candidate = module as { default?: T };
  return (candidate?.default ?? module) as T;
};

/**
 * Renders report documents to PDF inside the browser.
 *
 * pdfmake plus its bundled fonts is roughly 2MB, so it is imported lazily and
 * only once the user actually opens a report preview.
 */
@Injectable({ providedIn: 'root' })
export class PdfmakeRendererService {
  private loading?: Promise<PdfMakeStatic>;

  private load(): Promise<PdfMakeStatic> {
    this.loading ??= (async () => {
      const [pdfMakeModule, vfsModule] = await Promise.all([
        import('pdfmake/build/pdfmake'),
        import('pdfmake/build/vfs_fonts'),
      ]);

      const pdfMake = unwrap<PdfMakeStatic>(pdfMakeModule);
      const vfs = unwrap<Record<string, string>>(vfsModule);

      // 0.2.x reads the virtual file system straight off the module.
      pdfMake.vfs = vfs;
      pdfMake.fonts = { ...pdfMake.fonts, Roboto: ROBOTO };
      return pdfMake;
    })();

    return this.loading;
  }

  async toBlob(
    document: ReportDocument,
    options: HydrateOptions = {},
  ): Promise<Blob> {
    const pdfMake = await this.load();
    const definition = hydrate(document, options);
    return new Promise<Blob>((resolve) => {
      pdfMake.createPdf(definition, REPORT_TABLE_LAYOUTS).getBlob(resolve);
    });
  }

  async download(
    document: ReportDocument,
    options: HydrateOptions = {},
    filename?: string,
  ): Promise<void> {
    const pdfMake = await this.load();
    const definition = hydrate(document, options);
    return new Promise<void>((resolve) => {
      pdfMake
        .createPdf(definition, REPORT_TABLE_LAYOUTS)
        .download(`${filename ?? document.filename}.pdf`, resolve);
    });
  }
}
