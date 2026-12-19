/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: "export",
  basePath: "/NK",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
