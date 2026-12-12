
import { Injectable } from '@angular/core';

type ModelData = Record<string, any>;

export interface ClassPrediction {
  code: string;
  name: string;
  units: number;
  mixEstimate: number;
  confidenceSamples: number;
}

export interface HourPrediction {
  date: Date;
  totalUnits: number;
  busyScore: number;
  medicines: ClassPrediction[];
}

@Injectable({
  providedIn: 'root'
})
export class PredictionService {
  private models: {
    mix: ModelData;
    seasonal: ModelData;
    regression: ModelData;
    classRegression: ModelData;
    busy: ModelData;
  } | null = null;

  private loadingPromise: Promise<void> | null = null;

  private readonly classNames: Record<string, string> = {
    M01AB: 'Diclofenac-type',
    M01AE: 'Ibuprofen-type',
    N02BA: 'Aspirin-type',
    N02BE: 'Paracetamol',
    N05B: 'Anxiety meds',
    N05C: 'Sleep meds',
    R03: 'Asthma inhalers',
    R06: 'Antihistamines'
  };

  async loadModels(): Promise<void> {
    if (this.models) return;

    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.loadingPromise = (async () => {
      const files = [
        'mix_matrix.json',
        'seasonal_factor.json',
        'regression_model.json',
        'class_regression.json',
        'busy_matrix.json'
      ];

      const data = await Promise.all(
        files.map(async file => {
          const response = await fetch(`/models/${file}`);

          if (!response.ok) {
            throw new Error(`Could not load ${file}`);
          }

          return response.json();
        })
      );

      this.models = {
        mix: data[0],
        seasonal: data[1],
        regression: data[2],
        classRegression: data[3],
        busy: data[4]
      };
    })();

    try {
      await this.loadingPromise;
    } catch (error) {
      this.loadingPromise = null;
      throw error;
    }
  }

  predictHour(date: Date): HourPrediction {
    if (!this.models) {
      throw new Error('Prediction models have not been loaded.');
    }

    const {
      mix,
      seasonal,
      regression,
      classRegression,
      busy
    } = this.models;

    const hour = date.getHours();
    const month = date.getMonth() + 1;

    const weekdays = [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday'
    ];

    const weekday = weekdays[date.getDay()];

    // Python weekday numbering: Monday = 0, Sunday = 6.
    const weekdayIndex = (date.getDay() + 6) % 7;

    const isWinter =
      month === 12 || month === 1 || month === 2 ? 1 : 0;

    // Italian holiday dates are intentionally not used.
    const holidayTwoDaysAgo = 0;

    // Predict total units using regression_model.json.
    const totalWeights = regression['weights'];
    let totalUnits = regression['base'];

    totalUnits += totalWeights[`h_${hour}`] || 0;
    totalUnits += totalWeights[`d_${weekdayIndex}`] || 0;
    totalUnits += (totalWeights.is_winter || 0) * isWinter;
    totalUnits +=
      (totalWeights.holiday_2days_ago || 0) * holidayTwoDaysAgo;

    totalUnits = Math.max(0, totalUnits);

    // Predict individual medicine classes.
    const medicines: ClassPrediction[] =
    classRegression['classes'].map((code: string, index: number) => {
        const weights = classRegression['weights'][code];

        let units = classRegression['base'][index];

        units += weights[`h_${hour}`] || 0;
        units += weights[`d_${weekdayIndex}`] || 0;
        units += (weights.is_winter || 0) * isWinter;
        units +=
          (weights.holiday_2days_ago || 0) * holidayTwoDaysAgo;

        const seasonalFactor =
          seasonal[code]?.[String(month)] ?? 1;

        units = Math.max(0, units * seasonalFactor);

        const mixEstimate =
          (mix[weekday]?.[String(hour)]?.[code] || 0) *
          seasonalFactor;

        const confidenceSamples =
          classRegression['cell_n']?.[String(month - 1)]?.[String(hour)] || 0;

        return {
          code,
          name: this.classNames[code] || code,
          units,
          mixEstimate,
          confidenceSamples
        };
      });

    medicines.sort((a, b) => b.units - a.units);

    return {
      date: new Date(date),
      totalUnits,
      busyScore: busy[String(hour)]?.[weekday] || 0,
      medicines
    };
  }

  predictNext24Hours(): HourPrediction[] {
    const predictions: HourPrediction[] = [];
    const now = new Date();

    for (let i = 0; i < 24; i++) {
      const date = new Date(now);
      date.setHours(now.getHours() + i, 0, 0, 0);

      predictions.push(this.predictHour(date));
    }

    return predictions;
  }
}
