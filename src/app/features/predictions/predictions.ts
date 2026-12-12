import { DecimalPipe } from '@angular/common';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PredictionService,
  HourPrediction
} from '../../core/services/prediction';

@Component({
  selector: 'app-predictions',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './predictions.html',
  styleUrl: './predictions.css'
})
export class Predictions implements OnInit {
  loading = true;
  error = '';

  selectedDate = this.getToday();
  selectedHour = new Date().getHours();

  currentPrediction: HourPrediction | null = null;
  next24Hours: HourPrediction[] = [];

  bestHour: HourPrediction | null = null;

  constructor(
    private predictionService: PredictionService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    await this.loadPredictions();
  }

  async loadPredictions() {
    this.loading = true;
    this.error = '';

    try {
      await this.predictionService.loadModels();

      this.updateSelectedPrediction();

      this.next24Hours =
        this.predictionService.predictNext24Hours();

      this.bestHour = [...this.next24Hours].sort(
        (a, b) => b.totalUnits - a.totalUnits
      )[0] || null;

    } catch (err) {
      this.error = err instanceof Error
        ? err.message
        : 'Could not load predictions.';
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  updateSelectedPrediction() {
    if (!this.selectedDate) return;

    const [year, month, day] =
      this.selectedDate.split('-').map(Number);

    const date = new Date(
      year,
      month - 1,
      day,
      Number(this.selectedHour)
    );

    this.currentPrediction =
      this.predictionService.predictHour(date);
  }

  getToday(): string {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  formatHour(date: Date): string {
    return new Date(date).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit'
    });
  }
}
