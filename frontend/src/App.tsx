import { useState, useEffect } from 'react';
import { Toaster, toast } from 'react-hot-toast';
import { Layout } from './components/Layout';
import Auth from './components/Auth';
import { ChatInterface } from './components/ChatInterface';
import { SeiraChatWidget } from './components/SeiraChatWidget';
import { Dashboard } from './components/Dashboard';
import { QuizInterface } from './components/QuizInterface';
import { ProgressTracking } from './components/ProgressTracking';
import { UserProfile } from './components/UserProfile';
import { DataPage } from './components/DataPage';
import { SimulatorLabPage } from './components/SimulatorLabPage';
import { LmsPortal } from './components/LmsPortal';
import { useLocalStorage } from './hooks/useLocalStorage';
import { 
  mockUser, 
  mockSubjects, 
  mockQuizResults, 
  mockBadges, 
  generateMockQuiz 
} from './data/mockData';
import { Subject, Quiz, User, QuizResult } from './types';

import { ManageAdminsPage } from './components/ManageAdminsPage';
import { SeiraAdminPage } from './components/SeiraAdminPage';
import { AmsPage } from './components/AmsPage';
import { supabaseClient } from './lib/supabase';

function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [user, setUser] = useState<User>(mockUser);
  const [subjects, setSubjects] = useLocalStorage('studymentor-subjects', mockSubjects);
  const [quizResults, setQuizResults] = useLocalStorage('studymentor-quiz-results', mockQuizResults);
  const [badges] = useLocalStorage('studymentor-badges', mockBadges);
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [session, setSession] = useState<any>(null);
  const [isGuest] = useLocalStorage<boolean>('isGuest', false);
  const [loading, setLoading] = useState(true);
  const [supabaseError, setSupabaseError] = useState<string | null>(null);
  const [roleAccess, setRoleAccess] = useState<{ isSuperAdmin: boolean; isAdmin: boolean; hasAmsAccess: boolean }>({
    isSuperAdmin: false,
    isAdmin: false,
    hasAmsAccess: false
  });

  useEffect(() => {
    let unsub: any;
    setLoading(true);
    setSupabaseError(null);
    // If user chose to continue as guest, create a synthetic session and skip Supabase calls
    if (isGuest) {
      setSession({ user: { id: 'guest', email: 'guest@local', user_metadata: { guest: true } }, provider_token: null });
      setLoading(false);
      return;
    }

    if (!supabaseClient) {
      setLoading(false);
      setSession(null);
      return;
    }
    supabaseClient.auth.getSession()
      .then((res: any) => {
        const session = res?.data?.session ?? null;
        setSession(session);
        setLoading(false);
      })
      .catch(() => {
        setSupabaseError('Backend authentication service is unavailable.');
        setLoading(false);
      });
    const { data: listener } = supabaseClient.auth.onAuthStateChange((_event: any, session: any) => {
      setSession(session);
    });
    unsub = listener?.subscription;
    return () => {
      unsub?.unsubscribe();
    };
  }, [isGuest]);

  useEffect(() => {
    const syncPermissions = (currentSession: any) => {
      if (!currentSession?.user) {
        setRoleAccess({ isSuperAdmin: false, isAdmin: false, hasAmsAccess: false });
        return;
      }

      const email = currentSession.user.email || '';
      const lowerEmail = email.toLowerCase();
      const isGuestUser = Boolean(currentSession.user.user_metadata?.guest);
      const isApiKeyUser = Boolean(currentSession.user.user_metadata?.api_client);
      const googleName = currentSession.user.user_metadata?.full_name || currentSession.user.user_metadata?.name;
      const localSuper = lowerEmail === 'thangarajanands@gmail.com' || Boolean(currentSession.user.user_metadata?.superAdmin);

      setRoleAccess({
        isSuperAdmin: localSuper,
        isAdmin: localSuper || Boolean(currentSession.user.user_metadata?.admin),
        hasAmsAccess: localSuper || Boolean(currentSession.user.user_metadata?.amsAccess)
      });

      if (email && !isGuestUser && !isApiKeyUser) {
        import('./lib/supabase').then(async ({ API_BASE_URL, getAccessToken }) => {
          const token = await getAccessToken();
          fetch(`${API_BASE_URL}/api/admin/claim-super-admin`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ email, name: googleName || email.split('@')[0] })
          })
            .then(r => r.json())
            .then(res => {
              const isSuper = Boolean(res?.isSuperAdmin) || lowerEmail === 'thangarajanands@gmail.com';
              const isAdmin = Boolean(res?.isAdmin || isSuper);
              const hasAms = Boolean(res?.hasAmsAccess || isSuper);
              currentSession.user.user_metadata = currentSession.user.user_metadata || {};
              currentSession.user.user_metadata.superAdmin = isSuper;
              currentSession.user.user_metadata.admin = isAdmin;
              currentSession.user.user_metadata.amsAccess = hasAms;
              setRoleAccess({ isSuperAdmin: isSuper, isAdmin, hasAmsAccess: hasAms });
            })
            .catch(() => undefined);
        });
      }
    };

    if (session?.user) {
      const email = session.user.email || '';
      const isGuestUser = Boolean(session.user.user_metadata?.guest);
      const isApiKeyUser = Boolean(session.user.user_metadata?.api_client);
      const googleName = session.user.user_metadata?.full_name || session.user.user_metadata?.name;

      syncPermissions(session);

      const isAdminUser = Boolean(session.user.user_metadata?.admin);
      
      const defaultName = isGuestUser ? 'Guest User' : 
                          isApiKeyUser ? (email || 'API Key User') : 
                          googleName ? googleName :
                          isAdminUser ? 'Administrator' :
                          (email ? email.split('@')[0] : 'User');

      setUser(prev => {
        if (prev.email === email && prev.name === defaultName) {
          return prev;
        }
        return {
          ...prev,
          name: defaultName,
          email: email
        };
      });
    } else {
      setRoleAccess({ isSuperAdmin: false, isAdmin: false, hasAmsAccess: false });
    }

    const onAmsUpdated = () => syncPermissions(session);
    window.addEventListener('ams-access-updated', onAmsUpdated);
    return () => window.removeEventListener('ams-access-updated', onAmsUpdated);
  }, [session, setUser]);

  const handleSubjectSelect = (subject: Subject) => {
    setSelectedSubject(subject);
    const quiz = generateMockQuiz(subject.id);
    setCurrentQuiz(quiz);
    setCurrentPage('quiz');
    toast.success(`Starting ${subject.name} practice quiz!`);
  };

  const handleStartQuiz = (subjectName: string) => {
    const subject = subjects.find(s => 
      s.name.toLowerCase().includes(subjectName.toLowerCase()) ||
      s.id.toLowerCase().includes(subjectName.toLowerCase())
    ) || subjects[0];
    handleSubjectSelect(subject);
  };

  const handleQuizComplete = (score: number, totalQuestions: number) => {
    if (!selectedSubject) return;
    const newResult: QuizResult = {
      id: crypto.randomUUID(),
      userId: user.id,
      subjectId: selectedSubject.id,
      score,
      totalQuestions,
      timeSpent: 120, // This would come from the actual timer
      completedAt: new Date().toISOString(),
      answers: [], // This would include the actual answers
    };
    setQuizResults(prev => [...prev, newResult]);
    setSubjects(prev => prev.map(subject => {
      if (subject.id === selectedSubject.id) {
        const newTotalQuizzes = subject.totalQuizzesTaken + 1;
        const newAverageScore = Math.round(
          (subject.averageScore * subject.totalQuizzesTaken + (score / totalQuestions) * 100) / newTotalQuizzes
        );
        return {
          ...subject,
          totalQuizzesTaken: newTotalQuizzes,
          averageScore: newAverageScore,
          lastQuizScore: Math.round((score / totalQuestions) * 100),
          weaknessLevel: newAverageScore >= 80 ? 'low' : newAverageScore >= 60 ? 'medium' : 'high',
        };
      }
      return subject;
    }));
    setUser(prev => ({
      ...prev,
      totalPoints: prev.totalPoints + score * 10,
      streak: prev.streak + 1, // Simplified streak logic
    }));
    toast.success('Quiz completed! Your progress has been updated.');
    setCurrentPage('dashboard');
  };

  const handleBackFromQuiz = () => {
    setCurrentQuiz(null);
    setSelectedSubject(null);
    setCurrentPage('dashboard');
  };

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'chat':
        return <ChatInterface onStartQuiz={handleStartQuiz} />;
      case 'lms':
        return <LmsPortal onOpenAiChat={() => setCurrentPage('chat')} />;
      case 'dashboard':
        return (
          <Dashboard
            user={user}
            subjects={subjects}
            onSubjectSelect={handleSubjectSelect}
            hasAmsAccess={roleAccess.hasAmsAccess}
            onOpenAms={() => setCurrentPage('ams')}
          />
        );
      case 'ams': {
        if (roleAccess.hasAmsAccess) {
          return <AmsPage session={session} />;
        }
        toast.error('AMS access is restricted. Request permission from the Super Admin.');
        return (
          <Dashboard
            user={user}
            subjects={subjects}
            onSubjectSelect={handleSubjectSelect}
            hasAmsAccess={roleAccess.hasAmsAccess}
            onOpenAms={() => setCurrentPage('ams')}
          />
        );
      }
      case 'quiz':
        return (
          <QuizInterface
            quiz={currentQuiz}
            onComplete={handleQuizComplete}
            onBack={handleBackFromQuiz}
            subjects={subjects}
            onStartQuiz={handleStartQuiz}
          />
        );
      case 'simulator':
        return <SimulatorLabPage />;
      case 'data': {
        const userEmail = session?.user?.email?.toLowerCase() || '';
        const isSuperAdmin = userEmail === 'thangarajanands@gmail.com' || Boolean(session?.user?.user_metadata?.superAdmin);
        const isAdmin = isSuperAdmin || Boolean(session?.user?.user_metadata?.admin);
        const isApiKey = session?.user?.user_metadata?.api_client;
        if (isAdmin || isApiKey) {
          return <DataPage />;
        }
        toast.error('Data Hub access is restricted to Administrators.');
        return <Dashboard user={user} subjects={subjects} onSubjectSelect={handleSubjectSelect} />;
      }
      case 'progress':
        return (
          <ProgressTracking
            quizResults={quizResults}
            subjects={subjects}
            badges={badges}
          />
        );
      case 'profile':
        return (
          <UserProfile
            user={user}
            badges={badges}
            onUpdateUser={setUser}
            onBack={() => setCurrentPage('dashboard')}
          />
        );
      case 'manage-admins': {
        const userEmail = session?.user?.email?.toLowerCase() || '';
        const isSuperAdmin = userEmail === 'thangarajanands@gmail.com' || Boolean(session?.user?.user_metadata?.superAdmin);
        if (isSuperAdmin) {
          return <ManageAdminsPage session={session} />;
        }
        toast.error('Manage Admins is restricted to Super Admin thangarajanands@gmail.com.');
        return <Dashboard user={user} subjects={subjects} onSubjectSelect={handleSubjectSelect} />;
      }
      case 'seira-admin': {
        const userEmail = session?.user?.email?.toLowerCase() || '';
        const isSuperAdmin = userEmail === 'thangarajanands@gmail.com' || Boolean(session?.user?.user_metadata?.superAdmin);
        if (isSuperAdmin) {
          return <SeiraAdminPage session={session} />;
        }
        toast.error('SEIRA Monthly Rankings are restricted to Super Admin only.');
        return <Dashboard user={user} subjects={subjects} onSubjectSelect={handleSubjectSelect} />;
      }
      default:
        return <Dashboard user={user} subjects={subjects} onSubjectSelect={handleSubjectSelect} />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 border-4 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-cyan-200 tracking-wider">Loading Sai Elite India Educational...</p>
      </div>
    );
  }
  // Show a small banner if there's a Supabase connection error, but don't block the UI.
  const errorBanner = supabaseError ? (
    <div style={{padding: 12, background: '#fee2e2', color: '#991b1b', textAlign: 'center'}}>
      {supabaseError}
    </div>
  ) : null;

  if (!session) {
    return (
      <>
        {errorBanner}
        <Auth />
        <SeiraChatWidget />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-black">
      <Layout currentPage={currentPage} onPageChange={setCurrentPage} session={session} hasAmsAccess={roleAccess.hasAmsAccess}>
        {renderCurrentPage()}
      </Layout>
      <SeiraChatWidget />
      <Toaster 
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#363636',
            color: '#fff',
          },
        }}
      />
    </div>
  );
}

export default App;