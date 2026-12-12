
import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import {
  Database,
  InventoryItem
} from '../../core/services/database';

@Component({
  selector: 'app-sales',
  imports: [FormsModule, DatePipe],
  templateUrl: './sales.html',
  styleUrl: './sales.css'
})
export class Sales implements OnInit {
  item = '';

  saleUnit = 'tablet';
  dimension1: number | null = 1;
  dimension2: number | null = 1;
  dimension3: number | null = 1;

  qty: number | null = null;
  sell: number | null = null;
  cost: number | null = null;

  similarItems: InventoryItem[] = [];
  selectedMedicine: InventoryItem | null = null;

  checking = false;
  saving = false;

  message = '';
  error = '';
  salesHistory: any[] = [];

  constructor(
    private db: Database,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.loadSalesHistory();
  }

  onItemChanged() {
    this.similarItems = [];
    this.selectedMedicine = null;
    this.message = '';
    this.error = '';
  }

  async checkMedicine() {
    const name = this.item.trim();

    this.similarItems = [];
    this.selectedMedicine = null;
    this.message = '';
    this.error = '';

    if (!name) return;

    this.checking = true;

    try {
      this.similarItems = await this.db.findSimilarItems(name);

      if (this.similarItems.length === 0) {
        this.error = 'Medicine not found. Add it through Inventory first.';
      }
    } catch {
      this.error = 'Could not check the inventory.';
    } finally {
      this.checking = false;
      this.cdr.markForCheck();
    }
  }

  useExistingMedicine(medicine: InventoryItem) {
    this.selectedMedicine = medicine;
    this.sell = medicine.sell;
    this.cost = medicine.cost;

    this.saleUnit =
      medicine.baseUnit === 'syrup' ? 'syrup' : 'tablet';

    this.dimension1 = 1;
    this.dimension2 = 1;
    this.dimension3 = 1;
    this.qty = null;

    this.message = '';
    this.error = '';
  }

  get saleMultiplier(): number {
    if (this.saleUnit === 'tablet' || this.saleUnit === 'syrup') {
      return 1;
    }

    const dimensions =
      this.saleUnit === 'box'
        ? [this.dimension1, this.dimension2, this.dimension3]
        : [this.dimension1, this.dimension2];

    if (
      dimensions.some(value =>
        value === null ||
        !Number.isInteger(value) ||
        value <= 0
      )
    ) {
      return 0;
    }

    return dimensions.reduce<number>(
      (total, value) => total * Number(value),
      1
    );
  }

  get quantityInSmallestUnit(): number {
    if (this.qty === null || !Number.isInteger(this.qty) || this.qty <= 0) {
      return 0;
    }

    return this.qty * this.saleMultiplier;
  }

  get availableInSaleUnit(): number {
    if (!this.selectedMedicine || this.saleMultiplier <= 0) return 0;

    return Math.floor(
      this.selectedMedicine.stock / this.saleMultiplier
    );
  }

  async loadSalesHistory() {
    try {
      this.salesHistory = await this.db.getSales();
      this.cdr.markForCheck();
    } catch (err) {
      console.error('Could not load sales history:', err);
    }
  }

  async recordSale() {
    this.message = '';
    this.error = '';

    if (this.saving) return;

    if (!this.selectedMedicine) {
      this.error = 'Select an existing medicine first.';
      return;
    }

    if (
      this.qty === null ||
      !Number.isInteger(this.qty) ||
      this.qty <= 0 ||
      this.saleMultiplier <= 0 ||
      this.sell === null ||
      !Number.isFinite(this.sell) ||
      this.sell < 0 ||
      this.cost === null ||
      !Number.isFinite(this.cost) ||
      this.cost < 0
    ) {
      this.error = 'Please enter valid sale information.';
      return;
    }

    const convertedQuantity = this.quantityInSmallestUnit;

    if (this.selectedMedicine.stock < convertedQuantity) {
      this.error = `Insufficient stock. Available: ${this.availableInSaleUnit} ${this.saleUnit}(s).`;
      return;
    }

    if (this.selectedMedicine.id === undefined) {
      this.error = 'Invalid medicine record.';
      return;
    }

    this.saving = true;

    try {
      await this.db.addSale(
        this.selectedMedicine.id,
        convertedQuantity,
        this.sell,
        this.cost
      );

      this.message = 'Sale recorded successfully. Stock updated.';

      await this.loadSalesHistory();

      this.item = '';
      this.saleUnit = 'tablet';
      this.dimension1 = 1;
      this.dimension2 = 1;
      this.dimension3 = 1;
      this.qty = null;
      this.sell = null;
      this.cost = null;
      this.similarItems = [];
      this.selectedMedicine = null;

    } catch (err) {
      this.error = err instanceof Error
        ? err.message
        : 'Could not record sale.';
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }
}
