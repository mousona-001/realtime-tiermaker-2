import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { insforge } from '../lib/insforge';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const { setUser } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const { data, error } = await insforge.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message.toLowerCase().includes('email') && (error.message.toLowerCase().includes('not confirmed') || error.message.toLowerCase().includes('verify') || error.message.toLowerCase().includes('verification'))) {
         setNeedsVerification(true);
         setError('');
         setMessage('Email verification required. Please check your email for the code or request a new one.');
      } else {
         setError(error.message);
      }
    } else if (data?.user) {
      setUser({ id: data.user.id, email: data.user.email });
      if (data.user.email.toLowerCase() === 'halogen0330@gmail.com') {
        navigate('/admin');
      } else {
        navigate('/');
      }
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const { data, error } = await insforge.auth.verifyEmail({ email, otp });
    if (error) {
      setError(error.message);
    } else if (data?.user) {
      setUser({ id: data.user.id, email: data.user.email });
      if (data.user.email.toLowerCase() === 'halogen0330@gmail.com') {
        navigate('/admin');
      } else {
        navigate('/');
      }
    }
  };

  const handleResend = async () => {
    setError('');
    setMessage('');
    const { data, error } = await insforge.auth.resendVerificationEmail({ email });
    if (error) {
      setError(error.message);
    } else if (data?.success) {
      setMessage('Verification code resent to your email.');
    }
  };

  if (needsVerification) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-2xl font-bold mb-6 text-center">Verify Email</h2>
          {message && <div className="mb-4 p-3 bg-green-50 text-green-700 text-sm rounded">{message}</div>}
          {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded">{error}</div>}
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Verification Code</label>
              <input type="text" required value={otp} onChange={e => setOtp(e.target.value)} className="w-full px-3 py-2 border rounded-md text-center text-lg tracking-widest" placeholder="123456" />
            </div>
            <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-md hover:bg-indigo-700">Verify</button>
          </form>
          <div className="mt-4 text-center text-sm">
            <button onClick={handleResend} className="text-indigo-600 hover:underline">Resend code</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-sm border border-gray-100">
        <h2 className="text-2xl font-bold mb-6 text-center">Log In</h2>
        {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded">{error}</div>}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 border rounded-md" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full px-3 py-2 border rounded-md" />
          </div>
          <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-md hover:bg-indigo-700">Log In</button>
        </form>
        <div className="mt-4 text-center text-sm">
          Don't have an account? <Link to="/signup" className="text-indigo-600 hover:underline">Sign up</Link>
        </div>
      </div>
    </div>
  );
}
