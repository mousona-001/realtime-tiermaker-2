import { Outlet, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Layout = () => {
  const { user, isAdmin, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <nav className="bg-white border-b border-gray-200 px-4 py-3 flex justify-between items-center">
        <Link to={isAdmin ? "/admin" : "/"} className="text-xl font-extrabold text-indigo-600 tracking-tight">Tiermaker</Link>
        <div className="flex gap-4 items-center">
          {user ? (
            <>
              {isAdmin && <Link to="/admin" className="text-sm font-semibold bg-indigo-50 border border-indigo-200 text-indigo-700 px-3 py-1.5 rounded-md hover:bg-indigo-100 transition-colors">Dashboard</Link>}
              <span className="text-sm text-gray-500">{user.email}</span>
              <button onClick={signOut} className="text-sm font-medium text-gray-700 hover:text-red-600">Sign Out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-gray-700 hover:text-indigo-600">Log In</Link>
              <Link to="/signup" className="text-sm font-medium bg-indigo-600 text-white px-3 py-1.5 rounded hover:bg-indigo-700">Sign Up</Link>
            </>
          )}
        </div>
      </nav>
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
