"use client";

import React, { useState } from "react";
import { 
  PageHeader, 
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@commercex/ui";
import { PlusIcon, Download, Upload } from "lucide-react";
import { CategoryTree, type CategoryNodeData } from "./components/category-tree";
import { CategoryForm } from "./components/category-form";

import { useToast } from "@commercex/ui";
import { 
  getCategoriesAction, 
  createCategoryAction, 
  updateCategoryAction 
} from "../../../../actions/category.actions";

export default function CategoriesPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<CategoryNodeData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Sheet state
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryNodeData | null>(null);
  const [parentForNew, setParentForNew] = useState<string | null>(null);

  const handleCreateNew = () => {
    setEditingCategory(null);
    setParentForNew(null);
    setIsSheetOpen(true);
  };

  const handleAddSubcategory = (parentId: string) => {
    setEditingCategory(null);
    setParentForNew(parentId);
    setIsSheetOpen(true);
  };

  const handleEdit = (category: CategoryNodeData) => {
    setEditingCategory(category);
    setParentForNew(null);
    setIsSheetOpen(true);
  };

  const loadCategories = async () => {
    setIsLoading(true);
    const res = await getCategoriesAction();
    if (res.success && res.data) {
      setCategories(res.data);
    } else {
      toast({ title: "Error", description: res.error || "Failed to load categories", variant: "destructive" });
    }
    setIsLoading(false);
  };

  React.useEffect(() => {
    loadCategories();
  }, []);

  const handleFormSubmit = async (values: any) => {
    let res;
    if (editingCategory) {
      res = await updateCategoryAction(editingCategory.id, values);
    } else {
      res = await createCategoryAction(values);
    }

    if (res.success) {
      toast({ title: "Success", description: editingCategory ? "Category updated successfully" : "Category created successfully" });
      setIsSheetOpen(false);
      loadCategories();
    } else {
      toast({ title: "Error", description: res.error || "Failed to save category", variant: "destructive" });
    }
  };

  const handleMoveNode = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;

    // Deep clone to mutate safely
    const newCategories: CategoryNodeData[] = JSON.parse(JSON.stringify(categories));
    let draggedNode: CategoryNodeData | null = null;

    // 1. Remove the node from its current position
    const removeNode = (nodes: CategoryNodeData[]): boolean => {
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].id === draggedId) {
          draggedNode = nodes.splice(i, 1)[0];
          return true;
        }
        if (nodes[i].children && removeNode(nodes[i].children!)) {
          return true;
        }
      }
      return false;
    };

    // 2. Insert the node as a child of the target
    const insertNode = (nodes: CategoryNodeData[]): boolean => {
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].id === targetId) {
          if (!nodes[i].children) nodes[i].children = [];
          nodes[i].children!.push(draggedNode!);
          return true;
        }
        if (nodes[i].children && insertNode(nodes[i].children!)) {
          return true;
        }
      }
      return false;
    };

    if (removeNode(newCategories) && draggedNode) {
      insertNode(newCategories);
      setCategories(newCategories);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader 
          heading="Categories" 
          text="Organize your products into an unlimited hierarchical category tree."
        />
        <div className="flex items-center gap-2">
          <Button variant="outline">
            <Upload className="mr-2 h-4 w-4" /> Import
          </Button>
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" /> Export
          </Button>
          <Button onClick={handleCreateNew}>
            <PlusIcon className="mr-2 h-4 w-4" /> Add Category
          </Button>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="flex justify-between items-center pb-2 animate-in fade-in slide-in-from-top-2">
          <div className="text-sm font-medium">
            {selectedIds.length} category(s) selected
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm">Bulk Edit</Button>
            <Button variant="secondary" size="sm">Publish Selected</Button>
            <Button variant="secondary" size="sm">Archive Selected</Button>
            <Button variant="destructive" size="sm">Delete Selected</Button>
          </div>
        </div>
      )}

      {/* Category Tree Component */}
      {isLoading ? (
        <div className="flex items-center justify-center p-12 text-muted-foreground border rounded-lg bg-card">
          Loading categories...
        </div>
      ) : (
        <CategoryTree 
          data={categories}
          selectedIds={selectedIds}
          onSelectChange={setSelectedIds}
          onEdit={handleEdit}
          onAddSubcategory={handleAddSubcategory}
          onMoveNode={handleMoveNode}
        />
      )}

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-xl flex flex-col h-[100dvh]">
          <SheetHeader className="mb-6 shrink-0">
            <SheetTitle>{editingCategory ? "Edit Category" : "Create Category"}</SheetTitle>
            <SheetDescription>
              {editingCategory 
                ? "Update this category's details, media, and SEO." 
                : "Create a new category to organize your products."}
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-hidden">
            <CategoryForm 
              initialData={editingCategory}
              parentCategoryId={parentForNew}
              categories={categories}
              onSubmit={handleFormSubmit}
              onCancel={() => setIsSheetOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
