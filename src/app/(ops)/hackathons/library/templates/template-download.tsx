"use client";
// A template is just its header row; the browser builds the file, nothing is fetched.
export function TemplateDownload({ fileName, columns }: { fileName: string; columns: string[] }) {
  function download() {
    const url = URL.createObjectURL(new Blob([`${columns.join(",")}\n`], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }
  return <button type="button" className="one-btn" onClick={download}>Download</button>;
}
