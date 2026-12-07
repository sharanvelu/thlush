"use client";

import { AlertTriangle, CheckCircle2, Download, FileText, LoaderCircle, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api, errorMessage } from "@/lib/api-client";
import { toCsv } from "@/lib/csv";
import { MENU_JSON_FORMAT, MENU_JSON_VERSION } from "@/lib/validation/menu";
import type { ImportResult } from "@/services/MenuService";

interface MenuImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

const CSV_TEMPLATE = toCsv([
  ["Name", "Category", "Price", "SGST %", "CGST %", "Currency", "Status", "SKU", "Type", "Description"],
  [
    "Masala Dosa",
    "South Indian",
    "90",
    "2.5",
    "2.5",
    "INR",
    "active",
    "SIN-001",
    "Veg",
    "Crisp dosa with potato filling",
  ],
  ["Chicken Biryani", "North Indian", "260", "2.5", "2.5", "INR", "active", "NIN-004", "Non-veg", ""],
]);

/** Shows every field a JSON file can carry. Only name and price are required on an item. */
const JSON_TEMPLATE = `${JSON.stringify(
  {
    format: MENU_JSON_FORMAT,
    version: MENU_JSON_VERSION,
    categories: [
      {
        name: "South Indian",
        description: "Dosas and idlis",
        status: "active",
        sortOrder: 0,
        color: null,
        icon: null,
        items: [
          {
            name: "Masala Dosa",
            description: "Crisp dosa with potato filling",
            price: "90.00",
            sgst: "2.50",
            cgst: "2.50",
            currency: "INR",
            status: "active",
            sku: "SIN-001",
            isVeg: true,
            variants: [
              { name: "Regular", priceDelta: "0.00" },
              { name: "Family", priceDelta: "60.00" },
            ],
            addons: [{ name: "Extra chutney", price: "15.00" }],
            trackStock: false,
            unit: "pcs",
            reorderLevel: "0",
            costPrice: "35.00",
            packagingCharge: "5.00",
          },
        ],
      },
      { name: "Beverages", sortOrder: 1, items: [{ name: "Filter Coffee", price: 40 }] },
    ],
  },
  null,
  2,
)}\n`;

function download(content: string, fileName: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

export function MenuImportDialog({ open, onOpenChange, onImported }: MenuImportDialogProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState<"preview" | "import" | null>(null);

  const reset = () => {
    setFileName(null);
    setContent(null);
    setPreview(null);
    setBusy(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const close = (next: boolean) => {
    if (busy) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    setPreview(null);
    setFileName(file.name);
    setBusy("preview");
    try {
      const text = await file.text();
      setContent(text);
      const response = await api.post<ImportResult>("/api/menu/import", { content: text, dryRun: true });
      setPreview(response.data);
    } catch (error) {
      setContent(null);
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const runImport = async () => {
    if (!content) return;
    setBusy("import");
    try {
      const response = await api.post<ImportResult>("/api/menu/import", { content, dryRun: false });
      const { created, updated, newCategories, updatedCategories } = response.data;
      const categoryCount = newCategories.length + updatedCategories;
      toast.success(
        `Imported: ${created} added, ${updated} updated` +
          (categoryCount > 0 ? `, ${categoryCount} ${categoryCount === 1 ? "category" : "categories"} saved` : ""),
      );
      onImported();
      reset();
      onOpenChange(false);
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(null);
    }
  };

  const hasErrors = (preview?.errors.length ?? 0) > 0;
  const itemCount = (preview?.created ?? 0) + (preview?.updated ?? 0);
  const workToDo = itemCount + (preview?.newCategories.length ?? 0) + (preview?.updatedCategories ?? 0);

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import menu</DialogTitle>
          <DialogDescription>
            Choose a CSV or JSON file. Items with a matching SKU (or the same name in the same category) are updated.
            Everything else is added. Nothing is saved until you confirm.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInput}
              id="menu-import-file"
              type="file"
              accept=".csv,text/csv,.json,application/json"
              className="sr-only"
              onChange={(e) => void chooseFile(e.target.files?.[0])}
            />
            <Button type="button" variant="outline" disabled={busy !== null} onClick={() => fileInput.current?.click()}>
              <Upload aria-hidden /> {fileName ? "Choose another file" : "Choose file"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => download(`\ufeff${CSV_TEMPLATE}`, "menu-import-template.csv", "text/csv;charset=utf-8")}
            >
              <Download aria-hidden /> CSV template
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => download(JSON_TEMPLATE, "menu-import-template.json", "application/json;charset=utf-8")}
            >
              <Download aria-hidden /> JSON template
            </Button>
          </div>

          {fileName ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="size-4" aria-hidden /> <span className="truncate">{fileName}</span>
            </p>
          ) : (
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">CSV</span> covers the basics. Required columns: Name,
                Category, Price. Optional: SGST %, CGST %, Currency, Status, SKU, Type, Description.
              </p>
              <p>
                <span className="font-medium text-foreground">JSON</span> also carries variants, add-ons, stock
                settings, cost and packaging charges, and category order, colour and icon. Use Export JSON to get one,
                or start from the template.
              </p>
              <p>Missing categories are created for you.</p>
            </div>
          )}

          {busy === "preview" ? (
            <p role="status" className="flex items-center gap-2 text-sm">
              <LoaderCircle className="size-4 animate-spin" aria-hidden /> Checking the file...
            </p>
          ) : null}

          {preview ? (
            <div role="status" className="rounded-xl border p-3 text-sm">
              {hasErrors ? (
                <>
                  <p className="flex items-center gap-2 font-medium text-destructive">
                    <AlertTriangle className="size-4" aria-hidden /> Fix these problems and choose the file again
                  </p>
                  <ul className="mt-2 max-h-48 list-disc space-y-1 overflow-y-auto pl-5">
                    {preview.errors.map((e) => (
                      <li key={`${e.location}-${e.message}`}>
                        <span className="font-medium">{e.location}:</span> {e.message}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <p className="flex items-center gap-2 font-medium text-success">
                    <CheckCircle2 className="size-4" aria-hidden /> Ready to import
                  </p>
                  <ul className="mt-2 space-y-1">
                    <li>
                      {preview.created} new {preview.created === 1 ? "item" : "items"}
                    </li>
                    <li>
                      {preview.updated} {preview.updated === 1 ? "item" : "items"} updated
                    </li>
                    {preview.newCategories.length > 0 ? (
                      <li>New categories: {preview.newCategories.join(", ")}</li>
                    ) : null}
                    {preview.updatedCategories > 0 ? (
                      <li>
                        {preview.updatedCategories} existing{" "}
                        {preview.updatedCategories === 1 ? "category" : "categories"} updated (order, description,
                        status, colour or icon)
                      </li>
                    ) : null}
                  </ul>
                </>
              )}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => close(false)} disabled={busy !== null}>
            Cancel
          </Button>
          <Button type="button" onClick={runImport} disabled={!preview || hasErrors || workToDo === 0 || busy !== null}>
            {busy === "import" ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
            Import {itemCount > 0 ? `${itemCount} ${itemCount === 1 ? "item" : "items"}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
