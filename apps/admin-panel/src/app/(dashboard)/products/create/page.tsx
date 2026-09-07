import React from "react";
import { ProductForm } from "../../../../components/products/product-form";
import { prisma } from "@commercex/database";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@commercex/auth";
import { getProductFormDataAction } from "../../../../actions/product.actions";
import { notFound } from "next/navigation";

export default async function CreateProductPage() {
  const cookieStore = await cookies();
  const client = createServerSupabaseClient(cookieStore);
  const { data: { user } } = await client.auth.getUser();

  if (!user) return notFound();

  const dbUser = await prisma.user.findUnique({
    where: { email: user.email },
    include: { memberships: true }
  });

  if (!dbUser || dbUser.memberships.length === 0) return notFound();

  const tenantId = dbUser.memberships[0].tenantId;
  const formDataResult = await getProductFormDataAction(tenantId);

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
