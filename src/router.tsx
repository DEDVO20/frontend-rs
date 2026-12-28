/* eslint-disable react-refresh/only-export-components -- The router instance owns its route components. */
import { lazy, Suspense, useEffect } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { ErrorScreen } from '@/components/ErrorScreen'
import { PageLoader } from '@/components/ui/Spinner'
import { SIIGO_INTERNAL_ROLES } from '@/pages/siigo/siigoBooks'
import { useAuthStore, canAccess, type AccessRule } from '@/stores/authStore'
import { useAreaParam } from '@/lib/serviceAreas'

const AppLayout = lazy(() => import('@/components/layout/AppLayout').then(module => ({ default: module.AppLayout })))
const PortalLayout = lazy(() => import('@/components/layout/PortalLayout').then(module => ({ default: module.PortalLayout })))
const LandingPage = lazy(() => import('@/pages/LandingPage').then(module => ({ default: module.LandingPage })))
const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then(module => ({ default: module.LoginPage })))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage').then(module => ({ default: module.ForgotPasswordPage })))
const AcceptInvitationPage = lazy(() => import('@/pages/auth/AcceptInvitationPage').then(module => ({ default: module.AcceptInvitationPage })))
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage').then(module => ({ default: module.ResetPasswordPage })))
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then(module => ({ default: module.DashboardPage })))
const ClientDashboard = lazy(() => import('@/pages/client/ClientDashboard').then(module => ({ default: module.ClientDashboard })))
const MyCompanyPage = lazy(() => import('@/pages/client/MyCompanyPage').then(module => ({ default: module.MyCompanyPage })))
const CollectionPage = lazy(() => import('@/pages/collection/CollectionPage').then(module => ({ default: module.CollectionPage })))
const TasksPage = lazy(() => import('@/pages/TasksPage').then(module => ({ default: module.TasksPage })))
const ClientTasksPage = lazy(() => import('@/pages/client/ClientTasksPage').then(module => ({ default: module.ClientTasksPage })))
const AuditPage = lazy(() => import('@/pages/AuditPage').then(module => ({ default: module.AuditPage })))
const OnboardingPage = lazy(() => import('@/pages/onboarding/OnboardingPage').then(module => ({ default: module.OnboardingPage })))
const RegisterCompanyPage = lazy(() => import('@/pages/onboarding/RegisterCompanyPage').then(module => ({ default: module.RegisterCompanyPage })))
const DocumentsPage = lazy(() => import('@/pages/DocumentsPage').then(module => ({ default: module.DocumentsPage })))
const ClientDocumentsPage = lazy(() => import('@/pages/client/ClientDocumentsPage').then(module => ({ default: module.ClientDocumentsPage })))
const CompaniesPage = lazy(() => import('@/pages/CompaniesPage').then(module => ({ default: module.CompaniesPage })))
const ProfilesPage = lazy(() => import('@/pages/ProfilesPage').then(module => ({ default: module.ProfilesPage })))
const RolesPage = lazy(() => import('@/pages/RolesPage').then(module => ({ default: module.RolesPage })))
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then(module => ({ default: module.SettingsPage })))
const RequestsPage = lazy(() => import('@/pages/RequestsPage').then(module => ({ default: module.RequestsPage })))
const ClientRequestsPage = lazy(() => import('@/pages/client/ClientRequestsPage').then(module => ({ default: module.ClientRequestsPage })))
const AccountingPage = lazy(() => import('@/pages/accounting/AccountingPage').then(module => ({ default: module.AccountingPage })))
const ParticipationsPage = lazy(() => import('@/pages/participations/ParticipationsPage').then(module => ({ default: module.ParticipationsPage })))
const SiigoConsultationPage = lazy(() => import('@/pages/siigo/SiigoConsultationPage').then(module => ({ default: module.SiigoConsultationPage })))
const SiigoCollectionsPage = lazy(() => import('@/pages/siigo/SiigoLayout').then(module => ({ default: module.SiigoCollectionsPage })))
const SiigoLayout = lazy(() => import('@/pages/siigo/SiigoLayout').then(module => ({ default: module.SiigoLayout })))
const SiigoTrialBalancePage = lazy(() => import('@/pages/siigo/SiigoTrialBalancePage').then(module => ({ default: module.SiigoTrialBalancePage })))
const SiigoChartsPage = lazy(() => import('@/pages/siigo/SiigoChartsPage').then(module => ({ default: module.SiigoChartsPage })))
const SiigoReceivablesPage = lazy(() => import('@/pages/siigo/SiigoReceivablesPage').then(module => ({ default: module.SiigoReceivablesPage })))
const GoogleAdsPage = lazy(() => import('@/pages/google-ads/GoogleAdsPage').then(module => ({ default: module.GoogleAdsPage })))
const GoogleAdsOAuthCallback = lazy(() => import('@/pages/google-ads/GoogleAdsOAuthCallback').then(module => ({ default: module.GoogleAdsOAuthCallback })))
const CrmAdvancedPage = lazy(() => import('@/pages/crm/CrmAdvancedPage').then(module => ({ default: module.CrmAdvancedPage })))
const HubspotDealsPage = lazy(() => import('@/pages/siigo/HubspotDealsPage').then(module => ({ default: module.HubspotDealsPage })))
const TaxProfilesPage = lazy(() => import('@/pages/tax/TaxProfilesPage').then(module => ({ default: module.TaxProfilesPage })))
const ThirdPartiesPage = lazy(() => import('@/pages/tax/ThirdPartiesPage').then(module => ({ default: module.ThirdPartiesPage })))
const TaskTemplatesPage = lazy(() => import('@/pages/TaskTemplatesPage').then(module => ({ default: module.TaskTemplatesPage })))
const BlogAdminPage = lazy(() => import('@/pages/admin/BlogAdminPage').then(module => ({ default: module.BlogAdminPage })))
const ServicesAdminPage = lazy(() => import('@/pages/admin/ServicesAdminPage').then(module => ({ default: module.ServicesAdminPage })))
const LeadsPage = lazy(() => import('@/pages/LeadsPage').then(module => ({ default: module.LeadsPage })))
const DataPolicyPage = lazy(() => import('@/pages/DataPolicyPage').then(module => ({ default: module.DataPolicyPage })))
const TermsPage = lazy(() => import('@/pages/TermsPage').then(module => ({ default: module.TermsPage })))
const CookiePolicyPage = lazy(() => import('@/pages/CookiePolicyPage').then(module => ({ default: module.CookiePolicyPage })))
const EmployeesPage = lazy(() => import('@/pages/hr/EmployeesPage').then(module => ({ default: module.EmployeesPage })))
const EmployeeDetailPage = lazy(() => import('@/pages/hr/EmployeeDetailPage').then(module => ({ default: module.EmployeeDetailPage })))
const HrOnboardingPage = lazy(() => import('@/pages/hr/OnboardingPage').then(module => ({ default: module.OnboardingPage })))
const RecruitmentPage = lazy(() => import('@/pages/hr/RecruitmentPage').then(module => ({ default: module.RecruitmentPage })))
const VacancyPage = lazy(() => import('@/pages/hr/VacancyPage').then(module => ({ default: module.VacancyPage })))
const SstPage = lazy(() => import('@/pages/hr/SstPage').then(module => ({ default: module.SstPage })))
const JobPage = lazy(() => import('@/pages/public/JobPage').then(module => ({ default: module.JobPage })))
const VacationApprovalPage = lazy(() => import('@/pages/public/VacationApprovalPage').then(module => ({ default: module.VacationApprovalPage })))
const TriagePage = lazy(() => import('@/pages/triage/TriagePage').then(module => ({ default: module.TriagePage })))
const TriageDetailPage = lazy(() => import('@/pages/triage/TriageDetailPage').then(module => ({ default: module.TriageDetailPage })))
const ClientTriagePage = lazy(() => import('@/pages/client/ClientTriagePage').then(module => ({ default: module.ClientTriagePage })))
const ClientTriageDetailPage = lazy(() => import('@/pages/client/ClientTriagePage').then(module => ({ default: module.ClientTriageDetailPage })))
const TriageLinkPage = lazy(() => import('@/pages/public/TriageLinkPage').then(module => ({ default: module.TriageLinkPage })))
const TriageStartPage = lazy(() => import('@/pages/public/TriageStartPage').then(module => ({ default: module.TriageStartPage })))
const OnboardingLinkPage = lazy(() => import('@/pages/public/OnboardingLinkPage').then(module => ({ default: module.OnboardingLinkPage })))
const PayslipsPage = lazy(() => import('@/pages/hr/PayslipsPage').then(module => ({ default: module.PayslipsPage })))
const TimeOffPage = lazy(() => import('@/pages/hr/TimeOffPage').then(module => ({ default: module.TimeOffPage })))
const OrgChartPage = lazy(() => import('@/pages/hr/OrgChartPage').then(module => ({ default: module.OrgChartPage })))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then(module => ({ default: module.NotFoundPage })))

