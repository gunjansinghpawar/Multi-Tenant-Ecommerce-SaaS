"use client";

import React, { useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Card, CardHeader, CardTitle, CardContent, Button, RHFInput, RHFSelect } from "@commercex/ui";
import { ProductFormValues } from "../product-form";
import { PlusIcon, TrashIcon, RefreshCcwIcon, LayersIcon } from "lucide-react";

interface ProductVariantsProps {
  attributes?: any[];
  warehouses?: any[];
}

export function ProductVariants({ attributes = [], warehouses = [] }: ProductVariantsProps) {
  const { control, watch, setValue } = useFormContext<ProductFormValues>();
  
  const productKind = watch("productKind");
  const price = watch("price");
  const sku = watch("sku");
  
  const { fields, append, remove } = useFieldArray({
    control,
    name: "variants",
  });

  const [selectedAttributes, setSelectedAttributes] = useState<{ attributeId: string; values: string[] }[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<number[]>([]);

  if (productKind !== "VARIABLE") {
    return null;
  }

  const addAttributeRow = () => {
    setSelectedAttributes([...selectedAttributes, { attributeId: "", values: [] }]);
  };

  const updateAttributeRow = (index: number, key: "attributeId" | "values", value: any) => {
    const newAttrs = [...selectedAttributes];
    if (key === "values") {
      // split by comma for simple multiple value entry
      newAttrs[index].values = value.split(',').map((v: string) => v.trim()).filter(Boolean);
    } else {
      newAttrs[index].attributeId = value;
    }
    setSelectedAttributes(newAttrs);
  };

  const removeAttributeRow = (index: number) => {
    const newAttrs = [...selectedAttributes];
    newAttrs.splice(index, 1);
    setSelectedAttributes(newAttrs);
  };

  const generateVariants = () => {
    const validAttrs = selectedAttributes.filter(attr => attr.attributeId && attr.values.length > 0);
    if (validAttrs.length === 0) return;

    // Get attribute names
    const attrNames = validAttrs.map(attr => {
      const master = attributes.find(a => a.id === attr.attributeId);
      return master ? master.name : "Unknown";
    });

    // Matrix generator
    const generateMatrix = (arrays: string[][]): string[][] => {
      if (arrays.length === 0) return [[]];
      const result: string[][] = [];
      const rest = generateMatrix(arrays.slice(1));
      for (const item of arrays[0]) {
        for (const combination of rest) {
          result.push([item, ...combination]);
        }
      }
      return result;
    };

    const combinations = generateMatrix(validAttrs.map(a => a.values));
    
    // Clear existing variants and replace with new matrix (or we could intelligently merge)
    // For this implementation, we overwrite to prevent duplicates
    setValue("variants", []);
    
    combinations.forEach((combo, index) => {
      const variantAttributes = validAttrs.map((attr, i) => ({
        attributeId: attr.attributeId,
        value: combo[i]
      }));

      const warehouseStock = warehouses.map(w => ({
        warehouseId: w.id,
        quantity: "0"
      }));

      const baseSku = sku || "VAR";
      const attrAbbrs = combo.map(c => c.substring(0,3).toUpperCase()).join('-');
      const generatedSku = `${baseSku}-${attrAbbrs}`;

      append({
        name: combo.join(' / '),
        price: price || "0.00",
        sku: generatedSku,
        attributes: variantAttributes as any, // bypassing strict schema for now
        warehouseStock: warehouseStock
      });
    });
  };

  const toggleVariantSelection = (index: number) => {
    if (selectedVariants.includes(index)) {
      setSelectedVariants(selectedVariants.filter(i => i !== index));
    } else {
      setSelectedVariants([...selectedVariants, index]);
    }
  };

  const selectAll = () => {
    if (selectedVariants.length === fields.length) {
      setSelectedVariants([]);
    } else {
      setSelectedVariants(fields.map((_, i) => i));
    }
  };

  const applyBulkPrice = () => {
    const newPrice = prompt("Enter new price for selected variants:");
    if (newPrice && !isNaN(Number(newPrice))) {
      selectedVariants.forEach(index => {
        setValue(`variants.${index}.price`, newPrice, { shouldDirty: true });
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Variant Matrix Generator</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* Option Builder */}
        <div className="space-y-4">
          <div className="p-4 border rounded-md bg-muted/20">
            <h4 className="text-sm font-medium mb-4 flex items-center">
              <LayersIcon className="w-4 h-4 mr-2" />
              Configure Attributes
            </h4>
            
            {selectedAttributes.map((attr, index) => (
              <div key={index} className="flex gap-4 items-start mb-4">
                <div className="w-1/3">
                  <select 
                    value={attr.attributeId}
                    onChange={(e) => updateAttributeRow(index, 'attributeId', e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Select Attribute...</option>
                    {attributes.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
                <div className="w-2/3 flex gap-2">
                  <input 
                    type="text" 
                    placeholder="e.g. Small, Medium, Large (comma separated)" 
                    value={attr.values.join(', ')}
                    onChange={(e) => updateAttributeRow(index, 'values', e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <Button variant="ghost" size="icon" onClick={() => removeAttributeRow(index)}>
                    <TrashIcon className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
            
            <div className="flex justify-between pt-2">
              <Button type="button" variant="outline" size="sm" onClick={addAttributeRow}>
                <PlusIcon className="mr-2 h-4 w-4" /> Add Attribute
              </Button>
              <Button type="button" variant="default" size="sm" onClick={generateVariants} disabled={selectedAttributes.length === 0}>
                <RefreshCcwIcon className="mr-2 h-4 w-4" /> Generate Variants
              </Button>
            </div>
          </div>
        </div>

        {/* Variants Bulk Edit Table */}
        {fields.length > 0 && (
          <div className="pt-4 border-t space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="text-sm font-medium">Generated Variants ({fields.length})</h4>
              {selectedVariants.length > 0 && (
                <div className="flex space-x-2">
                  <span className="text-sm text-muted-foreground flex items-center mr-2">
                    {selectedVariants.length} selected
                  </span>
                  <Button type="button" variant="outline" size="sm" onClick={applyBulkPrice}>
                    Update Price
                  </Button>
                  <Button type="button" variant="destructive" size="sm" onClick={() => {
                    // Remove in descending order to not mess up indexes
                    selectedVariants.sort((a,b) => b-a).forEach(idx => remove(idx));
                    setSelectedVariants([]);
                  }}>
                    Delete Selected
                  </Button>
                </div>
              )}
            </div>
            
            <div className="rounded-md border overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="px-4 py-3 font-medium w-10">
                      <input 
                        type="checkbox" 
                        checked={selectedVariants.length === fields.length && fields.length > 0} 
                        onChange={selectAll}
                      />
                    </th>
                    <th className="px-4 py-3 font-medium">Variant</th>
                    <th className="px-4 py-3 font-medium">SKU</th>
                    <th className="px-4 py-3 font-medium">Price</th>
                    <th className="px-4 py-3 font-medium w-48">Warehouses</th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((field, index) => (
                    <tr key={field.id} className="border-b last:border-0 hover:bg-muted/10">
                      <td className="px-4 py-2">
                        <input 
                          type="checkbox" 
                          checked={selectedVariants.includes(index)}
                          onChange={() => toggleVariantSelection(index)}
                        />
                      </td>
                      <td className="px-4 py-2 font-medium">
                        <RHFInput name={`variants.${index}.name`} inputProps={{ className: "h-8 min-w-[120px]" }} />
                      </td>
                      <td className="px-4 py-2">
                        <RHFInput name={`variants.${index}.sku`} inputProps={{ className: "h-8 min-w-[120px]" }} />
                      </td>
                      <td className="px-4 py-2">
                        <RHFInput name={`variants.${index}.price`} inputProps={{ type: "number", step: "0.01", className: "h-8 w-24" }} />
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
                          {warehouses.map((w, wIndex) => {
                            // Find the matching warehouse index in the warehouseStock array
                            const whStockArray = (field as any).warehouseStock || [];
                            const stockIdx = whStockArray.findIndex((ws: any) => ws.warehouseId === w.id);
                            
                            if (stockIdx === -1) return null;

                            return (
                              <div key={w.id} className="flex items-center text-xs justify-between gap-2">
                                <span className="truncate w-20">{w.name}</span>
                                <RHFInput 
                                  name={`variants.${index}.warehouseStock.${stockIdx}.quantity`} 
                                  inputProps={{ type: "number", className: "h-8 w-20" }} 
                                />
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
