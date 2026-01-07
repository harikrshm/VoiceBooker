/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Use webpack for build (needed for server-only module exclusion)
  // Turbopack is used for dev by default in Next.js 16, but we need webpack config
  webpack: (config, { isServer }) => {
    // Exclude server-only modules from client bundle
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        child_process: false,
        net: false,
        tls: false,
        crypto: false,
        dns: false, // Required by nodemailer
        path: false, // Also exclude path module
      }
      
      // Exclude server-only packages from client bundle
      config.externals = config.externals || []
      config.externals.push({
        'googleapis': 'commonjs googleapis',
        'google-auth-library': 'commonjs google-auth-library',
        'gcp-metadata': 'commonjs gcp-metadata',
        'nodemailer': 'commonjs nodemailer', // Server-only email service
      })
      
      // Add IgnorePlugin to prevent fs and path from being bundled
      const webpack = require('webpack')
      config.plugins = config.plugins || []
      config.plugins.push(
        new webpack.IgnorePlugin({
          resourceRegExp: /^fs$/,
          contextRegExp: /src\/lib\/googleServiceAccount/,
        }),
        new webpack.IgnorePlugin({
          resourceRegExp: /^path$/,
          contextRegExp: /src\/lib\/googleServiceAccount/,
        })
      )
    }
    
    return config
  },
  // Turbopack is disabled - we use webpack for build configuration
  // The --webpack flag in package.json ensures webpack is used
}

module.exports = nextConfig

