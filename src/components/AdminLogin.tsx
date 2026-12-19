"use client";

import { useState } from "react";
import ZeiniLogo from "@/components/ZeiniLogo";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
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
        body: JSON.stringify({ email, password }),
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
          Accès réservé aux administrateurs du site. Saisissez votre adresse e-mail et votre mot de
          passe.
        </p>
        <input
          className="field"
          style={{ marginTop: 16 }}
          type="email"
          autoComplete="username"
          placeholder="Adresse e-mail admin"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
        <input
          className="field"
          type="password"
          autoComplete="current-password"
          placeholder="Mot de passe"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {error && <p className="form-status err">⚠ {error}</p>}
        <button type="submit" className="btn-navy" style={{ width: "100%", justifyContent: "center" }} disabled={pending}>
          {pending ? "Connexion…" : "Se connecter"}
        </button>
        <p className="form-hint">
          Les comptes administrateurs sont créés par le propriétaire du site, depuis l&apos;onglet
          « Administrateurs » après connexion.
        </p>
      </form>
    </main>
  );
}
