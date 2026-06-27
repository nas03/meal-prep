import { createBrowserRouter, RouterProvider, Outlet } from 'react-router-dom';
import { TimezoneProvider } from './contexts/TimezoneContext';
import { Sidebar } from './components/Sidebar';
import { MealPlan } from './pages/MealPlan';
import { Pantry } from './pages/Pantry';
import { Recipes } from './pages/Recipes';
import { Insights } from './pages/Insights';

function Layout() {
  return (
    <div
      className="flex min-h-screen"
      style={{
        background: 'linear-gradient(135deg, #dbeafe 0%, #eff6ff 30%, #f0f9ff 60%, #ecfdf5 100%)',
      }}
    >
      <Sidebar />
      <main className="ml-14 flex-1 flex flex-col min-h-screen">
        <Outlet />
      </main>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <MealPlan /> },
      { path: 'pantry', element: <Pantry /> },
      { path: 'recipes', element: <Recipes /> },
      { path: 'recipes/:id', element: <Recipes /> },
      { path: 'insights', element: <Insights /> },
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
