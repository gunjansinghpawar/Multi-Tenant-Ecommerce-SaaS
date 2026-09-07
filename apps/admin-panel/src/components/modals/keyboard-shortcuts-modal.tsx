"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@commercex/ui";
import { CommandIcon } from "lucide-react";

interface KeyboardShortcutsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const shortcuts = [
  { description: "Global Search", keys: ["Ctrl", "K"] },
  { description: "Save Changes", keys: ["Ctrl", "S"] },
  { description: "Toggle Sidebar", keys: ["Ctrl", "B"] },
  { description: "Create New Order", keys: ["O", "C"] },
  { description: "Create New Product", keys: ["P", "C"] },
  { description: "Open Shortcuts", keys: ["?"] },
  { description: "Navigate to Dashboard", keys: ["G", "D"] },
  { description: "Navigate to Settings", keys: ["G", "S"] },
];

export function KeyboardShortcutsModal({ open, onOpenChange }: KeyboardShortcutsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CommandIcon className="h-5 w-5" />
            Keyboard Shortcuts
          </DialogTitle>
          <DialogDescription>
            Navigate and manage your store faster with these shortcuts.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {shortcuts.map((shortcut, index) => (
            <div key={index} className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                {shortcut.description}
              </span>
              <div className="flex items-center gap-1">
                {shortcut.keys.map((key, kIndex) => (
                  <kbd
                    key={kIndex}
                    className="pointer-events-none inline-flex h-6 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
