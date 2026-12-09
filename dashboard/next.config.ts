import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  // Server-only driver/native packages stay external (never bundled):
  // mongodb (driver), argon2 (native), nodemailer.
  serverExternalPackages: ["mongodb", "argon2", "nodemailer"],
};
export default nextConfig;
