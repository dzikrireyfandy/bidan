import { useEffect, useState } from 'react';
import { session } from './api/client';
import { authApi } from './api/endpoints';
import type { ThemeMode } from './components/common/ThemeToggle';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PatientPortalPage } from './pages/PatientPortalPage';
import { PublicHospitalPage } from './pages/PublicHospitalPage';

type ActiveScreen = 'public' | 'login' | 'portal';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('rs_theme_mode');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => Boolean(session.bacaToken()));
  const [userRole, setUserRole] = useState<string | null>(() => localStorage.getItem('rs_user_role'));
  const [screen, setScreen] = useState<ActiveScreen>(() => (session.bacaToken() ? 'portal' : 'public'));
  const [loginInitialTab, setLoginInitialTab] = useState<'login' | 'register'>('login');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('rs_theme_mode', theme);
  }, [theme]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setIsAuthenticated(false);
      setUserRole(null);
      localStorage.removeItem('rs_user_role');
      localStorage.removeItem('rs_user_subrole');
      setScreen('login');
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const goPublic = () => {
    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
    setScreen('public');
  };

  const handleLogout = async () => {
    try {
      if (session.bacaToken()) {
        await authApi.logout();
      }
    } catch {
      // Abaikan kegagalan jaringan saat keluar
    } finally {
      session.bersihkan();
      localStorage.removeItem('rs_user_role');
      localStorage.removeItem('rs_user_subrole');
      setIsAuthenticated(false);
      setUserRole(null);
      goPublic();
    }
  };

  if (screen === 'login') {
    return (
      <LoginPage
        initialTab={loginInitialTab}
        theme={theme}
        onToggleTheme={toggleTheme}
        onBackToPublic={goPublic}
        onLoginSuccess={(role) => {
          if (window.location.pathname !== '/') {
            window.history.replaceState({}, '', '/');
          }
          setIsAuthenticated(true);
          setUserRole(role);
          setScreen('portal');
        }}
      />
    );
  }

  if (screen === 'portal' && isAuthenticated) {
    if (userRole === 'PASIEN') {
      return (
        <PatientPortalPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onBackToPublic={goPublic}
          onLogout={() => void handleLogout()}
        />
      );
    }

    return (
      <DashboardPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onBackToPublic={goPublic}
        onLogout={() => void handleLogout()}
      />
    );
  }

  return (
    <PublicHospitalPage
      theme={theme}
      onToggleTheme={toggleTheme}
      isAuthenticated={isAuthenticated}
      userRole={userRole}
      onOpenPortal={() => setScreen('portal')}
      onOpenLogin={(tab = 'login') => {
        setLoginInitialTab(tab);
        setScreen('login');
      }}
    />
  );
}

export default App;
