/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // Retired checkout step paths: plan selection and the MSA/payment steps now start at
    // /order, and the old Stripe return step lands on ACCESS.
    return [
      ...["select", "msa", "payment"].map((step) => ({ source: `/checkout/${step}`, destination: "/order", permanent: false })),
      { source: "/checkout/init", destination: "/access", permanent: false },
    ];
  },
};

export default nextConfig;
