import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import ProtectedRoute from './components/ProtectedRoute'
import useTheme from './useTheme'

// Route-level code splitting: each page (and each admin screen) becomes its
// own chunk, so a first-time visitor only downloads the JS for the page
// they're actually looking at instead of the whole app up front.
const HomePage = lazy(() => import('./pages/HomePage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'))
const CertificatesPage = lazy(() => import('./pages/CertificatesPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminProjects = lazy(() => import('./pages/admin/AdminProjects'))
const AdminCertificates = lazy(() => import('./pages/admin/AdminCertificates'))
const AdminResume = lazy(() => import('./pages/admin/AdminResume'))
const AdminContent = lazy(() => import('./pages/admin/AdminContent'))
const AdminProfile = lazy(() => import('./pages/admin/AdminProfile'))

function PageFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <span className="w-8 h-8 rounded-full border-2 border-teal-signal/30 border-t-teal-signal animate-spin" />
    </div>
  )
}

function SiteLayout({ children, theme, toggleTheme }) {
  return (
    <div className="min-h-screen bg-paper dark:bg-ink text-ink dark:text-paper font-body transition-colors duration-300">
      <Navbar theme={theme} toggleTheme={toggleTheme} />
      <main>
        <Suspense fallback={<PageFallback />}>{children}</Suspense>
      </main>
      <Footer />
    </div>
  )
}

function ProtectedAdminPage({ children }) {
  return (
    <ProtectedRoute>
      <Suspense fallback={<PageFallback />}>
        <AdminLayout>{children}</AdminLayout>
      </Suspense>
    </ProtectedRoute>
  )
}

function App() {
  const { theme, toggleTheme } = useTheme()
  const site = (page) => <SiteLayout theme={theme} toggleTheme={toggleTheme}>{page}</SiteLayout>

  return (
    <Routes>
      {/* Public, multi-page portfolio site — each item gets its own route */}
      <Route path="/" element={site(<HomePage />)} />
      <Route path="/about" element={site(<AboutPage />)} />
      <Route path="/projects" element={site(<ProjectsPage />)} />
      <Route path="/certificates" element={site(<CertificatesPage />)} />
      <Route path="/contact" element={site(<ContactPage />)} />

      {/* Admin portal — typing /admin or /flashadmin opens the login page directly */}
      <Route
        path="/admin"
        element={
          <Suspense fallback={<PageFallback />}>
            <AdminLogin />
          </Suspense>
        }
      />
      <Route
        path="/admin/login"
        element={
          <Suspense fallback={<PageFallback />}>
            <AdminLogin />
          </Suspense>
        }
      />
      <Route
        path="/flashadmin"
        element={
          <Suspense fallback={<PageFallback />}>
            <AdminLogin />
          </Suspense>
        }
      />

      <Route path="/admin/dashboard" element={<ProtectedAdminPage><AdminDashboard /></ProtectedAdminPage>} />
      <Route path="/admin/projects" element={<ProtectedAdminPage><AdminProjects /></ProtectedAdminPage>} />
      <Route path="/admin/certificates" element={<ProtectedAdminPage><AdminCertificates /></ProtectedAdminPage>} />
      {/* Resume is no longer a public page, but the admin still manages the
          file that the public "Download Resume" button serves up. */}
      <Route path="/admin/resume" element={<ProtectedAdminPage><AdminResume /></ProtectedAdminPage>} />
      <Route path="/admin/content" element={<ProtectedAdminPage><AdminContent /></ProtectedAdminPage>} />
      <Route path="/admin/profile" element={<ProtectedAdminPage><AdminProfile /></ProtectedAdminPage>} />

      <Route path="*" element={site(<NotFoundPage />)} />
    </Routes>
  )
}

export default App
