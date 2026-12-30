import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    const privado = [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      // El micrófono solo se usa en CreativeOS (audios del equipo). También en
      // /login, porque al entrar el navegador conserva el permiso de esa página.
      { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
    ];
    return [
      { source: "/:path*", headers: securityHeaders },
      // CreativeOS es solo de uso interno: que ningún buscador lo muestre.
      { source: "/app/:path*", headers: privado },
      { source: "/app", headers: privado },
      { source: "/login", headers: privado },
    ];
  },
};

export default nextConfig;