function LoadingOutlet() {
  return <Suspense fallback={<PageLoader />}><Outlet /></Suspense>
}

const INTERNAL_ROLES = ['admin', 'rs_admin', 'rs_staff']

function RequireAuth({ children }: { children: React.ReactNode }) {
  const status = useAuthStore(s => s.status)
  const isAuthenticated = useAuthStore(s => !!s.user)
  const hydrate = useAuthStore(s => s.hydrate)
  // La sesión se confirma con el backend (/auth/me) al entrar: nada en el navegador
  // decide si hay sesión ni qué rol tiene.
  useEffect(() => { if (status === 'unknown') void hydrate() }, [status, hydrate])
  if (status !== 'ready') return <PageLoader />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <>{children}</>
}

/**
 * Guardia de sección con la misma regla que el menú lateral. Es solo UX: el
 * backend vuelve a validar rol y permisos en cada petición.
 */
function RequireAccess({ rule, children }: { rule: AccessRule; children: React.ReactNode }) {
  const user = useAuthStore(s => s.user)
  if (!canAccess(user, rule, INTERNAL_ROLES)) return <Navigate to="/app/dashboard" replace />
  return <>{children}</>
}

const guard = (rule: AccessRule, element: React.ReactNode) => <RequireAccess rule={rule}>{element}</RequireAccess>

