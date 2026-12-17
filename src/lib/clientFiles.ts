// Files clients give us. Office documents are allowed here (unlike staff ID uploads),
// but never HTML/SVG, and anything that isn't a PDF or photo is always downloaded, not shown.
export const CLIENT_FILE_TYPES: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word",
  "application/msword": "Word",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel",
  "application/vnd.ms-excel": "Excel",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PowerPoint",
  "text/plain": "Text",
  "text/csv": "CSV"
};
export const CLIENT_FILE_ACCEPT = Object.keys(CLIENT_FILE_TYPES).join(",") + ",.docx,.doc,.xlsx,.xls,.pptx,.csv,.txt";
export const MAX_CLIENT_FILE_BYTES = 4 * 1024 * 1024;

export const CLIENT_FILE_KINDS = [
  { value: "DOCUMENT", label: "Document" },
  { value: "NOTICE", label: "Notice" },
  { value: "SCHEDULE", label: "Schedule" }
] as const;
export type ClientFileKindValue = (typeof CLIENT_FILE_KINDS)[number]["value"];

/** Browsers sometimes send office files with an empty or generic type; fix it from the extension. */
export function clientFileType(name: string, type: string): string | null {
  if (CLIENT_FILE_TYPES[type]) return type;
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const byExt: Record<string, string> = {
    pdf: "application/pdf",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    doc: "application/msword",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    xls: "application/vnd.ms-excel",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    txt: "text/plain",
    csv: "text/csv"
  };
  return byExt[ext] ?? null;
}
