export default {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: ["pg", "sharp"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "base-uri 'none'; form-action 'self'; frame-ancestors 'none'; frame-src 'self' blob:; object-src 'self' blob:; connect-src 'self'; img-src 'self' blob: data:",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};
