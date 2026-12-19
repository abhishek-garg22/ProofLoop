import Button from "./Button";

// Works with the `pagination` object the API returns:
// { page, limit, total, totalPages, hasNextPage, hasPreviousPage }
function Pagination({ pagination, onPageChange, disabled = false }) {
  if (!pagination || pagination.total === 0) {
    return null;
  }

  const { page, limit, total, totalPages, hasNextPage, hasPreviousPage } =
    pagination;
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const outOfRange = start > total;

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-slate-600">
        {outOfRange
          ? `${total} results`
          : `Showing ${start}–${end} of ${total}`}
      </p>

      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled || !hasPreviousPage}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </Button>
          <span className="px-2 text-sm text-slate-600">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled || !hasNextPage}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </nav>
  );
}

export default Pagination;
