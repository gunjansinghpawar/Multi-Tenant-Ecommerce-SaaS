"use client";

import React from "react";
import { Card, CardHeader, CardTitle, CardContent, RHFSelect, RHFInput } from "@commercex/ui";
import { useFormContext } from "react-hook-form";

export function ProductStatus({ statusMasters = [], visibilityMasters = [] }: { statusMasters?: any[], visibilityMasters?: any[] }) {
  const { watch } = useFormContext();

  const statusOptions = statusMasters.length > 0 
    ? statusMasters.map(s => ({ label: s.name, value: s.code }))
    : [
        { label: "Draft", value: "DRAFT" },
        { label: "Published", value: "PUBLISHED" },
        { label: "Archived", value: "ARCHIVED" },
        { label: "Scheduled", value: "SCHEDULED" },
      ];

  const visibilityOptions = visibilityMasters.length > 0
    ? visibilityMasters.map(v => ({ label: v.name, value: v.code }))
    : [
        { label: "Visible Online", value: "VISIBLE" },
        { label: "Hidden", value: "HIDDEN" },
      ];

  const currentStatus = watch("status");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Status & Visibility</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <RHFSelect 
          name="status" 
          label="Status" 
          options={statusOptions} 
        />
        <RHFSelect 
          name="visibility" 
          label="Visibility" 
          options={visibilityOptions} 
        />
        
        <div className="pt-4 border-t space-y-4">
          <h4 className="text-sm font-medium">Scheduling</h4>
          <p className="text-xs text-muted-foreground mb-2">Configure dates using your local timezone.</p>
          
          <RHFInput 
            name="publishedAt" 
            label="Publish Date & Time" 
            inputProps={{ type: "datetime-local" }}
          />
          
          {currentStatus === "SCHEDULED" && (
            <RHFInput 
              name="scheduledAt" 
              label="Scheduled For" 
              inputProps={{ type: "datetime-local" }}
            />
          )}

          <RHFInput 
            name="unpublishedAt" 
            label="Unpublish Date & Time (Optional)" 
            inputProps={{ type: "datetime-local" }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
