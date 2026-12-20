"use client";

import React from "react";
import { Card, CardHeader, CardTitle, CardContent, RHFInput, RHFSelect, RHFCheckbox } from "@commercex/ui";

export function ProductPricing({ currencies = [], taxCategories = [], taxRates = [] }: { currencies?: any[], taxCategories?: any[], taxRates?: any[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pricing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <RHFInput 
            name="price" 
            label="Selling Price *" 
            inputProps={{ type: "number", step: "0.01", placeholder: "0.00" }} 
            description="The current selling price of the product."
          />
          <RHFInput 
            name="compareAtPrice" 
            label="Compare-at Price" 
            inputProps={{ type: "number", step: "0.01", placeholder: "0.00" }} 
            description="Original price to show a discount (e.g. struck out)."
          />
        </div>
        <div className="pt-4 border-t grid grid-cols-1 md:grid-cols-2 gap-4">
          <RHFInput 
            name="costPrice" 
            label="Cost per item" 
            inputProps={{ type: "number", step: "0.01", placeholder: "0.00" }} 
            description="Cost price (customers won't see this). Used for profit calculations."
          />
          <RHFSelect
            name="currencyId"
            label="Currency"
            options={[{label: "Default (Store Currency)", value: ""}, ...currencies.map(c => ({ label: c.code, value: c.id }))]}
          />
        </div>
        
        <div className="pt-4 border-t space-y-4">
          <h3 className="text-sm font-medium">Taxation</h3>
          <div className="flex gap-6">
            <RHFCheckbox 
              name="isTaxable" 
              label="This product is taxable" 
            />
            <RHFCheckbox 
              name="taxIncluded" 
              label="Price includes tax" 
              description="Prices include tax by default if this is checked."
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <RHFSelect
              name="taxCategoryId"
              label="Tax Category"
              options={[{label: "Standard", value: ""}, ...taxCategories.map(t => ({ label: t.name, value: t.id }))]}
            />
            <RHFSelect
              name="taxRateId"
              label="Tax Rate Override"
              options={[{label: "Auto", value: ""}, ...taxRates.map(t => ({ label: `${t.name} (${t.rate}%)`, value: t.id }))]}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
