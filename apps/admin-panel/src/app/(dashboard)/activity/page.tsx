"use client";

import React from "react";
import { PageHeader, DataTable } from "@commercex/ui";
import { ColumnDef } from "@tanstack/react-table";

import { apiClient } from "../../../lib/api-client";

type StoreActivity = {
  id: string;
  action: string;
  actorEmail: string;
  createdAt: string;
};

const columns: ColumnDef<StoreActivity>[] = [
  {
    accessorKey: "action",
    header: "Action",
    cell: ({ row }) => <div className="font-medium">{row.original.action}</div>,
  },
  {
    accessorKey: "actorEmail",
    header: "Performed By",
  },
  {
    accessorKey: "createdAt",
    header: "Date & Time",
    cell: ({ row }) => <div className="text-muted-foreground text-sm">{new Date(row.original.createdAt).toLocaleString()}</div>,
  },
];

export default async function ActivityLogPage() {
  const { data } = await apiClient.get('/admin/activity');
  const activityLogs = data || [];

  return (
    <div className="space-y-6">
      <PageHeader 
        heading="Activity Log" 
        text="Track changes and actions taken within your store."
      />

      <DataTable 
        columns={columns} 
        data={activityLogs} 
        searchKey="action" 
      />
    </div>
  );
}
