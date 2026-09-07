"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { 
  PageHeader, 
  Card, 
  CardContent, 
  Button,
  DataTable,
  useToast,
  Input,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  RHFSelect,
  Form,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@commercex/ui";
import { useForm } from "react-hook-form";
import { DownloadIcon, UploadIcon, Loader2Icon, PlusIcon, Search, Filter } from "lucide-react";
import { ColumnDef, SortingState, PaginationState } from "@tanstack/react-table";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { EntityRowActions, EntityBulkActions } from "../../../components/ui/entity-actions";
import { useGlobalDialogs } from "../../../components/providers/global-dialog-provider";
import { getProductsAction, deleteProductAction, getProductPreDeleteMetadata, restoreProductAction, GetProductsParams } from "../../../actions/product.actions";
import { enqueueProductBulkAction, BulkActionType } from "../../../actions/product-bulk.actions";
import { enqueueProductExportAction } from "../../../actions/product-export.actions";
import Link from "next/link";
import Image from "next/image";
import { format } from "date-fns";

type Product = {
  id: string;
  name: string;
  sku: string;
  category: string;
  type: string;
  price: string;
  inventory: number;
  status: string;
  updatedAt: Date;
  imageUrl: string | null;
  isDeleted?: boolean;
  originalData?: any;
};

