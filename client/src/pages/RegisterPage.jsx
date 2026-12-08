import { Link } from "react-router-dom";

// Placeholder. The customer / service provider registration forms are built in Stage E.
function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-md">
        <h1 className="text-3xl font-bold text-slate-900">Register</h1>
        <p className="mt-2 text-slate-500">
          Placeholder page. The registration forms for customers and service
          providers arrive in Stage E.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block text-sm font-medium text-slate-900 underline"
        >
          Back to log in
        </Link>
      </div>
    </main>
  );
}

export default RegisterPage;
