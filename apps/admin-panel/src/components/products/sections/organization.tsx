"use client";

import React, { useState } from "react";
import { useFormContext, Controller } from "react-hook-form";
import { Card, CardHeader, CardTitle, CardContent, RHFSelect, Button } from "@commercex/ui";
import { XIcon, PlusIcon } from "lucide-react";

export function ProductOrganization({ 
  categories = [], 
  brands = [], 
  collections = [],
  tags = []
}: { 
  categories?: any[], 
  brands?: any[],
  collections?: any[],
  tags?: any[]
}) {
  const { control, watch, setValue } = useFormContext();

  const [tagInput, setTagInput] = useState("");

  const addTag = (val: string) => {
    if (!val) return;
    const currentTags = watch("tags") || [];
    if (!currentTags.includes(val)) {
      setValue("tags", [...currentTags, val], { shouldDirty: true });
    }
    setTagInput("");
  };

  const removeTag = (val: string) => {
    const currentTags = watch("tags") || [];
    setValue("tags", currentTags.filter((t: string) => t !== val), { shouldDirty: true });
  };

  const toggleArrayItem = (fieldName: string, val: string) => {
    const current = watch(fieldName) || [];
    if (current.includes(val)) {
      setValue(fieldName, current.filter((item: string) => item !== val), { shouldDirty: true });
    } else {
      setValue(fieldName, [...current, val], { shouldDirty: true });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* Primary Category */}
        <RHFSelect 
          name="categoryId" 
          label="Primary Category" 
          options={[{label: "None", value: ""}, ...categories.map(c => ({ label: c.name, value: c.id }))]} 
        />

        {/* Secondary Categories (Multiple) */}
        {categories.length > 0 && (
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              Secondary Categories
            </label>
            <div className="flex flex-wrap gap-2 p-3 border rounded-md min-h-[50px] bg-muted/10">
              {categories.map(c => {
                const isSelected = (watch("secondaryCategoryIds") || []).includes(c.id);
                return (
                  <Button 
                    key={c.id} 
                    type="button" 
                    variant={isSelected ? "default" : "outline"}
                    size="sm"
                    className="h-7 text-xs rounded-full"
                    onClick={() => toggleArrayItem("secondaryCategoryIds", c.id)}
                  >
                    {c.name}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        {/* Brands */}
        <RHFSelect 
          name="brandId" 
          label="Brand" 
          options={[{label: "None", value: ""}, ...brands.map(b => ({ label: b.name, value: b.id }))]} 
        />

        {/* Collections (Multiple) */}
        {collections.length > 0 && (
          <div className="space-y-2">
            <label className="text-sm font-medium leading-none">Collections</label>
            <div className="flex flex-wrap gap-2 p-3 border rounded-md min-h-[50px] bg-muted/10">
              {collections.map(c => {
                const isSelected = (watch("collectionIds") || []).includes(c.id);
                return (
                  <Button 
                    key={c.id} 
                    type="button" 
                    variant={isSelected ? "secondary" : "outline"}
                    size="sm"
                    className="h-7 text-xs rounded-full"
                    onClick={() => toggleArrayItem("collectionIds", c.id)}
                  >
                    {c.title}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tags */}
        <div className="space-y-2">
          <label className="text-sm font-medium leading-none">Tags</label>
          <div className="p-3 border rounded-md bg-muted/10 space-y-3">
            <div className="flex flex-wrap gap-2">
              {(watch("tags") || []).map((t: string) => (
                <div key={t} className="flex items-center gap-1 bg-primary text-primary-foreground px-2 py-1 rounded-full text-xs">
                  {t}
                  <button type="button" onClick={() => removeTag(t)} className="hover:bg-primary/80 rounded-full p-0.5">
                    <XIcon className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="Type tag and press Enter" 
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              <Button type="button" size="sm" onClick={() => addTag(tagInput)}>
                Add
              </Button>
            </div>
            
            {/* Suggested Tags */}
            {tags.length > 0 && (
              <div className="pt-2">
                <span className="text-xs text-muted-foreground block mb-2">Existing Tags:</span>
                <div className="flex flex-wrap gap-1">
                  {tags.map(t => {
                    if ((watch("tags") || []).includes(t.name)) return null;
                    return (
                      <button 
                        key={t.id} 
                        type="button" 
                        onClick={() => addTag(t.name)}
                        className="text-[10px] bg-muted hover:bg-muted/80 px-2 py-1 rounded-sm flex items-center gap-1"
                      >
                        <PlusIcon className="w-3 h-3" /> {t.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

      </CardContent>
    </Card>
  );
}
