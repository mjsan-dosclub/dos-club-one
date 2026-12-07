"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** "Try another ID" on the not-found card: type the ID printed under the QR code. */
export function TryAnother() {
  const router = useRouter();
  const [id, setId] = useState("");
  return (
    <form className="one-actions pc-try" onSubmit={(e) => { e.preventDefault(); if (id.trim()) router.push(`/verify/passport/${encodeURIComponent(id.trim().toUpperCase())}`); }}>
      <input className="one-input" value={id} onChange={(e) => setId(e.target.value)} placeholder="DOSCLUB-PASS-XXXX-XXXX" aria-label="Passport ID" maxLength={40} />
      <button type="submit" className="one-btn one-btn-ghost">Try another ID</button>
    </form>
  );
}
