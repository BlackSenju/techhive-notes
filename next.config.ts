import type { NextConfig } from 'next';

const nextConfig: NextConfig = {};

// Enable Cloudflare D1/R2 bindings in local dev
if (process.env.NODE_ENV === 'development') {
  import('@opennextjs/cloudflare').then(({ initOpenNextCloudflareForDev }) => {
    initOpenNextCloudflareForDev();
  });
}

export default nextConfig;
