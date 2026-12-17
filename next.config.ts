import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {};

// Permet d'utiliser les bindings Cloudflare pendant `next dev`.
initOpenNextCloudflareForDev();

export default nextConfig;
