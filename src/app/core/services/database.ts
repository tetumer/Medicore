
import { Injectable } from '@angular/core';
import Dexie, { Table } from 'dexie';

export interface PackagingUnit {
  name: string;
  quantity: number;
  parentUnit: string;
}

export interface Sale {
  id?: number;
  inventoryId: number;
  item: string;
  qty: number;
  sell: number;
  cost: number;
  left: number;
  time: Date;
}

export type ItemStatus = 'best' | 'good' | 'normal';

export interface InventoryItem {
  id?: number;
  item: string;
  normalizedItem: string;
  stock: number;
  cost: number;
  sell: number;
  status: ItemStatus;
  baseUnit: string;
  packagingUnits: PackagingUnit[];
  dimensions: number[];
}

@Injectable({
  providedIn: 'root'
})
export class Database extends Dexie {
  sales!: Table<Sale, number>;
  inventory!: Table<InventoryItem, number>;

  constructor() {
    super('MedicoreDB');

    this.version(1).stores({
      sales: '++id, item, time',
      inventory: '++id, normalizedItem, status'
    });

    this.version(2).stores({
      sales: '++id, inventoryId, item, time',
      inventory: '++id, normalizedItem, status'
    });

    this.version(3)
      .stores({
        sales: '++id, inventoryId, item, time',
        inventory: '++id, normalizedItem, status'
      })
      .upgrade(async transaction => {
        await transaction.table('inventory').toCollection().modify(
          (medicine: any) => {
            medicine.baseUnit = 'unit';
            medicine.packagingUnits = [];
          }
        );
      });

    this.version(4)
      .stores({
        sales: '++id, inventoryId, item, time',
        inventory: '++id, normalizedItem, status'
      })
      .upgrade(async transaction => {
        await transaction.table('inventory').toCollection().modify(
          (medicine: any) => {
            const baseUnit = medicine.baseUnit || 'unit';

            medicine.packagingUnits = (
              medicine.packagingUnits || []
            )
              .filter((p: any) =>
                p.name?.toLowerCase() !== baseUnit.toLowerCase()
              )
              .map((p: any) => ({
                name: p.name,
                quantity: p.quantity,
                parentUnit: baseUnit
              }));
          }
        );
      });

    this.version(5)
      .stores({
        sales: '++id, inventoryId, item, time',
        inventory: '++id, normalizedItem, status'
      })
      .upgrade(async transaction => {
        await transaction.table('inventory').toCollection().modify(
          (medicine: any) => {
            medicine.dimensions = medicine.dimensions || [];
          }
        );
      });
  }

  async findSimilarItems(name: string) {
    const normalized = name.trim().toLowerCase();

    return this.inventory
      .where('normalizedItem')
      .equals(normalized)
      .toArray();
  }

  getUnitMultiplier(medicine: InventoryItem, unitName: string): number {
    if (
      unitName.trim().toLowerCase() ===
      medicine.baseUnit.trim().toLowerCase()
    ) {
      return 1;
    }

    const visited = new Set<string>();

    const resolve = (name: string): number => {
      const normalized = name.trim().toLowerCase();

      if (
        normalized === medicine.baseUnit.trim().toLowerCase()
      ) {
        return 1;
      }

      if (visited.has(normalized)) {
        throw new Error('Invalid packaging configuration.');
      }

      visited.add(normalized);

      const pack = medicine.packagingUnits.find(
        p => p.name.trim().toLowerCase() === normalized
      );

      if (!pack || !Number.isInteger(pack.quantity) || pack.quantity <= 0) {
        throw new Error(`Unknown packaging unit: ${name}`);
      }

      return pack.quantity * resolve(pack.parentUnit);
    };

    return resolve(unitName);
  }

  async addInventoryItem(
    item: string,
    stock: number,
    cost: number,
    sell: number,
    baseUnit: string,
    packagingUnits: PackagingUnit[] = [],
    dimensions: number[] = []
  ) {
    const name = item.trim();
    const unit = baseUnit.trim();

    const names = packagingUnits.map(
      p => p.name.trim().toLowerCase()
    );

    if (
      !name ||
      !unit ||
      !Number.isInteger(stock) ||
      stock < 0 ||
      !Number.isFinite(cost) ||
      cost < 0 ||
      !Number.isFinite(sell) ||
      sell < 0 ||
      new Set(names).size !== names.length ||
      names.includes(unit.toLowerCase()) ||
      packagingUnits.some(p =>
        !p.name.trim() ||
        !p.parentUnit.trim() ||
        !Number.isInteger(p.quantity) ||
        p.quantity <= 0
      ) ||
      dimensions.some(d => !Number.isFinite(d) || d <= 0)
    ) {
      throw new Error('Invalid inventory information.');
    }

    return this.inventory.add({
      item: name,
      normalizedItem: name.toLowerCase(),
      stock,
      cost,
      sell,
      status: 'normal',
      baseUnit: unit,
      packagingUnits,
      dimensions
    });
  }

  async addSale(inventoryId: number, qty: number, sell: number, cost: number) {
    if (!Number.isInteger(qty) || qty <= 0 || sell < 0 || cost < 0) {
      throw new Error('Invalid sale information.');
    }

    return this.transaction('rw', this.sales, this.inventory, async () => {
      const medicine = await this.inventory.get(inventoryId);

      if (!medicine) throw new Error('Medicine not found.');
      if (medicine.stock < qty) throw new Error('Not enough stock available.');

      const remaining = medicine.stock - qty;

      await this.inventory.update(inventoryId, {
        stock: remaining,
        sell,
        cost
      });

      return this.sales.add({
        inventoryId,
        item: medicine.item,
        qty,
        sell,
        cost,
        left: remaining,
        time: new Date()
      });
    });
  }

  async correctStock(inventoryId: number, newStock: number) {
    if (!Number.isInteger(newStock) || newStock < 0) {
      throw new Error('Invalid stock quantity.');
    }

    return this.inventory.update(inventoryId, { stock: newStock });
  }

  async getSales() {
    return this.sales.orderBy('time').reverse().toArray();
  }

  async getInventory() {
    return this.inventory.toArray();
  }
}
