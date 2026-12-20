"use client";

import React from "react";
import { useFormContext } from "react-hook-form";
import { Card, CardHeader, CardTitle, CardContent, RHFInput, RHFTextarea } from "@commercex/ui";
import { ProductFormValues } from "../product-form";

export function ProductSEO() {
  const { watch } = useFormContext<ProductFormValues>();
  
  const seoTitle = watch("seoTitle");
  const seoDescription = watch("seoDescription");
  const name = watch("name");
  const description = watch("description");
  const slug = watch("slug");

  const displayTitle = seoTitle || name || "Product Title";
  const displayDesc = seoDescription || description || "Add a description to see how this product might appear in search engine results.";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Search Engine Optimization & Social</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Google Preview */}
        <div className="p-4 rounded-md border bg-card/50">
          <p className="text-xs text-muted-foreground mb-2">Search Engine Preview</p>
          <div className="flex flex-col">
            <span className="text-[#1a0dab] dark:text-[#8ab4f8] text-lg hover:underline cursor-pointer truncate">
              {displayTitle}
            </span>
            <span className="text-[#006621] dark:text-[#24c155] text-sm truncate">
              https://your-store.com/products/{slug || "product-slug"}
            </span>
            <span className="text-[#545454] dark:text-[#a0aab4] text-sm mt-1 line-clamp-2">
              {displayDesc}
            </span>
          </div>
        </div>

        <div className="space-y-4 pt-2">
          <h3 className="text-sm font-semibold">Standard SEO</h3>
          <RHFInput 
            name="seoTitle" 
            label={`Meta Title (${seoTitle?.length || 0} / 70)`} 
            inputProps={{ placeholder: "Enter SEO title", maxLength: 70 }} 
            description="Leave blank to use the product name."
          />
          <RHFTextarea 
            name="seoDescription" 
            label={`Meta Description (${seoDescription?.length || 0} / 320)`} 
            textareaProps={{ placeholder: "Enter SEO description", rows: 3, maxLength: 320 }} 
            description="Leave blank to use the product description."
          />
          <RHFInput 
            name="seoKeywords" 
            label="Keywords" 
            inputProps={{ placeholder: "comma, separated, keywords" }} 
          />
          <RHFInput 
            name="canonicalUrl" 
            label="Canonical URL" 
            inputProps={{ placeholder: "https://your-store.com/products/original-product" }} 
          />

          <hr className="my-6" />

          <h3 className="text-sm font-semibold">Open Graph (Facebook / LinkedIn)</h3>
          <RHFInput 
            name="ogTitle" 
            label="OG Title" 
            inputProps={{ placeholder: "Enter OG title" }} 
          />
          <RHFTextarea 
            name="ogDescription" 
            label="OG Description" 
            textareaProps={{ placeholder: "Enter OG description", rows: 2 }} 
          />
          <RHFInput 
            name="ogImage" 
            label="OG Image URL" 
            inputProps={{ placeholder: "https://..." }} 
          />

          <hr className="my-6" />

          <h3 className="text-sm font-semibold">Twitter Card</h3>
          <RHFInput 
            name="twitterTitle" 
            label="Twitter Title" 
            inputProps={{ placeholder: "Enter Twitter title" }} 
          />
          <RHFTextarea 
            name="twitterDescription" 
            label="Twitter Description" 
            textareaProps={{ placeholder: "Enter Twitter description", rows: 2 }} 
          />
          <RHFInput 
            name="twitterImage" 
            label="Twitter Image URL" 
            inputProps={{ placeholder: "https://..." }} 
          />
        </div>
      </CardContent>
    </Card>
  );
}
