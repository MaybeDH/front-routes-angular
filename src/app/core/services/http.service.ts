import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, EMPTY } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { ToastService } from '../services/toast.service';
import {
  ApiSuccessResponse,
  ApiPaginatedResponse,
  PaginatedData,
} from '../../models/api-response.model';
import { SKIP_GLOBAL_ERROR } from '../constants/http-context-tokens';

@Injectable({ providedIn: 'root' })
export class HttpService {
  readonly #http = inject(HttpClient);
  readonly #toast = inject(ToastService);

  readonly #context = new HttpContext().set(SKIP_GLOBAL_ERROR, true);

  // #region GET
  get<T>(url: string, params?: Record<string, unknown>): Observable<T> {
    return this.#http
      .get<ApiSuccessResponse<T>>(url, {
        params: this.#buildParams(params),
        context: this.#context,
      })
      .pipe(map((res) => res.data));
  }

  getPaginated<T>(url: string, params?: Record<string, unknown>): Observable<PaginatedData<T>> {
    return this.#http
      .get<ApiPaginatedResponse<T>>(url, {
        params: this.#buildParams(params),
        context: this.#context,
      })
      .pipe(map((res) => res.data));
  }
  // #endregion

  // #region Mutations
  post<T>(url: string, body: unknown, errorMessage?: string): Observable<T> {
    return this.#http
      .post<ApiSuccessResponse<T>>(url, body, { context: this.#context })
      .pipe(
        map((res) => res.data),
        catchError((err) => this.#handleMutationError(err, errorMessage)),
      );
  }

  put<T>(url: string, body: unknown, errorMessage?: string): Observable<T> {
    return this.#http
      .put<ApiSuccessResponse<T>>(url, body, { context: this.#context })
      .pipe(
        map((res) => res.data),
        catchError((err) => this.#handleMutationError(err, errorMessage)),
      );
  }

  patch<T>(url: string, body: unknown, errorMessage?: string): Observable<T> {
    return this.#http
      .patch<ApiSuccessResponse<T>>(url, body, { context: this.#context })
      .pipe(
        map((res) => res.data),
        catchError((err) => this.#handleMutationError(err, errorMessage)),
      );
  }

  delete<T>(url: string, errorMessage?: string): Observable<T> {
    return this.#http
      .delete<ApiSuccessResponse<T>>(url, { context: this.#context })
      .pipe(
        map((res) => res.data),
        catchError((err) => this.#handleMutationError(err, errorMessage)),
      );
  }
  // #endregion

  // #region Private
  #handleMutationError(
    err: HttpErrorResponse,
    fallback = 'No se pudo completar la operación',
  ): Observable<never> {
    const message = err.error?.message ?? fallback;
    const details = (err.error?.error?.details as { message: string }[] | undefined)
      ?.map((d) => d.message)
      .join(', ');
    this.#toast.error(message, details);
    return EMPTY;
  }

  #buildParams(params?: Record<string, unknown>): HttpParams {
    let httpParams = new HttpParams();
    if (!params) return httpParams;
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        httpParams = httpParams.set(key, String(value));
      }
    }
    return httpParams;
  }
  // #endregion
}