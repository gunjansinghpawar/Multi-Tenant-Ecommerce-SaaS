import React from "react";
import { ProductForm } from "../../../../../components/products/product-form";
import { getProductByIdAction, getProductFormDataAction } from "../../../../../actions/product.actions";
import { notFound } from "next/navigation";

export default async function EditProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  
  const [productResult, formDataResult] = await Promise.all([
    getProductByIdAction(resolvedParams.slug),
    getProductFormDataAction()
  ]);

  if (!productResult.success || !productResult.data) {
    return notFound();
  }

  if (!formDataResult.success || !formDataResult.data) {
    return notFound();
  }

  return (
    <div className="container mx-auto max-w-5xl py-6">
      <ProductForm 
        mode="edit" 
        initialData={productResult.data}
        {...formDataResult.data}
      />
    </div>
  );
}
