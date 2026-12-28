import { Link } from 'react-router-dom'
import {
  ArrowRight, ArrowUp, Menu, X, User,
  Workflow, Flame, Radio,
  TrendingUp, Wallet, Users,
  Stethoscope, Sparkles, Plug, BarChart3,
  type LucideIcon,
} from 'lucide-react'
import { useState, useEffect, type ReactNode } from 'react'
import { FintoLogo } from '@/components/ui/FintoLogo'
import { usePageMeta } from '@/lib/usePageMeta'
import { BlogSection } from '@/components/blog/BlogSection'
import { ContactFormModal } from '@/components/ui/ContactFormModal'
import { CommercialDashboard, FinancialDashboard, TeamDashboard } from '@/components/landing/DashboardPreview'
import { CompatibleWith } from '@/components/landing/CompatibleWith'
import { COMPATIBLE_SOFTWARE } from '@/components/landing/software'

import mockupHero from '@/assets/finto/images/mockup-hero.webp'

// Cotizador en línea (ContactFormModal) oculto por ahora; true para volver a mostrarlo
const QUOTE_FORM_ENABLED = false

// Destino de los botones de diagnóstico: por ahora el WhatsApp de Finto con un mensaje listo.
// Cambiar por la URL de la agenda o del formulario cuando se defina. Vacío = el botón no navega.
const DIAGNOSTIC_HREF = `https://wa.me/573102170905?text=${encodeURIComponent('Hola, quiero agendar un diagnóstico empresarial con Finto.')}`

const NAV_LINKS = [
  { label: 'Transformación', href: '#transformacion' },
  { label: 'Tableros', href: '#tableros' },
  { label: 'Proceso', href: '#proceso' },
  { label: 'Artículos', href: '#articulos' },
  { label: 'Contacto', href: '#contacto' },
]

const TRANSFORMATION: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Workflow, title: 'De datos sueltos a integración total', desc: 'Eliminamos las hojas de cálculo manuales conectando sus herramientas actuales.' },
  { icon: Flame,    title: 'De apagar incendios a prevenir riesgos', desc: 'Dejamos procesos estandarizados en contabilidad, tesorería y gestión humana.' },
  { icon: Radio,    title: 'De esperar informes a ver en vivo', desc: 'Toma de decisiones al instante sin pedir reportes a cada área.' },
]

const DASHBOARDS: { icon: LucideIcon; title: string; source: string; shows: string; preview: ReactNode }[] = [
  {
    icon: TrendingUp,
    title: 'Tablero 1: Comercial y Cartera',
    source: 'Conectado a su CRM',
    shows: 'Embudo de ventas, facturación emitida, estado de recaudo y alertas de cartera vencida.',
    preview: <CommercialDashboard />,
  },
  {
    icon: Wallet,
    title: 'Tablero 2: Salud Financiera',
    source: 'Conectado a su Software Contable',
    shows: 'Flujo de caja real, rentabilidad por línea, gastos operativos y cumplimiento de impuestos.',
    preview: <FinancialDashboard />,
  },
  {
    icon: Users,
    title: 'Tablero 3: Equipo y Cumplimiento',
    source: 'Conectado a Gestión de Personal',
    shows: 'Costo real de nómina, novedades de personal, indicadores de productividad y estado del SG-SST.',
    preview: <TeamDashboard />,
  },
]

const PHASES: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Stethoscope, title: 'Triaje y Diagnóstico', desc: 'Auditamos sus áreas comercial, financiera y laboral para detectar fugas de dinero, cuellos de botella y riesgos legales.' },
  { icon: Sparkles,    title: 'Saneamiento y Orden', desc: 'Limpiamos la casa. Ponemos al día su contabilidad, depuramos bases de datos y estandarizamos los procesos internos.' },
  { icon: Plug,        title: 'Conexión vía API', desc: 'Integramos su CRM, software contable y sistema de personal con el Portal Finto sin obligarlo a cambiar las herramientas que ya usa.' },
  { icon: BarChart3,   title: 'Control y Monitoreo', desc: 'Le entregamos las llaves de sus 3 tableros en tiempo real para que dirija su empresa con datos exactos desde cualquier dispositivo.' },
]

