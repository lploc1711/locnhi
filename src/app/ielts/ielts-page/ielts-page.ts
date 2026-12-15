import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MemberLayout } from '../../shared/member-layout/member-layout';
import { BandCalculator } from '../band-calculator/band-calculator';
import { SPEAKING_PROMPTS, TARGET_BANDS, WRITING_PROMPTS } from '../ielts-data';
import { IeltsStorageService } from '../ielts-storage.service';
import { SpeakingPractice } from '../speaking-practice/speaking-practice';
import { VocabTrainer } from '../vocab-trainer/vocab-trainer';
import { WritingLab } from '../writing-lab/writing-lab';

export type IeltsTab = 'vocab' | 'speaking' | 'writing' | 'band';

@Component({
  selector: 'app-ielts-page',
  imports: [
    FormsModule,
    MemberLayout,
    VocabTrainer,
    SpeakingPractice,
    WritingLab,
    BandCalculator,
  ],
  templateUrl: './ielts-page.html',
  styleUrl: './ielts-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IeltsPage {
  protected readonly store = inject(IeltsStorageService);
  protected readonly targetBands = TARGET_BANDS;
  protected readonly totalSpeaking = SPEAKING_PROMPTS.length;
  protected readonly totalWriting = WRITING_PROMPTS.length;
  protected readonly activeTab = signal<IeltsTab>('vocab');

  protected selectTab(tab: IeltsTab): void {
    this.activeTab.set(tab);
  }

  protected updateTargetBand(band: number | string): void {
    this.store.setTargetBand(Number(band));
  }
}
