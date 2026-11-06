/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // The old four-tier funnel (MSA → payment → init) is retired: plans are chosen
    // on /checkout/select and checkout runs through rtfct.net /commit.
    return ["msa", "payment", "init"].map((step) => ({
      source: `/checkout/${step}`,
      destination: "/checkout/select",
      permanent: false,
    }));
  },
};

export default nextConfig;