/** Clientes usan el layout del portal (estética Finto); el personal interno, el back-office. */
function RoleLayout() {
  const role = useAuthStore(s => s.user?.role ?? '')
  return INTERNAL_ROLES.includes(role) ? <AppLayout /> : <PortalLayout />
}

function SmartDashboard() {
  const role = useAuthStore(s => s.user?.role ?? '')
  // El contador aterriza directo en su dashboard contable
  if (role === 'contador') return <Navigate to="/app/accounting" replace />
  return INTERNAL_ROLES.includes(role) ? <DashboardPage /> : <ClientDashboard />
}

/** Los clientes tienen estas gráficas en las pestañas de su Dashboard */
function SmartSiigoCharts() {
  const role = useAuthStore(s => s.user?.role ?? '')
  return SIIGO_INTERNAL_ROLES.includes(role) ? <SiigoChartsPage /> : <Navigate to="/app/dashboard" replace />
}

/** Facturación Siigo está oculta para el cliente: solo equipo interno y contador */
function SmartSiigo() {
  const role = useAuthStore(s => s.user?.role ?? '')
  return SIIGO_INTERNAL_ROLES.includes(role) ? <SiigoLayout /> : <Navigate to="/app/dashboard" replace />
}

// En el portal, ?area= filtra por Gestión de negocios / financiera / humana; el key reinicia los filtros al cambiar de área
function SmartTasks() {
  const role = useAuthStore(s => s.user?.role ?? '')
  const area = useAreaParam()
  return INTERNAL_ROLES.includes(role) ? <TasksPage /> : <ClientTasksPage key={area ?? 'all'} />
}

function SmartDocuments() {
  const role = useAuthStore(s => s.user?.role ?? '')
  const area = useAreaParam()
  return INTERNAL_ROLES.includes(role) ? <DocumentsPage /> : <ClientDocumentsPage key={area ?? 'all'} />
}

function SmartRequests() {
  const role = useAuthStore(s => s.user?.role ?? '')
  const area = useAreaParam()
  return INTERNAL_ROLES.includes(role) ? <RequestsPage /> : <ClientRequestsPage key={area ?? 'all'} />
}

function SmartTriage() {
  const role = useAuthStore(s => s.user?.role ?? '')
  return INTERNAL_ROLES.includes(role) ? <TriagePage /> : <ClientTriagePage />
}

function SmartTriageDetail() {
  const role = useAuthStore(s => s.user?.role ?? '')
  return INTERNAL_ROLES.includes(role) ? <TriageDetailPage /> : <ClientTriageDetailPage />
}