// Posición de las insignias de software alrededor del portátil del hero
const HERO_BADGES = [
  { name: COMPATIBLE_SOFTWARE[0], className: 'left-0 top-[18%] -rotate-6' },
  { name: COMPATIBLE_SOFTWARE[1], className: 'left-[4%] bottom-[30%] -rotate-3' },
  { name: COMPATIBLE_SOFTWARE[2], className: 'right-0 top-[40%] rotate-6' },
  { name: COMPATIBLE_SOFTWARE[3], className: 'right-[6%] bottom-[18%] rotate-3' },
]

const GRADIENT_BTN =
  'inline-flex items-center justify-center gap-2 font-display font-semibold text-white px-7 py-3.5 rounded-full sm:whitespace-nowrap ' +
  'bg-gradient-to-r from-brand-500 via-sky-500 to-teal-400 shadow-lg shadow-sky-500/25 ' +
  'hover:brightness-110 transition'

function DiagnosticButton({ id, children }: { id: string; children: ReactNode }) {
  if (DIAGNOSTIC_HREF) {
    return (
      <a id={id} href={DIAGNOSTIC_HREF} target="_blank" rel="noopener noreferrer" className={GRADIENT_BTN}>
        {children} <ArrowRight className="w-4 h-4" />
      </a>
    )
  }
  return (
    <button id={id} type="button" className={GRADIENT_BTN}>
      {children} <ArrowRight className="w-4 h-4" />
    </button>
  )
}

function TriageLink({ id }: { id: string }) {
  return (
    <Link id={id} to="/triage"
      className="inline-flex items-center justify-center gap-2 font-display font-semibold border border-cream-100/40 text-cream-100 px-6 py-3.5 rounded-full whitespace-nowrap hover:bg-white/10 transition-colors">
      Hacer el triage
    </Link>
  )
}

function SectionHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="text-center max-w-3xl mx-auto mb-12">
      <p className="text-xs font-bold text-sky-400 uppercase tracking-[0.2em] mb-3">{eyebrow}</p>
      <h2 className="font-display text-3xl md:text-4xl font-bold text-cream-100 leading-tight">{title}</h2>
      {subtitle && <p className="mt-3 text-cream-100/60 leading-relaxed">{subtitle}</p>}
    </div>
  )
}

