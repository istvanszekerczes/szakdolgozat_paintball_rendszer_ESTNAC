import { Component, ElementRef, HostListener, effect, signal, viewChild } from '@angular/core';
import { TranslatePipe } from '../../../core/i18n/translate-pipe';

export interface GalleryItem {
  /** Fenntartva a valódi fotóknak, ha lesz bekötve képforrás (pl. Facebook albumok). */
  src?: string;
  /** A képaláírás fordítási kulcsa. */
  caption: string;
}

/**
 * Képrács lightboxszal. Fotók még nincsenek, ezért a csempék egy egyszerű helyőrzőt
 * mutatnak, ha megjönnek a valódi képek, az `src`-t kell kitölteni.
 */
@Component({
  selector: 'app-gallery',
  imports: [TranslatePipe],
  templateUrl: './gallery.html',
  styleUrl: './gallery.scss',
})
export class Gallery {
  readonly items: GalleryItem[] = [
    { caption: 'gallery.captions.szeged' },
    { caption: 'gallery.captions.szegedHall' },
    { caption: 'gallery.captions.szentes' },
    { caption: 'gallery.captions.szolnok' },
    { caption: 'gallery.captions.kecskemet' },
    { caption: 'gallery.captions.bekescsaba' },
    { caption: 'gallery.captions.oroshaza' },
  ];

  /** Objektumba csomagolva, hogy az `@if (active(); as idx)` a 0. indexre is működjön. */
  readonly active = signal<{ value: number } | null>(null);

  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');
  private returnFocusTo: HTMLElement | null = null;

  constructor() {
    // A fókuszt a dialógusba tesszük, amint kirajzolódik.
    effect(() => {
      this.closeBtn()?.nativeElement.focus();
    });
  }

  pad(n: number): string {
    return String(n).padStart(2, '0');
  }

  open(index: number): void {
    this.returnFocusTo = document.activeElement as HTMLElement | null;
    this.active.set({ value: index });
  }

  close(): void {
    this.active.set(null);
    this.returnFocusTo?.focus();
    this.returnFocusTo = null;
  }

  prev(): void {
    this.step(-1);
  }

  next(): void {
    this.step(1);
  }

  onBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('lightbox')) {
      this.close();
    }
  }

  /** A Tab fókusz a dialóguson belül marad, amíg nyitva van. */
  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const dialog = (event.currentTarget as HTMLElement).querySelector('.lightbox-dialog');
    const focusable = dialog?.querySelectorAll<HTMLElement>('button:not([disabled])');
    if (!focusable?.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (this.active() === null) return;
    if (event.key === 'Escape') this.close();
    else if (event.key === 'ArrowLeft') this.prev();
    else if (event.key === 'ArrowRight') this.next();
  }

  private step(delta: number): void {
    const current = this.active();
    if (!current) return;
    const count = this.items.length;
    this.active.set({ value: (current.value + delta + count) % count });
  }
}
