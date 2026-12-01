import { AlertTriangle, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { InventoryCategory, InventoryItem, StaffRole, StockMovement } from '../../types/kavezo';
import { formatBDT, hasRolePermission } from '../../utils/cafeLogic';

interface AdminInventoryTabProps {
  inventory: InventoryItem[];
  stockMovements: StockMovement[];
  userRole: StaffRole;
  onAddIngredient: (payload: {
    name: string;
    category: InventoryCategory;
    unit: string;
    quantity: number;
    minStockLevel: number;
    unitCost: number;
    supplier: string;
  }) => Promise<void>;
  onAdjustStock: (
    id: string,
    payload: { type: 'purchase' | 'usage' | 'adjustment'; amount: number; note: string }
  ) => Promise<void>;
}

const INV_CATEGORIES: InventoryCategory[] = [
  'Coffee Beans',
  'Milk',
  'Sugar',
  'Chocolate',
  'Syrups',
  'Cream',
  'Tea',
  'Packaging Materials',
  'Other Ingredients',
];

export function AdminInventoryTab({
  inventory,
  stockMovements,
  userRole,
  onAddIngredient,
  onAdjustStock,
}: AdminInventoryTabProps) {
  const [lowOnly, setLowOnly] = useState(false);
  const [catFilter, setCatFilter] = useState<'All' | InventoryCategory>('All');
  const [addOpen, setAddOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<InventoryCategory>('Coffee Beans');
  const [newUnit, setNewUnit] = useState('g');
  const [newQty, setNewQty] = useState(1000);
  const [newMin, setNewMin] = useState(250);
  const [newCost, setNewCost] = useState(1.5);
  const [newSupplier, setNewSupplier] = useState('');

  const [adjustTarget, setAdjustTarget] = useState<InventoryItem | null>(null);
  const [adjustType, setAdjustType] = useState<'purchase' | 'usage'>('purchase');
  const [adjustAmount, setAdjustAmount] = useState(500);
  const [adjustNote, setAdjustNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canAdd = hasRolePermission(userRole, ['Super Admin', 'Manager']);
  const canAdjust = hasRolePermission(userRole, ['Super Admin', 'Manager', 'Kitchen Staff']);

  const lowCount = inventory.filter((i) => i.quantity <= i.minStockLevel).length;
  const visible = inventory.filter((i) => {
    if (lowOnly && i.quantity > i.minStockLevel) return false;
    if (catFilter !== 'All' && i.category !== catFilter) return false;
    return true;
  });

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onAddIngredient({
        name: newName.trim(),
        category: newCat,
        unit: newUnit.trim() || 'g',
        quantity: newQty,
        minStockLevel: newMin,
        unitCost: newCost,
        supplier: newSupplier.trim() || 'Local Supplier',
      });
      setNewName('');
      setNewSupplier('');
      setAddOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add ingredient.');
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setError(null);
    try {
      await onAdjustStock(adjustTarget.id, {
        type: adjustType,
        amount: adjustAmount,
        note: adjustNote.trim(),
      });
      setAdjustTarget(null);
      setAdjustNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update stock.');
    }
  };

  return (
    <div className="space-y-5">
      {lowCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F0D5C5] bg-[#FFF4EE] px-4 py-3 text-xs">
          <span className="inline-flex items-center gap-2 font-bold text-[#B83B14]">
            <AlertTriangle className="h-4 w-4" />
            {lowCount} ingredient{lowCount === 1 ? '' : 's'} at or below minimum threshold
          </span>
          <button
            type="button"
            onClick={() => setLowOnly((prev) => !prev)}
            className="rounded-full bg-[#B83B14] px-3.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
          >
            {lowOnly ? 'Show All Stock' : 'Filter Low Stock'}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E5DACB] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter inventory category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'All' | InventoryCategory)}
            className="h-10 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-4 text-xs font-semibold text-[#361C11]"
          >
            <option value="All">All Ingredient Categories</option>
            {INV_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAddOpen(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#B83B14] px-5 text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Ingredient</span>
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-2xl bg-[#FDECEA] px-4 py-3 text-xs font-semibold text-[#C62828]">
          {error}
        </p>
      )}

      {/* Stock Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {visible.map((item) => {
          const isLow = item.quantity <= item.minStockLevel;
          return (
            <div
              key={item.id}
              className={`rounded-3xl border p-4 space-y-3 ${
                isLow ? 'border-[#F0B8A4] bg-[#FFF9F6]' : 'border-[#E5DACB] bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A7668]">
                    {item.category}
                  </span>
                  <h3 className="font-display text-base font-extrabold text-[#361C11]">
                    {item.name}
                  </h3>
                  <p className="text-xs text-[#6B584C]">
                    Supplier: {item.supplier} · {formatBDT(item.unitCost)}/{item.unit}
                  </p>
                </div>

                <div className="text-right tabular-nums">
                  <p
                    className={`font-display text-xl font-extrabold ${
                      isLow ? 'text-[#B83B14]' : 'text-[#361C11]'
                    }`}
                  >
                    {item.quantity} {item.unit}
                  </p>
                  <p className="text-[11px] text-[#8A7668]">
                    Min: {item.minStockLevel} {item.unit}
                  </p>
                </div>
              </div>

              {canAdjust && (
                <div className="flex flex-wrap gap-2 border-t border-[#EFE7DC] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustTarget(item);
                      setAdjustType('purchase');
                      setAdjustAmount(500);
                      setAdjustNote('Restock delivery');
                    }}
                    className="h-8 rounded-full bg-[#2E7D32] px-3.5 text-xs font-bold text-white hover:bg-[#256628] cursor-pointer"
                  >
                    + Purchase Restock
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustTarget(item);
                      setAdjustType('usage');
                      setAdjustAmount(100);
                      setAdjustNote('Bar calibration / spoilage');
                    }}
                    className="h-8 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs font-bold text-[#361C11] hover:border-[#B83B14] cursor-pointer"
                  >
                    - Log Usage
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Stock Movement Log */}
      <div className="rounded-3xl border border-[#E5DACB] bg-white p-5 space-y-3">
        <h3 className="font-display text-lg font-extrabold text-[#361C11]">
          Recent Stock Movements
        </h3>
        {stockMovements.length === 0 ? (
          <p className="text-xs text-[#8A7668]">No stock adjustments logged yet.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {stockMovements.slice(0, 20).map((mov) => (
              <div
                key={mov.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF6F0] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-[#361C11]">{mov.itemName}</span>{' '}
                  <span className="text-[#6B584C]">· {mov.note}</span>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span
                    className={`font-extrabold ${
                      mov.delta >= 0 ? 'text-[#2E7D32]' : 'text-[#B83B14]'
                    }`}
                  >
                    {mov.delta >= 0 ? `+${mov.delta}` : mov.delta} {mov.unit}
                  </span>
                  <span className="text-[11px] text-[#8A7668]">
                    {mov.actor} · {mov.createdAt.slice(0, 10)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Ingredient Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setAddOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Add new ingredient"
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#E5DACB] bg-white p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#361C11]">
                New Inventory Ingredient
              </h3>
              <button type="button" onClick={() => setAddOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddSubmit} className="space-y-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ingredient name (e.g. Pistachio Paste)"
                className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as InventoryCategory)}
                  className="h-10 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs"
                >
                  {INV_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  placeholder="Unit (g, ml, pcs)"
                  className="h-10 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] font-bold text-[#6B584C]">
                  Opening Qty
                  <input
                    type="number"
                    min={0}
                    value={newQty}
                    onChange={(e) => setNewQty(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-2.5 text-sm text-[#361C11]"
                  />
                </label>
                <label className="text-[11px] font-bold text-[#6B584C]">
                  Min Alert
                  <input
                    type="number"
                    min={0}
                    value={newMin}
                    onChange={(e) => setNewMin(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-2.5 text-sm text-[#361C11]"
                  />
                </label>
                <label className="text-[11px] font-bold text-[#6B584C]">
                  Cost / Unit
                  <input
                    type="number"
                    min={0}
                    step="0.05"
                    value={newCost}
                    onChange={(e) => setNewCost(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-2.5 text-sm text-[#361C11]"
                  />
                </label>
              </div>
              <input
                type="text"
                value={newSupplier}
                onChange={(e) => setNewSupplier(e.target.value)}
                placeholder="Supplier name"
                className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm"
              />
              <button
                type="submit"
                className="h-10 w-full rounded-full bg-[#B83B14] text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
              >
                Add to Stock
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setAdjustTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Adjust stock for ${adjustTarget.name}`}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-[#E5DACB] bg-white p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-extrabold text-[#361C11]">
              {adjustType === 'purchase' ? 'Restock' : 'Deduct'}: {adjustTarget.name}
            </h3>
            <form onSubmit={handleAdjustSubmit} className="space-y-3">
              <input
                type="number"
                min={1}
                step="0.5"
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(Number(e.target.value))}
                aria-label={`Quantity in ${adjustTarget.unit}`}
                className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm tabular-nums"
              />
              <input
                type="text"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Reason / Invoice note"
                className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="h-9 rounded-full border border-[#DFD3C3] px-4 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-[#B83B14] px-5 text-xs font-bold text-white cursor-pointer"
                >
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
