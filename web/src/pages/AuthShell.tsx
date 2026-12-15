import type { ReactNode } from 'react'

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-full md:grid-cols-2">
      <div className="hidden flex-col justify-center gap-4 bg-gradient-to-br from-brand-dark via-indigo-900 to-brand p-12 text-white md:flex">
        <div className="flex items-center gap-2 text-xl font-bold"><span className="grid h-9 w-9 place-items-center rounded-full bg-white/20">✉</span> Leula Event</div>
        <h2 className="text-4xl font-bold leading-tight">Beautiful invitations.<br />Calm entrances.</h2>
        <p className="max-w-sm text-white/80">Create events, send personal invitations with a unique QR code and number, and welcome guests at the gate.</p>
      </div>
      <div className="grid place-items-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mb-6 text-sm text-slate-500">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  )
}
