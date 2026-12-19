import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Download,
  Plus,
  QrCode,
  Search,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSchoolData } from '../../context/SchoolDataContext';
import { encodeBarcodePattern } from '../../services/libraryEngine';
import type {
  InventoryAsset,
  InventoryCategory,
  InventoryTransaction,
} from '../../types/school';

const INVENTORY_CATEGORIES: InventoryCategory[] = [
  'Computers & Laptops',
  'Furniture',
  'Laboratory Equipment',
  'Sports Equipment',
  'Stationery',
  'Electrical Appliances',
  'Classroom Equipment',
  'Other',
];

const AssetBarcodeSvg: React.FC<{ code: string }> = ({ code }) => {
  const pattern = useMemo(() => encodeBarcodePattern(code), [code]);
  const totalUnits = pattern.reduce((a, b) => a + b, 0) + pattern.length;
  let cursor = 4;

  return (
    <div className="inline-flex flex-col items-center rounded border border-slate-200 bg-white px-2 py-1">
      <svg
        viewBox={`0 0 ${totalUnits + 8} 24`}
        className="h-5 w-24"
        role="img"
        aria-label={`Asset barcode ${code}`}
      >
        {pattern.map((w, idx) => {
          const x = cursor;
          cursor += w + 1;
          return (
            <rect
              key={`${idx}-${x}`}
              x={x}
              y={2}
              width={w}
              height={20}
              fill={idx % 2 === 0 ? '#0F294A' : '#334155'}
            />
          );
        })}
      </svg>
      <span className="font-mono text-[10px] text-slate-700">{code}</span>
    </div>
  );
};

