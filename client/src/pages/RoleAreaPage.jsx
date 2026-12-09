import { Link } from "react-router-dom";

const AREAS = {
  customer: {
    title: "Customer area",
    text: "Features for customers arrive in a later phase.",
  },
  worker: {
    title: "Service provider area",
    text: "Features for service providers arrive in a later phase.",
  },
};

// One placeholder page for both roles. The route guard in App.jsx decides who may open which.
function RoleAreaPage({ role }) {
  const area = AREAS[role];

  return (
    <section className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-3xl font-bold text-slate-900">{area.title}</h1>
      <p className="mt-2 text-slate-500">{area.text}</p>
      <Link
        to="/dashboard"
        className="mt-6 inline-block text-sm font-medium text-brand-700 underline hover:text-brand-600"
      >
        Back to dashboard
      </Link>
    </section>
  );
}

export default RoleAreaPage;
