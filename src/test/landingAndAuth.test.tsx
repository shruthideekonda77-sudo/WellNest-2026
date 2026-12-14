import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { ToastProvider } from '@/components/ui/toast';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignUpPage } from '@/pages/auth/SignUpPage';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <ToastProvider>{ui}</ToastProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Landing Page, Auth Forms & Protected Routes', () => {
  it('renders WellNest landing page and interactive workspace previews', () => {
    renderWithProviders(<LandingPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Your Life/i);
    expect(screen.getByRole('link', { name: /Get Started Free/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Visual Studio' }));
    expect(screen.getByText(/Editable Layers & Scrapbook Canvas/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Daily Journal' }));
    expect(screen.getByText(/Intentional Planning & Postponement/i)).toBeInTheDocument();
  });

  it('shows honest Supabase config notice on Login & validates empty submissions', async () => {
    renderWithProviders(<LoginPage />, ['/login']);

    expect(screen.getByText(/Supabase Backend Credentials Required/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    await waitFor(() => {
      expect(screen.getByText(/Please enter a valid email address/i)).toBeInTheDocument();
    });
  });

  it('validates signup fields before submitting', async () => {
    renderWithProviders(<SignUpPage />, ['/signup']);
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(screen.getByText(/Please enter your full name/i)).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated users away from protected /app routes to /login', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<div>Login Gate Screen</div>} />
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <div>Secret Dashboard</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      ['/app']
    );

    await waitFor(() => {
      expect(screen.getByText('Login Gate Screen')).toBeInTheDocument();
    });
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
  });
});
