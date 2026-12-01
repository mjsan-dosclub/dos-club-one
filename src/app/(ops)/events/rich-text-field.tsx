"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import "react-quill-new/dist/quill.snow.css";

// Rich text editor (DC-037, DC-040). The editor only runs in the browser; the saved HTML is cleaned again on the server.
const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false, loading: () => <p className="one-sub" role="status">Loading editor…</p> });

const MODULES = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline", "strike", "blockquote", "code-block"],
    [{ color: [] }, { background: [] }],
    [{ list: "ordered" }, { list: "bullet" }, { indent: "-1" }, { indent: "+1" }, { align: [] }],
    ["link"],
    ["clean"],
  ],
};

export function RichTextField({ name, label, defaultValue, error, optional }: { name: string; label: string; defaultValue?: string; error?: string; optional?: boolean }) {
  const [html, setHtml] = useState(defaultValue ?? "");
  return (
    <div className="one-field" role="group" aria-labelledby={`${name}-label`}>
      <label id={`${name}-label`}>{label}{optional && <span className="one-muted" style={{ fontWeight: 400 }}> optional</span>}</label>
      <div className="rt-box" data-invalid={error ? "true" : undefined}>
        <ReactQuill theme="snow" value={html} onChange={setHtml} modules={MODULES} />
      </div>
      <input type="hidden" name={name} value={html} />
      {error && <div className="one-error">{error}</div>}
    </div>
  );
}
