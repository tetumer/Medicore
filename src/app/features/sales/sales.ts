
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
  genericName = '';

  saleUnit = 'tablet';
  dimension1: number | null = 1;
  dimension2: number | null = 1;
  dimension3: number | null = 1;

  qty: number | null = null;
  sell: number | null = null;
  cost: number | null = null;

  // New medicine details
  newMedicine = false;
  remainingStock: number | null = null;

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
    this.newMedicine = false;
    this.genericName = '';
    this.message = '';
    this.error = '';
  }

  async checkMedicine() {
    const name = this.item.trim();

    this.similarItems = [];
    this.selectedMedicine = null;
    this.newMedicine = false;
    this.message = '';
    this.error = '';

    if (!name) return;

    this.checking = true;

    try {
      this.similarItems = await this.db.findSimilarItems(name);

      if (this.similarItems.length === 0) {
        this.newMedicine = true;
        this.error = 'Medicine not found. Enter its details below to add and sell.';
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
    this.newMedicine = false;

    this.item = medicine.item;
    this.genericName = medicine.genericName || '';
    this.sell = medicine.sell;
    this.cost = medicine.cost;

    this.saleUnit =
      medicine.baseUnit === 'syrup' ? 'syrup' : 'tablet';

    this.dimension1 = 1;
    this.dimension2 = 1;
    this.dimension3 = 1;
    this.qty = null;
    this.remainingStock = null;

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

  get remainingStockInSmallestUnit(): number {
    if (
      this.remainingStock === null ||
      !Number.isInteger(this.remainingStock) ||
      this.remainingStock < 0
    ) {
      return -1;
    }

    return this.remainingStock * this.saleMultiplier;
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

    this.saving = true;

    try {
      const convertedQuantity = this.quantityInSmallestUnit;

      if (this.selectedMedicine) {
        if (this.selectedMedicine.id === undefined) {
          throw new Error('Invalid medicine record.');
        }

        if (this.selectedMedicine.stock < convertedQuantity) {
          throw new Error(
            `Insufficient stock. Available: ${this.availableInSaleUnit} ${this.saleUnit}(s).`
          );
        }

        await this.db.addSale(
          this.selectedMedicine.id,
          convertedQuantity,
          this.sell,
          this.cost
        );

        this.message = 'Sale recorded successfully. Stock updated.';
      } else if (this.newMedicine) {
        if (
          !this.item.trim() ||
          !this.genericName.trim() ||
          this.remainingStock === null ||
          !Number.isInteger(this.remainingStock) ||
          this.remainingStock < 0
        ) {
          throw new Error('Enter the brand name, generic name, and valid remaining stock.');
        }

        await this.db.addMedicineAndSale({
          item: this.item.trim(),
          genericName: this.genericName.trim(),
          remainingStock: this.remainingStockInSmallestUnit,
          qty: convertedQuantity,
          cost: this.cost,
          sell: this.sell,
          baseUnit: this.saleUnit === 'syrup' ? 'syrup' : 'tablet'
        });

        this.message = 'Medicine added and sale recorded successfully.';
      } else {
        throw new Error('Check the medicine first or select an existing medicine.');
      }

      await this.loadSalesHistory();

      this.item = '';
      this.genericName = '';
      this.saleUnit = 'tablet';
      this.dimension1 = 1;
      this.dimension2 = 1;
      this.dimension3 = 1;
      this.qty = null;
      this.remainingStock = null;
      this.sell = null;
      this.cost = null;
      this.similarItems = [];
      this.selectedMedicine = null;
      this.newMedicine = false;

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
