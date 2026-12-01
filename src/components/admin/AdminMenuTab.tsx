import { Copy, Edit3, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import type {
  DrinkCategory,
  InventoryItem,
  MenuItem,
  RecipeIngredientUsage,
  StaffRole,
} from '../../types/kavezo';
import { formatBDT, hasRolePermission, sanitizeImageUrl } from '../../utils/cafeLogic';
import { DrinkVisual } from '../DrinkVisual';

interface AdminMenuTabProps {
  menuItems: MenuItem[];
  inventory: InventoryItem[];
  userRole: StaffRole;
  onAddMenuItem: (payload: Partial<MenuItem>) => Promise<void>;
  onUpdateMenuItem: (id: string, payload: Partial<MenuItem>) => Promise<void>;
  onDuplicateMenuItem: (id: string) => Promise<void>;
  onDeleteMenuItem: (id: string) => Promise<void>;
}

const CATEGORIES: DrinkCategory[] = [
  'Hot Coffee',
  'Iced Coffee',
  'Freeze Blended',
  'Mojitos',
  'Iced Tea',
  'Milkshakes',
];

const ITEMS_PER_PAGE = 12;

export function AdminMenuTab({
  menuItems,
  inventory,
  userRole,
  onAddMenuItem,
  onUpdateMenuItem,
  onDuplicateMenuItem,
  onDeleteMenuItem,
}: AdminMenuTabProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | DrinkCategory>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'name' | 'price-asc' | 'price-desc'>('featured');
  const [page, setPage] = useState(1);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Editor state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<DrinkCategory>('Hot Coffee');
  const [price, setPrice] = useState(200);
  const [largeDelta, setLargeDelta] = useState(40);
  const [prepMinutes, setPrepMinutes] = useState(6);
  const [description, setDescription] = useState('');
  const [tastingNotes, setTastingNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isSignature, setIsSignature] = useState(false);
  const [isPopular, setIsPopular] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [available, setAvailable] = useState(true);
  const [stockStatus, setStockStatus] = useState<'in-stock' | 'out-of-stock'>('in-stock');
  const [recipe, setRecipe] = useState<RecipeIngredientUsage[]>([]);

  const canFullEdit = hasRolePermission(userRole, ['Super Admin', 'Manager']);
  const canToggleStock = hasRolePermission(userRole, ['Super Admin', 'Manager', 'Cashier']);

  const filtered = menuItems
    .filter((item) => {
      if (catFilter !== 'All' && item.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      return (b.isSignature ? 2 : 0) + (b.isPopular ? 1 : 0) - ((a.isSignature ? 2 : 0) + (a.isPopular ? 1 : 0));
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE);

  const openAddModal = () => {
    setEditingItem(null);
    setName('');
    setCategory('Hot Coffee');
    setPrice(200);
    setLargeDelta(40);
    setPrepMinutes(6);
    setDescription('');
    setTastingNotes('');
    setImageUrl('');
    setIsSignature(false);
    setIsPopular(false);
    setIsNew(true);
    setAvailable(true);
    setStockStatus('in-stock');
    setRecipe([]);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setPrice(item.price);
    const largeVariant = item.variants?.find((v) => v.label === 'Large');
    setLargeDelta(largeVariant?.priceDelta ?? 40);
    setPrepMinutes(item.prepMinutes);
    setDescription(item.description);
    setTastingNotes(item.tastingNotes);
    setImageUrl(item.image ?? '');
    setIsSignature(Boolean(item.isSignature));
    setIsPopular(Boolean(item.isPopular));
    setIsNew(Boolean(item.isNew));
    setAvailable(item.available);
    setStockStatus(item.stockStatus === 'out-of-stock' ? 'out-of-stock' : 'in-stock');
    setRecipe(item.recipe ?? []);
    setFormError(null);
    setEditorOpen(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_400_000) {
      setFormError('Please select an image smaller than 1.4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const safe = sanitizeImageUrl(result);
      if (!safe) {
        setFormError('Unsupported image format. Please upload PNG, JPG, or WEBP.');
        return;
      }
      setFormError(null);
      setImageUrl(safe);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError('Drink name must be at least 2 characters.');
      return;
    }
    const safeImg = imageUrl.trim() ? sanitizeImageUrl(imageUrl.trim()) : undefined;
    if (imageUrl.trim() && !safeImg) {
      setFormError('Image URL must be an https:// link or uploaded PNG/JPG/WEBP under 2MB.');
      return;
    }

    const payload: Partial<MenuItem> = {
      name: name.trim(),
      category,
      price: Math.max(50, Math.round(price)),
      prepMinutes: Math.max(1, Math.min(30, Math.round(prepMinutes))),
      description:
        description.trim() || `Freshly prepared ${category.toLowerCase()} specialty at KÁVÉZÓ.`,
      tastingNotes: tastingNotes.trim() || 'House specialty blend',
      image: safeImg,
      isSignature,
      isPopular,
      isNew,
      available,
      stockStatus,
      variants: [
        { label: 'Regular', priceDelta: 0 },
        { label: 'Large', priceDelta: Math.max(0, Math.round(largeDelta)) },
      ],
      recipe: recipe.filter((r) => r.inventoryItemId && r.quantityPerCup > 0),
    };

    try {
      if (editingItem) {
        await onUpdateMenuItem(editingItem.id, payload);
      } else {
        await onAddMenuItem(payload);
      }
      setEditorOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save menu item.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-3xl border border-[#E5DACB] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7668]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search 38+ drinks..."
              aria-label="Search menu catalog"
              className="h-10 w-full rounded-full border border-[#DFD3C3] bg-[#FAF6F0] pl-10 pr-4 text-xs text-[#361C11] focus:border-[#B83B14] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter menu by category"
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value as 'All' | DrinkCategory);
              setPage(1);
            }}
            className="h-10 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs font-semibold text-[#361C11]"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort menu catalog"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-10 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs font-semibold text-[#361C11]"
          >
            <option value="featured">Featured</option>
            <option value="name">Name A–Z</option>
            <option value="price-asc">Price Low–High</option>
            <option value="price-desc">Price High–Low</option>
          </select>
        </div>

        {canFullEdit && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#B83B14] px-5 text-xs font-bold text-white hover:bg-[#9E310F] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add New Drink</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {pageItems.map((item) => {
          const isOut = item.stockStatus === 'out-of-stock';
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-3xl border border-[#E5DACB] bg-white p-4"
            >
              <div className="flex items-start gap-3">
                <DrinkVisual
                  name={item.name}
                  category={item.category}
                  image={item.image}
                  visual={item.visual}
                  className="h-16 w-16 shrink-0 rounded-2xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#8A7668]">{item.category}</span>
                    {item.isSignature && (
                      <span className="rounded-full bg-[#FFF3ED] px-2 py-0.5 text-[10px] font-bold text-[#B83B14]">
                        Signature
                      </span>
                    )}
                    {isOut && (
                      <span className="rounded-full bg-[#FDECEA] px-2 py-0.5 text-[10px] font-bold text-[#C62828]">
                        Out of Stock
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-extrabold text-[#361C11] truncate">
                    {item.name}
                  </h3>
                  <p className="text-xs font-bold text-[#B83B14] tabular-nums">
                    {formatBDT(item.price)} · ~{item.prepMinutes} mins
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE7DC] pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {canToggleStock && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateMenuItem(item.id, { available: !item.available })
                        }
                        className={`h-8 rounded-full px-3 text-[11px] font-bold cursor-pointer ${
                          item.available
                            ? 'bg-[#E8F5E9] text-[#2E7D32]'
                            : 'bg-[#F0EAE1] text-[#6B584C]'
                        }`}
                      >
                        {item.available ? 'Listed' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onUpdateMenuItem(item.id, {
                            stockStatus: isOut ? 'in-stock' : 'out-of-stock',
                          })
                        }
                        className={`h-8 rounded-full px-3 text-[11px] font-bold cursor-pointer ${
                          isOut
                            ? 'bg-[#FDECEA] text-[#C62828]'
                            : 'border border-[#DFD3C3] bg-[#FAF6F0] text-[#361C11]'
                        }`}
                      >
                        {isOut ? 'Mark In Stock' : 'Mark Out of Stock'}
                      </button>
                    </>
                  )}
                </div>

                {canFullEdit && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DFD3C3] text-[#361C11] hover:border-[#B83B14] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDuplicateMenuItem(item.id)}
                      aria-label={`Duplicate ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DFD3C3] text-[#361C11] hover:border-[#B83B14] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F2C6C2] text-[#C62828] hover:bg-[#FDECEA] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-[#E5DACB] bg-white px-4 py-3 text-xs">
          <span className="text-[#6B584C] tabular-nums">
            Page {safePage} of {totalPages} ({filtered.length} drinks)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 rounded-full border border-[#DFD3C3] px-3 font-bold text-[#361C11] disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 rounded-full border border-[#DFD3C3] px-3 font-bold text-[#361C11] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Drink Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditorOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? `Edit ${editingItem.name}` : 'Add New Drink'}
        >
          <div
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl border border-[#E5DACB] bg-[#FAF6F0] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold text-[#361C11]">
                {editingItem ? `Edit ${editingItem.name}` : 'Add New KÁVÉZÓ Drink'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close editor"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white border border-[#E5DACB] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              {formError && (
                <p className="rounded-xl bg-[#FDECEA] px-3 py-2 text-xs font-semibold text-[#C62828]">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#361C11] mb-1">Drink Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Pistachio Cream Latte"
                    className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3 text-sm text-[#361C11]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#361C11] mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DrinkCategory)}
                    className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3 text-sm text-[#361C11]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#361C11] mb-1">Price (BDT)</label>
                  <input
                    type="number"
                    min={50}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3 text-sm text-[#361C11] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#361C11] mb-1">Large +BDT</label>
                  <input
                    type="number"
                    min={0}
                    value={largeDelta}
                    onChange={(e) => setLargeDelta(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3 text-sm text-[#361C11] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#361C11] mb-1">Prep (mins)</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={prepMinutes}
                    onChange={(e) => setPrepMinutes(Number(e.target.value))}
                    className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3 text-sm text-[#361C11] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#361C11] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short tasting story shown on menu card and modal..."
                  className="w-full rounded-xl border border-[#DFD3C3] bg-white p-3 text-sm text-[#361C11]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#361C11] mb-1">Tasting Notes</label>
                  <input
                    type="text"
                    value={tastingNotes}
                    onChange={(e) => setTastingNotes(e.target.value)}
                    placeholder="Roasted hazelnut, dark cocoa"
                    className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3 text-xs text-[#361C11]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#361C11] mb-1">Image URL or Upload</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://... or upload"
                      className="h-10 flex-1 rounded-xl border border-[#DFD3C3] bg-white px-3 text-xs text-[#361C11]"
                    />
                    <label className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#DFD3C3] bg-white px-3 text-xs font-bold text-[#361C11] cursor-pointer hover:border-[#B83B14]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>File</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleImageUpload} />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs text-[#361C11]">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={isSignature} onChange={(e) => setIsSignature(e.target.checked)} className="accent-[#B83B14]" />
                  <span>Signature</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={isPopular} onChange={(e) => setIsPopular(e.target.checked)} className="accent-[#B83B14]" />
                  <span>Popular</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="accent-[#B83B14]" />
                  <span>New Badge</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} className="accent-[#B83B14]" />
                  <span>Visible on Menu</span>
                </label>
              </div>

              {/* Recipe Auto-Deduction Mapping */}
              <div className="rounded-2xl border border-[#E5DACB] bg-white p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#361C11]">
                    Inventory Recipe (Auto-deducted per cup)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRecipe((prev) => [
                        ...prev,
                        { inventoryItemId: inventory[0]?.id ?? '', quantityPerCup: 18 },
                      ])
                    }
                    className="text-xs font-bold text-[#B83B14] hover:underline cursor-pointer"
                  >
                    + Add Ingredient
                  </button>
                </div>
                {recipe.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={row.inventoryItemId}
                      onChange={(e) =>
                        setRecipe((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, inventoryItemId: e.target.value } : r
                          )
                        )
                      }
                      className="h-9 flex-1 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-2.5 text-xs"
                    >
                      {inventory.map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.name} ({inv.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0.1}
                      step="0.5"
                      value={row.quantityPerCup}
                      onChange={(e) =>
                        setRecipe((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, quantityPerCup: Number(e.target.value) } : r
                          )
                        )
                      }
                      className="h-9 w-24 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-2.5 text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setRecipe((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs font-bold text-[#C62828] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-10 rounded-full border border-[#DFD3C3] bg-white px-5 text-xs font-bold text-[#5A463B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-full bg-[#B83B14] px-6 text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
                >
                  {editingItem ? 'Save Changes' : 'Add to Menu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeleteTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete drink"
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-[#E5DACB] bg-white p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-extrabold text-[#361C11]">
              Remove “{deleteTarget.name}”?
            </h3>
            <p className="text-xs text-[#6B584C]">
              This removes the drink from KÁVÉZÓ&apos;s live storefront menu. Existing order history stays intact.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 rounded-full border border-[#DFD3C3] px-4 text-xs font-bold text-[#5A463B] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  void onDeleteMenuItem(id);
                }}
                className="h-9 rounded-full bg-[#C62828] px-4 text-xs font-bold text-white cursor-pointer"
              >
                Delete Drink
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
