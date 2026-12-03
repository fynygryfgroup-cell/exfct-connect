/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // Retired checkout step paths all restart at /order. ACCESS is only reachable from the
    // one-time emailed link (/access#t=...), so legacy links carry nothing it can use.
    return ["select", "msa", "payment", "init"].map((step) => ({
      source: `/checkout/${step}`,
      destination: "/order",
      permanent: false,
    }));
  },
};

export default nextConfig;