export default function AdminProductsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openImportWizard, openMediaPicker, openKeyboardShortcuts } = useGlobalDialogs();
  const { toast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{ isOpen: boolean; productId: string | null; loading: boolean; metadata: any }>({
    isOpen: false,
    productId: null,
    loading: false,
    metadata: null
  });

  // Read URL State
  const page = Number(searchParams.get("page")) || 1;
  const pageSize = Number(searchParams.get("pageSize")) || 10;
  const searchQuery = searchParams.get("search") || "";
  const sortParam = searchParams.get("sort") || "";
  
  const statusFilter = searchParams.get("status") || "";
  const typeFilter = searchParams.get("productType") || "";
  const includeDeletedFilter = searchParams.get("includeDeleted") || "false";
  
  const filterForm = useForm({
    defaultValues: {
      status: statusFilter,
      productType: typeFilter,
      minPrice: searchParams.get("minPrice") || "",
      maxPrice: searchParams.get("maxPrice") || "",
      includeDeleted: includeDeletedFilter
    }
  });

  // Local state for immediate input
  const [localSearch, setLocalSearch] = useState(searchQuery);

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: GetProductsParams = {
        page,
        pageSize,
        search: searchQuery,
        sort: sortParam,
        status: statusFilter,
        productType: typeFilter,
        minPrice: searchParams.get("minPrice") || undefined,
        maxPrice: searchParams.get("maxPrice") || undefined,
        includeDeleted: includeDeletedFilter === "true"
      };

      const res = await getProductsAction(params);
      if (res.success && res.data) {
        setProducts(res.data);
        setTotalCount(res.pagination?.total || 0);
      } else {
        toast({ title: "Error", description: res.error || "Failed to load products", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, searchQuery, sortParam, toast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Update URL Query Helper
  const updateQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(name, value);
      } else {
        params.delete(name);
      }
      return params.toString();
    },
    [searchParams]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`${pathname}?${updateQueryString('search', localSearch)}`);
  };

  const applyFilters = (values: any) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', '1'); // reset page on filter change
    
    if (values.status) params.set('status', values.status);
    else params.delete('status');
    
    if (values.productType) params.set('productType', values.productType);
    else params.delete('productType');
    
    if (values.minPrice) params.set('minPrice', values.minPrice);
    else params.delete('minPrice');
    
    if (values.maxPrice) params.set('maxPrice', values.maxPrice);
    else params.delete('maxPrice');
    
    if (values.includeDeleted === "true") params.set('includeDeleted', "true");
    else params.delete('includeDeleted');
    
    router.push(`${pathname}?${params.toString()}`);
    setIsFilterSheetOpen(false);
  };

  const handlePaginationChange = (updaterOrValue: PaginationState | ((old: PaginationState) => PaginationState)) => {
    const newState = typeof updaterOrValue === 'function' 
      ? updaterOrValue({ pageIndex: page - 1, pageSize }) 
      : updaterOrValue;
      
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', (newState.pageIndex + 1).toString());
    params.set('pageSize', newState.pageSize.toString());
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleSortingChange = (updaterOrValue: SortingState | ((old: SortingState) => SortingState)) => {
    const currentSort = sortParam ? [{ id: sortParam.split(':')[0], desc: sortParam.split(':')[1] === 'desc' }] : [];
    const newState = typeof updaterOrValue === 'function' ? updaterOrValue(currentSort) : updaterOrValue;
    
    if (newState.length > 0) {
      const sortString = `${newState[0].id}:${newState[0].desc ? 'desc' : 'asc'}`;
      router.push(`${pathname}?${updateQueryString('sort', sortString)}`);
    } else {
      router.push(`${pathname}?${updateQueryString('sort', '')}`);
    }
  };

  const handleAction = async (action: string, id: string | number) => {
    if (action === 'delete') {
      setDeleteDialog(prev => ({ ...prev, isOpen: true, loading: true, productId: id as string, metadata: null }));
      try {
        const metaRes = await getProductPreDeleteMetadata(id as string);
        if (metaRes.success) {
          setDeleteDialog(prev => ({ ...prev, loading: false, metadata: metaRes.data }));
        } else {
          setDeleteDialog(prev => ({ ...prev, isOpen: false }));
          toast({ title: "Error", description: metaRes.error || "Failed to get details", variant: "destructive" });
        }
      } catch (e) {
        setDeleteDialog(prev => ({ ...prev, isOpen: false }));
        toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
      }
    } else if (action === 'restore') {
      try {
        const res = await restoreProductAction(id as string);
        if (res.success) {
          toast({ title: "Success", description: "Product restored successfully" });
          fetchProducts();
        } else {
          toast({ title: "Error", description: res.error || "Failed to restore", variant: "destructive" });
        }
      } catch (e) {
        toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
      }
    } else if (action === 'edit') {
      router.push(`/products/${id}/edit`);
    } else if (action === 'read') {
      router.push(`/products/${id}`);
    }
  };

  const confirmDelete = async () => {
    if (!deleteDialog.productId) return;
    try {
      const res = await deleteProductAction(deleteDialog.productId);
      if (res.success) {
        toast({ title: "Success", description: "Product archived successfully" });
        fetchProducts();
      } else {
        toast({ title: "Error", description: res.error || "Failed to delete", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
    } finally {
      setDeleteDialog({ isOpen: false, productId: null, loading: false, metadata: null });
    }
  };

  const handleBulkAction = async (action: BulkActionType, selectedRows: Product[]) => {
    if (!selectedRows.length) return;
    
    // Check if user confirmed delete
    if (action === 'DELETE' && !confirm(`Are you sure you want to delete ${selectedRows.length} products?`)) return;

    try {
      const ids = selectedRows.map(r => r.id); // Need actual IDs, not just slugs for bulk
      // Wait, row.original.id is mapped! Let's ensure `id` is the real ID. Yes, it is in formatting.
      const res = await enqueueProductBulkAction(action, ids);
      if (res.success) {
        toast({ title: "Success", description: `Bulk ${action.toLowerCase()} job started. Track progress in Jobs.` });
        // We might not fetch immediately if it takes a while, but let's clear selection
      } else {
        toast({ title: "Error", description: res.error || "Failed to start bulk action", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
    }
  };

  const handleExport = async () => {
    try {
      const filters = {
        status: statusFilter,
        productType: typeFilter,
        includeDeleted: includeDeletedFilter === "true"
      };
      const res = await enqueueProductExportAction(filters);
      if (res.success) {
        toast({ title: "Export Started", description: "Your products are being exported. Track progress in Background Jobs." });
      } else {
        toast({ title: "Error", description: res.error || "Failed to start export", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "An unexpected error occurred", variant: "destructive" });
    }
  };

  const columns = useMemo<ColumnDef<Product>[]>(() => [
    {
      id: "select",
      header: ({ table }) => (
        <input
          type="checkbox"
          checked={table.getIsAllPageRowsSelected()}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
          aria-label="Select all"
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
          aria-label="Select row"
          className="translate-y-[2px]"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    { 
      accessorKey: "imageUrl", 
      header: "Image",
      cell: ({ row }) => {
        const url = row.original.imageUrl;
        return url ? (
          <div className="w-10 h-10 rounded-md overflow-hidden bg-muted relative">
            <Image src={url} alt={row.original.name} fill className="object-cover" />
          </div>
        ) : (
          <div className="w-10 h-10 rounded-md bg-muted flex items-center justify-center text-xs text-muted-foreground border">
            No img
          </div>
        )
      }
    },
    { accessorKey: "name", header: "Product" },
    { accessorKey: "sku", header: "SKU" },
    { accessorKey: "type", header: "Type" },
    { accessorKey: "category", header: "Category" },
    { 
      accessorKey: "price", 
      header: "Price",
      cell: ({ row }) => `$${Number(row.original.price || 0).toFixed(2)}`
    },
    { accessorKey: "inventory", header: "Inventory" },
    { 
      accessorKey: "status", 
      header: "Status",
      cell: ({ row }) => {
        const status = row.original.status;
        return (
          <div className={`px-2 py-1 rounded-full text-xs font-medium w-fit ${
            status === 'PUBLISHED' || status === 'ACTIVE' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
            status === 'DRAFT' ? 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200' :
            'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
          }`}>
            {status}
          </div>
        );
      }
    },
    { 
      accessorKey: "updatedAt", 
      header: "Updated",
      cell: ({ row }) => <span className="text-sm text-muted-foreground">{format(new Date(row.original.updatedAt), "MMM d, yyyy")}</span>
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <EntityRowActions 
          id={row.original.slug} 
          entityName="Product" 
          onAction={handleAction}
          isDeleted={row.original.isDeleted}
        />
      )
    }
  ], []);

  // Tanstack Table State Mapping
  const paginationState = { pageIndex: page - 1, pageSize };
  const sortingState = sortParam ? [{ id: sortParam.split(':')[0], desc: sortParam.split(':')[1] === 'desc' }] : [];

  return (
    <div className="space-y-6">
      <PageHeader 
        heading="All Products" 
        text="Manage your product catalog, pricing, and inventory."
      >
        <div className="flex space-x-2">
          <Link href="/products/import">
            <Button variant="outline">
              <UploadIcon className="mr-2 h-4 w-4" /> Import
            </Button>
          </Link>
          <Button variant="outline" onClick={handleExport}>
            <DownloadIcon className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Link href="/products/create">
            <Button>
              <PlusIcon className="mr-2 h-4 w-4" />
              Add Product
            </Button>
          </Link>
        </div>
      </PageHeader>

      <Card>
        <CardContent className="pt-6">
          <div className="flex justify-between items-center mb-4 gap-4 flex-wrap">
            <form onSubmit={handleSearchSubmit} className="flex gap-2 flex-1 min-w-[300px]">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search products, SKU, barcode..."
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  className="pl-8 bg-background w-full"
                />
              </div>
              <Button type="submit" variant="secondary">Search</Button>
            </form>
            <Button variant="outline" onClick={() => setIsFilterSheetOpen(true)}>
              <Filter className="w-4 h-4 mr-2" /> Filters
            </Button>
          </div>
          
          <div className="w-full">
            <DataTable 
              isLoading={isLoading}
              columns={columns} 
              data={products}
              manualPagination={true}
              pageCount={Math.ceil(totalCount / pageSize)}
              paginationState={paginationState}
              onPaginationChange={handlePaginationChange}
              manualSorting={true}
              sortingState={sortingState}
              onSortingChange={handleSortingChange}
              bulkActions={(table) => {
                const selectedRows = table.getFilteredSelectedRowModel().rows.map(r => r.original);
                if (selectedRows.length === 0) return null;
                
                return (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleBulkAction('ACTIVATE', selectedRows)}>
                      Activate
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleBulkAction('DEACTIVATE', selectedRows)}>
                      Deactivate
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleBulkAction('RESTORE', selectedRows)}>
                      Restore
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => handleBulkAction('DELETE', selectedRows)}>
                      Delete ({selectedRows.length})
                    </Button>
                  </div>
                );
              }}
            />
          </div>
        </CardContent>
      </Card>

      <Sheet open={isFilterSheetOpen} onOpenChange={setIsFilterSheetOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Filter Products</SheetTitle>
            <SheetDescription>Narrow down your product list.</SheetDescription>
          </SheetHeader>
          <div className="mt-6">
            <Form {...filterForm}>
              <form onSubmit={filterForm.handleSubmit(applyFilters)} className="space-y-6">
                <RHFSelect 
                  name="status" 
                  label="Status" 
                  options={[
                    { label: "All Statuses", value: "" },
                    { label: "Active", value: "PUBLISHED" },
                    { label: "Draft", value: "DRAFT" },
                    { label: "Archived", value: "ARCHIVED" },
                  ]} 
                />
                
                <RHFSelect 
                  name="productType" 
                  label="Product Type" 
                  options={[
                    { label: "All Types", value: "" },
                    { label: "Physical", value: "PHYSICAL" },
                    { label: "Digital", value: "DIGITAL" },
                    { label: "Service", value: "SERVICE" },
                  ]} 
                />

                <div className="space-y-2">
                  <label className="text-sm font-medium">Price Range</label>
                  <div className="flex items-center gap-2">
                    <Input {...filterForm.register("minPrice")} type="number" placeholder="Min" />
                    <span>-</span>
                    <Input {...filterForm.register("maxPrice")} type="number" placeholder="Max" />
                  </div>
                </div>

                <RHFSelect 
                  name="includeDeleted" 
                  label="Show Deleted Products" 
                  options={[
                    { label: "No (Active only)", value: "false" },
                    { label: "Yes (Include archived)", value: "true" },
                  ]} 
                />

                <div className="pt-4 flex justify-end space-x-2">
                  <Button variant="outline" type="button" onClick={() => { filterForm.reset(); applyFilters({}); }}>
                    Clear
                  </Button>
                  <Button type="submit">
                    Apply Filters
                  </Button>
                </div>
              </form>
            </Form>
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={deleteDialog.isOpen} onOpenChange={(open) => !open && setDeleteDialog(prev => ({ ...prev, isOpen: false }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Delete Product</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this product? This action will archive the product but preserve historical orders.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            {deleteDialog.loading ? (
              <div className="flex items-center justify-center p-4"><Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" /></div>
            ) : deleteDialog.metadata ? (
              <div className="space-y-3 bg-muted p-4 rounded-md text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <span className="text-muted-foreground">Product Name:</span>
                  <span className="font-medium text-right">{deleteDialog.metadata.name}</span>
                  
                  <span className="text-muted-foreground">SKU:</span>
                  <span className="font-medium text-right">{deleteDialog.metadata.sku || "N/A"}</span>
                  
                  <span className="text-muted-foreground">Variant Count:</span>
                  <span className="font-medium text-right">{deleteDialog.metadata.variantCount}</span>
                  
                  <span className="text-muted-foreground">Inventory Records:</span>
                  <span className="font-medium text-right">{deleteDialog.metadata.inventoryCount}</span>
                  
                  <span className="text-muted-foreground">Order References:</span>
                  <span className="font-medium text-right">{deleteDialog.metadata.orderReferencesCount}</span>
                </div>
                {deleteDialog.metadata.orderReferencesCount > 0 && (
                  <div className="mt-2 p-2 bg-amber-500/10 text-amber-600 rounded-md border border-amber-500/20 text-xs">
                    <strong>Warning:</strong> This product has historical order records attached. It will be safely soft-deleted to preserve financial integrity.
                  </div>
                )}
              </div>
            ) : null}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialog(prev => ({ ...prev, isOpen: false }))}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleteDialog.loading || !deleteDialog.metadata}>
              Confirm Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
