
import { Injectable } from '@angular/core';
import { Database, Sale } from './database';

type ModelData = Record<string, any>;

interface GenericPattern {
  genericName: string;
  totalUnits: number;
  hourly: Record<string, number>;
  weekdays: Record<string, number>;
  monthly: Record<string, number>;
  samples: number;
}

interface PersonalizedData {
  totalSamples: number;
  totalUnits: number;
  hourly: Record<string, number>;
  weekdays: Record<string, number>;
  monthly: Record<string, number>;
  generics: Record<string, GenericPattern>;
  trainedAt: string;
}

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

  private personalized: PersonalizedData | null = null;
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

  constructor(private db: Database) {}

  async loadModels(): Promise<void> {
    if (this.models) return;

    if (this.loadingPromise) return this.loadingPromise;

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
          const response = await fetch(
            new URL(`models/${file}`, document.baseURI)
          );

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

      const saved = await this.db.getPersonalizedModel();

      if (saved?.data) {
        this.personalized = saved.data as PersonalizedData;
      } else {
        await this.trainPersonalizedModel();
      }
    })();

    try {
      await this.loadingPromise;
    } catch (error) {
      this.loadingPromise = null;
      throw error;
    }
  }

  async trainPersonalizedModel(): Promise<void> {
    const sales = await this.db.getSales();

    const hourly: Record<string, number> = {};
    const weekdays: Record<string, number> = {};
    const monthly: Record<string, number> = {};
    const generics: Record<string, GenericPattern> = {};

    let totalUnits = 0;
    let totalSamples = 0;

    for (const sale of sales) {
      const date = new Date(sale.time);

      if (Number.isNaN(date.getTime())) continue;

      const qty = Number(sale.qty);

      if (!Number.isFinite(qty) || qty <= 0) continue;

      const hour = String(date.getHours());
      const weekday = String(date.getDay());
      const month = String(date.getMonth() + 1);

      hourly[hour] = (hourly[hour] || 0) + qty;
      weekdays[weekday] = (weekdays[weekday] || 0) + qty;
      monthly[month] = (monthly[month] || 0) + qty;

      totalUnits += qty;
      totalSamples++;

      const genericName = sale.genericName?.trim();

      if (!genericName) continue;

      const key = genericName.toLowerCase();

      if (!generics[key]) {
        generics[key] = {
          genericName,
          totalUnits: 0,
          hourly: {},
          weekdays: {},
          monthly: {},
          samples: 0
        };
      }

      const generic = generics[key];

      generic.totalUnits += qty;
      generic.hourly[hour] =
        (generic.hourly[hour] || 0) + qty;
      generic.weekdays[weekday] =
        (generic.weekdays[weekday] || 0) + qty;
      generic.monthly[month] =
        (generic.monthly[month] || 0) + qty;
      generic.samples++;
    }

    const trained: PersonalizedData = {
      totalSamples,
      totalUnits,
      hourly,
      weekdays,
      monthly,
      generics,
      trainedAt: new Date().toISOString()
    };

    this.personalized = trained;
    await this.db.savePersonalizedModel(trained);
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
    const weekday = [
      'Sunday', 'Monday', 'Tuesday', 'Wednesday',
      'Thursday', 'Friday', 'Saturday'
    ][date.getDay()];

    const weekdayIndex = (date.getDay() + 6) % 7;
    const isWinter =
      month === 12 || month === 1 || month === 2 ? 1 : 0;

    const holidayTwoDaysAgo = 0;

    const totalWeights = regression['weights'];
    let totalUnits = regression['base'];

    totalUnits += totalWeights[`h_${hour}`] || 0;
    totalUnits += totalWeights[`d_${weekdayIndex}`] || 0;
    totalUnits += (totalWeights.is_winter || 0) * isWinter;
    totalUnits +=
      (totalWeights.holiday_2days_ago || 0) * holidayTwoDaysAgo;

    totalUnits = Math.max(0, totalUnits);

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

    const personal = this.personalized;

    if (personal && personal.totalSamples > 0) {
      const personalHourly = personal.hourly[String(hour)] || 0;
      const personalWeekday =
        personal.weekdays[String(date.getDay())] || 0;

      const hourlySamples = Object.values(personal.hourly)
        .reduce((sum, value) => sum + value, 0);

      const weekdaySamples = Object.values(personal.weekdays)
        .reduce((sum, value) => sum + value, 0);

      if (hourlySamples > 0 && weekdaySamples > 0) {
        const hourlyShare = personalHourly / hourlySamples;
        const weekdayShare = personalWeekday / weekdaySamples;

        const personalEstimate =
          personal.totalUnits *
          (hourlyShare * 0.7 + weekdayShare * 0.3);

        const weight = Math.min(personal.totalSamples / 100, 0.8);

        totalUnits =
          totalUnits * (1 - weight) +
          personalEstimate * weight;
      }

      for (const [key, generic] of Object.entries(personal.generics)) {
        const genericHourly =
          generic.hourly[String(hour)] || 0;

        const genericTotal = Object.values(generic.hourly)
          .reduce((sum, value) => sum + value, 0);

        if (genericTotal <= 0) continue;

        const genericUnits =
          generic.totalUnits * genericHourly / genericTotal;

        medicines.push({
          code: `LOCAL_${key}`,
          name: generic.genericName,
          units: genericUnits,
          mixEstimate: genericUnits,
          confidenceSamples: generic.samples
        });
      }
    }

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
