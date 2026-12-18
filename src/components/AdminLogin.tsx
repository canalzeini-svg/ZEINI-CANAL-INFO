"use client";

import { useState } from "react";
import ZeiniLogo from "@/components/ZeiniLogo";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "Connexion impossible.");
        setPending(false);
        return;
      }
      window.location.reload();
    } catch {
      setError("Réseau indisponible.");
      setPending(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20 }}>
      <form
        onSubmit={(event) => void submit(event)}
        style={{
          width: "100%",
          maxWidth: 420,
          background: "#FFFFFF",
          border: "1px solid #E2E8F0",
          borderRadius: 18,
          padding: 26,
        }}
      >
        <ZeiniLogo variant="square" gid="zeiniGradAdminLogin" />
        <h1 style={{ fontSize: 20, fontWeight: 800, marginTop: 16 }}>Administration ZEINI CANAL INFO</h1>
        <p style={{ fontSize: 13, color: "#475569", marginTop: 6 }}>
          Accès réservé à la rédaction. Saisissez le mot de passe administrateur.
        </p>
        <input
          className="field"
          style={{ marginTop: 16 }}
          type="password"
          autoComplete="current-password"
          placeholder="Mot de passe admin"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {error && <p className="form-status err">⚠ {error}</p>}
        <button type="submit" className="btn-navy" style={{ width: "100%", justifyContent: "center" }} disabled={pending}>
          {pending ? "Connexion…" : "Se connecter"}
        </button>
        <p className="form-hint">
          Mot de passe par défaut (démonstration) : <code>zeini-admin-2026</code>. Définissez
          <code> ADMIN_PASSWORD</code> sur Vercel pour le changer.
        </p>
      </form>
    </main>
  );
}
