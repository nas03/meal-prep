import { createBrowserRouter, RouterProvider, Outlet } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { MealPlan } from './pages/MealPlan';
import { Pantry } from './pages/Pantry';
import { Recipes } from './pages/Recipes';

function Layout() {
  return (
    <div className="flex min-h-screen">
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
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
