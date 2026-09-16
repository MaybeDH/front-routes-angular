import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { RtPaginatorData } from './interfaces/paginator-data.interface';
import { PageChangeEvent } from './interfaces/page-change-event.interface';

@Component({
  selector: 'rt-paginator',
  standalone: true,
  imports: [],
  templateUrl: './rt-paginator.html',
  styleUrl: './rt-paginator.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.rt-paginator-host]': 'true',
  },
})
export class RtPaginator {
  readonly pagination = input<RtPaginatorData>();

  readonly pageSizeOptions = input<number[]>([10, 25, 50]);

  readonly showFirstLastButtons = input(true);

  readonly disabled = input(false);

  readonly pageChange = output<PageChangeEvent>();

  readonly currentPage = linkedSignal<RtPaginatorData | undefined, number>({
    source: this.pagination,
    computation: (paginationData) => paginationData?.page ?? 1,
  });

  readonly pageSize = linkedSignal<RtPaginatorData | undefined, number>({
    source: this.pagination,
    computation: (paginationData) => paginationData?.limit ?? 10,
  });

  readonly totalPages = computed(() => this.pagination()?.totalPages ?? 0);
  readonly totalItems = computed(() => this.pagination()?.total ?? 0);
  readonly pageIndex = computed(() => this.currentPage() - 1);

  readonly itemRange = computed(() => {
    const total = this.totalItems();
    if (total === 0) {
      return { start: 0, end: 0 };
    }

    const page = this.currentPage();
    const limit = this.pageSize();
    const start = (page - 1) * limit + 1;
    const end = Math.min(page * limit, total);
    return { start, end };
  });

  readonly visiblePages = computed(() => {
    const current = this.pageIndex();
    const total = this.totalPages();
    const pages: number[] = [];

    if (total === 0) return pages;

    if (total <= 7) {
      for (let i = 0; i < total; i++) {
        pages.push(i);
      }
    } else {
      if (current <= 3) {
        for (let i = 0; i < 5; i++) {
          pages.push(i);
        }
        pages.push(-1);
        pages.push(total - 1);
      } else if (current >= total - 4) {
        pages.push(0);
        pages.push(-1);
        for (let i = total - 5; i < total; i++) {
          pages.push(i);
        }
      } else {
        pages.push(0);
        pages.push(-1);
        for (let i = current - 1; i <= current + 1; i++) {
          pages.push(i);
        }
        pages.push(-1);
        pages.push(total - 1);
      }
    }

    return pages;
  });

  readonly navigationState = computed(() => {
    const isDisabled = this.disabled();
    const page = this.currentPage();
    const total = this.totalPages();

    return {
      canGoFirst: page > 1 && !isDisabled,
      canGoPrevious: page > 1 && !isDisabled,
      canGoNext: page < total && !isDisabled,
      canGoLast: page < total && !isDisabled,
    };
  });

  goToPage(pageIndex: number): void {
    if (this.disabled() || pageIndex < 0 || pageIndex >= this.totalPages()) {
      return;
    }

    const newPage = pageIndex + 1;
    this.currentPage.set(newPage);
    this.emitPageChangeEvent(newPage, this.pageSize());
  }

  changePageSize(newPageSize: number): void {
    if (this.disabled()) {
      return;
    }

    const currentFirstItem = (this.currentPage() - 1) * this.pageSize();
    const newCurrentPage = Math.floor(currentFirstItem / newPageSize) + 1;

    this.pageSize.set(newPageSize);
    this.currentPage.set(newCurrentPage);
    this.emitPageChangeEvent(newCurrentPage, newPageSize);
  }

  goToFirstPage(): void {
    this.goToPage(0);
  }

  goToPreviousPage(): void {
    this.goToPage(this.pageIndex() - 1);
  }

  goToNextPage(): void {
    this.goToPage(this.pageIndex() + 1);
  }

  goToLastPage(): void {
    this.goToPage(this.totalPages() - 1);
  }

  private emitPageChangeEvent(currentPage: number, pageSize: number): void {
    this.pageChange.emit({
      currentPage,
      pageSize,
      totalPages: this.totalPages(),
      totalItems: this.totalItems(),
    });
  }
}
