export default function ProjectsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading projects"
      className="w-full self-start"
    >
      <span className="sr-only">Loading projects</span>
      <div
        aria-hidden="true"
        className="mb-6 flex animate-pulse items-center justify-between"
      >
        <div className="h-4 w-20 rounded bg-black/10" />
        <div className="h-4 w-20 rounded bg-black/10" />
      </div>
      <div
        aria-hidden="true"
        className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="animate-pulse">
            <div className="aspect-[4/5] w-full rounded-sm bg-black/5" />
            <div className="mt-4 h-3 w-2/3 rounded bg-black/10" />
            <div className="mt-2 h-2 w-1/2 rounded bg-black/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
