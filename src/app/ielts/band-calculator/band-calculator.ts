import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BAND_OPTIONS,
  calculateOverallBand,
  rawToAcademicReadingBand,
  rawToListeningBand,
} from '../ielts-data';
import { IeltsStorageService } from '../ielts-storage.service';

@Component({
  selector: 'app-band-calculator',
  imports: [FormsModule],
  templateUrl: './band-calculator.html',
  styleUrl: './band-calculator.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BandCalculator {
  protected readonly store = inject(IeltsStorageService);
  protected readonly bandOptions = BAND_OPTIONS;

  protected readonly listeningRaw = signal<number>(30);
  protected readonly readingRaw = signal<number>(30);
  protected readonly listeningBand = signal<number>(7.0);
  protected readonly readingBand = signal<number>(7.0);
  protected readonly writingBand = signal<number>(6.5);
  protected readonly speakingBand = signal<number>(6.5);

  protected readonly overallBand = computed(() =>
    calculateOverallBand(
      this.listeningBand(),
      this.readingBand(),
      this.writingBand(),
      this.speakingBand(),
    ),
  );

  protected readonly rawAverage = computed(() =>
    (
      (this.listeningBand() + this.readingBand() + this.writingBand() + this.speakingBand()) /
      4
    ).toFixed(3),
  );

  protected readonly gapToTarget = computed(() =>
    Number((this.store.targetBand() - this.overallBand()).toFixed(1)),
  );

  protected setListeningRaw(raw: number): void {
    const clean = Math.max(0, Math.min(40, Math.floor(Number(raw) || 0)));
    this.listeningRaw.set(clean);
    this.listeningBand.set(rawToListeningBand(clean));
  }

  protected setReadingRaw(raw: number): void {
    const clean = Math.max(0, Math.min(40, Math.floor(Number(raw) || 0)));
    this.readingRaw.set(clean);
    this.readingBand.set(rawToAcademicReadingBand(clean));
  }

  protected setSkillBand(
    skill: 'listening' | 'reading' | 'writing' | 'speaking',
    value: number | string,
  ): void {
    const band = Number(value);
    if (!Number.isFinite(band)) return;
    switch (skill) {
      case 'listening':
        this.listeningBand.set(band);
        break;
      case 'reading':
        this.readingBand.set(band);
        break;
      case 'writing':
        this.writingBand.set(band);
        break;
      case 'speaking':
        this.speakingBand.set(band);
        break;
    }
  }
}
