"use client";

import React, { useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Card, CardHeader, CardTitle, CardContent, FileUpload, Button, useToast, Input } from "@commercex/ui";
import { ProductFormValues } from "../product-form";
import { uploadProductMediaAction } from "../../../actions/product-media.actions";
import { Loader2Icon, XIcon, StarIcon } from "lucide-react";

export function ProductMedia() {
  const { watch, setValue, control } = useFormContext<ProductFormValues>();
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<"images" | "videos" | "documents" | "threeDAssets">("images");
  
  const { fields: imageFields, remove: removeImageField, append: appendImage, move: moveImage } = useFieldArray({ control, name: "images" });
  const { fields: videoFields, remove: removeVideoField, append: appendVideo } = useFieldArray({ control, name: "videos" });
  const { fields: documentFields, remove: removeDocumentField, append: appendDocument } = useFieldArray({ control, name: "documents" });
  const { fields: threeDFields, remove: removeThreeDField, append: appendThreeD } = useFieldArray({ control, name: "threeDAssets" });

  const handleFilesSelected = async (files: File[]) => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      files.forEach(file => formData.append("files", file));
      
      // In production, backend handles mime type validation. We mock passing tab type.
      formData.append("type", activeTab);

      const res = await uploadProductMediaAction(formData);
      
      if (res.success && res.data) {
        // Assume res.data returns array of URLs
        const urls = res.data;
        if (activeTab === "images") urls.forEach((url: string) => appendImage({ url, altText: "", caption: "", title: "" }));
        if (activeTab === "videos") urls.forEach((url: string) => appendVideo({ url, title: "", caption: "" }));
        if (activeTab === "documents") urls.forEach((url: string) => appendDocument({ url, title: "Document", description: "" }));
        if (activeTab === "threeDAssets") urls.forEach((url: string) => appendThreeD({ url, title: "" }));

        toast({ title: "Success", description: "Media uploaded successfully" });
      } else {
        toast({ title: "Error", description: res.error || "Upload failed", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Upload failed due to network error", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const getAcceptType = () => {
    switch (activeTab) {
      case "images": return "image/*";
      case "videos": return "video/*";
      case "documents": return ".pdf,.doc,.docx,.xls,.xlsx";
      case "threeDAssets": return ".gltf,.glb,.usdz,.obj";
      default: return "*/*";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Media Manager</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* Tabs */}
        <div className="flex space-x-2 border-b pb-2">
          {(["images", "videos", "documents", "threeDAssets"] as const).map(tab => (
            <Button
              key={tab}
              variant={activeTab === tab ? "default" : "ghost"}
              size="sm"
              type="button"
              onClick={() => setActiveTab(tab)}
              className="capitalize"
            >
              {tab === "threeDAssets" ? "3D Assets" : tab}
            </Button>
          ))}
        </div>

        <FileUpload 
          onFilesSelected={handleFilesSelected} 
          maxFiles={5} 
          accept={getAcceptType()}
        />
        
        {isUploading && (
          <div className="flex items-center justify-center p-4 bg-muted/20 rounded-md border border-dashed">
            <Loader2Icon className="h-6 w-6 animate-spin text-primary mr-2" />
            <span className="text-sm text-muted-foreground">Uploading media...</span>
          </div>
        )}

        {/* Images List */}
        {activeTab === "images" && imageFields.length > 0 && (
          <div className="space-y-4">
            {imageFields.map((field, index) => (
              <div key={field.id} className="flex gap-4 p-4 border rounded-md bg-card">
                <div className="relative w-32 h-32 flex-shrink-0 bg-muted rounded-md overflow-hidden border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={(field as any).url} alt="Media" className="object-cover w-full h-full" />
                  {index === 0 && <span className="absolute top-1 left-1 bg-primary text-primary-foreground text-[10px] px-1.5 py-0.5 rounded shadow">Primary</span>}
                </div>
                <div className="flex-grow space-y-2">
                  <div className="flex justify-between items-start">
                    <Input {...control.register(`images.${index}.title` as const)} placeholder="Title" className="max-w-[200px] h-8 text-sm" />
                    <div className="flex space-x-1">
                      {index > 0 && (
                        <Button type="button" variant="outline" size="sm" onClick={() => moveImage(index, 0)} className="h-8 text-xs">
                          Set Primary
                        </Button>
                      )}
                      <Button type="button" variant="destructive" size="icon" className="h-8 w-8" onClick={() => removeImageField(index)}>
                        <XIcon className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <Input {...control.register(`images.${index}.altText` as const)} placeholder="Alt Text (for SEO)" className="h-8 text-sm" />
                  <Input {...control.register(`images.${index}.caption` as const)} placeholder="Caption" className="h-8 text-sm" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Videos List */}
        {activeTab === "videos" && videoFields.length > 0 && (
          <div className="space-y-4">
            {videoFields.map((field, index) => (
              <div key={field.id} className="flex gap-4 p-4 border rounded-md bg-card">
                <div className="relative w-32 h-32 flex-shrink-0 bg-black rounded-md overflow-hidden flex items-center justify-center">
                  <span className="text-white text-xs">Video</span>
                </div>
                <div className="flex-grow space-y-2">
                  <div className="flex justify-between">
                    <Input {...control.register(`videos.${index}.title` as const)} placeholder="Video Title" className="max-w-[200px] h-8 text-sm" />
                    <Button type="button" variant="destructive" size="icon" className="h-8 w-8" onClick={() => removeVideoField(index)}>
                      <XIcon className="h-4 w-4" />
                    </Button>
                  </div>
                  <Input {...control.register(`videos.${index}.caption` as const)} placeholder="Caption" className="h-8 text-sm" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Documents List */}
        {activeTab === "documents" && documentFields.length > 0 && (
          <div className="space-y-4">
            {documentFields.map((field, index) => (
              <div key={field.id} className="flex gap-4 p-4 border rounded-md bg-card items-center">
                <div className="flex-grow space-y-2">
                  <Input {...control.register(`documents.${index}.title` as const)} placeholder="Document Title" className="h-8 text-sm" />
                  <Input {...control.register(`documents.${index}.description` as const)} placeholder="Description" className="h-8 text-sm" />
                </div>
                <Button type="button" variant="destructive" size="icon" onClick={() => removeDocumentField(index)}>
                  <XIcon className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* 3D Assets List */}
        {activeTab === "threeDAssets" && threeDFields.length > 0 && (
          <div className="space-y-4">
            {threeDFields.map((field, index) => (
              <div key={field.id} className="flex gap-4 p-4 border rounded-md bg-card items-center">
                <div className="flex-grow space-y-2">
                  <Input {...control.register(`threeDAssets.${index}.title` as const)} placeholder="Asset Title" className="h-8 text-sm" />
                </div>
                <Button type="button" variant="destructive" size="icon" onClick={() => removeThreeDField(index)}>
                  <XIcon className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

      </CardContent>
    </Card>
  );
}
