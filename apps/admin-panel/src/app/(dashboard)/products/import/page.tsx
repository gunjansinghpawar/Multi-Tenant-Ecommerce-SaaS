"use client";

import React, { useState, useRef } from "react";
import { 
  PageHeader, 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  CardDescription,
  Button,
  useToast,
} from "@commercex/ui";
import { UploadIcon, CheckCircleIcon, AlertCircleIcon, Loader2Icon } from "lucide-react";
import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { enqueueProductImportAction } from "../../../../actions/product-import.actions";
import Link from "next/link";

export default function ImportProductsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [file, setFile] = useState<File | null>(null);
  const [csvData, setCsvData] = useState<string>("");
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        setCsvData(text);
        
        // Quick Parse for Preview
        Papa.parse(text, {
          header: true,
          preview: 5, // Show only first 5 rows
          skipEmptyLines: true,
          complete: (results) => {
            setPreviewData(results.data);
            setStep(2);
          }
        });
      };
      reader.readAsText(selectedFile);
    }
  };

  const handleStartImport = async () => {
    setIsUploading(true);
    try {
      const res = await enqueueProductImportAction(csvData);
      if (res.success && res.data) {
        setJobId(res.data.jobId);
        setStep(3);
        toast({ title: "Import Started", description: "Your products are being imported in the background." });
      } else {
        toast({ title: "Error", description: res.error || "Failed to start import", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Error", description: "Unexpected error occurred", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        heading="Import Products" 
        text="Upload a CSV file to bulk import products."
      >
        <Link href="/products">
          <Button variant="outline">Cancel</Button>
        </Link>
      </PageHeader>

      <div className="flex gap-4 items-start">
        <div className="flex flex-col space-y-4 w-64">
          <Card className={step === 1 ? "border-primary" : "opacity-50"}>
            <CardContent className="p-4 flex items-center gap-3 font-medium">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">1</div>
              Upload CSV
            </CardContent>
          </Card>
          <Card className={step === 2 ? "border-primary" : "opacity-50"}>
            <CardContent className="p-4 flex items-center gap-3 font-medium">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">2</div>
              Preview & Map
            </CardContent>
          </Card>
          <Card className={step === 3 ? "border-primary" : "opacity-50"}>
            <CardContent className="p-4 flex items-center gap-3 font-medium">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">3</div>
              Processing
            </CardContent>
          </Card>
        </div>

        <div className="flex-1">
          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Select a CSV File</CardTitle>
                <CardDescription>File must include 'name' and 'slug' columns.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-md mx-6 mb-6">
                <UploadIcon className="w-12 h-12 text-muted-foreground mb-4" />
                <Button onClick={() => fileInputRef.current?.click()}>Browse Files</Button>
                <input 
                  type="file" 
                  accept=".csv" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  className="hidden" 
                />
                {file && <p className="mt-4 text-sm font-medium">{file.name}</p>}
              </CardContent>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardHeader>
                <CardTitle>Preview Data</CardTitle>
                <CardDescription>Review the first few rows of your CSV before importing.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="border rounded-md overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted">
                      <tr>
                        {previewData.length > 0 && Object.keys(previewData[0]).map(key => (
                          <th key={key} className="px-4 py-2 font-medium">{key}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.map((row, idx) => (
                        <tr key={idx} className="border-t">
                          {Object.values(row).map((val: any, j) => (
                            <td key={j} className="px-4 py-2">{val}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                  <Button onClick={handleStartImport} disabled={isUploading}>
                    {isUploading && <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />}
                    Start Import
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle>Import in Progress</CardTitle>
                <CardDescription>Your products are being imported in the background.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Loader2Icon className="w-12 h-12 animate-spin text-primary mb-4" />
                <h3 className="text-xl font-medium">Processing...</h3>
                <p className="text-muted-foreground mt-2 text-center max-w-sm">
                  You can safely navigate away from this page. Job ID: {jobId}
                </p>
                <Link href="/products" className="mt-6">
                  <Button variant="outline">Back to Products</Button>
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
