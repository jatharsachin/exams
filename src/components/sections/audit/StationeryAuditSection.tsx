// src/components/sections/audit/StationeryAuditSection.tsx
"use client";

import React from "react";
import { Package, PlusCircle, Save, Check, ShieldCheck } from "lucide-react";
import { InventoryRecord } from "@/lib/sample-data";

interface StationeryAuditSectionProps {
  inventory: InventoryRecord[];
  onSaveInventory?: () => void;
  isInventorySaved?: boolean;
}

export default function StationeryAuditSection({
  inventory,
  onSaveInventory,
  isInventorySaved = true,
}: StationeryAuditSectionProps) {
  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="p-5 rounded-2xl border border-slate-800 bg-[#0d121c] space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Package size={18} className="text-rose-400" />
              <span>Answer Books & Security Barcode Seal Register</span>
            </h2>
            <p className="text-xs text-gray-400">
              Stationery stock reconciliation for SPPU university audit and strong room inspection
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onSaveInventory && (
              <button
                onClick={onSaveInventory}
                className={`px-4 py-1.5 rounded-xl font-black text-xs flex items-center gap-1.5 shadow-lg transition ${
                  isInventorySaved
                    ? "bg-emerald-950 text-emerald-300 border border-emerald-700 hover:bg-emerald-900"
                    : "bg-emerald-500 hover:bg-emerald-400 text-black animate-pulse"
                }`}
              >
                {isInventorySaved ? (
                  <>
                    <Check size={14} className="text-emerald-400" />
                    <span>Ledger Saved</span>
                  </>
                ) : (
                  <>
                    <Save size={14} />
                    <span>Save Ledger</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Ledger Table */}
        <div className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 shadow-xs">
                <tr className="border-b border-slate-800 bg-[#0d121c] text-gray-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-3">Item Description</th>
                  <th className="py-3 px-3">Specification / Code</th>
                  <th className="py-3 px-3 text-right">Opening Stock</th>
                  <th className="py-3 px-3 text-right">Issued Today</th>
                  <th className="py-3 px-3 text-right">Used in Blocks</th>
                  <th className="py-3 px-3 text-right">Damaged / Spoiled</th>
                  <th className="py-3 px-3 text-right">Balance in Strong Room</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {inventory.map((item) => (
                  <tr key={item.id} className="hover:bg-[#161f30] transition text-slate-200">
                    <td className="py-2.5 px-3 font-bold text-white">{item.itemType}</td>
                    <td className="py-2.5 px-3 text-gray-400">{item.description}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-gray-300">
                      {item.openingStock.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-cyan-400 font-bold">
                      {item.issuedToday.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-400 font-bold">
                      {item.used.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-rose-400">
                      {item.spoiled.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-400 font-black text-sm">
                      {item.balanceStock.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
