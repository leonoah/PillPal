import type { NextConfig } from "next";

const firebaseHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;

const nextConfig: NextConfig = {
  // Google sign-in runs through our own domain (Firebase's recommended setup for Safari/iOS,
  // which blocks the cross-site storage that the default firebaseapp.com flow relies on).
  async rewrites() {
    if (!firebaseHost) return [];
    return [{ source: "/__/:path*", destination: `https://${firebaseHost}/__/:path*` }];
  },
};

export default nextConfig;