const routes = [
  { path: '/',                           element: <LandingPage /> },
  { path: '/login',                      element: <LoginPage /> },
  { path: '/forgot-password',            element: <ForgotPasswordPage /> },
  { path: '/register',                   element: <RegisterCompanyPage /> },
  { path: '/politica-tratamiento-datos', element: <DataPolicyPage /> },
  { path: '/politica-privacidad',        element: <Navigate to="/politica-tratamiento-datos" replace /> },
  { path: '/terminos-y-condiciones',     element: <TermsPage /> },
  { path: '/politica-cookies',           element: <CookiePolicyPage /> },
  { path: '/invitations/accept',        element: <AcceptInvitationPage /> },
  { path: '/vinculacion/:token',        element: <OnboardingLinkPage /> },
  { path: '/aprobar-vacaciones/:token', element: <VacationApprovalPage /> },
  { path: '/triage',                    element: <TriageStartPage /> },
  { path: '/triage/:token',             element: <TriageLinkPage /> },
  { path: '/empleo/:slug',              element: <JobPage /> },
  { path: '/reset-password',             element: <ResetPasswordPage /> },
  {
    path: '/app',
    element: <RequireAuth><RoleLayout /></RequireAuth>,
    children: [{
      element: <LoadingOutlet />,
      errorElement: <ErrorScreen />,
      children: [
        { index: true,          element: <Navigate to="/app/dashboard" replace /> },
        // Guardias = mismas reglas que el menú lateral (Sidebar / PortalSidebar)
        { path: 'dashboard',    element: <SmartDashboard /> },
        { path: 'my-company',   element: <MyCompanyPage /> },
        { path: 'collection',   element: guard({ internalOnly: true, module: 'collection' }, <CollectionPage />) },
        { path: 'accounting',   element: guard({ module: 'accounting' }, <AccountingPage />) },
        { path: 'participations', element: guard({ module: 'participations' }, <ParticipationsPage />) },
        {
          path: 'siigo',
          element: <SmartSiigo />,
          children: [
            { index: true,         element: <Navigate to="facturacion" replace /> },
            { path: 'facturacion', element: <SiigoConsultationPage /> },
            // Clientes y equipo: cada uno ve los libros que le corresponden (el backend aplica el alcance)
            { path: 'recaudo',     element: <SiigoCollectionsPage /> },
            { path: 'cartera',     element: <SiigoReceivablesPage /> },
            { path: 'balance',     element: <SiigoTrialBalancePage /> },
            { path: 'crm',         element: <HubspotDealsPage /> },
          ],
        },
        { path: 'siigo-graficas', element: <SmartSiigoCharts /> },
        // Tablero CRM avanzado (HubSpot): el backend responde enabled=false si la empresa no lo tiene activo
        { path: 'crm-avanzado', element: guard({ module: 'siigo' }, <CrmAdvancedPage />) },
        { path: 'google-ads',   element: guard({ module: 'google_ads' }, <GoogleAdsPage />) },
        // Regreso de Google tras "Conectar con Google" (URI de redirección del cliente OAuth)
        { path: 'google-ads/oauth/callback', element: guard({ module: 'google_ads' }, <GoogleAdsOAuthCallback />) },
        // Gestión humana (portal del cliente)
        { path: 'hr', element: <Navigate to="/app/hr/employees" replace /> },
        { path: 'hr/employees',     element: guard({ module: 'hr' }, <EmployeesPage />) },
        { path: 'hr/employees/:id', element: guard({ module: 'hr' }, <EmployeeDetailPage />) },
        { path: 'hr/org-chart',     element: guard({ module: 'hr' }, <OrgChartPage />) },
        { path: 'hr/time-off',      element: guard({ module: 'hr' }, <TimeOffPage />) },
        { path: 'hr/payslips',      element: guard({ module: 'hr' }, <PayslipsPage />) },
        { path: 'hr/recruitment',   element: guard({ module: 'hr' }, <RecruitmentPage />) },
        { path: 'hr/recruitment/:id', element: guard({ module: 'hr' }, <VacancyPage />) },
        { path: 'hr/onboarding',    element: guard({ module: 'hr' }, <HrOnboardingPage />) },
        { path: 'hr/sst',           element: guard({ module: 'hr' }, <SstPage />) },
        { path: 'tax-profiles', element: guard({ module: 'participations' }, <TaxProfilesPage />) },
        { path: 'third-parties', element: guard({ module: 'participations' }, <ThirdPartiesPage />) },
        { path: 'onboarding',   element: guard({ internalOnly: true, module: 'onboarding' }, <OnboardingPage />) },
        { path: 'tasks',        element: <SmartTasks /> },
        { path: 'documents',    element: <SmartDocuments /> },
        { path: 'companies',    element: guard({ internalOnly: true }, <CompaniesPage />) },
        { path: 'requests',     element: <SmartRequests /> },
        { path: 'services',     element: guard({ internalOnly: true, module: 'services_admin' }, <ServicesAdminPage />) },
        { path: 'task-templates', element: guard({ internalOnly: true }, <TaskTemplatesPage />) },
        { path: 'profiles',     element: guard({ internalOnly: true }, <ProfilesPage />) },
        { path: 'roles',        element: guard({ internalOnly: true, module: 'roles' }, <RolesPage />) },
        { path: 'blog',         element: guard({ internalOnly: true, module: 'blog' }, <BlogAdminPage />) },
        { path: 'triage',       element: guard({ module: 'triage' }, <SmartTriage />) },
        { path: 'triage/:id',   element: guard({ module: 'triage' }, <SmartTriageDetail />) },
        { path: 'leads',        element: guard({ internalOnly: true, module: 'leads' }, <LeadsPage />) },
        { path: 'audit',        element: guard({ roles: ['admin', 'rs_admin'] }, <AuditPage />) },
        { path: 'settings',     element: guard({ internalOnly: true }, <SettingsPage />) },
        { path: '*',            element: <NotFoundPage /> },
      ],
    }],
  },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter([
  { element: <LoadingOutlet />, errorElement: <ErrorScreen />, children: routes },
])
