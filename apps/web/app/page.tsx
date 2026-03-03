import Link from 'next/link';
import {
  Upload,
  Boxes,
  Image,
  Globe,
  Database,
  Shield,
  Code,
  Check,
  X as XIcon,
  ArrowRight,
  Star,
} from 'lucide-react';

const features = [
  {
    icon: Boxes,
    title: 'Drag-Drop Widget',
    description: 'Drop files into your app with 3 lines of code',
  },
  {
    icon: Image,
    title: 'Image Transforms',
    description: 'Resize, crop, optimize on-the-fly with URL params',
  },
  {
    icon: Globe,
    title: 'Global CDN',
    description: 'Files served from 200+ edge locations worldwide',
  },
  {
    icon: Database,
    title: 'S3-compatible API',
    description: 'Works with any S3-compatible tool or SDK',
  },
  {
    icon: Shield,
    title: 'API Keys with Rate Limits',
    description: 'Per-key rate limiting and IP allowlisting',
  },
  {
    icon: Code,
    title: 'React SDK',
    description: 'First-class React hooks and components',
  },
];

const comparisonFeatures = [
  'Drag-drop widget',
  'Image transforms',
  'Global CDN',
  'S3-compatible API',
  'Indie-friendly pricing',
  'Free tier (1GB+)',
  'React SDK',
];

const comparisonData: Record<string, boolean[]> = {
  UploadKit: [true, true, true, true, true, true, true],
  Cloudinary: [true, true, true, false, false, true, true],
  Uploadcare: [true, true, true, false, false, true, true],
  Transloadit: [false, true, true, false, false, false, false],
};

const plans = [
  {
    name: 'Free',
    price: '$0',
    period: '/mo',
    features: ['1 GB storage', '10 GB bandwidth', '100 API calls/day'],
    highlighted: false,
  },
  {
    name: 'Indie',
    price: '$9',
    period: '/mo',
    features: ['25 GB storage', '500 GB bandwidth', 'Unlimited API calls'],
    highlighted: true,
  },
  {
    name: 'Pro',
    price: '$29',
    period: '/mo',
    features: ['500 GB storage', '5 TB bandwidth', 'Unlimited + priority support'],
    highlighted: false,
  },
];

