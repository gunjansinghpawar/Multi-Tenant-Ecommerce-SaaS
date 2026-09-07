"use client";
import React from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Card, CardHeader, CardTitle, CardContent, RHFInput, RHFCheckbox, RHFSelect } from "@commercex/ui";
import { Button } from "@commercex/ui";
import { TrashIcon, PlusIcon } from "lucide-react";

export function ProductShippingTax({
  shippingProviders = [],
  shippingMethods = [],
  shippingPackages = []
}: {
  shippingProviders?: any[],
  shippingMethods?: any[],
  shippingPackages?: any[]
}) {
  const { watch } = useFormContext();
  const isPhysical = watch("productType") === "PHYSICAL";

  if (!isPhysical) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Shipping & Logistics</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <RHFCheckbox 
          name="requiresShipping" 
          label="This is a physical product that requires shipping" 
        />
        
        {watch("requiresShipping") && (
          <>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <RHFInput name="weight" label="Weight (kg)" inputProps={{ type: "number", step: "0.01" }} />
              <RHFInput name="length" label="Length (cm)" inputProps={{ type: "number", step: "0.1" }} />
              <RHFInput name="width" label="Width (cm)" inputProps={{ type: "number", step: "0.1" }} />
              <RHFInput name="height" label="Height (cm)" inputProps={{ type: "number", step: "0.1" }} />
            </div>

            <div className="pt-4 border-t space-y-4">
              <h4 className="text-sm font-medium">Fulfillment & Class</h4>
              <div className="grid grid-cols-1 gap-4">
                <RHFSelect
                  name="shippingPackageId"
                  label="Package Type"
                  options={[{label: "Standard Box", value: ""}, ...shippingPackages.map(p => ({ label: p.name, value: p.id }))]}
                />
                <RHFSelect
                  name="shippingProviderId"
                  label="Preferred Provider (Optional)"
                  options={[{label: "Any", value: ""}, ...shippingProviders.map(p => ({ label: p.name, value: p.id }))]}
                />
                <RHFSelect
                  name="shippingMethodId"
                  label="Shipping Method Restriction (Optional)"
                  options={[{label: "None", value: ""}, ...shippingMethods.map(m => ({ label: m.name, value: m.id }))]}
                />
              </div>

              <div className="flex gap-6 mt-4">
                <RHFCheckbox name="isFragile" label="Fragile Item" />
                <RHFCheckbox name="isHazardous" label="Hazardous Material" />
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function ProductRelatedMarketing({ productsList = [] }: { productsList?: any[] }) {
  const { watch, setValue } = useFormContext();

  const toggleArrayItem = (fieldName: string, val: string) => {
    const current = watch(fieldName) || [];
    if (current.includes(val)) {
      setValue(fieldName, current.filter((item: string) => item !== val), { shouldDirty: true });
    } else {
      setValue(fieldName, [...current, val], { shouldDirty: true });
    }
  };

  const renderMultiSelect = (label: string, fieldName: string) => (
    <div className="space-y-2">
      <label className="text-sm font-medium leading-none">{label}</label>
      <div className="flex flex-col gap-2 p-3 border rounded-md max-h-[150px] overflow-y-auto bg-muted/10">
        {productsList.length === 0 && <span className="text-xs text-muted-foreground">No other products found.</span>}
        {productsList.map(p => {
          const isSelected = (watch(fieldName) || []).includes(p.id);
          return (
            <div key={p.id} className="flex items-center gap-2">
              <input 
                type="checkbox" 
                checked={isSelected} 
                onChange={() => toggleArrayItem(fieldName, p.id)} 
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm">{p.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Marketing & Relations</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {renderMultiSelect("Related Products", "relatedProductIds")}
        {renderMultiSelect("Frequently Bought Together", "fbtProductIds")}
        {renderMultiSelect("Cross-sells", "crossSellProductIds")}
        {renderMultiSelect("Upsells", "upsellProductIds")}
        {renderMultiSelect("Replacement Products", "replacementProductIds")}
      </CardContent>
    </Card>
  );
}

function KeyValueBuilder({ name, title, description, withType = false }: { name: string, title: string, description: string, withType?: boolean }) {
  const { control, watch } = useFormContext();
  const { fields, append, remove } = useFieldArray({
    control,
    name
  });

  return (
    <div className="space-y-3 border p-4 rounded-md bg-muted/5">
      <div>
        <h4 className="text-sm font-medium">{title}</h4>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      
      {fields.map((field, index) => {
        const fieldType = watch(`${name}.${index}.type`) || "TEXT";
        
        return (
          <div key={field.id} className="flex items-center gap-2">
            <div className="flex-1">
              <RHFInput name={`${name}.${index}.key`} inputProps={{ placeholder: "Key" }} />
            </div>
            
            {withType && (
              <div className="w-32">
                <select 
                  {...control.register(`${name}.${index}.type`)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="TEXT">Text</option>
                  <option value="NUMBER">Number</option>
                  <option value="BOOLEAN">Boolean</option>
                  <option value="DATE">Date</option>
                  <option value="COLOR">Color</option>
                  <option value="URL">URL</option>
                </select>
              </div>
            )}

            <div className="flex-1">
              {fieldType === "BOOLEAN" ? (
                <select 
                  {...control.register(`${name}.${index}.value`)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="true">True</option>
                  <option value="false">False</option>
                </select>
              ) : fieldType === "COLOR" ? (
                <div className="flex h-9 w-full rounded-md border border-input bg-transparent px-2 py-1 items-center gap-2">
                  <input type="color" {...control.register(`${name}.${index}.value`)} className="w-6 h-6 p-0 border-0" />
                  <input type="text" {...control.register(`${name}.${index}.value`)} className="flex-1 text-sm bg-transparent outline-none" placeholder="#000000" />
                </div>
              ) : fieldType === "DATE" ? (
                <RHFInput name={`${name}.${index}.value`} inputProps={{ type: "date" }} />
              ) : fieldType === "NUMBER" ? (
                <RHFInput name={`${name}.${index}.value`} inputProps={{ type: "number", placeholder: "Value" }} />
              ) : (
                <RHFInput name={`${name}.${index}.value`} inputProps={{ placeholder: "Value" }} />
              )}
            </div>
            
            <Button 
            type="button" 
            variant="ghost" 
            size="icon"
            onClick={() => remove(index)}
          >
            <TrashIcon className="w-4 h-4 text-destructive" />
          </Button>
        </div>
        );
      })}
      <Button 
        type="button" 
        variant="outline" 
        size="sm"
        onClick={() => append({ key: "", value: "", type: "TEXT" })}
      >
        <PlusIcon className="w-4 h-4 mr-2" /> Add Field
      </Button>
    </div>
  );
}

export function ProductAdvancedSettings() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Advanced Settings</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <KeyValueBuilder 
          name="customFields" 
          title="Custom Fields" 
          description="Merchant-defined custom properties (e.g. Care Instructions)."
          withType={true}
        />
        <KeyValueBuilder 
          name="metadata" 
          title="Metadata" 
          description="Hidden technical data used by storefront apps or integrations."
          withType={false}
        />
      </CardContent>
    </Card>
  );
}