export function LandingPage() {
  usePageMeta({
    title: 'Finto · Clínica de empresas: saneamos su operación y conectamos sus datos',
    description: 'Diagnosticamos sus procesos, organizamos su back office y le entregamos tres tableros conectados vía API con su CRM, su contabilidad y su nómina (HubSpot, Siigo, Alegra, Buk). Bogotá, Colombia.',
    path: '/',
  })
  const [mobileOpen, setMobileOpen]   = useState(false)
  const [contactOpen, setContactOpen]  = useState(false)
  const [scrolled, setScrolled]        = useState(false)
  // Giro 3D del mockup según el lado donde esté el mouse (0 = de frente)
  const [heroTilt, setHeroTilt] = useState(0)
  const TILT = 14 // grados de giro a cada lado

  // Scroll tracker — muestra el botón después de 400px
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 400)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <>
    <div className="min-h-screen bg-navy-950 font-sans text-cream-100">

      {/* ── Navbar ─────────────────────────────────────────────── */}
      <header className="fixed top-0 inset-x-0 z-50 bg-navy-950/85 backdrop-blur border-b border-white/10">
        <div className="max-w-6xl mx-auto px-5 md:px-6 h-16 flex items-center justify-between">
          <Link to="/" aria-label="Ir al inicio" className="flex items-center">
            <FintoLogo variant="white" height={42} />
          </Link>

          <nav className="hidden md:flex items-center gap-7">
            {NAV_LINKS.map(l =>
              QUOTE_FORM_ENABLED && l.label === 'Contacto' ? (
                <button
                  key={l.label}
                  type="button"
                  id="nav-contacto-btn"
                  onClick={() => setContactOpen(true)}
                  className="text-sm font-medium text-cream-100/70 hover:text-sky-300 transition-colors"
                >
                  {l.label}
                </button>
              ) : (
                <a key={l.label} href={l.href} className="text-sm font-medium text-cream-100/70 hover:text-sky-300 transition-colors">
                  {l.label}
                </a>
              )
            )}
          </nav>

          <div className="hidden md:flex items-center gap-2">
            <Link to="/register" className="text-sm font-medium text-cream-100/70 hover:text-sky-300 px-3 py-2 transition-colors">
              Registrarse
            </Link>
            <Link to="/login" className="inline-flex items-center gap-2 text-sm font-semibold bg-white/10 ring-1 ring-white/15 text-cream-100 pl-3 pr-4 py-2 rounded-full hover:bg-white/15 transition-colors">
              <User className="w-4 h-4" /> Acceder al Portal
            </Link>
          </div>

          <button className="md:hidden text-cream-100 p-1" aria-label="Abrir menú" onClick={() => setMobileOpen(o => !o)}>
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden bg-navy-950 border-t border-white/10 px-6 py-4 space-y-3">
            {NAV_LINKS.map(l =>
              QUOTE_FORM_ENABLED && l.label === 'Contacto' ? (
                <button
                  key={l.label}
                  type="button"
                  onClick={() => { setMobileOpen(false); setContactOpen(true) }}
                  className="block text-sm font-medium text-cream-100/70 text-left w-full"
                >
                  {l.label}
                </button>
              ) : (
                <a key={l.label} href={l.href} onClick={() => setMobileOpen(false)} className="block text-sm font-medium text-cream-100/70">
                  {l.label}
                </a>
              )
            )}
            <div className="pt-2 flex flex-col gap-2 border-t border-white/10">
              <Link to="/register" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-cream-100/70">Registrarse</Link>
              <Link to="/login" onClick={() => setMobileOpen(false)} className="text-sm font-semibold text-sky-300">Acceder al Portal →</Link>
            </div>
          </div>
        )}
      </header>

      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-16 bg-gradient-to-br from-navy-950 via-[#0d1a4a] to-navy-950">
        <div className="absolute -top-40 right-0 w-[40rem] h-[40rem] rounded-full bg-brand-500/20 blur-3xl pointer-events-none" />
        <div className="absolute inset-0 opacity-[0.05] pointer-events-none"
          style={{ backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)', backgroundSize: '52px 52px' }} />

        <div className="relative max-w-6xl mx-auto px-5 md:px-6 py-16 md:py-24 grid lg:grid-cols-2 gap-12 items-center">
          {/* Texto */}
          <div className="text-center lg:text-left">
            <span className="inline-block mb-5 rounded-md bg-gradient-to-r from-brand-600 to-gold-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
              Clínica de empresas
            </span>
            <h1 className="font-display text-4xl md:text-5xl font-bold text-cream-100 leading-[1.1] mb-6">
              Saneamos el desorden operativo de su empresa y conectamos sus datos en tiempo real.
            </h1>
            <p className="text-sky-200/80 text-base md:text-lg leading-relaxed mb-8 max-w-xl mx-auto lg:mx-0">
              Diagnosticamos sus procesos, organizamos su back office y le entregamos tres tableros
              conectados vía API con su CRM, su contabilidad y su nómina.
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 justify-center lg:justify-start">
              <DiagnosticButton id="hero-cta-diagnostico">Agendar diagnóstico empresarial</DiagnosticButton>
              <TriageLink id="hero-cta-triage" />
            </div>
          </div>

          {/* Portátil con el portal + insignias de software compatible */}
          <div
            className="relative flex justify-center [perspective:1400px]"
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              setHeroTilt(e.clientX - r.left < r.width / 2 ? -TILT : TILT)
            }}
            onMouseLeave={() => setHeroTilt(0)}
          >
            <img
              src={mockupHero}
              alt="Portal Finto en un portátil"
              style={{ transform: `rotateY(${heroTilt}deg)` }}
              className="w-full max-w-md drop-shadow-[0_25px_60px_rgba(61,107,193,0.45)] will-change-transform transition-transform duration-500 ease-out"
            />
            {HERO_BADGES.map(b => (
              <span key={b.name}
                className={`absolute hidden sm:inline-flex items-center rounded-xl bg-white px-3 py-1.5 font-display text-sm font-bold text-navy-900 shadow-xl shadow-sky-500/30 ring-2 ring-sky-400/40 ${b.className}`}>
                {b.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Transformación (antes y después) ───────────────────── */}
      <section id="transformacion" className="bg-[#0b0f1a] py-20 md:py-24">
        <div className="max-w-6xl mx-auto px-5 md:px-6">
          <SectionHeading eyebrow="La transformación de su negocio" title="De la operación tradicional a la automatización" />
          <div className="grid md:grid-cols-3 gap-10">
            {TRANSFORMATION.map(t => {
              const Icon = t.icon
              return (
                <div key={t.title} className="text-center">
                  <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-brand-500/20 to-gold-500/20 ring-1 ring-white/10 flex items-center justify-center">
                    <Icon className="w-7 h-7 text-sky-300" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-cream-100 mb-2 leading-snug">{t.title}</h3>
                  <p className="text-cream-100/65 leading-relaxed max-w-xs mx-auto">{t.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── Los 3 tableros conectados ──────────────────────────── */}
      <section id="tableros" className="bg-gradient-to-b from-navy-950 to-[#0d1a4a] py-20 md:py-24">
        <div className="max-w-6xl mx-auto px-5 md:px-6">
          <SectionHeading
            eyebrow="Los 3 tableros conectados"
            title="Tres tableros conectados vía API"
            subtitle="Lo que recibe al finalizar la intervención. Se alimentan solos desde las herramientas que ya usa."
          />
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {DASHBOARDS.map(d => {
              const Icon = d.icon
              return (
                <article key={d.title}
                  className="flex flex-col rounded-2xl bg-navy-900/60 p-4 ring-1 ring-sky-400/20 shadow-[0_0_40px_-12px_rgba(56,189,248,0.35)]">
                  <header className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <h3 className="font-display font-bold text-cream-100 text-sm">{d.title}</h3>
                      <p className="text-xs text-cream-100/55">({d.source})</p>
                    </div>
                    <span className="w-8 h-8 shrink-0 rounded-lg bg-white/10 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-teal-300" />
                    </span>
                  </header>
                  {d.preview}
                  <p className="mt-4 text-sm text-cream-100/70 leading-relaxed">
                    <span className="font-semibold text-cream-100">Qué muestra: </span>{d.shows}
                  </p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── Proceso de la clínica (4 fases) ────────────────────── */}
      <section id="proceso" className="bg-[#0b0f1a] py-20 md:py-24">
        <div className="max-w-6xl mx-auto px-5 md:px-6">
          <SectionHeading
            eyebrow="El proceso de la clínica (4 fases)"
            title="Así saneamos y automatizamos su empresa"
            subtitle="Un proceso transparente y estructurado de intervención y entrega tecnológica."
          />
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PHASES.map((p, i) => {
              const Icon = p.icon
              return (
                <li key={p.title} className="rounded-2xl bg-navy-900/70 ring-1 ring-white/10 p-5 hover:ring-sky-400/40 transition">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-full ring-2 ring-gold-400/50 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-cream-100" />
                    </div>
                    <span className="font-display text-4xl font-bold text-white/20 leading-none">{i + 1}</span>
                  </div>
                  <h3 className="font-display font-bold text-cream-100 mb-1.5">{p.title}</h3>
                  <p className="text-sm text-cream-100/60 leading-relaxed">{p.desc}</p>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      {/* ── Artículos y Publicaciones (Blog) ───────────────────── */}
      <BlogSection onOpenContact={QUOTE_FORM_ENABLED ? () => setContactOpen(true) : undefined} />

      {/* ── Cierre (CTA final) ─────────────────────────────────── */}
      <section id="contacto" className="relative overflow-hidden py-20 md:py-28 bg-gradient-to-b from-navy-950 to-[#0d1a4a]">
        <div className="absolute -bottom-40 left-1/2 -translate-x-1/2 w-[46rem] h-[30rem] rounded-full bg-brand-500/15 blur-3xl pointer-events-none" />
        <div className="relative max-w-3xl mx-auto px-6 text-center">
          <h2 className="font-display text-3xl md:text-5xl font-bold text-cream-100 mb-5 leading-tight">
            ¿Siente que su empresa crece pero el desorden interno la frena?
          </h2>
          <p className="text-cream-100/70 mb-10 text-base md:text-lg leading-relaxed">
            Pase por nuestra clínica empresarial. En una sesión de 20 minutos evaluamos su estado
            actual y trazamos la ruta de saneamiento.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <DiagnosticButton id="cta-diagnostico-inicial">Solicitar diagnóstico inicial</DiagnosticButton>
            <TriageLink id="cta-triage" />
            {QUOTE_FORM_ENABLED && (
              <button
                id="cta-cotiza-en-linea"
                type="button"
                onClick={() => setContactOpen(true)}
                className="inline-flex items-center justify-center gap-2 font-display font-semibold border border-cream-100/40 text-cream-100 px-8 py-3.5 rounded-full hover:bg-white/10 transition-colors">
                Cotiza en línea
              </button>
            )}
          </div>
          <CompatibleWith className="mt-16" />
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────── */}
      <footer className="bg-navy-950 text-cream-100/60 py-14">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col md:flex-row justify-between gap-10 mb-10">
            <div className="max-w-xs">
              <Link to="/" aria-label="Ir al inicio" className="inline-block mb-4">
                <FintoLogo variant="white" height={36} />
              </Link>
              <p className="text-sm leading-relaxed">
                Soluciones integrales de back office para empresas colombianas. Confianza, precisión
                y tecnología al servicio de su crecimiento.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-10 sm:gap-16 text-sm">
              <div>
                <p className="text-cream-100 font-semibold mb-4">Portal</p>
                <div className="space-y-2.5">
                  <Link
                    to="/login"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Acceder al Portal
                  </Link>
                  <Link
                    to="/register"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Solicitar Acceso
                  </Link>
                  <a
                    href="mailto:finto@finto.la"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Soporte técnico
                  </a>
                  <a
                    href="/docs/manual-de-usuario.pdf"
                    download="Manual-de-Usuario-Finto.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Manual de Usuario
                  </a>
                </div>
              </div>

              <div>
                <p className="text-cream-100 font-semibold mb-4">Empresa</p>
                <div className="space-y-2.5">
                  <Link
                    to="/triage"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Triage empresarial
                  </Link>
                  <a
                    href="https://wa.me/573102170905"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Contacto
                  </a>
                  <Link
                    to="/politica-tratamiento-datos"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Política de Tratamiento de Datos Personales
                  </Link>
                  <Link
                    to="/terminos-y-condiciones"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Términos y Condiciones
                  </Link>
                  <Link
                    to="/politica-cookies"
                    className="block text-cream-100/70 hover:text-cream-100 transition-colors"
                  >
                    Política de Cookies
                  </Link>
                </div>
              </div>
            </div>
          </div>
          <div className="border-t border-white/10 pt-6 flex flex-col md:flex-row justify-between items-center gap-2 text-xs">
            <p>© {new Date().getFullYear()} Finto. Todos los derechos reservados.</p>
            <p>Bogotá, Colombia · finto@finto.la</p>
          </div>
        </div>
      </footer>
    </div>

    {/* ── Contact form modal ───────────────────────────────────────── */}
    {QUOTE_FORM_ENABLED && <ContactFormModal open={contactOpen} onClose={() => setContactOpen(false)} />}

    {/* ── Scroll-to-top button ─────────────────────────────────────── */}
    <button
      id="scroll-to-top-btn"
      type="button"
      aria-label="Volver arriba"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      style={{
        position: 'fixed',
        bottom: '1.75rem',
        right: '1.75rem',
        zIndex: 50,
        width: '2.75rem',
        height: '2.75rem',
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #1a2545 0%, #3d6bc1 100%)',
        color: '#fff',
        border: 'none',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 4px 20px rgba(26,37,69,0.3)',
        opacity: scrolled ? 1 : 0,
        transform: scrolled ? 'translateY(0) scale(1)' : 'translateY(12px) scale(0.85)',
        pointerEvents: scrolled ? 'auto' : 'none',
        transition: 'opacity 0.25s ease, transform 0.25s ease',
      }}
    >
      <ArrowUp className="w-5 h-5" />
    </button>
    </>
  )
}