export const InventoryManagementModule: React.FC = () => {
  const { user } = useAuth();
  const { data, upsertInventoryAsset, recordInventoryTransaction } = useSchoolData();

  const [tab, setTab] = useState<'assets' | 'transactions'>('assets');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Add / Edit Asset form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [assetCode, setAssetCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InventoryCategory>('Computers & Laptops');
  const [quantity, setQuantity] = useState(10);
  const [minThreshold, setMinThreshold] = useState(3);
  const [unitPrice, setUnitPrice] = useState(25000);
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [supplier, setSupplier] = useState('');
  const [location, setLocation] = useState('Senior Computer Lab');
  const [departmentId, setDepartmentId] = useState(data.departments[0]?.id || 'dept-1');
  const [condition, setCondition] = useState<InventoryAsset['condition']>('Good');
  const [warrantyExpiry, setWarrantyExpiry] = useState('2028-03-31');

  // Transaction form
  const [txAssetId, setTxAssetId] = useState(data.inventoryAssets[0]?.id || '');
  const [txType, setTxType] = useState<InventoryTransaction['transaction_type']>('Maintenance');
  const [txDelta, setTxDelta] = useState(0);
  const [txToLocation, setTxToLocation] = useState('');
  const [txCost, setTxCost] = useState(0);
  const [txNotes, setTxNotes] = useState('');

  const actorEmail = user?.email || 'admin@royalinternationalschooldelhi.in';
  const actorRole = user?.role || 'admin';
  const actorName = user?.fullName || 'Inventory Officer';

  const deptMap = useMemo(
    () => new Map(data.departments.map((d) => [d.id, d.name])),
    [data.departments]
  );
  const assetMap = useMemo(
    () => new Map(data.inventoryAssets.map((a) => [a.id, a])),
    [data.inventoryAssets]
  );

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.inventoryAssets.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (showLowStockOnly && a.quantity > a.min_stock_threshold) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.asset_code.toLowerCase().includes(q) ||
        a.barcode.toLowerCase().includes(q) ||
        a.assigned_location.toLowerCase().includes(q) ||
        a.supplier_name.toLowerCase().includes(q)
      );
    });
  }, [data.inventoryAssets, categoryFilter, showLowStockOnly, search]);

  const kpis = useMemo(() => {
    const totalAssets = data.inventoryAssets.length;
    const totalUnits = data.inventoryAssets.reduce((s, a) => s + a.quantity, 0);
    const totalValuation = data.inventoryAssets.reduce(
      (s, a) => s + a.quantity * a.unit_price,
      0
    );
    const lowStock = data.inventoryAssets.filter((a) => a.quantity <= a.min_stock_threshold).length;
    const needsRepair = data.inventoryAssets.filter(
      (a) => a.condition === 'Needs Repair' || a.condition === 'Condemned'
    ).length;
    return { totalAssets, totalUnits, totalValuation, lowStock, needsRepair };
  }, [data.inventoryAssets]);

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const existing = editingId ? assetMap.get(editingId) : undefined;
    const code =
      assetCode.trim() || `RIS-AST-${String(data.inventoryAssets.length + 1).padStart(3, '0')}`;

    const asset: InventoryAsset = {
      id: editingId || `inv-${Date.now()}`,
      asset_code: code,
      barcode: existing?.barcode || code,
      name: name.trim(),
      category,
      quantity: Math.max(0, Number(quantity)),
      min_stock_threshold: Math.max(0, Number(minThreshold)),
      unit_price: Math.max(0, Number(unitPrice)),
      purchase_date: purchaseDate,
      supplier_name: supplier.trim() || 'Authorized School Vendor',
      assigned_location: location.trim() || 'Central Store',
      assigned_department_id: departmentId,
      condition,
      warranty_expiry: warrantyExpiry,
      last_maintenance_date: existing?.last_maintenance_date || purchaseDate,
      notes: existing?.notes || '',
      is_active: true,
      updated_at: new Date().toISOString(),
    };

    await upsertInventoryAsset(asset, actorEmail, actorRole);
    setBanner({
      ok: true,
      text: `${editingId ? 'Updated' : 'Registered'} asset "${asset.name}" (${asset.asset_code}).`,
    });
    setEditingId(null);
    setAssetCode('');
    setName('');
    setSupplier('');
  };

  const handleRecordTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const asset = assetMap.get(txAssetId);
    if (!asset) return;

    const tx: InventoryTransaction = {
      id: `itx-${Date.now()}`,
      asset_id: asset.id,
      transaction_type: txType,
      quantity_delta: Number(txDelta) || 0,
      from_location: asset.assigned_location,
      to_location: txToLocation.trim() || asset.assigned_location,
      performed_by: actorName,
      cost: Math.max(0, Number(txCost) || 0),
      notes: txNotes.trim() || `${txType} recorded by ${actorName}`,
      transaction_date: new Date().toISOString().slice(0, 10),
    };

    await recordInventoryTransaction(tx, actorEmail, actorRole);
    setBanner({
      ok: true,
      text: `Recorded ${tx.transaction_type} transaction for "${asset.name}".`,
    });
    setTxDelta(0);
    setTxCost(0);
    setTxNotes('');
    setTxToLocation('');
  };

  const handleExportCsv = () => {
    const header =
      'Asset Code,Barcode,Name,Category,Quantity,Min Threshold,Unit Price (INR),Total Value (INR),Location,Department,Condition,Warranty Expiry';
    const rows = filteredAssets.map((a) =>
      [
        a.asset_code,
        a.barcode,
        `"${a.name.replace(/"/g, '""')}"`,
        `"${a.category}"`,
        a.quantity,
        a.min_stock_threshold,
        a.unit_price,
        a.quantity * a.unit_price,
        `"${a.assigned_location}"`,
        `"${deptMap.get(a.assigned_department_id) || a.assigned_department_id}"`,
        a.condition,
        a.warranty_expiry,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ris_inventory_assets_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#0F294A]">
            <Boxes className="h-5 w-5 text-[#D4AD60]" />
            School Inventory & Asset Management
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Track school computers, furniture, lab & sports equipment, barcode asset tags, low-stock
            alerts, transfers, and maintenance logs.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export Inventory CSV
        </button>
      </div>

      {banner && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-xs font-medium ${
            banner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Asset Catalog Lines
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            {kpis.totalAssets}
          </div>
          <div className="mt-1 text-xs text-slate-600">{kpis.totalUnits} total physical units</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Estimated Asset Value
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#0F294A]">
            ₹{kpis.totalValuation.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-slate-600">Across 8 asset categories</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Low Stock Alerts
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
            {kpis.lowStock}
          </div>
          <div className="mt-1 text-xs text-slate-600">At or below minimum threshold</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Maintenance Queue
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-700">
            {kpis.needsRepair}
          </div>
          <div className="mt-1 text-xs text-slate-600">Flagged Needs Repair / Condemned</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('assets')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'assets'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Asset Register & Barcode Tags ({data.inventoryAssets.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('transactions')}
          className={`shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold ${
            tab === 'transactions'
              ? 'bg-[#0F294A] text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Maintenance, Transfers & Disposal ({data.inventoryTransactions.length})
        </button>
      </div>

      {tab === 'assets' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="relative min-w-[200px] flex-1">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search asset name, code, room, or vendor..."
                  className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="all">All 8 Categories</option>
                {INVENTORY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <input
                  type="checkbox"
                  checked={showLowStockOnly}
                  onChange={(e) => setShowLowStockOnly(e.target.checked)}
                />
                Low Stock Only
              </label>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Asset & Location</th>
                    <th className="px-3 py-2.5 font-semibold">Barcode Tag</th>
                    <th className="px-3 py-2.5 font-semibold">Stock & Value</th>
                    <th className="px-3 py-2.5 font-semibold">Condition & Warranty</th>
                    <th className="px-3 py-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAssets.map((asset) => {
                    const isLowStock = asset.quantity <= asset.min_stock_threshold;
                    return (
                      <tr key={asset.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-3">
                          <div className="font-semibold text-[#0F294A]">{asset.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {asset.category} • {asset.assigned_location}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Dept: {deptMap.get(asset.assigned_department_id) || 'General'} •{' '}
                            {asset.supplier_name}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <AssetBarcodeSvg code={asset.barcode} />
                        </td>
                        <td className="px-3 py-3 font-mono tabular-nums">
                          <div className="flex items-center gap-1">
                            <span
                              className={`font-bold ${
                                isLowStock ? 'text-rose-700' : 'text-[#0F294A]'
                              }`}
                            >
                              {asset.quantity} units
                            </span>
                            {isLowStock && (
                              <span
                                title={`Below threshold (${asset.min_stock_threshold})`}
                                className="inline-flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700"
                              >
                                <AlertTriangle className="h-2.5 w-2.5" />
                                LOW
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            ₹{asset.unit_price.toLocaleString('en-IN')} / unit
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold ${
                              asset.condition === 'Excellent' || asset.condition === 'Good'
                                ? 'bg-emerald-50 text-emerald-700'
                                : asset.condition === 'Fair'
                                  ? 'bg-amber-50 text-amber-900'
                                  : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {asset.condition}
                          </span>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                            Warranty: {asset.warranty_expiry || 'N/A'}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(asset.id);
                                setAssetCode(asset.asset_code);
                                setName(asset.name);
                                setCategory(asset.category);
                                setQuantity(asset.quantity);
                                setMinThreshold(asset.min_stock_threshold);
                                setUnitPrice(asset.unit_price);
                                setPurchaseDate(asset.purchase_date);
                                setSupplier(asset.supplier_name);
                                setLocation(asset.assigned_location);
                                setDepartmentId(asset.assigned_department_id);
                                setCondition(asset.condition);
                                setWarrantyExpiry(asset.warranty_expiry);
                              }}
                              className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-[#0F294A] hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTxAssetId(asset.id);
                                setTab('transactions');
                              }}
                              className="inline-flex items-center justify-center gap-1 rounded bg-[#0F294A] px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              <QrCode className="h-3 w-3" />
                              Log Move
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredAssets.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No inventory assets matched your filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Add / Edit Asset Form */}
          <form
            onSubmit={handleSaveAsset}
            className="space-y-3 self-start rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
                <Plus className="h-4 w-4 text-[#D4AD60]" />
                {editingId ? 'Edit Asset Record' : 'Register New Asset'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setName('');
                    setAssetCode('');
                  }}
                  className="text-xs text-slate-500 underline"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Asset Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Digital Microscopes / Smart Board"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as InventoryCategory)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {INVENTORY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Asset Code
                </label>
                <input
                  type="text"
                  value={assetCode}
                  onChange={(e) => setAssetCode(e.target.value)}
                  placeholder="Auto if blank"
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Qty</label>
                <input
                  type="number"
                  min={0}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Min Alert</label>
                <input
                  type="number"
                  min={0}
                  value={minThreshold}
                  onChange={(e) => setMinThreshold(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Unit ₹
                </label>
                <input
                  type="number"
                  min={0}
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Department
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {data.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Condition</label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as InventoryAsset['condition'])}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs"
                >
                  {(['Excellent', 'Good', 'Fair', 'Needs Repair', 'Condemned'] as const).map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Supplier</label>
                <input
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="Vendor name"
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Purchase Date
                </label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Warranty Expiry
                </label>
                <input
                  type="date"
                  value={warrantyExpiry}
                  onChange={(e) => setWarrantyExpiry(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              {editingId ? 'Save Asset Update' : 'Save Asset & Generate Barcode'}
            </button>
          </form>
        </div>
      )}

      {tab === 'transactions' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleRecordTransaction}
            className="space-y-3 self-start rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#0F294A]">
              <Wrench className="h-4 w-4 text-[#D4AD60]" />
              Record Stock / Maintenance Action
            </h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Select Asset</label>
              <select
                value={txAssetId}
                onChange={(e) => setTxAssetId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                {data.inventoryAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.asset_code}) — Qty {a.quantity}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Transaction Type
              </label>
              <select
                value={txType}
                onChange={(e) =>
                  setTxType(e.target.value as InventoryTransaction['transaction_type'])
                }
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="Maintenance">Maintenance & Repair</option>
                <option value="Transfer">Room / Department Transfer</option>
                <option value="Stock Adjustment">Stock Addition / Deduction</option>
                <option value="Disposal">Write-Off / Disposal</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Quantity Delta
                </label>
                <input
                  type="number"
                  value={txDelta}
                  onChange={(e) => setTxDelta(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                  placeholder="-2 or +5"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Cost (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={txCost}
                  onChange={(e) => setTxCost(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Target Location (for Transfer)
              </label>
              <input
                type="text"
                value={txToLocation}
                onChange={(e) => setTxToLocation(e.target.value)}
                placeholder="e.g. Physics Lab Room 204"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
              <textarea
                rows={2}
                value={txNotes}
                onChange={(e) => setTxNotes(e.target.value)}
                placeholder="Service bill ref, repair description, or transfer notes..."
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#193b68]"
            >
              Record Transaction
            </button>
          </form>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white lg:col-span-8">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="font-serif text-base font-bold text-[#0F294A]">
                Asset Maintenance, Transfer & Disposal Ledger
              </h3>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Date</th>
                  <th className="px-3 py-2 font-semibold">Asset</th>
                  <th className="px-3 py-2 font-semibold">Type & Change</th>
                  <th className="px-3 py-2 font-semibold">Location Move</th>
                  <th className="px-3 py-2 font-semibold">Cost & Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.inventoryTransactions.map((tx) => {
                  const asset = assetMap.get(tx.asset_id);
                  return (
                    <tr key={tx.id}>
                      <td className="px-3 py-2.5 font-mono text-slate-600">
                        {tx.transaction_date}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#0F294A]">
                        {asset?.name || tx.asset_id}
                        <div className="font-mono text-[10px] text-slate-500">
                          {asset?.asset_code}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#0F294A]">
                          {tx.transaction_type}
                        </span>
                        {tx.quantity_delta !== 0 && (
                          <div className="mt-0.5 font-mono text-[11px]">
                            Delta: {tx.quantity_delta > 0 ? `+${tx.quantity_delta}` : tx.quantity_delta}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-600">
                        {tx.from_location} → {tx.to_location}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-semibold text-[#0F294A]">
                          ₹{tx.cost.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] text-slate-500">{tx.notes}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
