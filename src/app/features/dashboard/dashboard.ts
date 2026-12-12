
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Database, Sale } from '../../core/services/database';
import { PredictionService } from '../../core/services/prediction';

@Component({
  selector: 'app-dashboard',
  imports: [],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  revenue = 0;
  profit = 0;
  unitsToday = 0;
  bestTime = '-';

  predictedUnits = 0;
  predictedBusyTime = '-';
  predictedTopCategory = '-';
  predictionLoading = true;
  predictionError = '';

  recentSales: Sale[] = [];
  loading = true;
  error = '';

  constructor(
    private db: Database,
    private prediction: PredictionService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    await this.loadDashboard();
  }

  async loadDashboard() {
    this.loading = true;
    this.error = '';

    try {
      const sales = await this.db.getSales();

      this.revenue = sales.reduce(
        (total, sale) => total + sale.qty * sale.sell,
        0
      );

      this.profit = sales.reduce(
        (total, sale) => total + (sale.sell - sale.cost) * sale.qty,
        0
      );

      const today = new Date();

      this.unitsToday = sales
        .filter(sale => {
          const date = new Date(sale.time);

          return date.getFullYear() === today.getFullYear() &&
            date.getMonth() === today.getMonth() &&
            date.getDate() === today.getDate();
        })
        .reduce((total, sale) => total + sale.qty, 0);

      const hourTotals: Record<number, number> = {};

      for (const sale of sales) {
        const hour = new Date(sale.time).getHours();
        hourTotals[hour] = (hourTotals[hour] || 0) + sale.qty;
      }

      const bestHour = Object.entries(hourTotals)
        .sort((a, b) => b[1] - a[1])[0];

      this.bestTime = bestHour
        ? `${String(bestHour[0]).padStart(2, '0')}:00`
        : '-';

      this.recentSales = sales.slice(0, 5);

    } catch (err) {
      console.error('Dashboard loading error:', err);

      this.error = err instanceof Error
        ? err.message
        : String(err);
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }

    await this.loadPrediction();
  }

  async loadPrediction() {
    this.predictionLoading = true;
    this.predictionError = '';

    try {
      await this.prediction.loadModels();

      const forecasts = this.prediction.predictNext24Hours();

      this.predictedUnits = forecasts.reduce(
        (total, hour) => total + hour.totalUnits,
        0
      );

      const busiest = forecasts.reduce(
        (best, hour) =>
          hour.totalUnits > best.totalUnits ? hour : best
      );

      this.predictedBusyTime = busiest
        ? new Date(busiest.date).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })
        : '-';

      const categoryTotals: Record<string, number> = {};

      for (const hour of forecasts) {
        for (const medicine of hour.medicines) {
          categoryTotals[medicine.name] =
            (categoryTotals[medicine.name] || 0) + medicine.units;
        }
      }

      const topCategory = Object.entries(categoryTotals)
        .sort((a, b) => b[1] - a[1])[0];

      this.predictedTopCategory = topCategory
        ? topCategory[0]
        : '-';

    } catch (err) {
      console.error('Prediction loading error:', err);

      this.predictionError = err instanceof Error
        ? err.message
        : 'Could not load predictions.';
    } finally {
      this.predictionLoading = false;
      this.cdr.markForCheck();
    }
  }

  formatDate(value: Date): string {
    return new Date(value).toLocaleString();
  }
}
