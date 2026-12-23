import { useState } from 'react';
import Dashboard from './pages/Dashboard.jsx';
import LoginPage from './pages/LoginPage.jsx';

export default function App() {
  // JWT token is kept in React state (memory only) for safer session handling
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [showLogin, setShowLogin] = useState(false);

  const handleAuthenticated = (accessToken, userInfo) => {
    setToken(accessToken);
    setUser(userInfo);
    setShowLogin(false);
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
  };

  if (showLogin) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-8">
        <LoginPage
          onAuthenticated={handleAuthenticated}
          onCancel={() => setShowLogin(false)}
        />
      </div>
    );
  }

  return (
    <Dashboard
      token={token}
      user={user}
      onRequestLogin={() => setShowLogin(true)}
      onSignOut={handleSignOut}
    />
  );
}
