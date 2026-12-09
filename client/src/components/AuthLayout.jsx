import { Link } from "react-router-dom";
import Logo from "./Logo";

const HIGHLIGHTS = [
  "One place for customers and service providers",
  "Secure sign-in with a protected session",
  "Create your free account in under a minute",
];

function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-1/2 max-w-xl flex-col justify-between bg-brand-900 p-12 text-white lg:flex">
        <Link to="/" aria-label="ProofLoop home" className="w-fit">
          <Logo light />
        </Link>

        <div>
          <h2 className="text-3xl font-bold">Welcome to ProofLoop</h2>
          <p className="mt-3 text-brand-200">
            Log in or create an account to get started.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-brand-100">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex gap-3">
                <span aria-hidden="true">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <span aria-hidden="true" />
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <Link
            to="/"
            aria-label="ProofLoop home"
            className="mb-8 inline-block lg:hidden"
          >
            <Logo />
          </Link>

          <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-2 text-slate-500">{subtitle}</p>}

          <div className="mt-8">{children}</div>

          {footer && (
            <div className="mt-8 text-sm text-slate-500">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
