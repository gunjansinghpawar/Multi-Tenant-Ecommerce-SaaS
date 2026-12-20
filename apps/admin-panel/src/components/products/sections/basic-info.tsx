"use client";

import React, { useEffect } from "react";
import { useFormContext, Controller } from "react-hook-form";
import { Card, CardHeader, CardTitle, CardContent, RHFInput, RHFSelect, RHFTextarea, RichTextEditor, Label } from "@commercex/ui";
import { ProductFormValues } from "../product-form";

export function ProductBasicInfo({ productTypes = [] }: { productTypes?: any[] }) {
  const { watch, setValue, control } = useFormContext<ProductFormValues>();
  
  const name = watch("name");

  // Auto-generate slug from name if slug is empty or we are typing the first time
  useEffect(() => {
    if (name) {
      const generatedSlug = name.toLowerCase().replace(/[^a-z0-9 -]+/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');
      // Set value but do not overwrite if user has manually edited it heavily.
      // For now we assume if they type name we sync it to slug.
      setValue("slug", generatedSlug, { shouldValidate: true, shouldDirty: true });
    }
  }, [name, setValue]);

  const productTypeOptions = productTypes.length > 0 
    ? productTypes.map(t => ({ label: t.name, value: t.code }))
    : [
        { label: "Physical Product", value: "PHYSICAL" },
        { label: "Digital Product", value: "DIGITAL" },
        { label: "Service", value: "SERVICE" },
        { label: "Subscription", value: "SUBSCRIPTION" },
        { label: "Bundle", value: "BUNDLE" },
        { label: "Gift Card", value: "GIFTCARD" },
      ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Basic Information</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <RHFInput 
          name="name" 
          label="Product Name *" 
          inputProps={{ placeholder: "e.g. Nike Air Max 270" }} 
        />
        
        <RHFInput 
          name="slug" 
          label="URL Slug *" 
          description="The URL-friendly version of the name. Must be unique."
          inputProps={{ placeholder: "nike-air-max-270" }} 
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <RHFSelect 
            name="productType" 
            label="Product Type *" 
            options={productTypeOptions} 
          />
          <RHFSelect 
            name="productKind" 
            label="Product Structure *" 
            options={[
              { label: "Simple Product", value: "SIMPLE" },
              { label: "Variable Product", value: "VARIABLE" },
              { label: "Grouped Product", value: "GROUPED" },
              { label: "Bundle", value: "BUNDLE" },
            ]} 
          />
        </div>

        <RHFTextarea 
          name="shortDescription" 
          label="Short Description" 
          description="A brief summary for product cards and excerpts."
          textareaProps={{ placeholder: "Enter a brief summary...", rows: 2 }} 
        />

        <div className="space-y-2">
          <Label>Full Description</Label>
          <Controller
            name="description"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                value={field.value || ""}
                onChange={field.onChange}
                className="min-h-[250px]"
              />
            )}
          />
          <p className="text-[0.8rem] text-muted-foreground">
            A rich detailed description of the product supporting formatting, links, and lists.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
