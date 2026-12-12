
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Database,
  InventoryItem
} from '../../core/services/database';

@Component({
  selector: 'app-inventory',
  imports: [FormsModule],
  templateUrl: './inventory.html',
  styleUrl: './inventory.css'
})
export class Inventory implements OnInit {
  items: InventoryItem[] = [];

  itemName = '';
  baseUnit = 'tablet';

  dimension1: number | null = 1;
  dimension2: number | null = 1;
  dimension3: number | null = 1;

  stock: number | null = null;
  cost: number | null = null;
  sell: number | null = null;

  similarItems: InventoryItem[] = [];
  createSeparate = false;
  pendingStock: number | null = null;
  pendingBaseUnit = '';

  editingStockId: number | null = null;
  stockEdits: Record<number, number> = {};

  message = '';
  error = '';
  saving = false;

  constructor(
    private db: Database,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    await this.loadInventory();
  }

  async loadInventory() {
    this.items = await this.db.getInventory();

    for (const item of this.items) {
      if (item.id !== undefined && this.stockEdits[item.id] === undefined) {
        this.stockEdits[item.id] = item.stock;
      }
    }

    this.cdr.markForCheck();
  }

  resetForm() {
    this.itemName = '';
    this.baseUnit = 'tablet';
    this.dimension1 = 1;
    this.dimension2 = 1;
    this.dimension3 = 1;
    this.stock = null;
    this.cost = null;
    this.sell = null;
    this.similarItems = [];
    this.pendingStock = null;
    this.pendingBaseUnit = '';
    this.createSeparate = false;
  }

  async addMedicine() {
    this.error = '';
    this.message = '';

    if (this.saving) return;

    if (!this.itemName.trim()) {
      this.error = 'Enter the medicine name.';
      return;
    }

    const dimensions =
      this.baseUnit === 'box'
        ? [this.dimension1, this.dimension2, this.dimension3]
        : this.baseUnit === 'strip'
          ? [this.dimension1, this.dimension2]
          : [1];

    if (
      dimensions.some(value =>
        value === null ||
        !Number.isInteger(value) ||
        value <= 0
      )
    ) {
      this.error = 'Enter valid unit quantities.';
      return;
    }

    const enteredQuantity =
      this.baseUnit === 'tablet' || this.baseUnit === 'syrup'
        ? this.dimension1
        : this.stock;

    if (
      enteredQuantity === null ||
      !Number.isInteger(enteredQuantity) ||
      enteredQuantity <= 0
    ) {
      this.error = 'Enter a valid stock quantity.';
      return;
    }

    if (
      this.cost === null ||
      !Number.isFinite(this.cost) ||
      this.cost < 0 ||
      this.sell === null ||
      !Number.isFinite(this.sell) ||
      this.sell < 0
    ) {
      this.error = 'Enter valid buying and selling prices.';
      return;
    }

    const multiplier = dimensions.reduce<number>(
      (total, value) => total * Number(value),
      1
    );

    this.pendingStock = Number(enteredQuantity) * multiplier;

    // Strip and Box stock is stored as individual tablets.
    this.pendingBaseUnit =
      this.baseUnit === 'strip' || this.baseUnit === 'box'
        ? 'tablet'
        : this.baseUnit;

    this.saving = true;

    try {
      if (!this.createSeparate) {
        const matches = await this.db.findSimilarItems(this.itemName);

        if (matches.length > 0) {
          this.similarItems = matches;
          return;
        }
      }

      await this.saveMedicine();
    } catch (err) {
      this.error = err instanceof Error
        ? err.message
        : 'Could not add medicine.';
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  private async saveMedicine() {
    if (
      this.pendingStock === null ||
      !this.pendingBaseUnit ||
      this.cost === null ||
      this.sell === null
    ) {
      throw new Error('Missing medicine information.');
    }

    await this.db.addInventoryItem(
      this.itemName.trim(),
      this.pendingStock,
      this.cost,
      this.sell,
      this.pendingBaseUnit,
      [],
      this.baseUnit === 'box'
        ? [this.dimension1!, this.dimension2!, this.dimension3!]
        : this.baseUnit === 'strip'
          ? [this.dimension1!, this.dimension2!]
          : [1]
    );

    this.message = 'Medicine added successfully.';
    this.resetForm();
    await this.loadInventory();
  }

  async mergeIntoExisting(medicine: InventoryItem) {
    this.error = '';
    this.message = '';

    if (
      medicine.id === undefined ||
      this.pendingStock === null ||
      !this.pendingBaseUnit
    ) return;

    this.saving = true;

    try {
      const current = await this.db.inventory.get(medicine.id);

      if (!current) throw new Error('Medicine not found.');

      if (current.baseUnit !== this.pendingBaseUnit) {
        throw new Error('The existing medicine uses a different unit.');
      }

      await this.db.correctStock(
        medicine.id,
        current.stock + this.pendingStock
      );

      this.message = `Stock updated for ${current.item}.`;
      this.resetForm();
      await this.loadInventory();
    } catch (err) {
      this.error = err instanceof Error
        ? err.message
        : 'Could not update stock.';
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }

  editStock(item: InventoryItem) {
    if (item.id === undefined) return;

    this.stockEdits[item.id] = item.stock;
    this.editingStockId = item.id;
  }

  async correctStock(item: InventoryItem) {
    this.error = '';
    this.message = '';

    if (item.id === undefined) return;

    const newStock = this.stockEdits[item.id];

    if (!Number.isInteger(newStock) || newStock < 0) {
      this.error = 'Stock must be a valid whole number.';
      return;
    }

    try {
      await this.db.correctStock(item.id, newStock);
      this.message = `Stock corrected for ${item.item}.`;
      this.editingStockId = null;
      await this.loadInventory();
    } catch (err) {
      this.error = err instanceof Error
        ? err.message
        : 'Could not correct stock.';
    }

    this.cdr.markForCheck();
  }
}
