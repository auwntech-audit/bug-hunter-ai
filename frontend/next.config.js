/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/backend/:path*",
        destination: "http://localhost:3001/api/:path*",
      },
    ];
  },
  images: {
    domains: ["avatars.githubusercontent.com", "github.com"],
  },
};

module.exports = nextConfig;
