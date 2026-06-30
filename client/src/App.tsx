import { useEffect } from 'react';
import { createBrowserRouter, RouterProvider, Outlet, useLocation } from 'react-router-dom';
import { TimezoneProvider } from './contexts/TimezoneContext';
import { PlanProvider } from './contexts/PlanContext';
import { Sidebar } from './components/Sidebar';
import { Today } from './pages/Today';
import { Week } from './pages/Week';
import { Shop } from './pages/Shop';
import { Recipes } from './pages/Recipes';
import { Insights } from './pages/Insights';
import { Pantry } from './pages/Pantry';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Layout() {
  return (
    <div className="min-h-screen bg-paper">
      <Sidebar />
      <ScrollToTop />
      <main className="nav:ml-[92px] min-h-screen pb-24 nav:pb-0">
        <Outlet />
      </main>
    </div>
  );
}

function PlanLayout() {
  return (
    <PlanProvider>
      <Outlet />
    </PlanProvider>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      {
        element: <PlanLayout />,
        children: [
          { index: true, element: <Today /> },
          { path: 'week', element: <Week /> },
          { path: 'shop', element: <Shop /> },
        ],
      },
      { path: 'recipes', element: <Recipes /> },
      { path: 'recipes/:id', element: <Recipes /> },
      { path: 'insights', element: <Insights /> },
      { path: 'pantry', element: <Pantry /> },
    ],
  },
]);

export default function App() {
  return (
    <TimezoneProvider>
      <RouterProvider router={router} />
    </TimezoneProvider>
  );
}
