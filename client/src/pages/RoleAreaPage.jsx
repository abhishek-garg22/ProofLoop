import { Link } from "react-router-dom";

const AREAS = {
  customer: {
    title: "Customer area",
    text: "Placeholder: features for customers arrive in a later phase.",
  },
  worker: {
    title: "Service provider area",
    text: "Placeholder: features for service providers arrive in a later phase.",
  },
};

// One placeholder page used for both roles. The route guard in App.jsx decides who may open which.
function RoleAreaPage({ role }) {
  const area = AREAS[role];

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-md">
        <h1 className="text-3xl font-bold text-slate-900">{area.title}</h1>
        <p className="mt-2 text-slate-500">{area.text}</p>
        <Link
          to="/dashboard"
          className="mt-6 inline-block text-sm font-medium text-slate-900 underline hover:text-slate-600"
        >
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}

export default RoleAreaPage;
