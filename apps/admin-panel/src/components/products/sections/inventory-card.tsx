"use client";

import React, { useEffect } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Card, CardHeader, CardTitle, CardContent, RHFInput, RHFSwitch, RHFSelect } from "@commercex/ui";
import { ProductFormValues } from "../product-form";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell, Button } from "@commercex/ui";

interface ProductInventoryProps {
  warehouses?: any[];
}

export function ProductInventory({ warehouses = [] }: ProductInventoryProps) {
  const { watch, control, setValue } = useFormContext<ProductFormValues>();
  
  const trackInventory = watch("trackInventory");
  const productKind = watch("productKind");
  
  const { fields, append, remove } = useFieldArray({
    control,
    name: "warehouseStock"
  });

  // Automatically populate warehouse rows if empty
  useEffect(() => {
    if (trackInventory && productKind === "SIMPLE" && fields.length === 0 && warehouses.length > 0) {
      warehouses.forEach(w => {
        append({ warehouseId: w.id, quantity: "0", reorderLevel: "0", reorderQuantity: "0" });
      });
    }
  }, [trackInventory, productKind, warehouses, fields.length, append]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Inventory</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-b pb-6">
          <div className="space-y-2">
            <div className="flex justify-between items-end">
              <div className="flex-1">
                <RHFInput 
                  name="sku" 
                  label="SKU (Stock Keeping Unit)" 
                  inputProps={{ placeholder: "e.g. NI-AM-270" }} 
                  description="Unique identifier for this product."
                />
              </div>
            </div>
            <Button 
              type="button" 
              variant="outline" 
              size="sm"
              className="text-xs w-full mt-1"
              onClick={() => {
                const bId = watch("brandId");
                const pName = watch("name");
                if (pName) {
                  let sku = bId ? `${bId.substring(0,3).toUpperCase()}-` : "";
                  sku += pName.replace(/\s+/g, '-').toUpperCase().substring(0, 10);
                  setValue("sku", sku, { shouldDirty: true });
                }
              }}
            >
              Auto-Generate SKU
            </Button>
          </div>
          <RHFInput 
            name="barcode" 
            label="Barcode (ISBN, UPC, GTIN, etc.)" 
            inputProps={{ placeholder: "0123456789012" }} 
          />
        </div>

        <div className="pt-2">
          <RHFSwitch 
            name="trackInventory" 
            label="Track inventory" 
            description="The system will automatically track available inventory."
          />
        </div>

        {trackInventory && (
          <div className="space-y-6 pt-4">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <RHFSelect 
                name="inventoryPolicy" 
                label="Inventory Policy"
                options={[
                  { label: "Stop selling when out of stock", value: "DENY" },
                  { label: "Continue selling when out of stock", value: "CONTINUE" }
                ]}
              />
              <RHFInput 
                name="lowStockThreshold" 
                label="Low Stock Threshold" 
                inputProps={{ type: "number", placeholder: "0" }} 
              />
            </div>
            
            <div className="flex gap-4">
               <RHFSwitch name="allowBackorder" label="Allow Backorders" />
               <RHFSwitch name="allowPreorder" label="Allow Preorders" />
            </div>

            {/* Warehouse Allocation Grid for Simple Products */}
            {productKind === "SIMPLE" && warehouses.length > 0 && (
              <div className="border rounded-md mt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Warehouse</TableHead>
                      <TableHead>Opening Stock</TableHead>
                      <TableHead>Reorder Level</TableHead>
                      <TableHead>Reorder Qty</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fields.map((field, index) => {
                      const warehouse = warehouses.find(w => w.id === field.warehouseId);
                      return (
                        <TableRow key={field.id}>
                          <TableCell className="font-medium">
                            {warehouse?.name || "Unknown"}
                          </TableCell>
                          <TableCell>
                            <RHFInput 
                              name={`warehouseStock.${index}.quantity`} 
                              inputProps={{ type: "number" }} 
                            />
                          </TableCell>
                          <TableCell>
                            <RHFInput 
                              name={`warehouseStock.${index}.reorderLevel`} 
                              inputProps={{ type: "number" }} 
                            />
                          </TableCell>
                          <TableCell>
                            <RHFInput 
                              name={`warehouseStock.${index}.reorderQuantity`} 
                              inputProps={{ type: "number" }} 
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                <div className="p-3 text-xs text-muted-foreground bg-muted/20 border-t">
                  * Note: In a production environment, directly editing quantities here acts as an opening stock transaction or adjustment.
                </div>
              </div>
            )}
            
            {productKind === "VARIABLE" && (
               <div className="p-4 bg-blue-50 text-blue-800 rounded-md text-sm">
                 Inventory for variable products is managed within the Variants section below.
               </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
