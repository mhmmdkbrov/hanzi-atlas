import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { ChevronDown, Menu, X } from 'lucide-react'
import { APP } from '@/config/app'
import { useSettings } from '@/db/settings'
import { cx, Spinner } from '@/design/ui'
import { GROUPS, type ModuleDef } from './modules'
import { ErrorBoundary } from './ErrorBoundary'
import { UpdatePrompt } from './UpdatePrompt'

const COLLAPSE_KEY = 'hanzi-atlas-nav-collapsed'

function useCollapsed() {
  const [collapsed, setCollapsed] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(COLLAPSE_KEY) ?? '[]') as string[]
    } catch {
      return []
    }
  })
  const toggle = (id: string) =>
    setCollapsed((c) => {
      const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id]
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(next))
      return next
    })
  return [collapsed, toggle] as const
}

function NavItem({ m, onNavigate }: { m: ModuleDef; onNavigate?: () => void }) {
  const Icon = m.icon
  return (
    <NavLink
      to={m.path}
      end={m.path === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        cx(
          'group flex h-9 items-center gap-3 rounded-xs px-3 text-[13.5px] transition-colors',
          isActive ? 'bg-ink text-bg' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
          m.status === 'planned' && 'opacity-60',
        )
      }
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden className="shrink-0" />
      <span className="truncate">{m.label}</span>
      {m.status === 'planned' && (
        <span className="ml-auto text-[10px] tracking-wide uppercase" aria-label="planned, not built yet">
          soon
        </span>
      )}
    </NavLink>
  )
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const [collapsed, toggle] = useCollapsed()
  return (
    <nav aria-label="Main" className="flex flex-col gap-4 pb-8">
      {GROUPS.map((g) => {
        const open = !collapsed.includes(g.id)
        return (
          <div key={g.id}>
            <button
              type="button"
              onClick={() => toggle(g.id)}
              aria-expanded={open}
              className="mb-1 flex w-full items-center justify-between px-3 text-[11px] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-ink-2"
            >
              {g.label}
              <ChevronDown size={13} className={cx('transition-transform', !open && '-rotate-90')} aria-hidden />
            </button>
            {open && (
              <div className="flex flex-col gap-0.5">
                {g.modules.map((m) => (
                  <NavItem key={m.id} m={m} onNavigate={onNavigate} />
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}

function Brand() {
  return (
    <NavLink to="/" className="flex items-center gap-3 px-3" aria-label={`${APP.name} home`}>
      <span className="seal h-9 w-9 rounded-xs text-[15px] leading-none" aria-hidden>
        图
      </span>
      <span className="leading-tight">
        <span className="block font-serif text-[17px] font-semibold text-ink">{APP.name}</span>
        <span className="hanzi block text-xs tracking-[0.3em] text-ink-3">{APP.nameZh}</span>
      </span>
    </NavLink>
  )
}

function useThemeEffect() {
  const { theme } = useSettings()
  useEffect(() => {
    const el = document.documentElement
    if (el.dataset.theme && el.dataset.theme !== theme) {
      el.classList.add('theme-transition')
      window.setTimeout(() => el.classList.remove('theme-transition'), 260)
    }
    el.dataset.theme = theme
    localStorage.setItem('hanzi-atlas-theme', theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', getComputedStyle(el).getPropertyValue('--bg').trim())
  }, [theme])
}

export function Shell() {
  useThemeEffect()
  const [drawer, setDrawer] = useState(false)
  const loc = useLocation()
  useEffect(() => {
    setDrawer(false)
    document.getElementById('main')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [loc.pathname])

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only-focusable fixed top-2 left-2 z-50 rounded-xs bg-ink px-3 py-2 text-bg">
        Skip to content
      </a>

      {/* desktop rail */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-bg/95 lg:flex">
        <div className="border-b border-line py-5">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pt-5">
          <Navigation />
        </div>
        <BambooRule />
      </aside>

      {/* mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/95 px-3 backdrop-blur lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setDrawer(true)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xs text-ink"
          aria-label="Open navigation"
          aria-expanded={drawer}
        >
          <Menu size={22} />
        </button>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close navigation" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[86%] max-w-sm flex-col bg-bg shadow-[var(--shadow)]">
            <div className="flex h-14 items-center justify-between border-b border-line px-3">
              <Brand />
              <button type="button" onClick={() => setDrawer(false)} className="inline-flex h-11 w-11 items-center justify-center" aria-label="Close navigation">
                <X size={22} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pt-4">
              <Navigation onNavigate={() => setDrawer(false)} />
            </div>
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className="relative outline-none lg:pl-[248px]">
        <div className="mx-auto max-w-[1120px] px-4 pt-6 pb-28 sm:px-8 sm:pt-10">
          <ErrorBoundary key={loc.pathname}>
            <Suspense fallback={<Spinner />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
        <InkMountains />
      </main>
      <UpdatePrompt />
    </div>
  )
}

/** Imperial Ink only: faint mountain silhouette at the foot of the page. */
function InkMountains() {
  return (
    <svg
      className="ink-mountains pointer-events-none absolute right-0 bottom-0 left-0 h-28 w-full text-ink opacity-[0.07] lg:left-[248px] lg:w-[calc(100%-248px)]"
      viewBox="0 0 1200 120"
      preserveAspectRatio="none"
      aria-hidden
    >
      <path fill="currentColor" d="M0 120 L0 92 C80 70 120 40 190 58 C250 74 270 30 340 36 C420 44 440 88 520 80 C600 72 640 20 720 26 C800 32 830 78 910 74 C980 70 1010 44 1080 52 C1140 58 1170 80 1200 84 L1200 120 Z" />
      <path fill="currentColor" opacity=".6" d="M0 120 L0 104 C120 96 200 70 300 86 C400 100 480 76 580 92 C700 110 800 84 900 96 C1000 108 1100 92 1200 100 L1200 120 Z" />
    </svg>
  )
}

/** Imperial Ink only: bamboo hairline at the foot of the sidebar. */
function BambooRule() {
  return (
    <svg className="ink-mountains mx-6 mb-4 h-10 text-jade opacity-40" viewBox="0 0 200 40" aria-hidden>
      <g stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M20 40 V4 M20 14 h0 M20 26 h0" />
        <path d="M20 14 C34 8 44 10 56 4" />
        <path d="M20 26 C36 24 48 28 62 22" />
        <path d="M120 40 V10" />
        <path d="M120 22 C104 18 96 20 84 14" />
      </g>
    </svg>
  )
}
