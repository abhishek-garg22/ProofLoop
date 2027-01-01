import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Button from "../components/ui/Button";

function Card({ title, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

function DashboardPage() {
  const { user, isWorker } = useAuth();

  const profile = user.workerProfile;
  const firstName = user.name.split(" ")[0];
  const memberSince = new Date(user.createdAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-slate-900">
          Welcome, {firstName}
        </h1>
        <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-medium text-brand-800">
          {isWorker ? "Service provider" : "Customer"}
        </span>
      </div>
      <p className="mt-2 text-slate-500">
        Here is an overview of your ProofLoop account.
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Card title="Your profile">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Name">{user.name}</Detail>
            <Detail label="Email">{user.email}</Detail>
            <Detail label="Member since">{memberSince}</Detail>

            {isWorker && profile && (
              <>
                <Detail label="Profession">{profile.profession}</Detail>
                <Detail label="City">{profile.city}</Detail>
                <Detail label="Phone">{profile.phone}</Detail>
                {profile.experienceYears != null && (
                  <Detail label="Experience">
                    {profile.experienceYears}{" "}
                    {profile.experienceYears === 1 ? "year" : "years"}
                  </Detail>
                )}
              </>
            )}
          </dl>
        </Card>

        {isWorker ? (
          <Card title="Find jobs">
            <p className="text-sm text-slate-600">
              Browse open jobs posted by customers and see what they need.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button as={Link} to="/worker/jobs">
                Browse jobs
              </Button>
              <Button as={Link} to="/worker/applications" variant="secondary">
                My applications
              </Button>
              <Button as={Link} to="/worker/invitations" variant="secondary">
                Invitations
              </Button>
            </div>
          </Card>
        ) : (
          <Card title="My jobs">
            <p className="text-sm text-slate-600">
              Post a job, review your drafts and manage the jobs you have
              published.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button as={Link} to="/customer/jobs/new">
                Post a job
              </Button>
              <Button as={Link} to="/customer/jobs" variant="secondary">
                View my jobs
              </Button>
            </div>
          </Card>
        )}

        <Card title="System status">
          <p className="text-sm text-slate-600">
            Check that the API and the database are running.
          </p>
          <div className="mt-4">
            <Button as={Link} to="/status" variant="secondary">
              View status
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default DashboardPage;
