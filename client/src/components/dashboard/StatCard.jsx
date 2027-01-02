import { Link } from "react-router-dom";

const CARD = "block rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const LINK_CARD =
  "transition hover:border-brand-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";

// A number with a label. Pass `to` to make the whole card a link.
function StatCard({ label, value, hint, to }) {
  const content = (
    <>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`${CARD} ${LINK_CARD}`}>
        {content}
      </Link>
    );
  }

  return <div className={CARD}>{content}</div>;
}

export default StatCard;