const testimonials = [
  {
    quote: 'UploadKit saved me 2 days of DevOps work. Incredible DX.',
    author: '@marco_dev',
  },
  {
    quote: 'The image transform URL params are genius. My app is faster than ever.',
    author: '@priya_builds',
  },
  {
    quote: 'Finally a Cloudinary alternative I can afford as a solo founder.',
    author: '@jakub_indie',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0f172a] text-white">
      {/* Sticky Nav */}
      <nav className="sticky top-0 z-50 border-b border-slate-800/50 bg-[#0f172a]/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Upload className="h-6 w-6 text-sky-500" />
            <span className="text-lg font-bold text-sky-500">UploadKit</span>
          </div>
          <div className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm text-slate-400 hover:text-white">Features</a>
            <a href="#pricing" className="text-sm text-slate-400 hover:text-white">Pricing</a>
            <a href="#docs" className="text-sm text-slate-400 hover:text-white">Docs</a>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm text-slate-400 hover:text-white"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-md bg-sky-500 px-4 py-2 text-sm font-medium text-white hover:bg-sky-600"
            >
              Start for Free
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-[500px] w-[500px] rounded-full bg-sky-500/10 blur-[120px]" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800/50 px-4 py-1.5 text-sm">
              <span>🚀</span>
              <span className="text-slate-300">Now in Public Beta</span>
            </div>
            <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              File uploads for indie SaaS —{' '}
              <span className="text-sky-500">no DevOps required</span>
            </h1>
            <p className="mt-6 text-lg leading-8 text-slate-400">
              Drag-drop widget, image transforms, global CDN. Ready in 5 minutes.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-md bg-sky-500 px-6 py-3 text-base font-medium text-white hover:bg-sky-600"
              >
                Start for Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#docs"
                className="inline-flex items-center gap-2 rounded-md border border-slate-600 px-6 py-3 text-base font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                View Docs
              </a>
            </div>

            {/* Code block */}
            <div className="mx-auto mt-12 max-w-lg overflow-hidden rounded-lg border border-slate-700 bg-slate-900 text-left">
              <div className="flex items-center gap-2 border-b border-slate-700 px-4 py-3">
                <div className="h-3 w-3 rounded-full bg-red-500/50" />
                <div className="h-3 w-3 rounded-full bg-yellow-500/50" />
                <div className="h-3 w-3 rounded-full bg-green-500/50" />
                <span className="ml-2 text-xs text-slate-500">app.tsx</span>
              </div>
              <pre className="overflow-x-auto p-4 text-sm leading-relaxed">
                <code>
                  <span className="text-purple-400">import</span>{' '}
                  <span className="text-slate-300">{'{ UploadWidget }'}</span>{' '}
                  <span className="text-purple-400">from</span>{' '}
                  <span className="text-green-400">{`'@uploadkit/react'`}</span>
                  {'\n\n'}
                  <span className="text-purple-400">{'<'}</span>
                  <span className="text-sky-400">UploadWidget</span>
                  {'\n  '}
                  <span className="text-sky-300">apiKey</span>
                  <span className="text-slate-400">=</span>
                  <span className="text-green-400">{`"uk_live_..."`}</span>
                  {'\n  '}
                  <span className="text-sky-300">onUpload</span>
                  <span className="text-slate-400">={'{'}</span>
                  <span className="text-yellow-300">handleFile</span>
                  <span className="text-slate-400">{'}'}</span>
                  {'\n'}
                  <span className="text-purple-400">{'/>'}</span>
                </code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="border-y border-slate-800">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
          {[
            { value: '500+', label: 'Active Developers' },
            { value: '1M+', label: 'Files Hosted' },
            { value: '99.9%', label: 'Uptime' },
            { value: '5min', label: 'Setup Time' },
          ].map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="text-3xl font-bold text-white">{stat.value}</p>
              <p className="mt-1 text-sm text-slate-400">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold">Everything you need for file uploads</h2>
            <p className="mt-4 text-lg text-slate-400">Built for indie developers who ship fast</p>
          </div>
          <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-lg border border-slate-800 bg-[#1e293b] p-6"
              >
                <feature.icon className="h-8 w-8 text-sky-500" />
                <h3 className="mt-4 text-lg font-semibold text-white">{feature.title}</h3>
                <p className="mt-2 text-sm text-slate-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison table */}
      <section className="border-y border-slate-800 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold">How we compare</h2>
            <p className="mt-4 text-lg text-slate-400">Full-featured at a fraction of the price</p>
          </div>
          <div className="mt-12 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="px-4 py-3 text-left font-medium text-slate-400">Feature</th>
                  {Object.keys(comparisonData).map((provider) => (
                    <th
                      key={provider}
                      className={`px-4 py-3 text-center font-medium ${provider === 'UploadKit' ? 'text-sky-500' : 'text-slate-400'}`}
                    >
                      {provider}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonFeatures.map((feature, i) => (
                  <tr key={feature} className="border-b border-slate-800">
                    <td className="px-4 py-3 text-slate-300">{feature}</td>
                    {Object.values(comparisonData).map((values, j) => (
                      <td key={j} className="px-4 py-3 text-center">
                        {values[i] ? (
                          <Check className="mx-auto h-5 w-5 text-green-400" />
                        ) : (
                          <XIcon className="mx-auto h-5 w-5 text-slate-600" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold">Simple, transparent pricing</h2>
            <p className="mt-4 text-lg text-slate-400">Start free, upgrade when you grow</p>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-lg border p-8 ${
                  plan.highlighted
                    ? 'border-sky-500 bg-[#1e293b]'
                    : 'border-slate-800 bg-[#1e293b]'
                }`}
              >
                {plan.highlighted && (
                  <div className="mb-4 inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-400">
                    <Star className="h-3 w-3" />
                    Most Popular
                  </div>
                )}
                <h3 className="text-xl font-bold text-white">{plan.name}</h3>
                <div className="mt-4">
                  <span className="text-4xl font-bold text-white">{plan.price}</span>
                  <span className="text-slate-400">{plan.period}</span>
                </div>
                <ul className="mt-6 space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-2 text-sm text-slate-300">
                      <Check className="h-4 w-4 text-sky-500" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup"
                  className={`mt-8 block rounded-md px-4 py-2 text-center text-sm font-medium ${
                    plan.highlighted
                      ? 'bg-sky-500 text-white hover:bg-sky-600'
                      : 'border border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  Get Started
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="border-y border-slate-800 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {testimonials.map((t) => (
              <div key={t.author} className="rounded-lg border border-slate-800 bg-[#1e293b] p-6">
                <p className="text-sm leading-relaxed text-slate-300">&ldquo;{t.quote}&rdquo;</p>
                <p className="mt-4 text-sm font-medium text-sky-400">{t.author}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-24">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold">Ready to ship faster?</h2>
          <p className="mt-4 text-lg text-slate-400">Start free, upgrade when you grow.</p>
          <Link
            href="/signup"
            className="mt-8 inline-flex items-center gap-2 rounded-md bg-sky-500 px-8 py-3 text-base font-medium text-white hover:bg-sky-600"
          >
            Create Free Account
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <div className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-sky-500" />
              <span className="font-bold text-sky-500">UploadKit</span>
            </div>
            <div className="flex flex-wrap justify-center gap-6 text-sm text-slate-400">
              <a href="#docs" className="hover:text-white">Docs</a>
              <a href="#" className="hover:text-white">API Reference</a>
              <a href="#" className="hover:text-white">Changelog</a>
              <a href="#" className="hover:text-white">GitHub</a>
              <a href="#" className="hover:text-white">Twitter</a>
              <a href="#" className="hover:text-white">Status</a>
            </div>
          </div>
          <p className="mt-8 text-center text-sm text-slate-500">
            &copy; 2025 UploadKit. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
