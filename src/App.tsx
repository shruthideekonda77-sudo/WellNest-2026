import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { ToastProvider } from '@/components/ui/toast';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { LandingPage } from '@/pages/LandingPage';
import { SignUpPage } from '@/pages/auth/SignUpPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { HomePage } from '@/pages/app/HomePage';
import { MySpacePage } from '@/pages/app/MySpacePage';
import { FileEditorPage } from '@/pages/app/FileEditorPage';
import { VisualDiaryStudioPage } from '@/pages/app/VisualDiaryStudioPage';
import { DailyJournalPage } from '@/pages/app/DailyJournalPage';
import { CalendarRemindersPage } from '@/pages/app/CalendarRemindersPage';
import { InsightsPage } from '@/pages/app/InsightsPage';
import { SettingsPage } from '@/pages/app/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public Experience */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            {/* Authenticated Workspace */}
            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<HomePage />} />
              <Route path="space" element={<MySpacePage />} />
              <Route path="space/file/:fileId" element={<FileEditorPage />} />
              <Route path="space/studio/:fileId" element={<VisualDiaryStudioPage />} />
              <Route path="daily" element={<DailyJournalPage />} />
              <Route path="calendar" element={<CalendarRemindersPage />} />
              <Route path="insights" element={<InsightsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
