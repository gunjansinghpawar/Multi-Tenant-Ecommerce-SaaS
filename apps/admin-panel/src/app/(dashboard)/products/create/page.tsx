import React from "react";
import { ProductForm } from "../../../../components/products/product-form";
import { getProductFormDataAction } from "../../../../actions/product.actions";
import { notFound } from "next/navigation";

export default async function CreateProductPage() {
  const formDataResult = await getProductFormDataAction();

  if (!formDataResult.success || !formDataResult.data) {
    return notFound();
  }

  return (
    <div className="container mx-auto max-w-5xl py-6">
      <ProductForm 
        mode="create" 
        {...formDataResult.data}
      />
    </div>
  );
}
