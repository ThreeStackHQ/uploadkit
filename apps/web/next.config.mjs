/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@uploadkit/db'],
  experimental: {
    serverComponentsExternalPackages: ['sharp', 'bcryptjs'],
  },
};
export default nextConfig;
