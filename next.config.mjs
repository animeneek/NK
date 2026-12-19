/** @type {import('next').NextConfig} */
const isDesktop = process.env.NK_DESKTOP_BUILD === "1";

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: "export",
  basePath: isDesktop ? "" : "/NK",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
